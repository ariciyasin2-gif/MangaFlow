const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const scope={URL,console};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../translation-contract.js'),'utf8'),scope);const C=scope.MangaFlowTranslation;
const tests=[];async function test(name,fn){await fn();tests.push({name,status:'geçti'});console.log('PASS',name);}
(async()=>{
const request={balloons:[{id:'a',text:'Jinwoo, stay behind me! We have 3 minutes.'},{id:'b',text:'I will protect the shadow army.'}],previous:[{source:'Where is Suho?',translation:'Suho nerede?'}],glossary:{Jinwoo:'Jinwoo','shadow army':'gölge ordusu'},context:'Two allies are escaping a dungeon.'};
await test('Ollama adresi yalnızca loopback HTTP kökü olabilir',()=>{for(const address of ['https://remote.example','http://192.168.1.1:11434','http://127.0.0.1.evil.example','http://name:secret@localhost:11434','http://127.0.0.1:11434/api'])assert.throws(()=>C.options({ollamaEndpoint:address}));assert.equal(C.options({}).ollamaEnabled,false);assert.equal(C.options({}).allowOpusFallback,false);});
await test('Qwen istemi sıra, önceki konuşma ve sözlük içerir',()=>{const prompt=JSON.parse(C.messages(request)[1].content);assert.equal(prompt.balloons[0].id,'a');assert.equal(prompt.previous[0].translation,'Suho nerede?');assert.equal(prompt.glossary.Jinwoo,'Jinwoo');assert.equal(prompt.context,request.context);});
await test('Doğru yapılandırılmış Türkçe kabul edilir',()=>assert.equal(C.validate({translations:[{id:'a',text:'Jinwoo, arkamda kal! 3 dakikamız var.'},{id:'b',text:'gölge ordusu benim korumam altında olacak.'}]},request).length,2));
await test('Ek balon, sıra değişimi, sayı uydurma ve ad kaybı reddedilir',()=>{const row={translations:[{id:'a',text:'Jinwoo, arkamda kal! 3 dakikamız var.'},{id:'b',text:'gölge ordusu korunacak.'}]};const clone=()=>JSON.parse(JSON.stringify(row));let x=clone();x.translations.push({id:'c',text:'Yeni olay.'});assert.throws(()=>C.validate(x,request));x=clone();x.translations.reverse();assert.throws(()=>C.validate(x,request));x=clone();x.translations[0].text='Jinwoo, 99 dakikamız var.';assert.throws(()=>C.validate(x,request));x=clone();x.translations[0].text='Arkamda kal! 3 dakikamız var.';assert.throws(()=>C.validate(x,request));assert.throws(()=>C.validate('```json {} ```',request));});
await test('Önbellek motor, sürüm, sözlük ve bağlama göre ayrılır',()=>{const key=C.cacheIdentity(C.OPUS,request);assert.notEqual(key,C.cacheIdentity(C.QWEN,request));assert.notEqual(key,C.cacheIdentity({...C.OPUS,version:'new'},request));assert.notEqual(key,C.cacheIdentity(C.OPUS,{...request,glossary:{Jinwoo:'Başka'}}));assert.notEqual(key,C.cacheIdentity(C.OPUS,{...request,previous:[]}));assert.notEqual(key,C.cacheIdentity(C.OPUS,{...request,context:'Another scene'}));});
const {OllamaClient}=await import('../ollama-client.js');let calls=0;
await test('Ollama kapalıyken hiçbir HTTP çağrısı yapılmaz',async()=>{const client=new OllamaClient(async()=>{calls++;throw Error('Unexpected');});await assert.rejects(()=>client.describe({}),/kapalı/);assert.equal(calls,0);});
await test('Varsayılan fetch global alıcıyı korur (Chrome Illegal invocation regresyonu)',async()=>{const original=globalThis.fetch;try{globalThis.fetch=function(){assert.equal(this,globalThis);return Promise.resolve(Response.json({models:[{name:'qwen2.5:1.5b',digest:'a'.repeat(64)}]}));};const client=new OllamaClient();const engine=await client.describe({ollamaEnabled:true});assert.equal(engine.model,'qwen2.5:1.5b');}finally{globalThis.fetch=original;}});
await test('Ollama yoksa anlaşılır hata, 403 ise dar CORS yönlendirmesi',async()=>{const o={ollamaEnabled:true};await assert.rejects(()=>new OllamaClient(async()=>{throw Error('ECONNREFUSED');}).describe(o),/Ollama bağlantısı/);await assert.rejects(()=>new OllamaClient(async()=>new Response('',{status:403})).describe(o),/OLLAMA_ORIGINS/);});
await test('Ollama JSON sözleşmesi ve model özeti kontrolü (protokol testi)',async()=>{const digest='a'.repeat(64),o={ollamaEnabled:true};let sent;const client=new OllamaClient(async(url,init)=>{if(url.endsWith('/api/tags'))return Response.json({models:[{name:'qwen2.5:1.5b',digest}]});sent=JSON.parse(init.body);return Response.json({done:true,message:{content:JSON.stringify({translations:[{id:'a',text:'Jinwoo, arkamda kal! 3 dakikamız var.'},{id:'b',text:'gölge ordusu korunacak.'}]})},load_duration:1000000});});const engine=await client.describe(o);assert.equal(engine.version,digest);const r=await client.translate(request,o,undefined,engine);assert.equal(r.translations.length,2);assert.equal(sent.stream,false);assert.equal(sent.format.additionalProperties,false);assert.equal(sent.options.temperature,0);await assert.rejects(()=>client.translate(request,o,undefined,{version:'b'.repeat(64)}),/sürümü değişti/);});
await test('BÜYÜK HARF manga metni cümle düzenine çevrilir, OCR artıkları temizlenir',()=>{
assert.equal(C.prepareSource('HEY, ARE YOU OKAY? YOU LOOK PALE.'),'Hey, are you okay? You look pale.');
assert.equal(C.prepareSource("| CAN'T BELIEVE l CAME BACK. G0 AWAY ~"),"I can't believe I came back. Go away");
assert.equal(C.prepareSource('THAT IS IMPOSSIBLE . . . NOBODY SURVIVED'),'That is impossible... nobody survived');
assert.equal(C.prepareSource("I- I DON'T KNOW. WAIT- WHAT?"),"I- I don't know. Wait- what?");assert.equal(C.prepareSource('MR. KIM IS HERE. OK?'),'Mr. kim is here. OK?');
assert.equal(C.prepareSource('STAY BEHIND ME, JINWOO!',{Jinwoo:'Jinwoo'}),'Stay behind me, Jinwoo!');
assert.equal(C.prepareSource('Normal text, Bob. OK?'),'Normal text, Bob. OK?');});
await test('Balon cümlelere ayrılır; üç nokta cümleyi bölmez',()=>{
assert.deepEqual([...C.splitSentences('Hey, are you okay? You look pale.')],['Hey, are you okay?','You look pale.']);
assert.deepEqual([...C.splitSentences('Wait... is that blood?! No way!')],['Wait... is that blood?!','No way!']);
assert.deepEqual([...C.splitSentences('"Stop!" he said')],['"Stop!"','he said']);
assert.deepEqual([...C.splitSentences('What? !')],['What? !']);assert.deepEqual([...C.splitSentences('Mr. Kim is here. Dr. Lee too.')],['Mr. Kim is here.','Dr. Lee too.']);
assert.deepEqual([...C.splitSentences('Wait, no. Stop!')],['Wait, no.','Stop!']);assert.deepEqual([...C.splitSentences('He is No. 1 here.')],['He is No. 1 here.']);assert.equal(C.prepareSource('I SAID NO. LEAVE.'),'I said no. Leave.');});
await test('OCR birleşmeleri, kısaltmalar ve rütbe harfleri korunur',()=>{
assert.equal(C.prepareSource('ALLI WANTED WAS...'),'All I wanted was...');assert.equal(C.prepareSource('TAXI DRIVER'),'Taxi driver');
assert.equal(C.prepareSource('HAS THE VP UNDERGONE A CHANGE?'),'Has the VP undergone a change?');
assert.equal(C.prepareSource("THEY SAY THERE'S A LEVEL A HERE."),"They say there's a level A here.");
assert.equal(C.prepareSource('AN S-RANK HUNTER. ALRIGHT!'),'An S-rank hunter. All right!');assert.equal(C.prepareSource('IT IS FINE.'),'It is fine.');});
await test('Balonlara bölünmüş cümle birleştirilir ve Türkçesi paylaştırılır',()=>{
assert.equal(C.continuationGroups(['IS IT JUST ME,','OR HAS THE VP UNDERGONE A MIRACULOUS','TRANSFORMATION LATELY?','HUH','WHAT?']).map(g=>g.join('+')).join(' '),'0+1+2 3 4');
assert.equal(C.continues('ALL I WANTED WAS...','...A SIMPLE LIFE'),true);assert.equal(C.continues('WAIT...','WHAT IS THAT?'),false);assert.equal(C.continues('HUH','WHAT?'),false);
assert.equal(C.joinSources(['ALL I WANTED WAS...','...A SIMPLE, CAREFREE LIFE...']),'ALL I WANTED WAS A SIMPLE, CAREFREE LIFE...');
const parts=C.splitTranslation('Bana mı öyle geliyor, yoksa başkan yardımcısı son zamanlarda mucizevi bir dönüşüm mü geçirdi?',['IS IT JUST ME,','OR HAS THE VP UNDERGONE A MIRACULOUS','TRANSFORMATION LATELY?']);
assert.equal(parts.length,3);assert.equal(parts[0],'Bana mı öyle geliyor,');assert.equal(parts.join(' '),'Bana mı öyle geliyor, yoksa başkan yardımcısı son zamanlarda mucizevi bir dönüşüm mü geçirdi?');
assert.equal(C.splitTranslation('Tamam.',['A B C,','D E F']).join('|'),'Tamam.|…');});
const {ClaudeClient,engineFor}=await import('../claude-client.js');
await test('Claude isteği anahtarı başlıkta, kırpıntıları görsel olarak gönderir ve yanıtı doğrular',async()=>{let url,init;const client=new ClaudeClient(async(u,i)=>{url=u;init=i;const body=JSON.parse(i.body);return Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({translations:body.messages[0].content.length&&[{id:'a',text:'Jinwoo, arkamda kal! 3 dakikamız var.'},{id:'b',text:'gölge ordusunu koruyacağım.'}]})}],usage:{input_tokens:900,output_tokens:60}});});
  const r=await client.translate('sk-ant-test','claude-haiku-5-5',request,{a:'QUJD',b:'not base64!'});const body=JSON.parse(init.body);
  assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(init.headers['x-api-key'],'sk-ant-test');assert.equal(init.credentials,'omit');assert.equal(body.model,'claude-haiku-5-5');assert.equal(body.output_config.effort,'low');assert.equal(body.output_config.format.type,'json_schema');assert.ok(!('temperature' in body));
  const images=body.messages[0].content.filter(c=>c.type==='image');assert.equal(images.length,1,'geçersiz kırpıntı gönderilmez');assert.equal(images[0].source.data,'QUJD');
  const meta=JSON.parse(body.messages[0].content[0].text);assert.equal(meta.balloons[0].ocr_text,request.balloons[0].text);assert.equal(meta.previous[0].translation,'Suho nerede?');assert.ok(!init.body.includes('sk-ant-test'),'anahtar gövdede yok');
  assert.deepEqual(r.translations,['Jinwoo, arkamda kal! 3 dakikamız var.','gölge ordusunu koruyacağım.']);assert.deepEqual(r.engine,engineFor('claude-haiku-5-5'));});
