import {NextRequest,NextResponse} from 'next/server';
import {redisConfig} from '@/lib/admin-store.mjs';
import {readAccount,allowAuthAttempt} from '@/lib/account-store.mjs';
import {billingConfig,checkout,portal} from '@/lib/billing.mjs';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){try{return reply({enabled:!!billingConfig()&&!!redisConfig(),mode:'TEST_ONLY'});}catch{return reply({enabled:false,mode:'TEST_ONLY'});}}
export async function POST(req:NextRequest){
 try{
 const b=billingConfig(),r=redisConfig();if(!b||!r)return reply({error:'Test billing is not configured'},503);
 if(req.headers.get('origin')!==b.origin)return reply({error:'Origin not allowed'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON required'},415);
 const profile=await readAccount(r,req.cookies.get(process.env.NODE_ENV==='production'?'__Host-ocs-session':'ocs-session')?.value);if(!profile)return reply({error:'Sign in required'},401);if(!profile.emailVerified)return reply({error:'Verify your email first'},403);
 const reader=req.body?.getReader();if(!reader)return reply({error:'Missing body'},400);let bytes=0;const chunks:Uint8Array[]=[];
 for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2048){await reader.cancel();return reply({error:'Request too large'},413);}chunks.push(value);}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reply({error:'Invalid JSON'},400);}
 if(!body||!(body.action==='portal'||(body.action==='checkout'&&['PRO','ENTERPRISE'].includes(body.plan))))return reply({error:'Invalid action or plan'},400);
 if(!await allowAuthAttempt(r,profile.email,'billing'))return reply({error:'Too many billing requests'},429);
 const url=body.action==='portal'?await portal(r,b,profile.id):await checkout(r,b,profile.id,body.plan);return reply({url});
 }catch{return reply({error:'Billing unavailable or an existing checkout/subscription needs attention. Use Manage billing for existing subscriptions.'},503);}
}
