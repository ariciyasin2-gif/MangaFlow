// Protokol testleri; gerçek anahtar ve ücretli API çağrısı kullanılmaz.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ClaudeClient} from '../claude-client.js';
const model='claude-haiku-5-5';
const request={balloons:[{id:'1',text:'Where are you going?'}],glossary:{}};
const response=translations=>Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({translations})}],usage:{input_tokens:20,output_tokens:8}});

test('Claude kimliği, Türkçe çıktı ve görüntü eki protokolü korunur',async()=>{
 let sent;
 const c=new ClaudeClient(async(_url,init)=>{sent=JSON.parse(init.body);return response([{id:'1',text:'Nereye gidiyorsun?'}]);});
 const r=await c.translate('test-credential',model,request,{'1':'YWJj'});
 assert.equal(r.engine.id,'claude');assert.equal(r.translations[0],'Nereye gidiyorsun?');
 assert.equal(sent.model,model);assert.ok(sent.messages[0].content.some(c=>c.type==='image'&&c.source.data==='YWJj'));
});

test('Claude sınaması boş/geçersiz çeviriyi başarı olarak sunmaz',async()=>{
 const c=new ClaudeClient(async()=>response([]));
 await assert.rejects(()=>c.probe('test-credential',model),/çeviri|balon|yanıt|JSON/i);
});

test('Desteklenmeyen output_config en fazla bir kez, aynı hatalı parametre olmadan denenir',async()=>{
 const calls=[];
 const c=new ClaudeClient(async(_url,init)=>{const b=JSON.parse(init.body);calls.push(b);return b.output_config?Response.json({error:{message:'output_config: unsupported field effort'}},{status:400}):response([{id:'1',text:'Nereye gidiyorsun?'}]);});
 const r=await c.translate('test-credential',model,request);
 assert.equal(r.translations[0],'Nereye gidiyorsun?');assert.equal(calls.length,2);assert.equal(calls[1].output_config,undefined);
});

test('Claude bilinmeyen veya tekrarlanan balon kimliğini reddeder',async()=>{
 for(const rows of [[{id:'wrong',text:'Nereye gidiyorsun?'}],[{id:'1',text:'Nereye gidiyorsun?'},{id:'1',text:'Nereye gidiyorsun?'}]]){
  const c=new ClaudeClient(async()=>response(rows));
  await assert.rejects(()=>c.translate('test-credential',model,request),/kimlik/);
 }
});

function translator(fallback){
 const context={console,URL,performance,AbortController,DOMException,crypto,setTimeout,clearTimeout,MangaFlowOverlay:{OverlayRenderer:class {},HOST_ID:'test'}};
 const calls=[];
 context.chrome={runtime:{sendMessage:async m=>{calls.push(m.type);if(m.type==='claudeStatus')return {ok:true,result:{ready:false,reason:'Claude API anahtarı girilmedi'}};if(m.type==='claudeTranslate')return {ok:false,error:'Claude API anahtarı geçersiz (401)'};return {ok:true,result:{translations:['Nereye gidiyorsun?'],engine:{id:'opus'},warnings:[]}};}}};
 vm.runInNewContext(fs.readFileSync(new URL('../translation-contract.js',import.meta.url),'utf8'),context);
 vm.runInNewContext(fs.readFileSync(new URL('../content.js',import.meta.url),'utf8').replace('  start();','  globalThis.RealTranslatorTest=RealTranslator;'),context);
 return {calls,t:new context.RealTranslatorTest({translationMode:'claude',allowOpusFallback:fallback})};
}
test('Claude hatasında OPUS yalnızca kullanıcı geri dönüşe izin verirse çağrılır',async()=>{
 const no=translator(false);await assert.rejects(()=>no.t.translate(request,undefined,{id:'claude',model}),/Claude/);assert.ok(!no.calls.includes('engine'));
 const yes=translator(true);const r=await yes.t.translate(request,undefined,{id:'claude',model});assert.equal(r.engine.id,'opus');assert.ok(r.warnings.some(w=>/Claude/.test(w)));
});
test('Claude bağlantı eksikliği geri dönüş izni yokken görünür hata olur',async()=>{
 const no=translator(false);await assert.rejects(()=>no.t.describe(),/Claude/);assert.ok(!no.calls.includes('engine'));
});
test('Claude kapalıyken izinsiz OPUS ön yüklemesi yapılmaz',async()=>{
 const no=translator(false);await assert.rejects(()=>no.t.warmup(),/Claude/);assert.ok(!no.calls.includes('engine'));
});
