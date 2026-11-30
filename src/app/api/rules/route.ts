import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITIES } from '@/types';

export async function GET() {
  try {
    const rules = await prisma.categoryRule.findMany({ orderBy: { createdAt: 'asc' } });
    return NextResponse.json(rules);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error loading rules' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { keyword, minAmount, maxAmount, category, entity } = await req.json();
    const cleanEntity = (ENTITIES as readonly string[]).includes(entity) ? entity : '';

    if (!category && !cleanEntity) {
      return NextResponse.json({ error: 'Choose a category or an entity' }, { status: 400 });
    }
    if (!keyword?.trim() && minAmount == null && maxAmount == null) {
      return NextResponse.json({ error: 'At least a keyword or amount range is required' }, { status: 400 });
    }

    const rule = await prisma.categoryRule.create({
      data: {
        keyword: keyword?.trim().toLowerCase() ?? '',
        minAmount: minAmount != null ? Number(minAmount) : null,
        maxAmount: maxAmount != null ? Number(maxAmount) : null,
        category: category ?? '',
        entity: cleanEntity,
      },
    });

    return NextResponse.json(rule);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error saving rule' }, { status: 500 });
  }
}
