import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { buildReport } from '@/lib/report';
import { ratesForMonth } from '@/lib/rates';

export const dynamic = 'force-dynamic';

// GET ?month=YYYY-MM : business profit for the month (by "applies to" month),
// plus where the month's cash went by entity and by source.
export async function GET(req: NextRequest) {
  try {
    const month = new URL(req.url).searchParams.get('month');
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'month is required (YYYY-MM)' }, { status: 400 });
    }
    const [txs, { rates, isCustom }] = await Promise.all([
      prisma.transaction.findMany({
        where: { OR: [{ month }, { plMonth: month }] },
        include: { account: { select: { currency: true } } },
      }),
      ratesForMonth(month),
    ]);
    const report = buildReport(
      month,
      txs.map(t => ({
        amount: t.amount,
        currency: t.account.currency,
        category: t.category,
        source: t.source,
        entity: t.entity,
        month: t.month,
        plMonth: t.plMonth,
      })),
      rates,
    );
    return NextResponse.json({ report, rates, ratesAreForThisMonth: isCustom });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error building report' }, { status: 500 });
  }
}
