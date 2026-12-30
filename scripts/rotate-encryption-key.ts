/**
 * One-off: re-encrypt stored provider API keys from the dev fallback key to a real ENCRYPTION_KEY.
 * Usage: npx tsx --env-file=.env scripts/rotate-encryption-key.ts   (with ENCRYPTION_KEY already set in .env)
 */
import { DataStore } from '../src/lib/db/store';
import { getPool } from '../src/lib/db/pool';

async function main() {
  const newKey = process.env.ENCRYPTION_KEY;
  if (!newKey) throw new Error('Set ENCRYPTION_KEY in .env first.');
  delete process.env.ENCRYPTION_KEY; // read with the old (dev fallback) key
  const settings = await DataStore.getSettings();
  process.env.ENCRYPTION_KEY = newKey; // write with the new key
  await DataStore.saveSettings(settings);
  const check = await DataStore.getSettings();
  console.log('Re-encrypted. Keys readable with new key:', {
    openai: !!check.openaiApiKey,
    anthropic: !!check.anthropicApiKey,
    gemini: !!check.geminiApiKey,
    perplexity: !!check.perplexityApiKey,
  });
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => getPool().end());
