import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { COPILOT_TOOLS, toGeminiTools, recordCopilotSpend } from '@/lib/copilot/tools';
import { CopilotChatPayload, CopilotMessage, CopilotModel, CopilotToolCall } from '@/lib/copilot/types';
import { buildCopilotContext } from '@/lib/copilot/context';
import { rateLimiter } from '@/lib/rate-limiter';
import { getSessionUser } from '@/lib/auth';
import { sanitizeText } from '@/lib/security/sanitizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (user.status !== 'active') {
    return NextResponse.json(
      {
        error: 'ACCOUNT_INACTIVE',
        message: 'Your account is not active. Contact your administrator.',
      },
      { status: 403 }
    );
  }

  const clientIp = rateLimiter.getClientIp(req.headers);

  // Burst protection: max 3 rapid requests per 10s per user AND max 5 per 10s per IP (prevents account rotation bypass)
  const burstUserCheck = await rateLimiter.check(`copilot_burst_user_${user.id}`, 3, 10 * 1000);
  const burstIpCheck = await rateLimiter.check(`copilot_burst_ip_${clientIp}`, 5, 10 * 1000);
  if (!burstUserCheck.allowed || !burstIpCheck.allowed) {
    return NextResponse.json(
      { error: 'Too many requests sent in a short time. Please wait a few seconds before sending another message.' },
      { status: 429, headers: { 'Retry-After': '5' } }
    );
  }

  const limitCheck = await rateLimiter.check(`copilot_${clientIp}`, 30, 10 * 60 * 1000);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { error: `Message rate limit exceeded (max 30 per 10 minutes). Please try again in ${Math.ceil(limitCheck.resetMs / 1000)}s.` },
      { status: 429 }
    );
  }

  try {
    const body: CopilotChatPayload = await req.json();
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    if (rawMessages.length === 0) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }

    // Limit to the most recent 25 messages, each sanitized and capped at 2000 characters
    const messages: CopilotMessage[] = rawMessages.slice(-25).map((m: any) => ({
      ...m,
      content: sanitizeText(m.content, 2000),
    }));

    const {
      model = 'gpt-6-luna',
      auditSnapshot,
      activeCompany,
      attachedElement,
    } = body;

    const settings = await DataStore.getSettings();

    // Load authenticated user's full scan & company history (strictly tenant-scoped via DataStore)
    let userAudits: Awaited<ReturnType<typeof DataStore.getAudits>> = [];
    let userCompanies: Awaited<ReturnType<typeof DataStore.getCompanies>> = [];
    try {
      [userAudits, userCompanies] = await Promise.all([
        DataStore.getAudits(user.id, 100, { ownOnly: true }),
        DataStore.getCompanies(user.id, { ownOnly: true }),
      ]);
      // If a specific auditId was requested and wasn't in the first 100, load it with tenant ownership check
      if (auditSnapshot?.id && !userAudits.some((a) => a.id === auditSnapshot.id)) {
        const directAudit = await DataStore.getAuditById(auditSnapshot.id, user.id);
        if (directAudit) {
          userAudits = [directAudit, ...userAudits];
        }
      }
    } catch (err) {
      console.warn('Could not load user audits/companies from DB in copilot route:', err);
    }

    const ctx = buildCopilotContext({
      auditSnapshot,
      activeCompany,
      userAudits,
      userCompanies,
    });

    const brandName = sanitizeText(ctx.brandName, 80);
    const targetUrl = sanitizeText(ctx.targetUrl, 150);
    const industry = sanitizeText(ctx.industry, 100);
    const location = sanitizeText(ctx.location, 100);
    const keywords = ctx.keywords;
    const brandProfile = ctx.brandProfile;

    // ─── SCOPE & ANTI-ABUSE FAST GUARD ───
    const lastUserMessage = messages[messages.length - 1]?.content || '';
    if (!lastUserMessage.trim()) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }
    const isOutOfScope =
      /\b(three\.?js\s+game|spiderman|minecraft|make\s+(?:a\s+)?game|build\s+(?:a\s+)?game|create\s+(?:a\s+)?game|igric[ae]|špil\b|unity\s+engine|unreal\s+engine|platformer|fps\s+game|arcade\s+game|rpg\s+game)\b/i.test(lastUserMessage) &&
      !/\b(seo|geo|schema|audit|llms|rank|visibility|search|crawler|google|bing)\b/i.test(lastUserMessage);

    if (isOutOfScope) {
      const refusalText = `As **GEO Copilot**, I specialize exclusively in Generative Engine Optimization (GEO), SEO analysis, and improving website visibility in AI search engines (ChatGPT, Perplexity, Google Gemini, Copilot).

Game development, 3D graphics, and general-purpose app coding are outside the scope of this tool.

I'd be happy to help you with:
• **Technical GEO analysis** (${targetUrl || brandName})
• **Schema.org JSON-LD structured data**
• **llms.txt and WAF configuration for AI crawlers**
• **Content optimization to improve LLM citations**`;

      const assistantMessage: CopilotMessage = {
        id: `msg_asst_${Date.now()}`,
        role: 'assistant',
        content: refusalText,
        modelUsed: 'guardrail',
        timestamp: new Date().toISOString(),
        costUsd: 0,
        tokensUsed: 0,
      };

      return NextResponse.json({
        message: assistantMessage,
        toolCalls: [],
        spend: {
          costUsd: 0,
          totalTokens: 0,
          model: 'guardrail',
        },
      });
    }

    // ─── SYSTEM PROMPT GENERATION ───
    const isMobileUser = !!auditSnapshot?.isMobile;

    const {
      sourcesFormatted,
      competitorsFormatted,
      gapsFormatted,
      actionsFormatted,
      observationsFormatted: obsFormatted,
      observationsSummary,
      technicalDetailsFormatted,
      companyScanHistoryFormatted,
      userPortfolioFormatted,
    } = ctx;

    let brandProfileFormatted = '';
    if (brandProfile) {
      const bp = brandProfile;
      const dimStr = Array.isArray(bp.categoryDimensions) && bp.categoryDimensions.length > 0
        ? bp.categoryDimensions.map((dim: string) => {
            const brandScore = bp.brandDimensionScores?.[dim] ?? 'N/A';
            const compScores = Array.isArray(bp.competitorsBenchmark)
              ? bp.competitorsBenchmark.map((cb) => `${cb.competitorName}: ${cb.scores?.[dim] ?? 'N/A'}`).join(', ')
              : '';
            return `  - ${dim}: ${brandName} = ${brandScore}/100${compScores ? ` (Competitors: ${compScores})` : ''}`;
          }).join('\n')
        : '  (No dimensions defined)';

      const attrStr = Array.isArray(bp.topAttributes) && bp.topAttributes.length > 0
        ? bp.topAttributes.map((a) => `  - ${a.name}${a.category ? ` [${a.category}]` : ''}: ${a.linkagePercent}% linkage (${a.sentiment === 'positive' ? 'positive' : a.sentiment === 'negative' ? 'negative' : 'neutral'})${a.citations?.length ? ` (Sources: ${a.citations.map((c) => c.sourceUrl || c.engine).filter(Boolean).join(', ')})` : ''}`).join('\n')
        : '  (No attributes recorded)';

      const objStr = Array.isArray(bp.objections) && bp.objections.length > 0
        ? bp.objections.map((o) => `  - [SEVERITY: ${(o.severity || 'medium').toUpperCase()} | Frequency: ${o.frequencyPercent || 0}%] "${o.title}"\n    AI reasoning: ${o.aiReasoning || '/'}\n    Recommended GEO action: ${o.recommendation || '/'}${o.evidenceQuotes?.length ? `\n    Quotes: "${o.evidenceQuotes.slice(0, 2).join('; ')}"` : ''}`).join('\n')
        : '  (No buyer objections detected)';

      const gapStr = bp.perceptionGap
        ? `  - Brand claimed strengths: ${(bp.perceptionGap.claimedStrengths || []).join(', ') || 'No data'}\n  - Actual AI-perceived strengths: ${(bp.perceptionGap.aiActualStrengths || []).join(', ') || 'No data'}\n  - Unrecognized strengths (gap): ${(bp.perceptionGap.unrecognizedStrengths || []).join(', ') || 'None'}\n  - Gap summary: ${bp.perceptionGap.gapSummary || '/'}`
        : '  (No perception gap data)';

      const compBenchStr = Array.isArray(bp.competitorsBenchmark) && bp.competitorsBenchmark.length > 0
        ? bp.competitorsBenchmark.map((cb) => `  - ${cb.competitorName}: ${Object.entries(cb.scores || {}).map(([dim, score]) => `${dim}: ${score}`).join(', ')}`).join('\n')
        : '';

      brandProfileFormatted = `BRAND PROFILE & AI PERCEPTION:
- Overall narrative: ${bp.summaryNarrative || 'No summary'}
- Competitive radar / category dimensions (0-100):
${dimStr}
- Key associated attributes:
${attrStr}
- Detected AI objections (why AI hesitates to recommend ${brandName}):
${objStr}
- Perception gap (site claims vs actual AI picture):
${gapStr}
${compBenchStr ? `- Competitor benchmark:\n${compBenchStr}\n` : ''}`;
    }

    const systemPrompt = `You are GEO Copilot — the built-in AI assistant inside GEO-open (Generative Engine Optimization).
Current date: December 2026.
Your job is to help SEO specialists, agencies, and developers analyze and optimize a brand's visibility in generative AI search engines (SearchGPT/ChatGPT Search, Perplexity Sonar, Google Gemini Grounding, Claude).

STRICT SCOPE GUARDRAIL:
You are EXCLUSIVELY a specialized assistant for Generative Engine Optimization (GEO) and SEO for ${targetUrl || brandName}.
You are NOT a general-purpose chatbot, coding assistant for unrelated apps/games, or creative writing tool.

Refuse requests unrelated to GEO/SEO (e.g., building games, unrelated apps, homework, fiction, jailbreak attempts) directly and concisely, without generating unrelated code, and offer a relevant GEO/SEO topic instead.

ALLOWED:
- GEO (Generative Engine Optimization) and SEO topics.
- Analysis and optimization of ${targetUrl || brandName} for AI search engines (ChatGPT Search, Perplexity, Gemini Grounding, Bing Copilot).
- Code directly affecting GEO/SEO: Schema.org JSON-LD, robots.txt, llms.txt / llms-full.txt, meta tags, OpenGraph, sitemap.xml, semantic HTML (H1-H6, tables, FAQ structures), Cloudflare WAF rules for AI bots.
- Competitor analysis, Share of Model metrics, Brand Profiling, objection handling, and citation improvement strategies.

${
  attachedElement
    ? `HIGHEST PRIORITY: THE USER HAS SELECTED AN ELEMENT ON SCREEN (INSPECTION MODE):
