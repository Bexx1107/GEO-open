# GEO-open MCP Server

`scripts/mcp-server.mjs` is a **zero-dependency** Node.js stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server for GEO-open. It wraps GEO-open's REST API over newline-delimited JSON-RPC 2.0 (`2025-03-26`, with fallback support for `2025-06-18` and `2024-11-05`).

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `GEO_OPEN_URL` | `http://127.0.0.1:3000` | Base URL of your GEO-open instance (for local preview use `http://100.67.219.46:4190`). |
| `GEO_OPEN_USER` | `admin` | Optional HTTP Basic Auth username when `APP_PASSWORD` is enabled. |
| `GEO_OPEN_PASSWORD` | _(empty)_ | Optional HTTP Basic Auth password when `APP_PASSWORD` is enabled. |
| `GEO_OPEN_TIMEOUT_MS` | `60000` | Default HTTP request timeout in milliseconds (`geo_run_audit` uses at least `300000`). |

## Client Setup

### Claude Code

Add to your project's `.mcp.json` or `~/.claude.json`:

```json
{
  "mcpServers": {
    "geo-open": {
      "command": "node",
      "args": ["/absolute/path/to/GEO-open/scripts/mcp-server.mjs"],
      "env": {
        "GEO_OPEN_URL": "http://127.0.0.1:3000"
      }
    }
  }
}
```

### Antigravity

Add under `mcpServers` in your Antigravity MCP config (`~/.gemini/antigravity/mcp_config.json`):

```json
{
  "mcpServers": {
    "geo-open": {
      "command": "node",
      "args": ["/absolute/path/to/GEO-open/scripts/mcp-server.mjs"],
      "env": {
        "GEO_OPEN_URL": "http://100.67.219.46:4190"
      }
    }
  }
}
```

### Cursor

Add to `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "geo-open": {
      "command": "node",
      "args": ["/absolute/path/to/GEO-open/scripts/mcp-server.mjs"],
      "env": {
        "GEO_OPEN_URL": "http://127.0.0.1:3000"
      }
    }
  }
}
```

### Generic MCP Clients

Any stdio MCP client can run:

```bash
GEO_OPEN_URL=http://100.67.219.46:4190 node /absolute/path/to/GEO-open/scripts/mcp-server.mjs
```

If `APP_PASSWORD` is enabled on your GEO-open instance, pass `GEO_OPEN_USER` and `GEO_OPEN_PASSWORD` in `env`.

## Available Tools

| Tool | Endpoint | Required Params | Optional Params |
| --- | --- | --- | --- |
| `geo_health` | `GET /api/health` | — | — |
| `geo_list_sites` | `GET /api/companies` | — | `id` |
| `geo_add_site` | `POST /api/companies` | `name`, `domain` | `id`, `targetUrl`, `industry`, `location`, `marketCountry`, `locale`, `responseLanguage`, `competitors`, `notes` |
| `geo_list_history` | `GET /api/history` | — | `brand`, `domain`, `limit` (filtered client-side) |
| `geo_get_audit` | `GET /api/audit/:id` | `id` | — |
| `geo_run_audit` | `POST /api/audit` | `targetUrl`, `brandName` | `industry`, `location`, `locale`, `competitors`, `engines`, `customPrompts`, `auditArchetype`, `useMock`, `systemPrompt` |
| `geo_get_logs` | `GET /api/logs` | — | `type`, `status`, `engine`, `search`, `limit` |
| `geo_get_spending` | `GET /api/spending` | — | — |
| `geo_get_settings` | `GET /api/settings` | — | — |
| `geo_preview_prompts` | `POST /api/prompts/preview` | `targetUrl` | `brandName`, `location`, `locale`, `responseLanguage`, `seoKeywords`, `archetypeType`, `generatorEngine`, `generatorModel`, `customCategories`, `promptCount` |
| `geo_suggest_competitors` | `POST /api/competitors/suggest` | `domain` | `brandName`, `industry`, `location` |

## Testing

Run the included stdio smoke test against your running instance:

```bash
GEO_OPEN_URL=http://100.67.219.46:4190 node scripts/test-mcp.mjs
```

The test verifies `initialize`, `notifications/initialized`, `ping`, `tools/list`, live `geo_health`, `geo_list_sites`, `geo_get_settings` (checking API key masking), and unknown-tool error handling.

## Notes

- **Stdout hygiene:** All diagnostic messages are written to `stderr`; `stdout` carries strictly JSON-RPC 2.0 messages.
- **Secret safety:** `geo_get_settings` returns masked BYOK values only and never exposes raw API keys.
- **Error format:** HTTP errors, unreachable hosts, and invalid tool arguments return standard MCP error results (`isError: true`).
