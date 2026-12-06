// Tesseract OCR motoru (offscreen belgede çalışır).
// Hız: dilimler (4+ çekirdekte) iki Tesseract worker'ında paralel okunur; görselin altına zaten ulaşan dilimden sonra
// gereksiz kuyruk dilimi açılmaz. Çıktı, dilim planı aynı kaldığı için tek worker'lı sürümle aynıdır.
export const OCR_MAX_WIDTH=2048,SLICE_STEP=1792,SLICE_OVERLAP=256,RETRY_CONFIDENCE=65,BINARY_THRESHOLD=165;
let pool=[];
export function interrupted(p,signal){return new Promise((resolve,reject)=>{const abort=()=>reject(new DOMException('İptal edildi','AbortError'));if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true});Promise.resolve(p).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});}
/** Tüm OCR worker'larını sonlandırır (yalnızca zaman aşımında çağrılır); bir sonraki iş yenilerini açar. */
export function cancelOcr(){const old=pool;pool=[];for(const p of old)p.then(w=>w.terminate()).catch(()=>{});}
/** 4+ mantıksal çekirdekte 2 worker: çeviri tek iş parçacığı kullandığından boşta çekirdek kalır. */
export function poolSize(cores=globalThis.navigator?.hardwareConcurrency||1){return cores>=4?2:1;}
const STATUS={'loading tesseract core':'OCR çekirdeği yükleniyor','initializing tesseract':'OCR başlatılıyor','loading language traineddata':'İngilizce modeli yükleniyor','initializing api':'OCR hazırlanıyor','recognizing text':'Metin okunuyor'};
function ensureWorker(i,onState){if(pool[i])return pool[i];const p=pool[i]=Tesseract.createWorker('eng',1,{workerPath:chrome.runtime.getURL('vendor/worker.min.js'),corePath:chrome.runtime.getURL('vendor/core/'),langPath:chrome.runtime.getURL('vendor/lang/'),workerBlobURL:false,logger:m=>{if(i===0)onState('OCR: '+(STATUS[m.status]||'İşleniyor')+' '+Math.round((m.progress||0)*100)+'%');}})
 .then(async w=>{await w.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});return w;})
 .catch(e=>{if(pool[i]===p)pool[i]=undefined;throw e;});return p;}
/** Tesseract'ı ilk görsel gelmeden yükler; ilk OCR'ın beklemesini kısaltır. */
export async function warmupOcr(onState){await Promise.all(Array.from({length:poolSize()},(_,i)=>ensureWorker(i,onState)));}
/** Saf dilim planı (kaynak piksel). Son dilim görselin altına ulaşınca durur: eskiden tamamen örtüşmede kalan küçük bir kuyruk dilimi de okunuyordu. */
export function planSlices(width,height){const scale=Math.min(1,OCR_MAX_WIDTH/width),slices=[];
 for(let y=0;y<height;y+=SLICE_STEP){const h=Math.min(SLICE_STEP+SLICE_OVERLAP,height-y);slices.push({y,h});if(y+h>=height)break;}
 return {scale,slices};}
/** Düşük güvenli dilimin ikinci geçişi için gri ortalamaya göre ikili hale getirir (RGBA dizisi yerinde). */
export function binarize(data,threshold=BINARY_THRESHOLD){for(let i=0;i<data.length;i+=4){const v=(data[i]+data[i+1]+data[i+2])/3>threshold?255:0;data[i]=data[i+1]=data[i+2]=v;}return data;}
export function shouldRetry(r){return !!r.text.trim()&&r.confidence<RETRY_CONFIDENCE;}
async function readSlice(w,img,{y,h},scale,signal){const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(h*scale);const ctx=c.getContext('2d',{willReadFrequently:true});
 try{ctx.drawImage(img,0,y,img.width,h,0,0,c.width,c.height);
 let r=(await interrupted(w.recognize(c,{},{blocks:true}),signal)).data;
 if(shouldRetry(r)){const pixels=ctx.getImageData(0,0,c.width,c.height);binarize(pixels.data);ctx.putImageData(pixels,0,0);const alt=(await interrupted(w.recognize(c,{},{blocks:true}),signal)).data;if(alt.confidence>r.confidence)r=alt;}
 const lines=[];for(const b of r.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[]){const q=l.bbox;lines.push({text:l.text.trim(),confidence:l.confidence,box:{x:q.x0/scale,y:q.y0/scale+y,w:(q.x1-q.x0)/scale,h:(q.y1-q.y0)/scale}});}
 return lines;}finally{c.width=c.height=0;}}
export async function recognize(data,signal,onState){const start=performance.now();
 const first=await interrupted(ensureWorker(0,onState),signal);
 const blob=data instanceof Blob?data:await (await fetch(data)).blob();const img=await createImageBitmap(blob);
 try{if(img.width>8192||img.width*img.height>180000000)throw Error('Görsel güvenli bellek sınırını aşıyor');
 const {scale,slices}=planSlices(img.width,img.height),out=new Array(slices.length);let next=0;
 // Her worker sıradaki dilimi çeker; sonuçlar dilim sırasıyla birleştirilir, böylece çıktı tek worker ile aynıdır.
 const run=async w=>{while(next<slices.length&&!signal.aborted){const i=next++;out[i]=await readSlice(w,img,slices[i],scale,signal);}};
 const lanes=[run(first)];if(slices.length>1&&poolSize()>1)lanes.push(interrupted(ensureWorker(1,onState),signal).then(run,e=>{if(e?.name==='AbortError')throw e;}));
 await Promise.all(lanes);if(signal.aborted)throw new DOMException('İptal edildi','AbortError');
 return {width:img.width,height:img.height,lines:out.flat(),ms:performance.now()-start};}finally{img.close();}}
