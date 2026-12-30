import { PRICING_CATALOG } from '../engine/pricing';
import { DataStore } from '../db/store';
import { CopilotToolCall, CopilotModel } from './types';

/**
 * OpenAI / Gemini compatible tool definitions
 */
export const COPILOT_TOOLS = [
  // ─── CLIENT-SIDE UI ACTION TOOLS ───
  {
    type: 'function',
    function: {
      name: 'switch_tab',
      description: 'Navigates the user to a specific tab in the GEO audit dashboard so they see the relevant view.',
      parameters: {
        type: 'object',
        properties: {
          tab: {
            type: 'string',
            enum: ['overview', 'technical', 'competitors', 'profiling', 'table', 'responses', 'actions'],
            description: 'The tab key to switch to: overview (Pregled), technical (Lighthouse za GEO), competitors (Konkurenca & Viri), profiling (Profil Znamke & Narativ), table (Diagnostična matrika), responses (Odgovori AI modelov), actions (Priporočeni ukrepi).',
          },
          reason: {
            type: 'string',
            description: 'Brief user-facing explanation of why this tab was opened.',
          },
        },
        required: ['tab'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_optimizer',
      description: 'Opens the 1-Click GEO Content Optimizer modal with prefilled text and keyword according to GEO 2.0 (Aggarwal + 2026 Agentic RAG standards).',
      parameters: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'The raw web page text or recommendation content to optimize.',
          },
          targetKeyword: {
            type: 'string',
            description: 'The target search query or keyword (e.g., "sedežne garniture").',
          },
          category: {
            type: 'string',
            description: 'The service category or brand domain topic.',
          },
        },
        required: ['content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'highlight_element',
      description: 'Smoothly scrolls to and visually highlights a specific card or section on the page for 3 seconds.',
      parameters: {
        type: 'object',
        properties: {
          elementId: {
            type: 'string',
            description: 'The ID or selector of the element to highlight (e.g., "score-hero", "technical-waf", "fact-check-card", "competitor-leaderboard", "action-plan").',
          },
          message: {
            type: 'string',
            description: 'Short highlight annotation.',
          },
        },
        required: ['elementId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_ga4_modal',
      description: 'Opens the Google Analytics 4 AI Search Referral tracking modal with verified regex filter and UTM generator.',
      parameters: {
        type: 'object',
        properties: {
          focus: {
            type: 'string',
            description: 'Optional focus: "regex" or "utm".',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'filter_responses',
      description: 'Filters the AI model responses list in the Odgovori AI modelov tab.',
      parameters: {
        type: 'object',
        properties: {
          engine: {
            type: 'string',
            enum: ['all', 'chatgpt', 'perplexity', 'gemini', 'claude'],
            description: 'Filter by specific engine.',
          },
          query: {
            type: 'string',
            description: 'Filter search string (e.g., "dostava", "Big Bang").',
          },
          citedOnly: {
            type: 'boolean',
            description: 'Whether to show only queries where the brand was cited or not cited.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'export_tasks',
      description: 'Triggers developer export of the action plan in Jira CSV or GitHub/Linear Markdown format.',
      parameters: {
        type: 'object',
        properties: {
          format: {
            type: 'string',
            enum: ['jira_csv', 'markdown'],
            description: 'Export format: "jira_csv" or "markdown".',
          },
        },
        required: ['format'],
      },
    },
  },

  // ─── SERVER-SIDE ENGINE ANALYSIS TOOLS ───
  {
    type: 'function',
    function: {
      name: 'explain_technical_pillar',
      description: 'Retrieves in-depth technical diagnostic information and code fixes for one of the 4 GEO Lighthouse pillars.',
      parameters: {
        type: 'object',
        properties: {
          pillar: {
            type: 'string',
            enum: ['waf_bots', 'crawl_indexability', 'schema_org', 'rag_clean'],
            description: 'The technical pillar to explain.',
          },
        },
        required: ['pillar'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'draft_client_pitch',
      description: 'Generates an executive agency e-mail or pitch outline summarizing this audit findings for client leadership.',
      parameters: {
        type: 'object',
        properties: {
          tone: {
            type: 'string',
            enum: ['executive', 'technical', 'urgent'],
            description: 'Tone of the pitch email.',
          },
          targetAudience: {
            type: 'string',
            description: 'Recipient title (e.g., "Direktor marketinga", "CEO").',
          },
        },
        required: ['tone'],
      },
    },
  },
];

/**
 * Calculate cost and record spending in DataStore
 */
export function recordCopilotSpend(params: {
  model: CopilotModel | string;
  tokensIn: number;
  tokensOut: number;
  brandName?: string;
  targetUrl?: string;
}): { costUsd: number; totalTokens: number; promise?: Promise<any> } {
  const { model, tokensIn, tokensOut, brandName = 'GEO Copilot', targetUrl = '' } = params;
  
  const pricing = PRICING_CATALOG[model] || PRICING_CATALOG['gpt-6-luna'] || {
    inputPerMillion: 0.10,
    outputPerMillion: 0.50,
  };

  const costIn = (tokensIn / 1_000_000) * pricing.inputPerMillion;
  const costOut = (tokensOut / 1_000_000) * pricing.outputPerMillion;
  const costUsd = Math.max(0.00001, Math.round((costIn + costOut) * 100000) / 100000);
  const totalTokens = tokensIn + tokensOut;

  // Persist to DataStore
  let promise: Promise<any> | undefined;
  try {
    promise = DataStore.recordSpend({
      id: `sp_copilot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      auditId: 'copilot_session',
      timestamp: new Date().toISOString(),
      brandName,
      targetUrl,
      isSimulation: false,
      totalCostUsd: costUsd,
      totalTokensIn: tokensIn,
      totalTokensOut: tokensOut,
      breakdown: [
        {
          engine: model.includes('gemini') ? 'gemini' : 'chatgpt',
          model,
          queriesCount: 1,
          tokensIn,
          tokensOut,
          costUsd,
        },
      ],
    });
  } catch (err) {
    console.error('Failed to log Copilot spend:', err);
  }

  return { costUsd, totalTokens, promise };
}

/**
 * Transforms standard COPILOT_TOOLS schemas to Google Gemini Function Declarations format
 */
export function toGeminiTools(excludeToolNames: string[] = []) {
  const tools = COPILOT_TOOLS.filter((t) => !excludeToolNames.includes(t.function.name));
  return [
    {
      functionDeclarations: tools.map((t) => ({
        name: t.function.name,
        description: t.function.description,
        parameters: {
          type: 'OBJECT',
          properties: Object.fromEntries(
            Object.entries(t.function.parameters.properties || {}).map(([key, prop]: [string, any]) => [
              key,
              {
                type: prop.type === 'string' ? 'STRING' : prop.type === 'object' ? 'OBJECT' : 'STRING',
                description: prop.description,
                ...(prop.enum ? { enum: prop.enum } : {}),
              },
            ])
          ),
          ...(t.function.parameters.required ? { required: t.function.parameters.required } : {}),
        },
      })),
    },
  ];
}
