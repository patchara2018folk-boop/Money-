/* Keeps everything on this device, in IndexedDB. Nothing is sent anywhere. */
{
const open=new Promise((ok,no)=>{const r=indexedDB.open('samut-money',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
open.catch(()=>{});
const plain=v=>JSON.parse(JSON.stringify(v)),isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const merge=(a,b)=>{for(const k of Object.keys(b)){if(k==='__proto__')continue;if(isObj(b[k]))a[k]=merge(isObj(a[k])?a[k]:{},b[k]);else a[k]=b[k]}return a};
let listener=null;
const tx=async(mode,fn)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction('docs',mode);let out;fn(t.objectStore('docs'),v=>out=v);t.oncomplete=()=>ok(out);t.onerror=t.onabort=()=>no({code:t.error?.name==='QuotaExceededError'?'quota_exceeded':'unavailable'})})};
const all=()=>tx('readonly',(s,out)=>{const docs=[];s.openCursor().onsuccess=e=>{const c=e.target.result;if(c){const v=c.value;docs.push({id:c.key,data:()=>v});c.continue()}else out(docs)}});
const emit=async()=>{const docs=await all();listener?.({docs,empty:!docs.length,metadata:{fromCache:false}})};
const col={doc:id=>({
 get:async()=>{const v=await tx('readonly',(s,out)=>{s.get(id).onsuccess=e=>out(e.target.result)});return{exists:!!v,data:()=>v,metadata:{fromCache:false}}},
 set:async v=>{await tx('readwrite',s=>{s.put(plain(v),id)});await emit()},
 update:async v=>{const p=plain(v);await tx('readwrite',s=>{s.get(id).onsuccess=e=>s.put(merge(e.target.result||{},p),id)});await emit()}}),
 onSnapshot:(f,err)=>{listener=f;emit().catch(()=>err({code:'unavailable'}))}};
const mark=k=>{try{localStorage.setItem('samut-money-'+k,Date.now())}catch{}},when=k=>{try{return+localStorage.getItem('samut-money-'+k)||0}catch{return 0}};
if(!when('first'))mark('first');
window.backupDue=()=>Date.now()-Math.max(when('backup'),when('first'))>14*864e5;
const save=async({filename,data})=>{
 const type=filename.endsWith('.csv')?'text/csv':'application/json',f=new File([data],filename,{type});
 if(/iP(hone|ad|od)/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});
 else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
 if(type!=='text/csv')mark('backup')};
const caps={db:{collection:()=>col},user:{id:async()=>'local'},downloads:{save}};
window.claude={use:async n=>{if(n==='db')await open;return caps[n]||null}};
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator&&location.protocol==='https:'||location.hostname==='localhost')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
