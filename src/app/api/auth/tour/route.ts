import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { DataStore } from '@/lib/db/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Niste prijavljeni' }, { status: 401 });
    }

    const body = await req.json();
    const completed = !!body.completed;
    await DataStore.updateUserTour(user.id, completed);

    return NextResponse.json({ success: true, hasCompletedTour: completed });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka' }, { status: 500 });
  }
}
