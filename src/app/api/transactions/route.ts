import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITIES } from '@/types';

interface IncomingTx {
  date: string;
  description: string;
  amount: number;
  category?: string;
  notes?: string;
  source?: string;
  entity?: string;
  plMonth?: string;
}

const MONTH_RE = /^\d{4}-\d{2}$/;

function cleanEntity(v: unknown): string {
  return typeof v === 'string' && (ENTITIES as readonly string[]).includes(v) ? v : 'business';
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { currency, transactions, source, entity, plMonth, skipDuplicates } = body as {
      currency: string;
      transactions: IncomingTx[];
      month?: string; // ignored: each transaction's month comes from its own date
      source?: string; // default source for every row in this upload
      entity?: string; // default entity for every row in this upload
      plMonth?: string; // default "applies to" month for every row in this upload
      skipDuplicates?: boolean;
    };

    if (!currency || !transactions?.length) {
      return NextResponse.json({ error: 'Missing data' }, { status: 400 });
    }

    // Ensure account exists
    let account = await prisma.account.findUnique({ where: { currency } });
    if (!account) {
      account = await prisma.account.create({ data: { currency } });
    }

    const rows = transactions.map(t => {
      const d = new Date(t.date);
      const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const pl = t.plMonth ?? plMonth ?? '';
      return {
        accountId: account!.id,
        date: d,
        description: t.description,
        amount: Number(t.amount),
        category: t.category ?? '',
        notes: t.notes ?? '',
        month,
        source: (t.source ?? source ?? '').trim(),
        entity: cleanEntity(t.entity ?? entity),
        plMonth: MONTH_RE.test(pl) && pl !== month ? pl : '',
      };
    }).filter(r => !isNaN(r.date.getTime()) && !isNaN(r.amount));

    // Re-uploading an overlapping statement must not double the lines. A row is
    // skipped only when the same line is already stored; two identical lines in
    // one statement (same day, text and amount) are both kept.
    let toCreate = rows;
    let duplicates = 0;
    if (skipDuplicates && rows.length) {
      const times = rows.map(r => r.date.getTime());
      const existing = await prisma.transaction.findMany({
        where: {
          accountId: account.id,
          date: { gte: new Date(Math.min(...times)), lte: new Date(Math.max(...times)) },
        },
        select: { date: true, description: true, amount: true, source: true },
      });
      const key = (r: { date: Date; description: string; amount: number; source: string }) =>
        `${r.date.toISOString().slice(0, 10)}|${r.description.trim()}|${r.amount.toFixed(2)}|${r.source}`;
      const stored = new Map<string, number>();
      for (const e of existing) stored.set(key(e), (stored.get(key(e)) ?? 0) + 1);
      toCreate = [];
      for (const r of rows) {
        const k = key(r);
        const left = stored.get(k) ?? 0;
        if (left > 0) { stored.set(k, left - 1); duplicates++; } else toCreate.push(r);
      }
    }

    const created = await prisma.$transaction(
      toCreate.map(data => prisma.transaction.create({ data }))
    );

    return NextResponse.json({
      count: created.length,
      duplicates,
      transactions: created.map(t => ({ ...t, date: t.date.toISOString() })),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error saving transactions' }, { status: 500 });
  }
}
