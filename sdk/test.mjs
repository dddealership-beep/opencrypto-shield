import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ShieldClient} from './index.mjs';
test('reject insecure remote URL',()=>assert.throws(()=>new ShieldClient({baseUrl:'http://example.com'})));
test('request and error handling',async()=>{const original=globalThis.fetch;try{globalThis.fetch=async(url,options)=>{assert.equal(url,'https://example.com/api/scan');assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,'Bearer test');assert.deepEqual(JSON.parse(options.body),{address:'example'});return new Response('{"risk":"UNKNOWN"}')};const client=new ShieldClient({baseUrl:'https://example.com',apiKey:'test'});assert.equal((await client.scan({address:'example'})).risk,'UNKNOWN');globalThis.fetch=async()=>new Response('',{status:429});await assert.rejects(client.health(),/429/)}finally{globalThis.fetch=original}});
