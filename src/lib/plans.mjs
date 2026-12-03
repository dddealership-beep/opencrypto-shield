import {randomBytes, createHash} from 'node:crypto';
import {redisCommand} from './admin-store.mjs';
export const PLANS=Object.freeze({
 FREE:Object.freeze({name:'Free',priceUsd:0,perMinute:30,perDay:300}),
 PRO:Object.freeze({name:'Pro',priceUsd:49,perMinute:120,perDay:3000}),
 ENTERPRISE:Object.freeze({name:'Enterprise',priceUsd:149,perMinute:600,perDay:10000})
});
export const isPlan=p=>typeof p==='string'&&Object.hasOwn(PLANS,p);
const idPattern=/^[a-f0-9]{32}$/;
const keyPattern=/^Bearer (ocsp_([a-f0-9]{32})_[a-f0-9]{64})$/i;
const digest=s=>createHash('sha256').update(s).digest('hex');
const keyFor=(c,s)=>c.namespace+':plans:'+s;
function checkId(id){if(typeof id!=='string'||!idPattern.test(id))throw Error('Invalid account ID');}
export function isAccountAuthorization(header){return typeof header==='string'&&/^Bearer ocsp_/i.test(header);}
export async function accountPlan(config,id,command=redisCommand){
 checkId(id);const billing=await command(config,['HGET',config.namespace+':billing:entitlements',id]);
 if(billing!==null){const b=JSON.parse(billing);if(!isPlan(b.plan)||!Number.isSafeInteger(b.expires))throw Error('Invalid billing record');return b.expires>Math.floor(Date.now()/1000)?b.plan:'FREE';}
 const p=await command(config,['HGET',keyFor(config,'assignments'),id]);
 if(p===null)return 'FREE';if(!isPlan(p))throw Error('Invalid stored plan');return p;
}
export async function setAccountPlan(config,id,email,plan,command=redisCommand){
 checkId(id);if(!isPlan(plan))throw Error('Invalid plan');
 const raw=await command(config,['HGET',config.namespace+':accounts:users',digest(email)]);
 if(typeof raw!=='string'||JSON.parse(raw).id!==id)return false;
 await command(config,['HSET',keyFor(config,'assignments'),id,plan]);return true;
}
export async function accountEntitlements(config,id,command=redisCommand){
 const plan=await accountPlan(config,id,command);
 const hash=await command(config,['HGET',keyFor(config,'keys'),id]);
 return {plan,limits:PLANS[plan],hasKey:typeof hash==='string',billingActive:false};
}
// Rotating replaces the old hash atomically. No plaintext secret is stored.
export async function rotateAccountKey(config,id,command=redisCommand){
 checkId(id);const key='ocsp_'+id+'_'+randomBytes(32).toString('hex');
 await command(config,['HSET',keyFor(config,'keys'),id,digest(key)]);return key;
}
export async function revokeAccountKey(config,id,command=redisCommand){
 checkId(id);return (await command(config,['HDEL',keyFor(config,'keys'),id]))===1;
}
// One Redis operation validates the current key and plan and consumes both quotas.
// Time windows come from the server clock, not the client; counters expire.
const ADMIT=`
local stored=redis.call('HGET',KEYS[1],ARGV[1]);
if not stored or stored~=ARGV[2] then return {'invalid'} end
local plan=redis.call('HGET',KEYS[2],ARGV[1]) or 'FREE';
local bill=redis.call('HGET',KEYS[5],ARGV[1]); if bill then local b=cjson.decode(bill); plan='FREE'; if tonumber(b.expires)>tonumber(ARGV[5]) then plan=b.plan end end
local limits={${Object.entries(PLANS).map(([name,p])=>`${name}={${p.perMinute},${p.perDay}}`).join(',')}};
local lim=limits[plan]; if not lim then return {'unavailable'} end
local minute=tonumber(redis.call('GET',KEYS[3]) or '0');
local day=tonumber(redis.call('GET',KEYS[4]) or '0');
if minute>=lim[1] or day>=lim[2] then
 local retry=tonumber(ARGV[3]); if day>=lim[2] then retry=tonumber(ARGV[4]) end;
 return {'limited',plan,lim[1],math.max(0,lim[1]-minute),math.max(0,lim[2]-day),retry}
end
minute=redis.call('INCR',KEYS[3]); if minute==1 then redis.call('EXPIRE',KEYS[3],120) end
 day=redis.call('INCR',KEYS[4]); if day==1 then redis.call('EXPIRE',KEYS[4],172800) end
return {'admitted',plan,lim[1],lim[1]-minute,lim[2]-day,0}
`;
export async function admitAccountKey(config,header,command=redisCommand,now=Date.now()){
 const match=keyPattern.exec(header??'');if(!match||!idPattern.test(match[2])||!/^ocsp_[a-f0-9_]+$/.test(match[1]))return {kind:'invalid'};
 const id=match[2],seconds=Math.floor(now/1000);
 const result=await command(config,['EVAL',ADMIT,5,keyFor(config,'keys'),keyFor(config,'assignments'),keyFor(config,`minute:${id}:${Math.floor(seconds/60)}`),keyFor(config,`day:${id}:${Math.floor(seconds/86400)}`),config.namespace+':billing:entitlements',id,digest(match[1]),60-seconds%60,86400-seconds%86400,seconds]);
 if(Array.isArray(result)&&result[0]==='invalid')return {kind:'invalid'};
 if(!Array.isArray(result)||result.length!==6||!['admitted','limited'].includes(result[0])||!isPlan(result[1])||result.slice(2).some(n=>typeof n!=='number'||!Number.isSafeInteger(n)||n<0))throw Error('Quota service unavailable');
 const [kind,plan,limit,remaining,dayRemaining,retryAfter]=result;
 return {kind,id,plan,limit,remaining,dayRemaining,retryAfter};
}
