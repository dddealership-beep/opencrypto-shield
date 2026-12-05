import type {RedisConfig} from './admin-store.mjs';
type Purpose='verify'|'reset';
export const CODE_SECONDS:number;
export const RESEND_SECONDS:number;
export function mailConfig():{apiKey:string;from:string}|null;
export function sendCode(mail:{apiKey:string;from:string},email:string,purpose:Purpose,code:string):Promise<void>;
export function issueChallenge(config:RedisConfig,email:string,purpose:Purpose,profileId?:string):Promise<string|null>;
export function consumeChallenge(config:RedisConfig,email:string,purpose:Purpose,code:unknown,profileId:string|undefined,newPassword:string):Promise<boolean>;
