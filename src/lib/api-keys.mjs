import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const KEY = /^ocs_[a-f0-9]{64}$/;
const ID = /^[a-zA-Z0-9_-]{1,48}$/;
export const hashKey = key => createHash('sha256').update(key).digest('hex');

export function createApiKey(id, limitPerMinute = 120) {
  if (!ID.test(id) || !Number.isInteger(limitPerMinute) || limitPerMinute < 1 || limitPerMinute > 600) throw new Error('Invalid key ID or limit (1–600)');
  const key = 'ocs_' + randomBytes(32).toString('hex');
  return { key, record: { id, sha256: hashKey(key), limitPerMinute } };
}

export function parseKeyConfig(raw = '[]') {
  if (typeof raw !== 'string' || raw.length > 30000) throw new Error('Invalid API key configuration');
  const entries = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.length > 100) throw new Error('Invalid API key configuration');
  const ids = new Set(), hashes = new Set();
  for (const e of entries) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !ID.test(e.id) || typeof e.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(e.sha256) || !Number.isInteger(e.limitPerMinute) || e.limitPerMinute < 1 || e.limitPerMinute > 600 || ids.has(e.id) || hashes.has(e.sha256)) throw new Error('Invalid or duplicate API key record');
    ids.add(e.id); hashes.add(e.sha256);
  }
  return entries.map(({id, sha256, limitPerMinute}) => ({id, sha256, limitPerMinute}));
}

export function authenticateApi(authorization, entries) {
  if (authorization === null) return { kind: 'public' };
  const match = /^Bearer (\S+)$/i.exec(authorization);
  if (!match || !KEY.test(match[1])) return { kind: 'invalid' };
  const candidate = Buffer.from(hashKey(match[1]), 'hex');
  let found;
  for (const entry of entries) {
    if (timingSafeEqual(candidate, Buffer.from(entry.sha256, 'hex'))) found = entry;
  }
  return found ? { kind: 'key', id: found.id, limitPerMinute: found.limitPerMinute } : { kind: 'invalid' };
}
