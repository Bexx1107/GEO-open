import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { BrandProfiler } from '@/lib/engine/brand-profiler';
import { getSessionUser } from '@/lib/auth';
import { CREDIT_COST_USD } from '@/lib/constants/credits';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { auditId, fallbackAudit } = body;

    if (!auditId && !fallbackAudit) {
      return NextResponse.json({ error: 'Manjka parameter auditId' }, { status: 400 });
    }

    if (user.role !== 'admin') {
      const spendCheck = await DataStore.canUserSpend(user.id);
      if (!spendCheck.allowed) {
        return NextResponse.json(
          { error: 'Nimate dovolj kreditov za sintezo profila znamke (potreben 1 kredit).' },
          { status: 402 }
        );
      }
    }

    // Tenant-scoped audit load ONLY: fail closed if missing or owned by another tenant
    let audit = auditId ? await DataStore.getAuditById(auditId, user.id) : null;

    if (auditId && !audit) {
      return NextResponse.json({ error: 'Analiza s tem ID-jem ni bila najdena.' }, { status: 404 });
    }

    if (!audit && fallbackAudit) {
      audit = fallbackAudit;
    }

    if (!audit) {
      return NextResponse.json({ error: 'Analiza s tem ID-jem ni bila najdena.' }, { status: 404 });
    }

    const ownerId = audit.userId || user.id;
    if (user.role !== 'admin' && ownerId !== user.id) {
      return NextResponse.json({ error: 'Dostop zavrnjen.' }, { status: 403 });
    }

    const observations = audit.observations || [];
    const competitors = (
      audit.competitorLeaderboard?.map((c: any) => c.name) ||
      audit.crawlResult?.suggestedCompetitors?.map((c: any) => (typeof c === 'string' ? c : c?.name)) ||
      (audit as any).competitors ||
      []
    ).filter(Boolean);

    const crawledContent =
      audit.crawlResult?.deepContentText ||
      [audit.crawlResult?.pageTitle, audit.crawlResult?.metaDescription].filter(Boolean).join(' - ') ||
      '';

    const brandProfile = await BrandProfiler.generate({
      brandName: audit.brandName || audit.targetUrl,
      targetUrl: audit.targetUrl,
      industry: audit.industry || 'Splošno',
      observations,
      crawledContent,
      competitors,
      userId: user.id,
    });

    audit.brandProfile = brandProfile;

    if (auditId && !audit.isSample) {
      try {
        if (auditId.startsWith('mon_')) {
          const { query } = await import('@/lib/db/pool');
          await query(
            `UPDATE monitoring_runs SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{brandProfile}', $1::jsonb) WHERE id = $2 AND user_id = $3`,
            [JSON.stringify(brandProfile), auditId, ownerId]
          );
        }
        await DataStore.saveAudit(audit, ownerId);
      } catch (saveErr) {
        console.warn('[BrandProfiler API] Error saving updated audit to DB:', saveErr);
      }
    }

    try {
      await DataStore.recordUserSpend(user.id, CREDIT_COST_USD, 'brand_profiler', {
        auditId: auditId || audit.id,
        brandName: audit.brandName,
      });
    } catch (spendErr) {
      console.warn('[BrandProfiler API] Error recording credit spend:', spendErr);
    }

    return NextResponse.json({ success: true, brandProfile, creditsCharged: 1 });
  } catch (err: any) {
    console.error('Brand profiling API error:', err);
    return NextResponse.json(
      { error: err?.message || 'Napaka pri generiranju profila znamke.' },
      { status: 500 }
    );
  }
}