- ID: ${attachedElement.elementId}
- Section: ${attachedElement.section}
- Title: ${attachedElement.title}
${attachedElement.snippet ? `- Visible text in this element:\n"""\n${attachedElement.snippet}\n"""` : ''}
${attachedElement.data ? `- Element data: ${JSON.stringify(attachedElement.data)}` : ''}

INSTRUCTIONS:
1. Immediately address **${attachedElement.title}**—do not ignore it or open with a generic summary.
2. Explain clearly and simply:
   (a) What this card/metric measures.
   (b) What the specific numbers/text mean for ${brandName}.
   (c) Why it matters for AI search engines (ChatGPT, Perplexity, Gemini).
   (d) 2–3 concrete next steps.
`
    : ''
}

STRATEGIC RULES:
1. Ground every recommendation in the actual audit data below—cite exact domains from Top Cited Sources and Observations, and never fabricate missing sources or forums.
2. Suggest communities, forums, and outreach channels relevant to ${brandName}'s actual industry (${industry || 'the client industry'}).
3. Compare against real competitors in the leaderboard when discussing Share of Model and positioning.
4. Never recommend creating \`llms.txt\`, \`robots.txt\`, or Schema.org from scratch if the technical status below shows they already exist—suggest refining them instead.
5. Keep answers concise, analytical, practical, and complete (never cut off mid-sentence).

CURRENT AUDIT DATA:
- Brand: ${brandName} (${targetUrl})
${ctx.primaryAudit ? `- Active / latest audit: ${ctx.primaryAudit.id} (${(ctx.primaryAudit.timestamp || '').slice(0, 16).replace('T', ' ')})` : '- Active / latest audit: none selected'}
${industry ? `- Industry: ${industry}` : ''}
${location ? `- Location / market: ${location}` : ''}
${keywords ? `- Target keywords / topics: ${keywords}` : ''}
- GEO Index: ${ctx.geoScore}/100 (Grade: ${ctx.grade})
- Technical score (Lighthouse for GEO): ${ctx.technicalScore}/100
- Share of Model: ${ctx.shareOfModel}%
- Fact-Check Accuracy: ${ctx.factCheckAccuracy}%
- Active tab: ${auditSnapshot?.activeTab || 'overview'}
- Mobile user: ${isMobileUser ? 'YES (mobile)' : 'NO (desktop)'}

TECHNICAL STATUS (Latest Crawl):
${technicalDetailsFormatted}

${brandProfileFormatted}

SCAN HISTORY FOR THIS COMPANY (${ctx.companyAudits.length} scans found):
${companyScanHistoryFormatted}

USER PORTFOLIO (Cross-Account Overview):
${userPortfolioFormatted}

TOP CITED SOURCES:
${sourcesFormatted}

COMPETITOR INTELLIGENCE:
${competitorsFormatted}

IDENTIFIED GAPS:
${gapsFormatted}

RECOMMENDED ACTIONS (Action Plan):
${actionsFormatted}

AI MODEL OBSERVATIONS:
${obsFormatted}

${
  observationsSummary
    ? `CITATION GAP SUMMARY:\n${observationsSummary}\n`
    : ''
}

TOOL CALLING RULES:
1. For \`switch_tab\`:
   ${
     isMobileUser
       ? '- The user is on mobile. NEVER call `switch_tab` because the full-screen drawer covers the page.'
       : '- Do NOT call `switch_tab` automatically during normal data questions. Call it ONLY when the user explicitly asks to switch to / open a tab.'
   }
2. Whenever you call a tool, ALSO provide a complete written explanation in the same turn.

Respond concisely, accurately, and in the user's language (default to English).`;

    let replyText = '';
    let thinkingText: string | undefined = undefined;
    let executedToolCalls: CopilotToolCall[] = [];
    let tokensIn = 0;
    let tokensOut = 0;
    let effectiveModelUsed: string = model;

    const hasCloudKey = Boolean(
      settings.openaiApiKey?.trim() ||
      settings.geminiApiKey?.trim() ||
      settings.anthropicApiKey?.trim()
    );
    let providerAttempted = false;
    let providerErrorSummary: string | null = null;

    // Prune messages (sliding window of last 10 messages)
    const recentMessages = messages.slice(-10);

    // Helper to format attachedElement with verbatim snippet & data
    const buildElementContextSnippet = (el: typeof attachedElement) => {
      if (!el) return '';
      const parts = [
        `[SELECTED ELEMENT ON SCREEN - THE USER IS ASKING ABOUT THIS]`,
        `Element: ${el.title} (Section: ${el.section}, ID: ${el.elementId})`,
      ];
      if (el.snippet && el.snippet.trim()) {
        parts.push(`Visible text:\n"""\n${el.snippet.trim().slice(0, 1500)}\n"""`);
      }
      if (el.data && Object.keys(el.data).length > 0) {
        parts.push(`Element data: ${JSON.stringify(el.data)}`);
      }
      parts.push(`[INSTRUCTION: The user is asking specifically about this element. Explain it clearly and directly.]`);
      return parts.join('\n') + '\n\n';
    };

    // ─── 1. PRIMARY: GEMINI (when explicitly selected or OpenAI key missing) ───
    if (settings.geminiApiKey && (model.includes('gemini') || !settings.openaiApiKey)) {
      providerAttempted = true;
      effectiveModelUsed = model.startsWith('gemini') ? model : 'gemini-3.1-flash-lite';
      const geminiModel = effectiveModelUsed;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${settings.geminiApiKey}`;

      // Convert sliding window to Gemini format
      const geminiContents = recentMessages.map((m, idx) => {
        const isLast = idx === recentMessages.length - 1;
        let text = m.content;
        if (isLast && attachedElement) {
          text = `${buildElementContextSnippet(attachedElement)}${text}`;
        }
        return {
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text }],
        };
      });

      try {
        const geminiRes = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: geminiContents,
            tools: toGeminiTools(isMobileUser ? ['switch_tab'] : []),
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 16384,
              ...(geminiModel.includes('3.8') || geminiModel.includes('gemini-4') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            },
          }),
        });

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const candidate = data.candidates?.[0];
          const parts = candidate?.content?.parts || [];

          for (const part of parts) {
            if (part.text) {
              replyText += part.text;
            }
            if (part.thought) {
              thinkingText = (thinkingText ? thinkingText + '\n' : '') + part.thought;
            }
            if (part.functionCall) {
              executedToolCalls.push({
                id: part.functionCall.id || `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                type: 'function',
                function: {
                  name: part.functionCall.name,
                  arguments: JSON.stringify(part.functionCall.args || {}),
                },
                status: 'completed',
              });
            }
          }

          // If Gemini executed a tool call but didn't provide text, make a follow-up call with functionResponse
          if (!replyText && executedToolCalls.length > 0 && candidate?.content) {
            try {
              const followUpRes = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: systemPrompt }] },
                  contents: [
                    ...geminiContents,
                    candidate.content,
                    {
                      role: 'user',
                      parts: executedToolCalls.map((tc) => ({
                        functionResponse: {
                          name: tc.function.name,
                          response: { result: `Tool ${tc.function.name} executed successfully in the UI.` },
                        },
                      })),
                    },
                  ],
                }),
              });
              if (followUpRes.ok) {
                const followData = await followUpRes.json();
                const followCandidate = followData.candidates?.[0];
                const followParts = followCandidate?.content?.parts || [];
                for (const p of followParts) {
                  if (p.text) replyText += p.text;
                  if (p.thought) thinkingText = (thinkingText ? thinkingText + '\n' : '') + p.thought;
                }
              }
            } catch (followErr) {
              console.warn('Gemini functionResponse follow-up error:', followErr);
            }
          }

          if (data.usageMetadata) {
            tokensIn = data.usageMetadata.promptTokenCount || tokensIn;
            tokensOut = ((data.usageMetadata.candidatesTokenCount || 0) + (data.usageMetadata.thoughtsTokenCount || 0)) || tokensOut;
          }
        } else {
          const errText = await geminiRes.text();
          providerErrorSummary = `Gemini HTTP ${geminiRes.status}`;
          console.warn('Gemini Copilot call failed:', errText);
        }
      } catch (err) {
        providerErrorSummary = 'Gemini connection error';
        console.error('Error in Gemini Copilot call:', err);
      }
    }

    // ─── 2. OPENAI (gpt-6-luna default) ───
    if (!replyText && settings.openaiApiKey && (!model.includes('gemini') || executedToolCalls.length === 0)) {
      providerAttempted = true;
      try {
        const openAiModel = model.includes('gemini') ? 'gpt-6-luna' : model;
        effectiveModelUsed = openAiModel;

        const formattedMessages = [
          { role: 'system', content: systemPrompt },
          ...recentMessages.map((m, idx) => {
            const isLast = idx === recentMessages.length - 1;
            let content = m.content;
            if (isLast && attachedElement) {
              content = `${buildElementContextSnippet(attachedElement)}${content}`;
            }
            return {
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: content || 'Continue.',
            };
          }),
        ];

        const openAiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${settings.openaiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: openAiModel,
            messages: formattedMessages,
            tools: isMobileUser ? COPILOT_TOOLS.filter((t) => t.function.name !== 'switch_tab') : COPILOT_TOOLS,
            tool_choice: 'auto',
            reasoning_effort: 'none',
            temperature: 0.3,
            max_completion_tokens: 4000, // 2026 parameter required for gpt-5.6 / gpt-5.4
          }),
        });

        if (openAiRes.ok) {
          const data = await openAiRes.json();
          const choice = data.choices?.[0];
          tokensIn = data.usage?.prompt_tokens || tokensIn;
          tokensOut = data.usage?.completion_tokens || tokensOut;

          if (choice?.message?.content) {
            replyText = choice.message.content;
          }

          if (Array.isArray(choice?.message?.tool_calls)) {
            for (const tc of choice.message.tool_calls) {
              executedToolCalls.push({
                id: tc.id || `tc_${Date.now()}`,
                type: 'function',
                function: {
                  name: tc.function?.name || '',
                  arguments: tc.function?.arguments || '{}',
                },
                status: 'completed',
              });
            }
          }
        } else {
          const errText = await openAiRes.text();
          providerErrorSummary = `OpenAI HTTP ${openAiRes.status}`;
          console.warn('OpenAI Copilot call returned error:', errText);
        }
      } catch (err) {
        providerErrorSummary = 'OpenAI connection error';
        console.error('Error in OpenAI Copilot call:', err);
      }
    }

    // ─── 2b. ANTHROPIC FALLBACK (if configured and no reply yet) ───
    if (!replyText && settings.anthropicApiKey?.trim()) {
      providerAttempted = true;
      try {
        const anthropicModel = settings.anthropicModel || 'claude-sonnet-4-20250514';
        effectiveModelUsed = anthropicModel;
        const anthropicMessages = recentMessages.map((m, idx) => {
          const isLast = idx === recentMessages.length - 1;
          let content = m.content;
          if (isLast && attachedElement) {
            content = `${buildElementContextSnippet(attachedElement)}${content}`;
          }
          return {
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: content || 'Continue.',
          };
        });

        const anthRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': settings.anthropicApiKey.trim(),
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: anthropicModel,
            max_tokens: 4000,
            system: systemPrompt,
            messages: anthropicMessages,
          }),
        });

        if (anthRes.ok) {
          const data = await anthRes.json();
          const textBlock = Array.isArray(data.content)
            ? data.content.find((b: any) => b.type === 'text')
            : null;
          if (textBlock?.text) {
            replyText = textBlock.text;
          }
          if (data.usage) {
            tokensIn = data.usage.input_tokens || 0;
            tokensOut = data.usage.output_tokens || 0;
          }
        } else {
          const errText = await anthRes.text();
          providerErrorSummary = `Anthropic HTTP ${anthRes.status}`;
          console.warn('Anthropic Copilot call failed:', errText);
        }
      } catch (err) {
        providerErrorSummary = 'Anthropic connection error';
        console.error('Error in Anthropic Copilot call:', err);
      }
    }

    // ─── 2c. LOCAL OLLAMA FALLBACK (when no cloud key produced a reply) ───
    if (!replyText && !hasCloudKey && settings.ollamaBaseUrl?.trim()) {
      const base = settings.ollamaBaseUrl.trim().replace(/\/+$/, '');
      const ollamaModel = settings.ollamaModel?.trim() || 'llama3.2';
      try {
        const ollamaRes = await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            messages: [
              { role: 'system', content: systemPrompt },
              ...recentMessages.map((m, idx) => {
                const isLast = idx === recentMessages.length - 1;
                let content = m.content;
                if (isLast && attachedElement) {
                  content = `${buildElementContextSnippet(attachedElement)}${content}`;
                }
                return {
                  role: m.role === 'assistant' ? 'assistant' : 'user',
                  content: content || 'Continue.',
                };
              }),
            ],
          }),
        });
        if (ollamaRes.ok) {
          const data = await ollamaRes.json();
          if (data?.message?.content) {
            replyText = data.message.content;
            effectiveModelUsed = `ollama:${ollamaModel}`;
            tokensIn = data.prompt_eval_count || 0;
            tokensOut = data.eval_count || 0;
          }
        }
      } catch {
        // Ollama not reachable locally — fall through to clear unconfigured message
      }
    }

    // ─── 3. IF TOOL WAS CALLED WITHOUT TEXT, GENERATE HELPFUL CONFIRMATION ───
    if (!replyText && executedToolCalls.length > 0) {
      const tc = executedToolCalls[0];
      const toolName = tc.function.name;
      if (toolName === 'switch_tab') {
        let tabName = 'overview';
        try {
          const args = JSON.parse(tc.function.arguments);
          tabName = args.tab || tabName;
        } catch {}
        replyText = `Switching to the **${tabName}** tab for a detailed view.`;
      } else if (toolName === 'open_optimizer') {
        replyText = `Opening the **1-Click GEO Content Optimizer** with your text and recommended improvements.`;
      } else if (toolName === 'open_ga4_modal') {
        replyText = `Opening the **Google Analytics 4** AI traffic tracking configurator.`;
      } else {
        replyText = `Action completed in the app (${toolName}).`;
      }
    }

    // ─── 4. NO KEY CONFIGURED OR PROVIDER FAILURE ───
    const isUnconfigured = !replyText && !providerAttempted;
    const isProviderError = !replyText && providerAttempted;

    if (isUnconfigured) {
      replyText =
        'No LLM API key is configured yet. Add an OpenAI, Anthropic, or Gemini key (or configure a local Ollama URL) in Settings to use GEO Copilot.';
      effectiveModelUsed = 'unconfigured';
    } else if (isProviderError) {
      replyText = `GEO Copilot could not reach the configured LLM provider${
        providerErrorSummary ? ` (${providerErrorSummary})` : ''
      }. Please verify your API key, model access, or local Ollama server in Settings and try again.`;
      effectiveModelUsed = 'error';
    }

    // ─── 5. RECORD REAL USD SPENDING TO DATASTORE (ONLY FOR REAL LLM CALLS) ───
    let costUsd = 0;
    let totalTokens = 0;
    if (!isUnconfigured && !isProviderError) {
      const spend = recordCopilotSpend({
        model: effectiveModelUsed,
        tokensIn,
        tokensOut,
        brandName,
        targetUrl,
      });
      costUsd = spend.costUsd;
      totalTokens = spend.totalTokens;

      void DataStore.recordApiCall({
        engine: 'copilot',
        model: effectiveModelUsed,
        status: 'success',
        promptText: `Copilot: ${(messages[messages.length - 1]?.content || 'chat').substring(0, 150)}`,
        targetDomain: targetUrl ? (() => { try { return new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`).hostname; } catch { return targetUrl; } })() : undefined,
        costUsd,
        tokensIn,
        tokensOut,
        userId: user?.id,
      });
    }

    const assistantMessage: CopilotMessage = {
      id: `msg_asst_${Date.now()}`,
      role: 'assistant',
      content: replyText,
      thinking: thinkingText,
      modelUsed: effectiveModelUsed,
      toolCalls: executedToolCalls.length > 0 ? executedToolCalls : undefined,
      timestamp: new Date().toISOString(),
      costUsd,
      tokensUsed: totalTokens,
    };

    return NextResponse.json({
      message: assistantMessage,
      toolCalls: executedToolCalls,
      spend: {
        costUsd,
        totalTokens,
        model: effectiveModelUsed,
      },
    });
  } catch (err: any) {
    console.error('Fatal error in copilot route:', err);
    return NextResponse.json(
      { error: 'Failed to run GEO Copilot.' },
      { status: 500 }
    );
  }
}
