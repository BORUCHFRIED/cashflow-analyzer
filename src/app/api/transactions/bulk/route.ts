import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITIES } from '@/types';

// Set entity, category, source or "applies to" month on many transactions at once.
export async function PUT(req: NextRequest) {
  try {
    const { ids, entity, category, source, plMonth } = await req.json() as {
      ids: string[]; entity?: string; category?: string; source?: string; plMonth?: string;
    };
    if (!Array.isArray(ids) || !ids.length) {
      return NextResponse.json({ error: 'No transactions selected' }, { status: 400 });
    }
    const data: Record<string, string> = {};
    if (entity !== undefined) {
      if (!(ENTITIES as readonly string[]).includes(entity)) {
        return NextResponse.json({ error: 'Unknown entity' }, { status: 400 });
      }
      data.entity = entity;
    }
    if (category !== undefined) data.category = category;
    if (source !== undefined) data.source = source.trim();
    if (plMonth !== undefined) {
      if (plMonth !== '' && !/^\d{4}-\d{2}$/.test(plMonth)) {
        return NextResponse.json({ error: 'Month must be YYYY-MM' }, { status: 400 });
      }
      data.plMonth = plMonth;
    }
    if (!Object.keys(data).length) {
      return NextResponse.json({ error: 'Nothing to change' }, { status: 400 });
    }
    const res = await prisma.transaction.updateMany({ where: { id: { in: ids } }, data });
    return NextResponse.json({ updated: res.count });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error updating transactions' }, { status: 500 });
  }
}
