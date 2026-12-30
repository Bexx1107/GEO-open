import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns the single local operator workspace profile so the Agency Dashboard
 * always runs with full privileges and zero SaaS credit caps.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name || 'Local Operator',
          email: user.email || 'operator@localhost',
          role: 'admin',
          plan: 'agency',
          maxSites: 1000,
          spendLimitUsd: 999999,
          currentSpendUsd: user.currentSpendUsd || 0,
          bonusBalanceUsd: 0,
          remainingUsd: 999999,
          monthlyCredits: 999999,
          usedCredits: 0,
          bonusCredits: 0,
          remainingCredits: 999999,
          hasCompletedTour: Boolean(user.hasCompletedTour),
          subscriptionStatus: 'active',
          hasActiveSubscription: true,
          isTrial: false,
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          currentPeriodEnd: null,
          createdAt: user.createdAt || null,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Failed to load local workspace profile' }, { status: 500 });
  }
}
