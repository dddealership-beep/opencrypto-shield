export class BodyError extends Error {constructor(status,message){super(message);this.status=status;}}
export async function readJsonBody(request,maxBytes=300000){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new BodyError(415,'JSON required');
 const size=request.headers.get('content-length');if(size!==null&&(!/^\d+$/.test(size)||Number(size)>maxBytes))throw new BodyError(413,'Request too large');
 const reader=request.body?.getReader();if(!reader)throw new BodyError(400,'Missing body');
 const decoder=new TextDecoder('utf-8',{fatal:true});let text='',bytes=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes){void reader.cancel().catch(()=>{});throw new BodyError(413,'Request too large');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
 catch(e){if(e instanceof BodyError)throw e;throw new BodyError(400,'Invalid JSON');}finally{reader.releaseLock();}
}
