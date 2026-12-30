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
    const isAdmin = user.role === 'admin';
    const analytics = await DataStore.getSpendingAnalytics(user.id);

    const noStoreHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    };

    if (!isAdmin) {
      return NextResponse.json(
        {
          ...analytics,
        },
        { headers: noStoreHeaders }
      );
    }

    const [apiStats, failedLogs, allRecentLogs, security] = await Promise.all([
      DataStore.getApiCallStats(),
      DataStore.getApiCallLogs({ status: 'failed', limit: 50 }),
      DataStore.getApiCallLogs({ limit: 50 }),
      DataStore.getSecurityMetrics(),
    ]);

    return NextResponse.json(
      {
        ...analytics,
        apiStats,
        failedLogs,
        allRecentLogs,
        security,
      },
      { headers: noStoreHeaders }
    );
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka pri obdelavi podatkov o porabi' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Zahtevane so skrbniške pravice' }, { status: 403 });
    }
    await DataStore.resetSpending();
    return NextResponse.json({ success: true, message: 'Dnevnik porabe ponastavljen.' });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka pri obdelavi podatkov o porabi' }, { status: 500 });
  }
}
