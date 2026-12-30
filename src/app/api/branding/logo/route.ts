import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { rateLimiter } from '@/lib/rate-limiter';
import {
  canUseWhiteLabel,
  MAX_LOGO_UPLOAD_BYTES,
  sanitizeRasterImageToPngDataUrl,
  fetchAndSanitizeWebsiteLogo,
} from '@/lib/security/logo-sanitizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

    const limitCheck = await rateLimiter.check(`branding_logo_${user.id}`, 15, 10 * 60 * 1000);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: `Preveč poskusov obdelave logotipa. Poskusite znova čez ${Math.ceil(limitCheck.resetMs / 1000)}s.` },
        { status: 429 }
      );
    }

    const ct = (req.headers.get('content-type') || '').toLowerCase();

    if (ct.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!file || typeof file === 'string' || typeof (file as Blob).arrayBuffer !== 'function') {
        return NextResponse.json({ error: 'Prosimo izberite slikovno datoteko (PNG, JPG ali WebP).' }, { status: 400 });
      }
      if ((file as Blob).size > MAX_LOGO_UPLOAD_BYTES) {
        return NextResponse.json({ error: 'Slika presega največjo dovoljeno velikost (2 MB).' }, { status: 400 });
      }
      const rawBuf = Buffer.from(await (file as Blob).arrayBuffer());
      try {
        const clean = await sanitizeRasterImageToPngDataUrl(rawBuf);
        return NextResponse.json({
          success: true,
          logoDataUrl: clean.dataUrl,
          width: clean.width,
          height: clean.height,
          bytes: clean.bytes,
        });
      } catch (err: any) {
        return NextResponse.json({ error: err?.message || 'Neveljavna slikovna datoteka.' }, { status: 400 });
      }
    }

    if (ct.includes('application/json')) {
      const body = await req.json().catch(() => null);
      if (body?.mode === 'favicon' && typeof body?.website === 'string') {
        try {
          const clean = await fetchAndSanitizeWebsiteLogo(body.website);
          return NextResponse.json({
            success: true,
            logoDataUrl: clean.dataUrl,
            width: clean.width,
            height: clean.height,
            bytes: clean.bytes,
            sourceDomain: clean.sourceDomain,
          });
        } catch (err: any) {
          return NextResponse.json({ error: err?.message || 'Logotipa s te strani ni bilo mogoče uvoziti.' }, { status: 400 });
        }
      }
    }

    return NextResponse.json({ error: 'Nepodprta zahteva za obdelavo logotipa.' }, { status: 400 });
  } catch (error: any) {
    console.error('[API Error /api/branding/logo POST]', error);
    return NextResponse.json({ error: 'Strežniška napaka pri obdelavi logotipa.' }, { status: 500 });
  }
}
