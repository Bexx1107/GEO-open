import { SupportedEngine, GEOScoreResult, CompanyProfile, BrandProfilingResult } from '../types';

export type CopilotModel = 'gpt-6-luna' | 'gemini-3.1-flash-lite' | 'gemini-3.6-flash' | 'gemini-3.8-flash' | 'gemini-4-hydrogen' | 'gpt-5.6-luna' | 'gpt-5.6-sol' | 'claude-sonnet-5';

export interface CopilotElementContext {
  elementId: string;
  section: string;
  title: string;
  snippet?: string;
  data?: any;
  screenshotBase64?: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  thinking?: string;
  modelUsed?: string;
  elementContext?: CopilotElementContext;
  toolCalls?: CopilotToolCall[];
  toolCallId?: string;
  name?: string;
  timestamp: string;
  costUsd?: number;
  tokensUsed?: number;
}

export interface CopilotThread {
  id: string;
  title: string;
  messages: CopilotMessage[];
  createdAt: number;
  updatedAt: number;
  model: CopilotModel;
}

export interface CopilotToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
  status?: 'pending' | 'executing' | 'completed' | 'failed';
  result?: any;
}

export type ClientActionToolName =
  | 'switch_tab'
  | 'open_optimizer'
  | 'open_ga4_modal'
  | 'highlight_element'
  | 'filter_responses'
  | 'export_tasks';

export type ServerDataToolName =
  | 'search_audit_data'
  | 'get_fact_check_details'
  | 'explain_technical_pillar'
  | 'draft_client_pitch';

export interface ClientActionHandlerMap {
  switch_tab?: (tab: string) => void;
  open_optimizer?: (content?: string, keyword?: string, category?: string) => void;
  open_ga4_modal?: () => void;
  highlight_element?: (elementId: string) => void;
  filter_responses?: (engine?: string, query?: string, citedOnly?: boolean) => void;
  export_tasks?: (format: 'jira_csv' | 'markdown') => void;
}

export interface CopilotChatPayload {
  messages: CopilotMessage[];
  model?: CopilotModel;
  auditSnapshot?: {
    id?: string;
    companyId?: string;
    brandName: string;
    targetUrl: string;
    industry?: string;
    location?: string;
    seoKeywords?: string[];
    geoScore?: number;
    grade?: string;
    activeTab?: string;
    technicalScore?: number;
    shareOfModel?: number;
    factCheckAccuracy?: number;
    topCompetitors?: string[];
    competitorLeaderboard?: Array<{
      name: string;
      shareOfModel: number;
      bestPosition?: number | null;
      winRate?: number;
      podiumRate?: number;
      domain?: string;
    }>;
    topCitedSources?: Array<{
      domain: string;
      count: number;
      category: string;
      url?: string;
    }>;
    categoryScores?: Record<string, number>;
    topGaps?: Array<{
      category: string;
      currentScore: number;
      benchmarkScore: number;
      potentialImpact: string;
    }>;
    topActionPlan?: Array<{
      title: string;
      priority: string;
      action: string;
    }>;
    observationsSummary?: string;
    sampleObservations?: Array<{
      engine: string;
      prompt: string;
      cited: boolean;
      textSnippet?: string;
      competitors?: string[];
    }>;
    brandProfile?: BrandProfilingResult;
    isMobile?: boolean;
  };
  activeCompany?: CompanyProfile | null;
  attachedElement?: CopilotElementContext | null;
}
