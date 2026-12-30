import { NextRequest, NextResponse } from 'next/server';
import { AIJudge } from '@/lib/engine/ai-judge';
import { SupportedEngine } from '@/lib/types';
import { DataStore } from '@/lib/db/store';
import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const spendCheck = await DataStore.canUserSpend(user.id);
    if (!spendCheck.allowed) {
      return NextResponse.json(
        { error: 'QUOTA_EXCEEDED', message: 'Porabili ste vse kredite. Dokupite kredite ali počakajte na obnovo paketa.' },
        { status: 402 }
      );
    }
    const body = await req.json();
    const { prompt, text, brandName, targetUrl, engine = 'chatgpt', intent, archetype } = body;

    if (!prompt || !text || !brandName) {
      return NextResponse.json(
        { error: 'prompt, text and brandName are required' },
        { status: 400 }
      );
    }

    const evaluation = await AIJudge.evaluate({
      prompt,
      text,
      brandName,
      targetUrl: targetUrl || '',
      engine: engine as SupportedEngine,
      intent,
      archetype,
    });

    if (evaluation && (evaluation.costUsd || evaluation.tokensIn)) {
      await DataStore.recordSpend({
        id: `sp_judge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        auditId: 'standalone_judge',
        timestamp: new Date().toISOString(),
        brandName,
        targetUrl: targetUrl || '',
        isSimulation: false,
        totalCostUsd: evaluation.costUsd || 0,
        totalTokensIn: evaluation.tokensIn || 0,
        totalTokensOut: evaluation.tokensOut || 0,
        breakdown: [
          {
            engine: 'ai_judge',
            model: evaluation.judgeModelUsed || 'gpt-6-luna',
            queriesCount: 1,
            tokensIn: evaluation.tokensIn || 0,
            tokensOut: evaluation.tokensOut || 0,
            costUsd: evaluation.costUsd || 0,
          },
        ],
      });
    }

    if (user && evaluation?.costUsd) {
      await DataStore.recordUserSpend(user.id, evaluation.costUsd, 'judge', { brandName });
    }

    return NextResponse.json({ success: true, evaluation });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'AI Judge failed' }, { status: 500 });
  }
}
