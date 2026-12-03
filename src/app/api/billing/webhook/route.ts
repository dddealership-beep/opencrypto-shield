import {NextRequest,NextResponse} from 'next/server';
import {redisConfig} from '@/lib/admin-store.mjs';
import {billingConfig,verifyEvent,reconcile} from '@/lib/billing.mjs';
export async function POST(req:NextRequest){
 const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
 let b,r;try{b=billingConfig();r=redisConfig();}catch{return reply({error:'Billing configuration unavailable'},503);}if(!b||!r)return reply({error:'Billing disabled'},503);
 let event;try{const reader=req.body?.getReader();if(!reader)return reply({error:'Missing body'},400);let size=0;const chunks:Uint8Array[]=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();return reply({error:'Body too large'},413);}chunks.push(value);}event=verifyEvent(Buffer.concat(chunks),req.headers.get('stripe-signature'),b.webhook);}catch{return reply({error:'Invalid webhook'},400);}
 try{await reconcile(r,b,event);return reply({received:true});}catch{return reply({error:'Reconciliation unavailable; retry'},503);}
}
