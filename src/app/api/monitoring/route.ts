import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { DataStore } from '@/lib/db/store';
import { getMonitoringHistory } from '@/lib/engine/monitoring';
import { getPlanLimits } from '@/lib/constants/plans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get('companyId');
    if (!companyId) {
      return NextResponse.json({ error: 'companyId je obvezen' }, { status: 400 });
    }

    const company = await DataStore.getCompanyById(companyId, user.id, { ownOnly: true });
    if (!company) {
      return NextResponse.json({ error: 'Podjetje ne obstaja' }, { status: 404 });
    }

    const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 30));
    const history = await getMonitoringHistory(companyId, limit);

    return NextResponse.json({
      companyId,
      isMonitoringEnabled: company.isMonitoringEnabled === true,
      lastMonitoringAt: company.lastMonitoringAt,
      lastMonitoringScore: company.lastMonitoringScore,
      history,
    });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka pri branju monitoringa' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { companyId, enabled } = body;
    if (!companyId || typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'companyId in enabled (boolean) sta obvezna' }, { status: 400 });
    }

    const company = await DataStore.getCompanyById(companyId, user.id, { ownOnly: true });
    if (!company) {
      return NextResponse.json({ error: 'Podjetje ne obstaja' }, { status: 404 });
    }

    // If enabling monitoring, check subscription and quota
    if (enabled) {
      const fullUser = await DataStore.getUserById(user.id);
      const isPaying =
        user.role === 'admin' ||
        ['active', 'trialing'].includes(fullUser?.subscriptionStatus || '');

      if (!isPaying) {
        return NextResponse.json(
          {
            error: 'Avtomatski monitoring je na voljo v plačljivih paketih (Štart, Pro ali Agencija) in se obračunava iz vaših kreditov.',
            requiresSubscription: true,
          },
          { status: 403 }
        );
      }

      const spendCheck = await DataStore.canUserSpend(user.id);
      if (!spendCheck.allowed || spendCheck.remaining < 0.05) {
        return NextResponse.json(
          {
            error: 'Nimate dovolj kreditov za vklop avtomatskega monitoringa. Dokupite kredite ali počakajte na obnovo paketa.',
            quotaExceeded: true,
          },
          { status: 402 }
        );
      }

      const limits = getPlanLimits(fullUser?.plan);
      const maxSites =
        typeof fullUser?.maxSites === 'number'
          ? fullUser.maxSites
          : limits.maxSites;

      const userCompanies = (await DataStore.getCompanies(user.id, { ownOnly: true })).filter(
        (c) => !c.isDefault && c.userId === user.id && !c.isMock
      );

      const currentlyEnabled = userCompanies.filter(
        (c) => c.id !== companyId && c.isMonitoringEnabled === true
      );

      if (currentlyEnabled.length >= maxSites) {
        return NextResponse.json(
          {
            error: `Dosegli ste maksimalno število mest za avtomatski monitoring v vašem paketu (${maxSites}).`,
            quotaExceeded: true,
            maxSites,
          },
          { status: 403 }
        );
      }
    }

    company.isMonitoringEnabled = enabled;
    const saved = await DataStore.saveCompany(company, user.id);

    return NextResponse.json({
      success: true,
      company: saved,
      isMonitoringEnabled: enabled,
    });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka pri posodabljanju monitoringa' }, { status: 500 });
  }
}
