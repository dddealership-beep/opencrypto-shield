import {randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {redisCommand} from './admin-store.mjs';
const scrypt=promisify(scryptCallback);
export const SESSION_SECONDS=43200;
const hash=s=>createHash('sha256').update(s).digest('hex');
export function normalizeEmail(value){
  if(typeof value!=='string') throw new Error('Invalid email');
  const email=value.trim().toLowerCase();
  if(email.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/.test(email)||email.includes('..')) throw new Error('Invalid email');
  return email;
}
function validPassword(password){return typeof password==='string' && password.length>=10 && Buffer.byteLength(password,'utf8')<=256;}
export async function hashPassword(password){
  if(!validPassword(password)) throw new Error('Password must be at least 10 characters and at most 256 bytes');
  const salt=randomBytes(16).toString('hex');
  const result=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
  return `${salt}:${result.toString('hex')}`;
}
export async function verifyPassword(password,encoded){
  if(!validPassword(password)) return false;
  if(typeof encoded!=='string'||!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded)) return false;
  const [salt,expected]=encoded.split(':');
  const result=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
  return timingSafeEqual(result,Buffer.from(expected,'hex'));
}
const dummy='0'.repeat(32)+':'+ '0'.repeat(128);
const usersKey=c=>c.namespace+':accounts:users';
const sessionKey=(c,t)=>c.namespace+':accounts:session:'+hash(t);
const publicProfile=u=>({id:u.id,email:u.email,createdAt:u.createdAt,emailVerified:u.emailVerified===true,plan:'FREE'});
const validToken=t=>typeof t==='string'&&/^ocss_[a-f0-9]{64}$/.test(t);
const CREATE="if redis.call('HEXISTS',KEYS[1],ARGV[1])==1 then return 0 end if redis.call('HLEN',KEYS[1])>=500 then return 0 end redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]); return 1";
const LIMIT="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n";
export async function allowAuthAttempt(config,email,action,command=redisCommand){
  const global=await command(config,['EVAL',LIMIT,1,config.namespace+':accounts:rate:global',60]);
  if(typeof global!=='number'||global>30) return false;
  const count=await command(config,['EVAL',LIMIT,1,config.namespace+':accounts:rate:'+action+':'+hash(email),600]);
  return typeof count==='number'&&count<=5;
}
export async function registerAccount(config,email,password,command=redisCommand){
  email=normalizeEmail(email);
  const passwordHash=await hashPassword(password);
  const user={id:randomBytes(16).toString('hex'),email,passwordHash,emailVerified:false,sessionVersion:0,createdAt:new Date().toISOString()};
  const created=await command(config,['EVAL',CREATE,1,usersKey(config),hash(email),JSON.stringify(user)]);
  return created===1?user.id:null;
}
export async function loginAccount(config,email,password,command=redisCommand){
  email=normalizeEmail(email);
  const field=hash(email);
  const raw=await command(config,['HGET',usersKey(config),field]);
  const user=typeof raw==='string'?JSON.parse(raw):null;
  const verified=await verifyPassword(password,user?.passwordHash??dummy);
  if(!user||!verified) return null;
  const token='ocss_'+randomBytes(32).toString('hex');
  const ok=await command(config,['SET',sessionKey(config,token),field+':'+(user.sessionVersion??0),'EX',SESSION_SECONDS,'NX']);
  if(ok!=='OK') throw new Error('Session unavailable');
  return {token,profile:publicProfile(user)};
}
export async function readAccount(config,token,command=redisCommand){
  if(!validToken(token))return null;
  const session=await command(config,['GET',sessionKey(config,token)]);
  if(typeof session!=='string'||!/^[a-f0-9]{64}:[0-9]+$/.test(session))return null;
  const [field,version]=session.split(':');
  const raw=await command(config,['HGET',usersKey(config),field]);
  if(typeof raw!=='string')return null;
  const user=JSON.parse(raw);
  return String(user.sessionVersion??0)===version?publicProfile(user):null;
}
export async function logoutAccount(config,token,command=redisCommand){
  if(validToken(token)) await command(config,['DEL',sessionKey(config,token)]);
}
