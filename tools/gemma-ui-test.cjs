// Tamamen sahte Chrome API'si: gerçek anahtar okunmaz, dış servise istek gitmez.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:460,height:1000}});
 await page.setContent(fs.readFileSync(path.join(__dirname,'../popup/popup.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''));
 await page.addStyleTag({path:path.join(__dirname,'../assets/popup.css')});
 await page.evaluate(()=>{
  const db={'mangaflow.settings':{autoTranslate:false,showOriginal:false,fontScale:1,profile:'balanced',readingDirection:'ltr',translationMode:'opus',ollamaEnabled:false,ollamaEndpoint:'http://127.0.0.1:11434',glossary:{}}};
  window.failProbe=false;window.failClaudeProbe=true;window.allowPermission=true;window.claudeProbeCount=0;
  window.failGlobalToggle=false;
  const changedListeners=[];
  const status=()=>({settings:structuredClone(db['mangaflow.settings']),total:0,queued:0,running:0,done:0,failed:0,errors:[],warnings:[]});
  window.chrome={
   storage:{onChanged:{addListener:listener=>changedListeners.push(listener)},local:{
    get:async keys=>{if(keys==null)return structuredClone(db);const out={};for(const k of typeof keys==='string'?[keys]:Array.isArray(keys)?keys:Object.keys(keys)){if(Object.hasOwn(db,k))out[k]=structuredClone(db[k]);else if(!Array.isArray(keys)&&typeof keys==='object')out[k]=keys[k];}return out;},
    set:async obj=>{Object.assign(db,structuredClone(obj));},remove:async keys=>{for(const k of typeof keys==='string'?[keys]:keys)delete db[k];}
   }},
   permissions:{request:async()=>window.allowPermission},
   tabs:{query:async()=>[{id:1}],sendMessage:async()=>({ok:true,status:status()})},
   runtime:{id:'test',sendMessage:async m=>{
    if(m.type==='setGlobalEnabled'){
     if(window.failGlobalToggle)return {ok:false,error:'Ayar kaydedilemedi.'};
     const oldValue=db['mangaflow.enabled'];
     db['mangaflow.enabled']=m.enabled;
     for(const listener of changedListeners)listener({'mangaflow.enabled':{oldValue,newValue:m.enabled}},'local');
     return {ok:true,enabled:m.enabled};
    }
    if(m.type==='ollamaProbe')return {ok:!window.failProbe,error:'Ollama kapalı',result:{model:'translategemma:4b',version:'a'.repeat(64)}};
    if(m.type==='claudeProbe'){window.claudeProbeCount++;return window.failClaudeProbe?{ok:false,error:'Claude API anahtarı geçersiz (401)'}:{ok:true,result:{model:'claude-haiku-5-5',sample:'Seni dinliyorum.'}};}
    return {ok:true,result:{supported:false}};
   }}
  };
 });
 for(const f of ['translation-contract.js','chrome-translator.js','popup.js'])await page.addScriptTag({path:path.join(__dirname,'..',f)});
 const button=page.locator('#toggleGemma');await button.waitFor();await page.waitForFunction(()=>document.querySelector('#controls').hidden===false);
 const power=page.locator('#globalToggle');
 assert.equal(await power.getAttribute('aria-pressed'),'true');
 await power.click();
 await page.waitForFunction(()=>!document.querySelector('#globalToggle').disabled&&document.querySelector('#globalToggle').getAttribute('aria-pressed')==='false');
 assert.equal(await page.locator('#controls').isHidden(),true);
 assert.equal(await page.locator('#activate').isHidden(),true);
 assert.equal(await page.evaluate(async()=>(await chrome.storage.local.get('mangaflow.enabled'))['mangaflow.enabled']),false);
 await page.evaluate(()=>window.failGlobalToggle=true);
 await power.click();
 await page.waitForFunction(()=>!document.querySelector('#globalError').hidden);
 assert.equal(await power.getAttribute('aria-pressed'),'false');
 await page.evaluate(()=>window.failGlobalToggle=false);
 await power.click();
 await page.waitForFunction(()=>!document.querySelector('#controls').hidden);
 assert.equal(await power.getAttribute('aria-pressed'),'true');
 console.log('PASS Genel aç/kapat, sayfa kontrollerinin gizlenmesi ve kaydetme hatasından sonra yeniden açma.');
 await button.click();await page.waitForFunction(()=>document.querySelector('#toggleGemma').getAttribute('aria-pressed')==='true');assert.equal(await page.locator('#translationMode').inputValue(),'ollama');
 await button.click();await page.waitForFunction(()=>document.querySelector('#toggleGemma').getAttribute('aria-pressed')==='false');assert.equal(await page.locator('#translationMode').inputValue(),'opus');
 await page.evaluate(()=>window.failProbe=true);await button.click();await page.waitForFunction(()=>document.querySelector('#gemmaNote').textContent.includes('açılamadı'));assert.equal(await page.locator('#translationMode').inputValue(),'opus');
 console.log('PASS Gemma aç/kapat, önceki OPUS motoruna dönüş ve başarısız açılışı geri alma (sahte Chrome API).');
 const mode=page.locator('#translationMode');
 await mode.selectOption('claude');await page.waitForFunction(()=>!document.querySelector('#claudeBox').hidden);
 await page.evaluate(()=>window.failProbe=false);await button.click();await page.waitForFunction(()=>document.querySelector('#toggleGemma').getAttribute('aria-pressed')==='true');
 await button.click();await page.waitForFunction(()=>document.querySelector('#toggleGemma').getAttribute('aria-pressed')==='false');assert.equal(await mode.inputValue(),'claude');
 console.log('PASS Gemma, Claude üzerinden açılıp kapatıldığında Claude seçimi korunur.');

 const fakeKey=['sk','ant','x'.repeat(24)].join('-');
 await page.locator('#claudeKey').fill(fakeKey);await page.locator('#saveClaude').click();
 await page.waitForFunction(()=>document.querySelector('#claudeNote').textContent.includes('doğrulanamadı'));
 assert.equal(await mode.inputValue(),'claude');assert.ok(!(await page.locator('#claudeNote').innerText()).includes('Claude hazır'));
 assert.equal(await page.evaluate(async()=>Object.hasOwn(await chrome.storage.local.get('mangaflow.claudeKey'),'mangaflow.claudeKey')),true);
 console.log('PASS Claude sınama hatası hazır diye gösterilmez; sessizce OPUS seçilmez.');

 await page.evaluate(()=>window.failClaudeProbe=false);await page.locator('#saveClaude').click();await page.waitForFunction(()=>document.querySelector('#claudeNote').textContent.includes('Claude hazır'));
 assert.equal(await mode.inputValue(),'claude');await page.screenshot({path:path.join(__dirname,'gemma-ui-on.png'),fullPage:true});
 console.log('PASS Kaydedilmiş sahte anahtarla başarılı sınama Claude motorunu seçer.');

 await page.locator('#removeClaude').click();await page.waitForFunction(()=>document.querySelector('#translationMode').value==='opus');
 await mode.selectOption('claude');await page.waitForFunction(()=>!document.querySelector('#claudeBox').hidden);
 await page.evaluate(()=>window.allowPermission=false);await page.locator('#claudeKey').fill(fakeKey);const probesBefore=await page.evaluate(()=>window.claudeProbeCount);
 await page.locator('#saveClaude').click();await page.waitForFunction(()=>document.querySelector('#claudeNote').textContent.includes('verilmedi'));
 assert.equal(await page.evaluate(async()=>Object.hasOwn(await chrome.storage.local.get('mangaflow.claudeKey'),'mangaflow.claudeKey')),false);
 assert.equal(await page.evaluate(()=>window.claudeProbeCount),probesBefore);
 console.log('PASS Erişim izni reddedilirse anahtar saklanmaz ve sınama yapılmaz.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
