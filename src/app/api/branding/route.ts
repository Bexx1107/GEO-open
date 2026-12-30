import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { DataStore } from '@/lib/db/store';
import { sanitizeText, sanitizeEmail, sanitizeUrl } from '@/lib/security/sanitizer';
import { canUseWhiteLabel, isValidStoredLogoDataUrl } from '@/lib/security/logo-sanitizer';
import { UserBranding } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMPTY_BRANDING: UserBranding = {
  agencyName: '',
  agencyTagline: '',
  agencyWebsite: '',
  agencyEmail: '',
  agencyLogoUrl: '',
};

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
};

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }

    const canEdit = canUseWhiteLabel(user);
    const branding = canEdit ? await DataStore.getUserBranding(user.id) : { ...EMPTY_BRANDING };

    return NextResponse.json({ branding, canEdit }, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    console.error('[API Error /api/branding GET]', error);
    return NextResponse.json({ error: 'Napaka pri branju nastavitev blagovne znamke' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    if (!canUseWhiteLabel(user)) {
      return NextResponse.json(
        { error: 'Whitelabel prilagoditev poročil je na voljo v paketu Agencija (159 €/mesec).' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Neveljavni podatki.' }, { status: 400 });
    }

    const update: Partial<UserBranding> = {};

    if (body.agencyName !== undefined) {
      update.agencyName = sanitizeText(body.agencyName, 80);
    }
    if (body.agencyTagline !== undefined) {
      update.agencyTagline = sanitizeText(body.agencyTagline, 150);
    }
    if (body.agencyWebsite !== undefined) {
      const rawSite = typeof body.agencyWebsite === 'string' ? body.agencyWebsite.trim() : '';
      if (!rawSite) {
        update.agencyWebsite = '';
      } else {
        const lower = rawSite.toLowerCase();
        if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
          return NextResponse.json({ error: 'Neveljaven spletni naslov agencije.' }, { status: 400 });
        }
        const safeSite = sanitizeUrl(rawSite, 150);
        try {
          const parsed = new URL(safeSite);
          if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) {
            return NextResponse.json({ error: 'Vnesite veljaven spletni naslov (npr. https://agencija.si).' }, { status: 400 });
          }
          update.agencyWebsite = safeSite;
        } catch {
          return NextResponse.json({ error: 'Vnesite veljaven spletni naslov (npr. https://agencija.si).' }, { status: 400 });
        }
      }
    }
    if (body.agencyEmail !== undefined) {
      const rawEmail = typeof body.agencyEmail === 'string' ? body.agencyEmail.trim() : '';
      if (!rawEmail) {
        update.agencyEmail = '';
      } else {
        const cleanEmail = sanitizeEmail(rawEmail);
        if (!cleanEmail) {
          return NextResponse.json({ error: 'Vnesite veljaven e-poštni naslov agencije.' }, { status: 400 });
        }
        update.agencyEmail = cleanEmail;
      }
    }
    if (body.agencyLogoUrl !== undefined) {
      if (!isValidStoredLogoDataUrl(body.agencyLogoUrl)) {
        return NextResponse.json(
          { error: 'Neveljaven format logotipa. Uporabite nalaganje slike ali uvoz s spletne strani.' },
          { status: 400 }
        );
      }
      update.agencyLogoUrl = body.agencyLogoUrl as string;
    }

    const branding = await DataStore.saveUserBranding(user.id, update);
    return NextResponse.json({ success: true, branding }, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    console.error('[API Error /api/branding POST]', error);
    return NextResponse.json({ error: 'Shranjevanje blagovne znamke ni uspelo.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    if (!canUseWhiteLabel(user)) {
      return NextResponse.json(
        { error: 'Whitelabel prilagoditev poročil je na voljo v paketu Agencija (159 €/mesec).' },
        { status: 403 }
      );
    }
    await DataStore.deleteUserBranding(user.id);
    return NextResponse.json({ success: true, branding: { ...EMPTY_BRANDING } }, { headers: NO_STORE_HEADERS });
  } catch (error: any) {
    console.error('[API Error /api/branding DELETE]', error);
    return NextResponse.json({ error: 'Ponastavitev blagovne znamke ni uspela.' }, { status: 500 });
  }
}
