import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {redisCommand} from './admin-store.mjs';
import {normalizeEmail,hashPassword} from './account-store.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const users=c=>c.namespace+':accounts:users';
const challenge=(c,field,purpose)=>c.namespace+':accounts:challenge:'+purpose+':'+field;
export const CODE_SECONDS=900;
export function mailConfig(env=process.env){
 if(!env.OCS_MAIL_ENABLED||env.OCS_MAIL_ENABLED!=='true')return null;
 const apiKey=env.OCS_RESEND_API_KEY,from=env.OCS_MAIL_FROM;
 if(!apiKey||!from||/[\r\n]/.test(from))throw Error('Mail configuration unavailable');
 return {apiKey,from};
}
export async function sendCode(mail,email,purpose,code,fetcher=fetch){
 const action=purpose==='verify'?'Verify your email':'Reset your password';
 const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+mail.apiKey,'Content-Type':'application/json'},body:JSON.stringify({from:mail.from,to:[email],subject:'OpenCrypto Shield: '+action,text:action+' using this one-time code on the account page:\n\n'+code+'\n\nExpires in 15 minutes. If you did not request this, ignore this message. Never share this code.'}),redirect:'error',signal:AbortSignal.timeout(8000),cache:'no-store'});
 if(!r.ok)throw Error('Mail service unavailable');
}
function validPurpose(p){if(!['verify','reset'].includes(p))throw Error('Invalid purpose');}
// Operators can approve recovery for one legacy account. A completed reset
// verifies the address, so this exception can only be used while unverified.
function canReset(user,email){
 return user.emailVerified===true||process.env.OCS_UNVERIFIED_RECOVERY_EMAIL?.trim().toLowerCase()===email;
}
export async function issueChallenge(config,email,purpose,profileId,command=redisCommand){
 validPurpose(purpose);email=normalizeEmail(email);const field=hash(email);
 const raw=await command(config,['HGET',users(config),field]);if(typeof raw!=='string')return null;
 const user=JSON.parse(raw);
 if(purpose==='verify'&&(user.id!==profileId||user.emailVerified===true))return null;
 if(purpose==='reset'&&!canReset(user,email))return null;
 const code=randomBytes(16).toString('hex');
 const record=JSON.stringify({digest:hash(code),id:user.id,version:user.sessionVersion??0});
 const result=await command(config,['SET',challenge(config,field,purpose),record,'EX',CODE_SECONDS,'NX']);
 return result==='OK'?code:null;
}
const CONSUME=`if redis.call('GET',KEYS[1])~=ARGV[1] or redis.call('HGET',KEYS[2],ARGV[2])~=ARGV[3] then return 0 end
redis.call('HSET',KEYS[2],ARGV[2],ARGV[4]); redis.call('DEL',KEYS[1]);
if ARGV[5]=='reset' then redis.call('HDEL',KEYS[3],ARGV[6]) end return 1`;
export async function consumeChallenge(config,email,purpose,code,profileId,newPassword,command=redisCommand){
 validPurpose(purpose);email=normalizeEmail(email);if(typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code))return false;
 const field=hash(email),key=challenge(config,field,purpose);
 const [record,raw]=await Promise.all([command(config,['GET',key]),command(config,['HGET',users(config),field])]);
 if(typeof record!=='string'||typeof raw!=='string')return false;
 const token=JSON.parse(record),user=JSON.parse(raw);
 if(!/^[a-f0-9]{64}$/.test(token.digest)||!timingSafeEqual(Buffer.from(token.digest,'hex'),Buffer.from(hash(code),'hex'))||token.id!==user.id||token.version!==(user.sessionVersion??0))return false;
 if(purpose==='verify'){if(user.id!==profileId||user.emailVerified===true)return false;user.emailVerified=true;}
 else {
  if(!canReset(user,email))return false;
  user.passwordHash=await hashPassword(newPassword);
  user.emailVerified=true;
  user.sessionVersion=(user.sessionVersion??0)+1;
 }
 return await command(config,['EVAL',CONSUME,3,key,users(config),config.namespace+':plans:keys',record,field,raw,JSON.stringify(user),purpose,user.id])===1;
}
