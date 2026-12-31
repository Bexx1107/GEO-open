#!/usr/bin/env node
/**
 * Smoke test for scripts/mcp-server.mjs over stdio JSON-RPC 2.0.
 *
 * Usage:
 *   GEO_OPEN_URL=http://100.67.219.46:4190 node scripts/test-mcp.mjs
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, 'mcp-server.mjs');
const geoUrl = process.env.GEO_OPEN_URL || 'http://100.67.219.46:4190';

const EXPECTED_TOOLS = [
  'geo_health',
  'geo_list_sites',
  'geo_add_site',
  'geo_list_history',
  'geo_get_audit',
  'geo_run_audit',
  'geo_get_logs',
  'geo_get_spending',
  'geo_get_settings',
  'geo_preview_prompts',
  'geo_suggest_competitors',
];

class McpTestClient {
  constructor(child) {
    this.child = child;
    this.nextId = 1;
    this.pending = new Map();
    this.stderrLines = [];

    const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const msg = JSON.parse(trimmed);
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`JSON-RPC error ${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      }
    });

    const errRl = readline.createInterface({ input: child.stderr, crlfDelay: Infinity });
    errRl.on('line', (line) => this.stderrLines.push(line));
  }

  request(method, params) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timed out waiting for response to ${method} (id=${id})`));
      }, 20_000);
      this.pending.set(id, {
        resolve: (val) => { clearTimeout(timer); resolve(val); },
        reject: (err) => { clearTimeout(timer); reject(err); },
      });
      this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  notify(method, params) {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  close() {
    this.child.stdin.end();
    this.child.kill('SIGTERM');
  }
}

function parseToolJson(result) {
  assert.ok(Array.isArray(result.content) && result.content.length > 0, 'Expected non-empty content array');
  const text = result.content[0].text;
  return JSON.parse(text);
}

async function main() {
  console.log(`Testing MCP server against GEO_OPEN_URL=${geoUrl}`);

  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, GEO_OPEN_URL: geoUrl },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const client = new McpTestClient(child);

  try {
    // 1. initialize
    const init = await client.request('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'geo-open-mcp-test', version: '1.0.0' },
    });
    assert.equal(init.protocolVersion, '2025-03-26');
    assert.equal(init.serverInfo?.name, 'geo-open');
    console.log(`PASS initialize (protocol=${init.protocolVersion}, server=${init.serverInfo.name}@${init.serverInfo.version})`);

    // 2. notifications/initialized
    client.notify('notifications/initialized', {});

    // 3. ping
    const pingRes = await client.request('ping', {});
    assert.deepEqual(pingRes, {});
    console.log('PASS ping');

    // 4. tools/list
    const listRes = await client.request('tools/list', {});
    assert.ok(Array.isArray(listRes.tools), 'tools/list must return tools array');
    const toolNames = listRes.tools.map((t) => t.name);
    for (const expected of EXPECTED_TOOLS) {
      assert.ok(toolNames.includes(expected), `Missing expected tool: ${expected}`);
    }
    console.log(`PASS tools/list (${toolNames.length} tools: ${toolNames.join(', ')})`);

    // 5. geo_health
    const healthRes = await client.request('tools/call', { name: 'geo_health', arguments: {} });
    assert.ok(!healthRes.isError, `geo_health returned error: ${JSON.stringify(healthRes)}`);
    const health = parseToolJson(healthRes);
    assert.ok(health.status === 'ok' || health.status === 'healthy', `Unexpected health status: ${health.status}`);
    console.log(`PASS geo_health (status=${health.status})`);

    // 6. geo_list_sites
    const sitesRes = await client.request('tools/call', { name: 'geo_list_sites', arguments: {} });
    assert.ok(!sitesRes.isError, `geo_list_sites returned error: ${JSON.stringify(sitesRes)}`);
    const sitesData = parseToolJson(sitesRes);
    assert.ok(Array.isArray(sitesData.companies), 'geo_list_sites must return companies array');
    console.log(`PASS geo_list_sites (${sitesData.companies.length} companies)`);

    // 7. geo_get_settings (verify masked keys)
    const settingsRes = await client.request('tools/call', { name: 'geo_get_settings', arguments: {} });
    assert.ok(!settingsRes.isError, `geo_get_settings returned error: ${JSON.stringify(settingsRes)}`);
    const settingsData = parseToolJson(settingsRes);
    const settingsObj = settingsData.settings || settingsData;
    for (const [key, value] of Object.entries(settingsObj)) {
      if (/apikey$/i.test(key) && typeof value === 'string' && value.length > 0) {
        assert.ok(value.includes('••••'), `Key ${key} appears unmasked!`);
      }
    }
    console.log('PASS geo_get_settings (all API keys masked)');

    // 8. Unknown tool returns isError: true
    const unknownRes = await client.request('tools/call', { name: 'geo_does_not_exist', arguments: {} });
    assert.equal(unknownRes.isError, true, 'Unknown tool must set isError: true');
    console.log('PASS unknown tool error handling (isError=true)');

    console.log('All MCP smoke tests passed.');
  } finally {
    client.close();
  }
}

main().catch((err) => {
  console.error(`FAIL: ${err?.message || err}`);
  process.exit(1);
});
