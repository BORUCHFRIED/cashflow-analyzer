import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITIES } from '@/types';
import { parseRuleLines } from '@/lib/rules';

// Add many rules at once from pasted lines: keyword, category, entity.
// A keyword that already has a rule is skipped.
export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json() as { text: string };
    const { rules, errors } = parseRuleLines(text ?? '', ENTITIES);
    if (!rules.length) {
      return NextResponse.json({ error: errors[0] ?? 'No rules found', errors }, { status: 400 });
    }
    const existing = await prisma.categoryRule.findMany({ select: { keyword: true } });
    const have = new Set(existing.map(r => r.keyword.toLowerCase()));
    const fresh = rules.filter(r => !have.has(r.keyword) && (have.add(r.keyword), true));
    if (fresh.length) await prisma.categoryRule.createMany({ data: fresh });
    const all = await prisma.categoryRule.findMany({ orderBy: { createdAt: 'asc' } });
    return NextResponse.json({ added: fresh.length, skipped: rules.length - fresh.length, errors, rules: all });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error importing rules' }, { status: 500 });
  }
}
