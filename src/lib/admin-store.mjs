import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createApiKey, parseKeyConfig } from './api-keys.mjs';

const ADMIN = /^ocsa_[a-f0-9]{64}$/;
const ID = /^managed-[a-zA-Z0-9_-]{1,40}$/;
export const makeAdminSecret = () => 'ocsa_' + randomBytes(32).toString('hex');
export const digest = value => createHash('sha256').update(value).digest('hex');
export function adminAuthorized(header, hash) {
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) return false;
  const match = /^Bearer (\S+)$/i.exec(header ?? '');
  return !!match && ADMIN.test(match[1]) && timingSafeEqual(Buffer.from(digest(match[1]), 'hex'), Buffer.from(hash, 'hex'));
}
export function redisConfig(env = process.env) {
  const url = env.OCS_REDIS_REST_URL, token = env.OCS_REDIS_REST_TOKEN;
  if (!url && !token) return null;
  if (!url || !token) throw new Error('Incomplete Redis configuration');
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new Error('Invalid Redis URL');
  const namespace = env.OCS_REDIS_NAMESPACE || 'ocs:alpha';
  if (!/^[a-zA-Z0-9:_-]{1,60}$/.test(namespace)) throw new Error('Invalid Redis namespace');
  return { url: u.origin, token, namespace };
}
export async function redisCommand(config, args, fetcher = fetch) {
  const response = await fetcher(config.url, { method: 'POST', headers: { Authorization: 'Bearer ' + config.token, 'Content-Type': 'application/json' }, body: JSON.stringify(args), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error('Redis unavailable');
  const body = await response.json();
  if (!body || body.error || !Object.hasOwn(body, 'result')) throw new Error('Redis command failed');
  return body.result;
}
function entries(raw) {
  // Upstash HGETALL normally returns a flat array; support object responses too.
  if (raw && !Array.isArray(raw) && typeof raw === 'object') return Object.entries(raw);
  if (!Array.isArray(raw) || raw.length % 2 !== 0) throw new Error('Invalid Redis hash');
  const pairs = [];
  for (let i=0; i<raw.length; i+=2) pairs.push([raw[i], raw[i+1]]);
  return pairs;
}
export async function managedKeys(config, command = redisCommand) {
  if (!config) return [];
  const raw = await command(config, ['HGETALL', config.namespace + ':keys']);
  const records = entries(raw).map(([id, value]) => {
    const record = JSON.parse(value);
    if (!ID.test(id) || record.id !== id) throw new Error('Invalid managed key');
    return record;
  });
  return parseKeyConfig(JSON.stringify(records));
}
export function combineKeys(environmentKeys, storedKeys) {
  // A conflict fails closed instead of silently overriding an existing identity.
  return parseKeyConfig(JSON.stringify([...environmentKeys, ...storedKeys]));
}
const CREATE = "if redis.call('HEXISTS',KEYS[1],ARGV[1])==1 then return 0 end if redis.call('HLEN',KEYS[1])>=tonumber(ARGV[3]) then return -1 end redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]); return 1";
export async function issueManagedKey(config, id, limit, environmentKeys, command = redisCommand) {
  if (!ID.test(id) || environmentKeys.some(k => k.id === id)) throw new Error('Invalid or reserved key ID');
  const {key, record} = createApiKey(id, limit);
  const result = await command(config, ['EVAL', CREATE, '1', config.namespace + ':keys', id, JSON.stringify(record), String(Math.max(0, 100-environmentKeys.length))]);
  if (result !== 1) throw new Error('Key ID exists or registry is full');
  return { key, id, limitPerMinute: limit };
}
export async function revokeManagedKey(config, id, command = redisCommand) {
  if (!ID.test(id)) throw new Error('Invalid managed key ID');
  return (await command(config, ['HDEL', config.namespace + ':keys', id])) === 1;
}
export const ENDPOINTS = ['/api/health','/api/scan','/api/simulate','/api/approvals','/api/execute-check','/api/drainer','/api/wallet-discovery','/api/signature','/api/historical','/api/asset-simulation'];
const DECISIONS = ['admitted','rate_limited','unauthorized','invalid_size','unavailable'];
const COUNT = "for i=1,#ARGV do redis.call('HINCRBY',KEYS[1],ARGV[i],1) end redis.call('EXPIRE',KEYS[1],3024000); return 1";
export async function recordAdmission(config, path, decision, identity, command = redisCommand, now = new Date()) {
  if (!config || !ENDPOINTS.includes(path) || !DECISIONS.includes(decision)) return;
  const fields = ['total', 'decision:'+decision, 'endpoint:'+path];
  if (identity === 'public' || /^developer:[a-zA-Z0-9_-]{1,48}$/.test(identity)) fields.push('client:'+identity, 'client:'+identity+':'+decision);
  await command(config, ['EVAL',COUNT,'1',config.namespace+':usage:'+now.toISOString().slice(0,10), ...fields]);
}
export async function getUsage(config, command = redisCommand, now = new Date()) {
  const dates = Array.from({length:7}, (_,i) => new Date(now.getTime()-(6-i)*86400000).toISOString().slice(0,10));
  const keys = dates.map(d => config.namespace+':usage:'+d);
  const result = await command(config, ['EVAL', "local r={} for i=1,#KEYS do r[i]=redis.call('HGETALL',KEYS[i]) end return r", '7', ...keys]);
  if (!Array.isArray(result) || result.length !== dates.length) throw new Error('Invalid usage data');
  return dates.map((date,i)=> ({date, counters:Object.fromEntries(entries(result[i]).map(([k,v])=> { const n=Number(v); if (!Number.isSafeInteger(n)||n<0) throw new Error('Invalid counter'); return [k,n]; }))}));
}
