import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerAccount,loginAccount,readAccount} from '../src/lib/account-store.mjs';
import {mailConfig,sendCode,issueChallenge,consumeChallenge,CODE_SECONDS,RESEND_SECONDS} from '../src/lib/account-recovery.mjs';
const config={namespace:'test',url:'https://example.test',token:'fake'};
const email='hello@example.com',password='Old-unique-password-123',next='New-123456';
const hash=s=>createHash('sha256').update(s).digest('hex');
function fake(){const hashes=new Map(),values=new Map();const h=k=>{if(!hashes.has(k))hashes.set(k,new Map());return hashes.get(k);};const command=async(c,a)=>{const [op,k,f,v,ttl,nx]=a;
 if(op==='HGET')return h(k).get(f)??null;
 if(op==='HSET'){h(k).set(f,v);return 1;}
 if(op==='SET'){assert.equal(v,'EX');assert.ok(Number.isInteger(ttl)&&ttl>0);if(nx==='NX'&&values.has(k))return null;values.set(k,f);return 'OK';}
 if(op==='GET')return values.get(k)??null;
 if(op==='DEL')return values.delete(k)?1:0;
 if(op==='EVAL'&&k.includes('HEXISTS')){const [,,,key,field,raw]=a;if(h(key).has(field))return 0;h(key).set(field,raw);return 1;}
 if(op==='EVAL'&&k.includes("'NX'")){
  const [,,,key,cooldown,users,field,raw,record,wait,expiry]=a;
  assert.equal(wait,60);assert.equal(expiry,900);
  if(h(users).get(field)!==raw||values.has(cooldown))return 0;
  values.set(cooldown,'1');values.set(key,record);return 1;
 }
 if(op==='EVAL'&&k.includes('ARGV[5]')){const [,,,challenge,users,keys,record,field,raw,replacement,purpose,id]=a;if(values.get(challenge)!==record||h(users).get(field)!==raw)return 0;h(users).set(field,replacement);values.delete(challenge);if(purpose==='reset')h(keys).delete(id);return 1;}
 throw Error('unexpected '+op);};return {command,hashes,values,h};}
