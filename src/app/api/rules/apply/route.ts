import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { matchRule, ruleChanges } from '@/lib/rules';

export async function POST(req: NextRequest) {
  try {
    const { accountId, month } = await req.json();

    const [rules, transactions] = await Promise.all([
      prisma.categoryRule.findMany({ orderBy: { createdAt: 'asc' } }),
      // Lines still missing a category, or still on the default entity.
      prisma.transaction.findMany({
        where: { accountId, month, OR: [{ category: '' }, { entity: 'business' }] },
      }),
    ]);

    if (!rules.length || !transactions.length) {
      return NextResponse.json({ matched: 0 });
    }

    let matched = 0;
    const updates = [];

    for (const tx of transactions) {
      const rule = matchRule(rules, tx);
      if (!rule) continue;
      const data = ruleChanges(rule, tx);
      if (!Object.keys(data).length) continue;
      updates.push(prisma.transaction.update({ where: { id: tx.id }, data }));
      matched++;
    }

    if (updates.length) await prisma.$transaction(updates);
    return NextResponse.json({ matched });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error applying rules' }, { status: 500 });
  }
}
