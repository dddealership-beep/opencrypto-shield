import {NextRequest, NextResponse} from 'next/server';
import {redisConfig} from '@/lib/admin-store.mjs';
import {normalizeEmail, allowAuthAttempt, registerAccount, loginAccount, readAccount, logoutAccount, SESSION_SECONDS} from '@/lib/account-store.mjs';
const secure=process.env.NODE_ENV==='production';
const cookie=secure?'__Host-ocs-session':'ocs-session';
function reply(body:unknown,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
function sameOrigin(req:NextRequest){
  const expected=process.env.OCS_ACCOUNT_ORIGIN || (secure?'':req.nextUrl.origin);
  return !!expected && req.headers.get('origin')===expected;
}
export async function GET(req:NextRequest){
  try{
    const config=redisConfig();
    if(!config || (secure&&!process.env.OCS_ACCOUNT_ORIGIN))return reply({error:'Accounts not configured'},503);
    const profile=await readAccount(config,req.cookies.get(cookie)?.value);
    return reply({profile,registrationEnabled:process.env.OCS_REGISTRATION_ENABLED==='true'});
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
    if(body.action==='logout'){
      await logoutAccount(config,req.cookies.get(cookie)?.value);
      const response=reply({profile:null});response.cookies.set(cookie,'',{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:0});return response;
    }
    if(body.action!=='register'&&body.action!=='login')return reply({error:'Invalid action'},400);
    if(body.action==='register'&&process.env.OCS_REGISTRATION_ENABLED!=='true')return reply({error:'Registration is disabled'},403);
    let email:string;try{email=normalizeEmail(body.email);}catch{return reply({error:'Invalid email'},400);}
    if(typeof body.password!=='string'||body.password.length<12||Buffer.byteLength(body.password,'utf8')>256)return reply({error:'Password must be at least 12 characters and at most 256 bytes'},400);
    if(!await allowAuthAttempt(config,email,body.action))return reply({error:'Too many attempts. Try again later.'},429);
    if(body.action==='register'){
      await registerAccount(config,email,body.password);
      return reply({message:'If registration succeeded, you can now sign in. Email ownership is not verified.'});
    }
    const result=await loginAccount(config,email,body.password);if(!result)return reply({error:'Invalid credentials'},401);
    await logoutAccount(config,req.cookies.get(cookie)?.value);
    const response=reply({profile:result.profile});response.cookies.set(cookie,result.token,{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:SESSION_SECONDS});return response;
  }catch{return reply({error:'Account service unavailable'},503);}
}
