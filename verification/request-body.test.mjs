import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readJsonBody} from '../src/lib/request-body.mjs';
const request=(body,headers={'content-type':'application/json'})=>new Request('https://example.test',{method:'POST',headers,body,duplex:'half'});
test('valid JSON',async()=>assert.deepEqual(await readJsonBody(request('{"ok":true}')),{ok:true}));
test('malformed JSON and wrong media type',async()=>{await assert.rejects(readJsonBody(request('{')),{status:400});await assert.rejects(readJsonBody(request('{}',{'content-type':'text/plain'})),{status:415});});
test('streamed body cap without content length',async()=>{const enc=new TextEncoder();const stream=new ReadableStream({start(c){c.enqueue(enc.encode('1234'));c.enqueue(enc.encode('5678'));c.close();}});await assert.rejects(readJsonBody(request(stream),6),{status:413});});
test('byte cap includes multibyte characters and misleading header',async()=>{await assert.rejects(readJsonBody(request('"éé"',{'content-type':'application/json','content-length':'1'}),5),{status:413});});
test('oversize declared body rejected',async()=>await assert.rejects(readJsonBody(request('{}',{'content-type':'application/json','content-length':'100'}),20),{status:413}));
