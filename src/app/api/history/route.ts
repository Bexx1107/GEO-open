import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const audits = await DataStore.getAudits(user.id, 500, { ownOnly: true });
    return NextResponse.json(
      { audits },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Audit ID is required' }, { status: 400 });
    }

    const success = await DataStore.deleteAudit(id, user.id);
    return NextResponse.json({ success });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to delete audit' }, { status: 500 });
  }
}