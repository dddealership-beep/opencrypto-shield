import type {RedisConfig} from './admin-store.mjs';
export type BillingConfig={secret:string;webhook:string;origin:string;prices:{PRO:string;ENTERPRISE:string}};
export function billingConfig(env?:Record<string,string|undefined>):BillingConfig|null;
export function verifyEvent(raw:Buffer,header:string|null,secret:string):{type:string;data:{object:Record<string,unknown>}};
export function checkout(r:RedisConfig,b:BillingConfig,id:string,plan:string):Promise<string>;
export function portal(r:RedisConfig,b:BillingConfig,id:string):Promise<string>;
export function reconcile(r:RedisConfig,b:BillingConfig,event:ReturnType<typeof verifyEvent>):Promise<boolean>;
