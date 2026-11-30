import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { detectTransfers } from '@/lib/transfers';
import { ratesForMonth } from '@/lib/rates';

export const dynamic = 'force-dynamic';

const DAY = 24 * 60 * 60 * 1000;

// GET ?month=YYYY-MM : suggest pairs that look like transfers between own accounts.
export async function GET(req: NextRequest) {
  try {
    const month = new URL(req.url).searchParams.get('month');
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'month is required (YYYY-MM)' }, { status: 400 });
    }
    const [y, m] = month.split('-').map(Number);
    // A few days either side, so a transfer that crosses the month end is still paired.
    const from = new Date(Date.UTC(y, m - 1, 1) - 4 * DAY);
    const to = new Date(Date.UTC(y, m, 1) + 4 * DAY);

    const [txs, { rates }] = await Promise.all([
      prisma.transaction.findMany({
        where: { date: { gte: from, lt: to } },
        include: { account: { select: { currency: true } } },
      }),
      ratesForMonth(month),
    ]);

    const pairs = detectTransfers(
      txs.map(t => ({
        id: t.id,
        date: t.date.toISOString(),
        description: t.description,
        amount: t.amount,
        currency: t.account.currency,
        source: t.source,
        entity: t.entity,
      })),
      rates,
    ).filter(p => p.out.date.slice(0, 7) === month || p.in.date.slice(0, 7) === month);

    return NextResponse.json({ pairs });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error finding transfers' }, { status: 500 });
  }
}

// POST { ids } : mark the confirmed lines as transfers.
export async function POST(req: NextRequest) {
  try {
    const { ids } = await req.json() as { ids: string[] };
    if (!Array.isArray(ids) || !ids.length) {
      return NextResponse.json({ error: 'No transactions selected' }, { status: 400 });
    }
    const res = await prisma.transaction.updateMany({ where: { id: { in: ids } }, data: { entity: 'transfer' } });
    return NextResponse.json({ updated: res.count });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error marking transfers' }, { status: 500 });
  }
}
