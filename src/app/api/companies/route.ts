import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { CompanyProfile } from '@/lib/types';
import { getSessionUser } from '@/lib/auth';
import { getPlanLimits } from '@/lib/constants/plans';
import { sanitizeText, sanitizeDomain, sanitizeUrl, sanitizeStringList } from '@/lib/security/sanitizer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (id) {
      const company = await DataStore.getCompanyById(id, user.id, { ownOnly: true });
      if (!company) {
        return NextResponse.json({ error: 'Company not found' }, { status: 404 });
      }
      return NextResponse.json({ company });
    }

    const companies = await DataStore.getCompanies(user.id, { ownOnly: true });
    return NextResponse.json({ companies });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to get companies' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const body = (await req.json()) as CompanyProfile;

    const cleanName = sanitizeText(body.name, 80);
    const cleanDomain = sanitizeDomain(body.domain, 120);

    if (!cleanName || !cleanDomain) {
      return NextResponse.json(
        { error: 'Ime podjetja in veljavna domena sta obvezna podatka.' },
        { status: 400 }
      );
    }

    // Quota check: if creating a new company, ensure slot limit is not exceeded
    const isNew = !body.id || !await DataStore.getCompanyById(body.id, user.id, { ownOnly: true });
    if (isNew) {
      const isAgency = user.role === 'admin' || user.plan === 'agency';
      const maxSites = typeof user.maxSites === 'number' ? user.maxSites : (user.role === 'admin' ? 999 : getPlanLimits(user.plan).maxSites);
      const currentCompanies = (await DataStore.getCompanies(user.id, { ownOnly: true })).filter(
        (c) => !c.isDefault && (!c.userId || c.userId === user.id)
      );
      if (currentCompanies.length >= maxSites) {
        const quotaMsg =
          maxSites === 1
            ? 'Maximum site limit reached.'
            : `Dosegli ste maksimalno število spletnih mest v vašem paketu (${maxSites}). Maximum site limit reached.`;
        return NextResponse.json(
          {
            error: quotaMsg,
            quotaExceeded: true,
            maxSites,
            currentCount: currentCompanies.length,
          },
          { status: 403 }
        );
      }
    }

    const targetUrl = sanitizeUrl(body.targetUrl || `https://${cleanDomain}`, 250);

    const toSave: CompanyProfile = {
      ...body,
      name: cleanName,
      domain: cleanDomain,
      targetUrl,
      industry: sanitizeText(body.industry, 80, 'Splošno / Trgovina'),
      location: sanitizeText(body.location, 60, 'Slovenija'),
      marketCountry: sanitizeText(body.marketCountry, 60, 'Slovenija'),
      locale: body.locale === 'en' ? 'en' : 'sl',
      responseLanguage: body.responseLanguage === 'en' ? 'en' : 'sl',
      notes: sanitizeText(body.notes, 1000),
      competitors: sanitizeStringList(body.competitors, 20, 80),
      // Enforce monitoring OFF by default on every newly added company
      isMonitoringEnabled: isNew ? false : (typeof body.isMonitoringEnabled === 'boolean' ? body.isMonitoringEnabled : false),
    };

    const saved = await DataStore.saveCompany(toSave, user.id);
    return NextResponse.json({ success: true, company: saved });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to save company' }, { status: 500 });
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
      return NextResponse.json({ error: 'Missing company id' }, { status: 400 });
    }

    const deleted = await DataStore.deleteCompany(id, user.id);
    if (!deleted) {
      return NextResponse.json({ error: 'Vzorčnih ali tujih naročnikov ni mogoče izbrisati.' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to delete company' }, { status: 500 });
  }
}
