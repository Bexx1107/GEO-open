import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const { id } = await params;
    const audit = await DataStore.getAuditById(id, user.id);
    if (!audit) {
      return NextResponse.json({ error: 'Audit not found' }, { status: 404 });
    }
    return NextResponse.json({ audit });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to fetch audit' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const { id } = await params;
    const success = await DataStore.deleteAudit(id, user.id);
    return NextResponse.json({ success });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to delete audit' }, { status: 500 });
  }
}