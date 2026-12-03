import { createApiKey, parseKeyConfig } from '../src/lib/api-keys.mjs';
try {
  const [, , id, limit = '120'] = process.argv;
  if (!id) throw new Error('Usage: node scripts/create-api-key.mjs <id> [requests-per-minute]');
  const existing = parseKeyConfig(process.env.OCS_API_KEYS_JSON);
  if (existing.some(record => record.id === id)) throw new Error('ID already exists; choose a different ID');
  const { key, record } = createApiKey(id, Number(limit));
  const next = [...existing, record];
  parseKeyConfig(JSON.stringify(next));
  console.log('PRIVATE API KEY (give only to its intended developer):\n' + key);
  console.log('\nOCS_API_KEYS_JSON (server environment; merge with existing records if not loaded locally):\n' + JSON.stringify(next));
  console.log('\nDo not commit either value. The private key is not recoverable from the hash.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
