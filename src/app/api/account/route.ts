import {NextRequest, NextResponse} from 'next/server';
import {redisConfig,type RedisConfig} from '@/lib/admin-store.mjs';
import {normalizeEmail, allowAuthAttempt, registerAccount, loginAccount, readAccount, logoutAccount, SESSION_SECONDS} from '@/lib/account-store.mjs';
import {mailConfig,sendCode,issueChallenge,consumeChallenge,RESEND_SECONDS} from '@/lib/account-recovery.mjs';
import {accountEntitlements,rotateAccountKey,revokeAccountKey} from '@/lib/plans.mjs';
const secure=process.env.NODE_ENV==='production';
const cookie=secure?'__Host-ocs-session':'ocs-session';
function reply(body:unknown,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
function sameOrigin(req:NextRequest){
  const expected=process.env.OCS_ACCOUNT_ORIGIN || (secure?'':req.nextUrl.origin);
  return !!expected && req.headers.get('origin')===expected;
}
async function deliverVerification(config:RedisConfig,email:string,accountId:string){
  try{
    const mail=mailConfig();
    if(!mail)return 'unavailable';
    const code=await issueChallenge(config,email,'verify',accountId);
    if(!code)return 'cooldown';
    await sendCode(mail,email,'verify',code);
    return 'sent';
  }catch(error){
    const message=error instanceof Error?error.message:'';
    console.error('Verification email delivery failed',/^Resend returned HTTP \d{3}$/.test(message)?message:'Mail or storage unavailable');
    return 'unavailable';
  }
}
export async function GET(req:NextRequest){
  try{
    const config=redisConfig();
    if(!config || (secure&&!process.env.OCS_ACCOUNT_ORIGIN))return reply({error:'Accounts not configured'},503);
    const profile=await readAccount(config,req.cookies.get(cookie)?.value);
    return reply({profile:profile?{...profile,...await accountEntitlements(config,profile.id)}:null,registrationEnabled:process.env.OCS_REGISTRATION_ENABLED==='true'});
  }catch{return reply({error:'Account service unavailable'},503);}
}
export async function POST(req:NextRequest){
  if(!sameOrigin(req))return reply({error:'Origin not allowed'},403);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return reply({error:'JSON required'},415);
  let body:Record<string,unknown>;
  try{
    const reader=req.body?.getReader(); if(!reader)return reply({error:'Missing body'},400);
    const decoder=new TextDecoder();let text='',bytes=0;
    for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096){await reader.cancel();return reply({error:'Request too large'},413);}text+=decoder.decode(value,{stream:true});}
    body=JSON.parse(text+decoder.decode());if(!body||typeof body!=='object'||Array.isArray(body))throw new Error();
  }catch{return reply({error:'Invalid request'},400);}
  try{
    const config=redisConfig();if(!config)return reply({error:'Accounts not configured'},503);
    if(body.action==='send-verify'||body.action==='verify-email'||body.action==='send-reset'||body.action==='reset-password'){
      const verify=body.action==='send-verify'||body.action==='verify-email';
      const purpose=verify?'verify':'reset';
      const profile=verify?await readAccount(config,req.cookies.get(cookie)?.value):null;
      if(verify&&!profile)return reply({error:'Sign in required'},401);
      let email:string;try{email=profile?.email??normalizeEmail(body.email);}catch{return reply({error:'Invalid email'},400);}
      if(!await allowAuthAttempt(config,email,body.action))return reply({error:'Too many attempts. Try later.'},429);
      if(body.action==='send-verify'&&profile){
        if(profile.emailVerified)return reply({error:'Email already verified'},409);
        const delivery=await deliverVerification(config,email,profile.id);
        if(delivery==='cooldown')return reply({error:'Please wait 60 seconds between verification emails.'},429);
        if(delivery==='unavailable')return reply({error:'Verification email could not be sent. Try again shortly.'},503);
        return reply({message:'Verification code sent. It expires in 15 minutes.',resendAfter:RESEND_SECONDS});
      }
      if(body.action==='send-reset'){
        const mail=mailConfig();if(!mail)return reply({error:'Email service not configured'},503);
        const code=await issueChallenge(config,email,purpose,profile?.id);
        if(code){
          try{await sendCode(mail,email,purpose,code);}
          catch{console.error('Account email delivery failed', {purpose});}
        }
        return reply({message:'If eligible, a code will be sent. Check your inbox or try again after 15 minutes.'});
      }
      if(!verify&&!mailConfig())return reply({error:'Email service not configured'},503);
      if(!verify&&(typeof body.password!=='string'||body.password.length<10||Buffer.byteLength(body.password,'utf8')>256))return reply({error:'Use at least 10 characters and at most 256 bytes'},400);
      const ok=await consumeChallenge(config,email,purpose,body.code,profile?.id,typeof body.password==='string'?body.password:'');
      if(!ok)return reply({error:'Invalid or expired code'},400);
      if(verify&&profile)return reply({profile:{...profile,emailVerified:true,...await accountEntitlements(config,profile.id)},message:'Email verified'});
      const response=reply({profile:null,message:'Password changed. Sign in again.'});response.cookies.set(cookie,'',{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:0});return response;
    }
    if(body.action==='rotate-key'||body.action==='revoke-key'){
      const profile=await readAccount(config,req.cookies.get(cookie)?.value);
      if(!profile)return reply({error:'Sign in required'},401);
      if(!await allowAuthAttempt(config,profile.email,'key'))return reply({error:'Too many key changes. Try again later.'},429);
      if(body.action==='rotate-key'&&!profile.emailVerified)return reply({error:'Verify your email first'},403);
      const key=body.action==='rotate-key'?await rotateAccountKey(config,profile.id):null;
      if(body.action==='revoke-key')await revokeAccountKey(config,profile.id);
      return reply({key,profile:{...profile,...await accountEntitlements(config,profile.id)}});
    }
    if(body.action==='logout'){
      await logoutAccount(config,req.cookies.get(cookie)?.value);
      const response=reply({profile:null});response.cookies.set(cookie,'',{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:0});return response;
    }
    if(body.action!=='register'&&body.action!=='login')return reply({error:'Invalid action'},400);
    if(body.action==='register'&&process.env.OCS_REGISTRATION_ENABLED!=='true')return reply({error:'Registration is disabled'},403);
    let email:string;try{email=normalizeEmail(body.email);}catch{return reply({error:'Invalid email'},400);}
    if(typeof body.password!=='string'||!body.password.length||Buffer.byteLength(body.password,'utf8')>256)return reply({error:'Enter a valid password'},400);
    if(body.action==='register'&&body.password.length<10)return reply({error:'Password must be at least 10 characters'},400);
    if(!await allowAuthAttempt(config,email,body.action))return reply({error:'Too many attempts. Try again later.'},429);
    if(body.action==='register'){
      const created=await registerAccount(config,email,body.password);
      if(!created)return reply({error:'Account could not be created. If you already have an account, sign in or use Forgot password.'},409);
      const delivery=await deliverVerification(config,email,created);
      return reply(delivery==='sent'
        ?{message:'Verification code sent. Sign in and enter it within 15 minutes.',resendAfter:RESEND_SECONDS}
        :{message:'Account created. Sign in to request a verification code.'},201);
    }
    const result=await loginAccount(config,email,body.password);if(!result)return reply({error:'Invalid credentials'},401);
    await logoutAccount(config,req.cookies.get(cookie)?.value);
    const response=reply({profile:{...result.profile,...await accountEntitlements(config,result.profile.id)}});response.cookies.set(cookie,result.token,{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:SESSION_SECONDS});return response;
  }catch{return reply({error:'Account service unavailable'},503);}
}