async function fixture(){const f=fake();await registerAccount(config,email,password,f.command);const session=await loginAccount(config,email,password,f.command);return {...f,session};}
async function verify(f){const code=await issueChallenge(config,email,'verify',f.session.profile.id,f.command);assert.equal(await consumeChallenge(config,email,'verify',code,f.session.profile.id,'',f.command),true);}
test('email verification is session-bound, keyed, and single-use',async()=>{
 const f=await fixture();const id=f.session.profile.id;
 assert.equal(await issueChallenge(config,email,'verify','other',f.command),null);
 const code=await issueChallenge(config,email,'verify',id,f.command);
 assert.match(code,/^\d{6}$/);
 const token=JSON.parse(f.values.get('test:accounts:challenge:verify:'+hash(email)));
 assert.notEqual(token.digest,hash(code));
 assert.notEqual(token.digest,code);
 assert.equal(await issueChallenge(config,email,'verify',id,f.command),null);
 assert.equal(await consumeChallenge(config,email,'verify',code,'other','',f.command),false);
 const wrongCode=code==='000000'?'000001':'000000';
 assert.equal(await consumeChallenge(config,email,'verify',wrongCode,id,'',f.command),false);
 assert.equal(await consumeChallenge(config,email,'verify',code,id,'',f.command),true);
 assert.equal(await consumeChallenge(config,email,'verify',code,id,'',f.command),false);
 assert.equal((await readAccount(config,f.session.token,f.command)).emailVerified,true);
});
test('registration can issue before login, and concurrent resends share a cooldown',async()=>{
 const f=fake();
 const id=await registerAccount(config,email,password,f.command);
 const firstCode=await issueChallenge(config,email,'verify',id,f.command);
 assert.match(firstCode,/^\d{6}$/);
 const key='test:accounts:challenge:verify:'+hash(email);
 assert.equal(await issueChallenge(config,email,'verify',id,f.command),null);
 assert.equal(RESEND_SECONDS,60);
 f.values.delete(key+':cooldown');
 const codes=await Promise.all([issueChallenge(config,email,'verify',id,f.command),issueChallenge(config,email,'verify',id,f.command)]);
 const latest=codes.find(Boolean);
 assert.equal(codes.filter(Boolean).length,1);
 if(firstCode!==latest)assert.equal(await consumeChallenge(config,email,'verify',firstCode,id,'',f.command),false);
 assert.equal(await consumeChallenge(config,email,'verify',latest,id,'',f.command),true);
});
test('legacy verification codes remain valid until expiry',async()=>{
 const f=await fixture();
 const id=f.session.profile.id;
 const code='a'.repeat(32);
 f.values.set('test:accounts:challenge:verify:'+hash(email),JSON.stringify({digest:hash(code),id,version:0}));
 assert.equal(await consumeChallenge(config,email,'verify',code,id,'',f.command),true);
});
test('unverified and nonexistent accounts cannot request reset',async()=>{const f=await fixture();assert.equal(await issueChallenge(config,email,'reset',undefined,f.command),null);assert.equal(await issueChallenge(config,'nobody@example.com','reset',undefined,f.command),null);});
test('operator-approved recovery verifies only the approved address after code redemption',async t=>{
 const name='OCS_UNVERIFIED_RECOVERY_EMAIL';
 const previous=process.env[name];
 t.after(()=>{if(previous===undefined)delete process.env[name];else process.env[name]=previous;});
 const f=await fixture();
 const other='other@example.com';
 await registerAccount(config,other,password,f.command);
 process.env[name]=email.toUpperCase();
 assert.equal(await issueChallenge(config,other,'reset',undefined,f.command),null);
 const code=await issueChallenge(config,email,'reset',undefined,f.command);
 assert.match(code,/^[a-f0-9]{32}$/);
 assert.equal(await consumeChallenge(config,email,'reset','0'.repeat(32),undefined,next,f.command),false);
 assert.equal((await readAccount(config,f.session.token,f.command)).emailVerified,false);
 delete process.env[name];
 assert.equal(await consumeChallenge(config,email,'reset',code,undefined,next,f.command),false);
 process.env[name]=email;
 assert.equal(await consumeChallenge(config,email,'reset',code,undefined,next,f.command),true);
 assert.equal(await consumeChallenge(config,email,'reset',code,undefined,next,f.command),false);
 assert.equal(await readAccount(config,f.session.token,f.command),null);
 assert.equal(await loginAccount(config,email,password,f.command),null);
 assert.equal((await loginAccount(config,email,next,f.command)).profile.emailVerified,true);
});
test('password reset invalidates existing sessions and key, rejects replay',async()=>{const f=await fixture();await verify(f);const second=await loginAccount(config,email,password,f.command);f.h('test:plans:keys').set(f.session.profile.id,hash('example'));const code=await issueChallenge(config,email,'reset',undefined,f.command);assert.equal(await consumeChallenge(config,email,'reset',code,undefined,next,f.command),true);assert.equal(await consumeChallenge(config,email,'reset',code,undefined,next,f.command),false);assert.equal(await readAccount(config,f.session.token,f.command),null);assert.equal(await readAccount(config,second.token,f.command),null);assert.equal(f.h('test:plans:keys').has(f.session.profile.id),false);assert.equal(await loginAccount(config,email,password,f.command),null);assert.ok(await loginAccount(config,email,next,f.command));});
test('expired token is rejected',async()=>{const f=await fixture();const code=await issueChallenge(config,email,'verify',f.session.profile.id,f.command);f.values.delete('test:accounts:challenge:verify:'+hash(email));assert.equal(await consumeChallenge(config,email,'verify',code,f.session.profile.id,'',f.command),false);assert.equal(CODE_SECONDS,900);});
test('concurrent reset only consumes once',async()=>{const f=await fixture();await verify(f);const code=await issueChallenge(config,email,'reset',undefined,f.command);const result=await Promise.all([consumeChallenge(config,email,'reset',code,undefined,next,f.command),consumeChallenge(config,email,'reset',code,undefined,next,f.command)]);assert.equal(result.filter(Boolean).length,1);});
test('mail opt-in and configuration validation',()=>{assert.equal(mailConfig({}),null);assert.throws(()=>mailConfig({OCS_MAIL_ENABLED:'true'}));assert.deepEqual(mailConfig({OCS_MAIL_ENABLED:'true',OCS_MAIL_FROM:'a@example.com',OCS_RESEND_API_KEY:'fake'}),{apiKey:'fake',from:'a@example.com'});});
test('mail transport sends only intended address and code; failures reject',async()=>{const mail={apiKey:'fake',from:'a@example.com'};await sendCode(mail,email,'verify','test-code',async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');assert.equal(options.redirect,'error');const body=JSON.parse(options.body);assert.deepEqual(body.to,[email]);assert.ok(body.text.includes('test-code'));return {ok:true};});await assert.rejects(sendCode(mail,email,'reset','test-code',async()=>({ok:false})));});
