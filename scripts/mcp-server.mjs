#!/usr/bin/env node
/**
 * GEO-open stdio MCP Server (zero dependencies).
 *
 * Exposes GEO-open's REST API over the Model Context Protocol (JSON-RPC 2.0,
 * newline-delimited over stdin/stdout). All diagnostic logs go to stderr ONLY.
 *
 * Environment variables:
 *   GEO_OPEN_URL         Base URL of the GEO-open instance (default: http://127.0.0.1:3000)
 *   GEO_OPEN_USER        Optional HTTP Basic Auth username (default: "admin" when password is set)
 *   GEO_OPEN_PASSWORD    Optional HTTP Basic Auth password (used when APP_PASSWORD is enabled)
 *   GEO_OPEN_TIMEOUT_MS  Default HTTP request timeout in ms (default: 60000)
 */

import http from 'node:http';
import https from 'node:https';
import readline from 'node:readline';

const SERVER_NAME = 'geo-open';
const SERVER_VERSION = '1.0.0';
const DEFAULT_PROTOCOL_VERSION = '2025-03-26';
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
]);

const BASE_URL = (process.env.GEO_OPEN_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const AUTH_PASSWORD = process.env.GEO_OPEN_PASSWORD || '';
const AUTH_USER = process.env.GEO_OPEN_USER || 'admin';
const DEFAULT_TIMEOUT_MS = Number(process.env.GEO_OPEN_TIMEOUT_MS) || 60_000;
const AUDIT_TIMEOUT_MS = Math.max(DEFAULT_TIMEOUT_MS, 300_000);

function logErr(...args) {
  process.stderr.write(`[geo-open-mcp] ${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`);
}

function sendJson(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function sendResult(id, result) {
  sendJson({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  sendJson({ jsonrpc: '2.0', id, error });
}

function textResult(payload, isError = false) {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
  const res = {
    content: [{ type: 'text', text }],
  };
  if (isError) res.isError = true;
  return res;
}

function buildHeaders(extra = {}) {
  const headers = {
    Accept: 'application/json',
    ...extra,
  };
  if (AUTH_PASSWORD) {
    const token = Buffer.from(`${AUTH_USER}:${AUTH_PASSWORD}`).toString('base64');
    headers.Authorization = `Basic ${token}`;
  }
  return headers;
}

async function apiRequest(method, path, { query, body, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const target = new URL(`${BASE_URL}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        target.searchParams.set(k, String(v));
      }
    }
  }

  const payload = body !== undefined ? JSON.stringify(body) : undefined;
  const headers = buildHeaders(
    payload !== undefined
      ? {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        }
      : {}
  );

  // Use node:http / node:https instead of fetch() because undici blocks
  // WHATWG "bad ports" such as 4190 (ManageSieve), which local previews may use.
  const transport = target.protocol === 'https:' ? https : http;

  let response;
  try {
    response = await new Promise((resolve, reject) => {
      const req = transport.request(
        target,
        { method, headers, timeout: timeoutMs },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            resolve({
              status: res.statusCode || 0,
              statusText: res.statusMessage || '',
              contentType: String(res.headers['content-type'] || ''),
              rawText: Buffer.concat(chunks).toString('utf8'),
            });
          });
          res.on('error', reject);
        }
      );
      req.on('timeout', () => {
        const err = new Error(`Request timed out after ${timeoutMs}ms`);
        err.name = 'AbortError';
        req.destroy(err);
      });
      req.on('error', reject);
      if (payload !== undefined) req.write(payload);
      req.end();
    });
  } catch (err) {
    const reason = err?.message || String(err);
    return {
      ok: false,
      error: `Failed to reach GEO-open at ${target.href}: ${reason}`,
    };
  }

  const { status, statusText, contentType, rawText } = response;
  let parsed = rawText;
  if (contentType.includes('application/json') || (rawText && (rawText.startsWith('{') || rawText.startsWith('[')))) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (status < 200 || status >= 300) {
    return {
      ok: false,
      status,
      error: {
        error: `HTTP ${status} ${statusText} from ${method} ${path}`,
        status,
        body: parsed,
      },
    };
  }

  return { ok: true, status, data: parsed };
}

function redactSecretValue(val) {
  if (typeof val !== 'string' || !val.trim()) return '';
  if (val.includes('••••')) return val;
  return '••••••••';
}

function sanitizeSettingsResponse(data) {
  if (!data || typeof data !== 'object') return data;
  const clone = structuredClone(data);
  const target = clone.settings && typeof clone.settings === 'object' ? clone.settings : clone;
  for (const key of Object.keys(target)) {
    if (/apikey$/i.test(key) && typeof target[key] === 'string') {
      target[key] = redactSecretValue(target[key]);
    }
  }
  return clone;
}

const TOOLS = [
  {
    name: 'geo_health',
    description: 'Check GEO-open server and database health (GET /api/health).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'geo_list_sites',
    description: 'List tracked companies/sites, or fetch a single site by id (GET /api/companies).',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Optional company ID to retrieve a single site.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'geo_add_site',
    description: 'Create or update a tracked company/site (POST /api/companies). Requires name and domain.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Optional existing company ID to update.' },
        name: { type: 'string', description: 'Company/brand name (required, max 80 chars).' },
        domain: { type: 'string', description: 'Domain name, e.g. example.com (required).' },
        targetUrl: { type: 'string', description: 'Full target URL (defaults to https://<domain>).' },
        industry: { type: 'string', description: 'Industry or vertical.' },
        location: { type: 'string', description: 'Primary location/city (default: Slovenija).' },
        marketCountry: { type: 'string', description: 'Target market country (default: Slovenija).' },
        locale: { type: 'string', enum: ['sl', 'en'], description: 'Locale code (default: sl).' },
        responseLanguage: { type: 'string', enum: ['sl', 'en'], description: 'Response language (default: sl).' },
        competitors: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of competitor brand names (up to 20).',
        },
        notes: { type: 'string', description: 'Optional notes (max 1000 chars).' },
      },
      required: ['name', 'domain'],
      additionalProperties: false,
    },
  },
  {
    name: 'geo_list_history',
    description: 'List past audits from GEO-open (GET /api/history), with optional client-side filtering.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Optional case-insensitive brand name substring filter.' },
        domain: { type: 'string', description: 'Optional case-insensitive targetUrl/domain substring filter.' },
        limit: { type: 'number', minimum: 1, maximum: 500, description: 'Maximum number of audits to return.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'geo_get_audit',
    description: 'Fetch a single audit report by ID (GET /api/audit/:id).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Audit ID (required).' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'geo_run_audit',
    description: 'Trigger a new GEO audit (POST /api/audit). Requires targetUrl and brandName.',
    inputSchema: {
      type: 'object',
      properties: {
        targetUrl: { type: 'string', description: 'Target website URL to audit (required).' },
        brandName: { type: 'string', description: 'Brand/company name to track (required).' },
        industry: { type: 'string', description: 'Industry vertical (default: general).' },
        location: { type: 'string', description: 'Target location (default: Ljubljana).' },
        locale: { type: 'string', enum: ['sl', 'en'], description: 'Locale code (default: sl).' },
        competitors: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of competitor names.',
        },
        engines: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['chatgpt', 'gemini', 'perplexity', 'copilot', 'claude', 'ollama'],
          },
          description: 'AI engines to query (default: chatgpt, gemini, perplexity, copilot).',
        },
        customPrompts: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional custom prompt strings (bypasses auto prompt generation).',
        },
        auditArchetype: {
          type: 'string',
          enum: ['raw_discovery', 'trust_reputation'],
          description: 'Audit archetype.',
        },
        useMock: {
          type: 'boolean',
          description: 'If true (admin/dev only), run technical-only $0 audit without querying live AI APIs.',
        },
        systemPrompt: {
          type: 'string',
          description: 'Optional system prompt override.',
        },
      },
      required: ['targetUrl', 'brandName'],
      additionalProperties: false,
    },
  },
  {
    name: 'geo_get_logs',
    description: 'Query aggregated API call logs, monitoring runs, and system audit logs (GET /api/logs).',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['all', 'api', 'monitoring', 'audit'],
          description: 'Log category filter (default: all).',
        },
        status: {
          type: 'string',
          enum: ['all', 'success', 'failed'],
          description: 'API call status filter (default: all).',
        },
        engine: {
          type: 'string',
          description: 'Filter API call logs by engine name (e.g. openai, gemini, perplexity, all).',
        },
        search: {
          type: 'string',
          description: 'Search text across domain, model, error message, prompt, or audit action.',
        },
        limit: {
          type: 'number',
          minimum: 1,
          maximum: 500,
          description: 'Maximum rows per log section (default: 100, max: 500).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'geo_get_spending',
    description: 'Query spending analytics and API cost stats (GET /api/spending).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'geo_get_settings',
    description: 'Read masked BYOK settings and configured model flags (GET /api/settings). Raw API keys are never exposed.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'geo_preview_prompts',
    description: 'Crawl a target URL and preview generated audit prompts (POST /api/prompts/preview).',
    inputSchema: {
      type: 'object',
      properties: {
        targetUrl: { type: 'string', description: 'Target website URL (required).' },
        brandName: { type: 'string', description: 'Brand name.' },
        location: { type: 'string', description: 'Target location.' },
        locale: { type: 'string', enum: ['sl', 'en'], description: 'Locale code.' },
        responseLanguage: { type: 'string', enum: ['sl', 'en'], description: 'Response language.' },
        seoKeywords: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional SEO keywords to expand into prompts instead of AI generation.',
        },
        archetypeType: {
          type: 'string',
          enum: ['raw_discovery', 'trust_reputation'],
          description: 'Prompt archetype (default: raw_discovery).',
        },
        generatorEngine: { type: 'string', description: 'Preferred generator engine (e.g. gemini, openai).' },
        generatorModel: { type: 'string', description: 'Preferred generator model.' },
        customCategories: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional custom product/service categories.',
        },
        promptCount: { type: 'number', description: 'Number of prompts to generate (default: 15).' },
      },
      required: ['targetUrl'],
      additionalProperties: false,
    },
  },
  {
    name: 'geo_suggest_competitors',
    description: 'Suggest direct competitors and infer industry for a domain (POST /api/competitors/suggest).',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'Domain or URL to analyze (required).' },
        brandName: { type: 'string', description: 'Optional brand name.' },
        industry: { type: 'string', description: 'Optional industry hint.' },
        location: { type: 'string', description: 'Target market/location (default: Slovenija).' },
      },
      required: ['domain'],
      additionalProperties: false,
    },
  },
];

async function handleToolCall(name, args = {}) {
  switch (name) {
    case 'geo_health': {
      const res = await apiRequest('GET', '/api/health');
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_list_sites': {
      const res = await apiRequest('GET', '/api/companies', {
        query: args.id ? { id: args.id } : undefined,
      });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_add_site': {
      if (!args.name || !args.domain) {
        return textResult('Missing required arguments: name and domain are required.', true);
      }
      const res = await apiRequest('POST', '/api/companies', { body: args });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_list_history': {
      const res = await apiRequest('GET', '/api/history');
      if (!res.ok) return textResult(res.error, true);

      let audits = Array.isArray(res.data?.audits) ? res.data.audits : [];
      if (args.brand) {
        const needle = String(args.brand).toLowerCase();
        audits = audits.filter((a) => String(a?.brandName || '').toLowerCase().includes(needle));
      }
      if (args.domain) {
        const needle = String(args.domain).toLowerCase();
        audits = audits.filter((a) => String(a?.targetUrl || a?.domain || '').toLowerCase().includes(needle));
      }
      if (typeof args.limit === 'number' && args.limit > 0) {
        audits = audits.slice(0, Math.floor(args.limit));
      }
      return textResult({ totalReturned: audits.length, audits });
    }

    case 'geo_get_audit': {
      if (!args.id) {
        return textResult('Missing required argument: id is required.', true);
      }
      const id = encodeURIComponent(String(args.id));
      const res = await apiRequest('GET', `/api/audit/${id}`);
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_run_audit': {
      if (!args.targetUrl || !args.brandName) {
        return textResult('Missing required arguments: targetUrl and brandName are required.', true);
      }
      const res = await apiRequest('POST', '/api/audit', {
        body: args,
        timeoutMs: AUDIT_TIMEOUT_MS,
      });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_get_logs': {
      const res = await apiRequest('GET', '/api/logs', {
        query: {
          type: args.type,
          status: args.status,
          engine: args.engine,
          search: args.search,
          limit: args.limit,
        },
      });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_get_spending': {
      const res = await apiRequest('GET', '/api/spending');
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_get_settings': {
      const res = await apiRequest('GET', '/api/settings');
      if (!res.ok) return textResult(res.error, true);
      return textResult(sanitizeSettingsResponse(res.data));
    }

    case 'geo_preview_prompts': {
      if (!args.targetUrl) {
        return textResult('Missing required argument: targetUrl is required.', true);
      }
      const res = await apiRequest('POST', '/api/prompts/preview', { body: args });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    case 'geo_suggest_competitors': {
      if (!args.domain) {
        return textResult('Missing required argument: domain is required.', true);
      }
      const res = await apiRequest('POST', '/api/competitors/suggest', { body: args });
      return res.ok ? textResult(res.data) : textResult(res.error, true);
    }

    default:
      return textResult(`Unknown tool: ${name}`, true);
  }
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    sendError(null, -32600, 'Invalid Request');
    return;
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;

  try {
    if (method === 'initialize') {
      const requestedVersion = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : DEFAULT_PROTOCOL_VERSION;
      sendResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
      });
      return;
    }

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return;
    }

    if (method === 'ping') {
      sendResult(id, {});
      return;
    }

    if (method === 'tools/list') {
      sendResult(id, { tools: TOOLS });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      if (!toolName || typeof toolName !== 'string') {
        sendError(id, -32602, 'Invalid params: tool name is required');
        return;
      }
      const result = await handleToolCall(toolName, toolArgs);
      sendResult(id, result);
      return;
    }

    if (!isNotification) {
      sendError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    logErr('Unhandled error handling message', method, err?.message || String(err));
    if (!isNotification) {
      sendError(id, -32603, 'Internal error', err?.message || String(err));
    }
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    logErr('Invalid JSON received:', err?.message || String(err));
    sendError(null, -32700, 'Parse error');
    return;
  }
  void handleMessage(parsed);
});

rl.on('close', () => {
  process.exit(0);
});

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
