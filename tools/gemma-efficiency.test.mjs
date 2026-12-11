import test from 'node:test';
import assert from 'node:assert/strict';
import {OllamaClient} from '../ollama-client.js';
const opts={translationMode:'ollama',ollamaEnabled:true};
const request=text=>({balloons:[{id:'1',text}],glossary:{}});
test('Tekrar bellekten gelir; model özeti değişince eski çıktı kullanılmaz',async()=>{
 let digest='a'.repeat(64),calls=0;
 const c=new OllamaClient(async url=>url.endsWith('/api/tags')?Response.json({models:[{name:'translategemma:4b',digest}]}):(calls++,Response.json({done:true,message:{content:'Nereye gidiyorsun?'}})));
 await c.translate(request('Where are you going?'),opts);
 const r=await c.translate(request('Where are you going?'),opts);assert.equal(calls,1);assert.equal(r.metrics.memoHits,1);
 digest='b'.repeat(64);await c.translate(request('Where are you going?'),opts);assert.equal(calls,2);
 await assert.rejects(()=>c.translate(request('Where are you going?'),{ollamaEnabled:false}),/kapalı/);
 const ac=new AbortController();ac.abort();await assert.rejects(()=>c.translate(request('Where are you going?'),opts,ac.signal),{name:'AbortError'});
});
test('Deyim yalnız tam replikte uygulanır; literal cümle ve kullanıcı sözlüğü modele gider',async()=>{
 let calls=0;
 const c=new OllamaClient(async url=>url.endsWith('/api/tags')?Response.json({models:[{name:'translategemma:4b',digest:'a'.repeat(64)}]}):(calls++,Response.json({done:true,message:{content:'Kulaklarım acıyor.'}})));
 assert.equal((await c.translate(request("I'm all ears."),opts)).translations[0],'Seni dinliyorum.');assert.equal(calls,0);
 await c.translate(request('My ears hurt.'),opts);assert.equal(calls,1);
 await c.translate({...request("I'm all ears."),glossary:{ears:'kulaklar'}},opts);assert.ok(calls>1);
});
