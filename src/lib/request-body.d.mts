export class BodyError extends Error {constructor(status:number,message:string);status:number;}
export function readJsonBody(request:Request,maxBytes?:number):Promise<unknown>;