await test('Claude hataları Türkçe ve anlaşılır; ad kaybeden çıktı reddedilir; şemasız modelde bir kez yeniden denenir',async()=>{
  const fail=(status,message)=>new ClaudeClient(async()=>Response.json({type:'error',error:{message}},{status}));
  await assert.rejects(()=>fail(401,'invalid x-api-key').translate('k','claude-haiku-5-5',request),/anahtarı geçersiz/);
  await assert.rejects(()=>fail(400,'Your credit balance is too low').translate('k','claude-haiku-5-5',request),/bakiyesi yetersiz/);
  await assert.rejects(()=>fail(429,'rate').translate('k','claude-haiku-5-5',request),/429/);
  const bad=new ClaudeClient(async()=>Response.json({stop_reason:'end_turn',content:[{type:'text',text:'{"translations":[{"id":"a","text":"Arkamda kal! 3 dakikamız var."},{"id":"b","text":"Gölge ordusunu koruyacağım."}]}'}]}));
  await assert.rejects(()=>bad.translate('k','claude-haiku-5-5',request),/karakter adı/);
  await assert.rejects(()=>new ClaudeClient(async()=>Response.json({stop_reason:'refusal',content:[]})).translate('k','claude-haiku-5-5',request),/reddetti/);
  let n=0;const retry=new ClaudeClient(async(u,i)=>{n++;const body=JSON.parse(i.body);if(body.output_config.format)return Response.json({type:'error',error:{message:'output_config.format is not supported'}},{status:400});return Response.json({stop_reason:'end_turn',content:[{type:'text',text:'```json\n{"translations":[{"id":"probe","text":"Dinliyorum."}]}\n```'}]});});
  assert.equal(await retry.probe('k','claude-haiku-5-5'),'Dinliyorum.');assert.equal(n,2);assert.equal(await retry.probe('k','claude-haiku-5-5'),'Dinliyorum.');assert.equal(n,3,'ikinci istekte şema denenmez');
  assert.equal(C.options({translationMode:'claude'}).translationMode,'claude');assert.equal(C.options({}).claudeModel,'claude-haiku-5-5');assert.equal(C.options({claudeModel:'gpt-4'}).claudeModel,'claude-haiku-5-5');});
fs.writeFileSync(path.join(__dirname,'translation-results.json'),JSON.stringify(tests,null,2));console.log('NOT: Protokol yanıtları gerçek Qwen kalite testi değildir.');
})().catch(e=>{console.error(e);process.exitCode=1;});
