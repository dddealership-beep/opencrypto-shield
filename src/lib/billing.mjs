import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {redisCommand} from './admin-store.mjs';
import {PLANS} from './plans.mjs';
const idPattern=/^[a-f0-9]{32}$/;
const customerPattern=/^cus_[a-zA-Z0-9]+$/;
const pricePattern=/^price_[a-zA-Z0-9]+$/;
export const EVENTS=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed','invoice.voided','invoice.marked_uncollectible']);
export function billingConfig(env=process.env){
 if(env.OCS_BILLING_ENABLED!=='true')return null;
 const {OCS_STRIPE_SECRET_KEY:secret,OCS_STRIPE_WEBHOOK_SECRET:webhook,OCS_STRIPE_PRO_PRICE_ID:pro,OCS_STRIPE_ENTERPRISE_PRICE_ID:enterprise,OCS_ACCOUNT_ORIGIN:origin}=env;
 if(!/^sk_test_[a-zA-Z0-9]+$/.test(secret??'')||!/^whsec_[a-zA-Z0-9]+$/.test(webhook??'')||!pricePattern.test(pro??'')||!pricePattern.test(enterprise??'')||pro===enterprise||!origin)throw Error('Invalid test billing configuration');
 const u=new URL(origin);if(u.origin!==origin||u.protocol!=='https:')throw Error('Invalid billing origin');
 return {secret,webhook,origin,prices:{PRO:pro,ENTERPRISE:enterprise}};
}
export function verifyEvent(raw,header,secret,now=Date.now()){
 if(typeof header!=='string'||header.length>4096)throw Error('Invalid signature');
 const parts=header.split(',').map(p=>p.trim());const timestamps=parts.filter(p=>p.startsWith('t='));
 if(timestamps.length!==1||!/^t=\d{1,12}$/.test(timestamps[0]))throw Error('Invalid timestamp');
 const ts=timestamps[0].slice(2);if(Math.abs(Math.floor(now/1000)-Number(ts))>300)throw Error('Expired signature');
 const expected=createHmac('sha256',secret).update(ts+'.').update(raw).digest();
 if(!parts.some(p=>/^v1=[a-f0-9]{64}$/.test(p)&&timingSafeEqual(expected,Buffer.from(p.slice(3),'hex'))))throw Error('Invalid signature');
 const event=JSON.parse(raw.toString('utf8'));if(event?.livemode!==false||typeof event.type!=='string'||!event.data?.object)throw Error('Invalid test event');return event;
}
export async function stripeRequest(config,path,params,idem,fetcher=fetch){
 const headers={Authorization:'Bearer '+config.secret,'Stripe-Version':'2024-10-28.acacia'};
 if(params)headers['Content-Type']='application/x-www-form-urlencoded';if(idem)headers['Idempotency-Key']=idem;
 const response=await fetcher('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers,body:params?new URLSearchParams(params):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('Stripe unavailable');return response.json();
}
const k=(r,s)=>r.namespace+':billing:'+s;
const UNLOCK="if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";
const LINK="if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end local old=redis.call('HGET',KEYS[2],ARGV[2]); local owner=redis.call('HGET',KEYS[3],ARGV[3]); if (old and old~=ARGV[3]) or (owner and owner~=ARGV[2]) then return 0 end redis.call('HSET',KEYS[2],ARGV[2],ARGV[3]);redis.call('HSET',KEYS[3],ARGV[3],ARGV[2]);return 1";
const SAVE="if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end redis.call('HSET',KEYS[2],ARGV[2],ARGV[3]);return 1";
export async function withAccountLock(r,id,fn,command=redisCommand){
 if(!idPattern.test(id))throw Error('Invalid account');const key=k(r,'lock:'+id),token=randomBytes(16).toString('hex');
 if(await command(r,['SET',key,token,'NX','EX',120])!=='OK')throw Error('Billing operation busy');
 try{return await fn(key,token);}finally{try{await command(r,['EVAL',UNLOCK,1,key,token]);}catch{/* lease expires */}}
}
function trustedUrl(value,host){const u=new URL(value);if(u.protocol!=='https:'||u.hostname!==host||u.username||u.password||u.port)throw Error('Unexpected Stripe URL');return u.href;}
export function validatePrice(price,id,plan){return price?.id===id&&price.livemode===false&&price.active===true&&price.currency==='usd'&&price.unit_amount===PLANS[plan].priceUsd*100&&price.recurring?.interval==='month'&&price.recurring?.interval_count===1;}
const listPath= (customer)=>'subscriptions?'+new URLSearchParams({customer,status:'all',limit:'100','expand[]':'data.latest_invoice'});
function subscriptionsList(result){if(!Array.isArray(result?.data)||result.has_more!==false)throw Error('Incomplete subscription list');return result.data;}
export function resolveEntitlement(subscriptions,config,customer,now=Date.now()){
 const ongoing=subscriptions.filter(s=>!['canceled','incomplete_expired'].includes(s.status));
 const free={plan:'FREE',expires:0};if(ongoing.length!==1)return free;
 const s=ongoing[0],items=s.items?.data,invoice=s.latest_invoice;
 if(s.livemode!==false||s.customer!==customer||s.status!=='active'||s.pause_collection||!Array.isArray(items)||items.length!==1||s.items.has_more!==false||items[0].quantity!==1||invoice?.status!=='paid'||invoice.customer!==customer||invoice.subscription!==s.id||invoice.livemode!==false||!Number.isSafeInteger(s.current_period_end)||s.current_period_end<=Math.floor(now/1000))return free;
 const plan=Object.keys(config.prices).find(p=>config.prices[p]===items[0].price?.id);
 if(!plan||!validatePrice(items[0].price,config.prices[plan],plan))return free;
 return {plan,expires:s.current_period_end};
}
export async function checkout(r,b,id,plan,command=redisCommand,api=stripeRequest){
 if(!['PRO','ENTERPRISE'].includes(plan))throw Error('Invalid plan');
 return withAccountLock(r,id,async(lock,token)=>{
  const price=await api(b,'prices/'+b.prices[plan]);if(!validatePrice(price,b.prices[plan],plan))throw Error('Price configuration mismatch');
  let customer=await command(r,['HGET',k(r,'customers'),id]);
  if(customer===null){const c=await api(b,'customers',{'metadata[ocs_account_id]':id},'ocs-customer-'+id);customer=c.id;if(c.livemode!==false||!customerPattern.test(customer))throw Error('Invalid customer');if(await command(r,['EVAL',LINK,3,lock,k(r,'customers'),k(r,'owners'),token,id,customer])!==1)throw Error('Customer mapping failed');}
  if(!customerPattern.test(customer))throw Error('Invalid customer');
  const subs=subscriptionsList(await api(b,listPath(customer)));if(subs.some(s=>!['canceled','incomplete_expired'].includes(s.status)))throw Error('Manage existing subscription in billing portal');
  const open=await api(b,'checkout/sessions?'+new URLSearchParams({customer,status:'open',limit:'100'}));if(!Array.isArray(open.data)||open.has_more!==false)throw Error('Incomplete checkout list');
  if(open.data.length)throw Error('An existing checkout is open. Complete it or wait for expiry.');
  const session=await api(b,'checkout/sessions',{mode:'subscription',customer,client_reference_id:id,'line_items[0][price]':b.prices[plan],'line_items[0][quantity]':'1','payment_method_types[0]':'card','subscription_data[metadata][ocs_account_id]':id,success_url:b.origin+'/account?billing=returned',cancel_url:b.origin+'/account?billing=cancelled'},'ocs-checkout-'+id+'-'+plan+'-'+Math.floor(Date.now()/60000));
  if(session.livemode!==false||session.customer!==customer)throw Error('Unexpected checkout response');return trustedUrl(session.url,'checkout.stripe.com');
 },command);
}
export async function portal(r,b,id,command=redisCommand,api=stripeRequest){
 if(!idPattern.test(id))throw Error('Invalid account');const customer=await command(r,['HGET',k(r,'customers'),id]);if(!customerPattern.test(customer??''))throw Error('No billing customer');
 const session=await api(b,'billing_portal/sessions',{customer,return_url:b.origin+'/account'});if(session.livemode!==false||session.customer!==customer)throw Error('Invalid portal response');return trustedUrl(session.url,'billing.stripe.com');
}
export async function reconcile(r,b,event,command=redisCommand,api=stripeRequest){
 if(!EVENTS.has(event.type))return false;
 const customer=event.data.object.customer;if(!customerPattern.test(customer??''))return false;
 const id=await command(r,['HGET',k(r,'owners'),customer]);if(id===null)return false;if(!idPattern.test(id))throw Error('Invalid billing owner');
 return withAccountLock(r,id,async(lock,token)=>{
  if(await command(r,['HGET',k(r,'customers'),id])!==customer)throw Error('Billing ownership mismatch');
  const list=subscriptionsList(await api(b,listPath(customer)));
  const entitlement=resolveEntitlement(list,b,customer);
  if(await command(r,['EVAL',SAVE,2,lock,k(r,'entitlements'),token,id,JSON.stringify(entitlement)])!==1)throw Error('Billing lock expired');return true;
 },command);
}
