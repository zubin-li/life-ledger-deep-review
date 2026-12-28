/* Insights data: weekly cards distilled from screenshots/notes by any external pipeline.
   Text lives in state.insights so it rides the existing local/cloud sync; the user's marks live
   separately so a re-import never loses them. Original images go where the photo wall keeps media:
   the cloud edition → private R2 (/api/wall/<id>), local web + Mac app → this device's IndexedDB.
   Import format (generic, documented in README):
   {"format":"life-ledger-insights","version":1,"week":"2026-W46","items":[{id,title,core,category?,
    credibility?,top?,quote?,relevance?,review?:{verdict,flaws[],generalisation,boundary,meaning},fact_check?:{status,note,url},
    images?:[{name,data:"data:image/jpeg;base64,…"}]}]} */
export const empty=()=>({weeks:{},marks:{},deleted:{}});
const str=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const MEDIA_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cleanImages(list){
  return (Array.isArray(list)?list:[]).filter(x=>x&&MEDIA_ID.test(x.id)).slice(0,12)
    .map(x=>({id:x.id.toLowerCase(),type:str(x.type,20)||'image/jpeg',size:Number(x.size)||0,w:Number(x.w)||0,h:Number(x.h)||0,thumb:MEDIA_ID.test(x.thumb||'')?x.thumb.toLowerCase():'',shrunk:x.shrunk===true,original:Number(x.original)||0}));
}
export const safeUrl=u=>typeof u==='string'&&/^https?:\/\//.test(u)?u:'';
export function cleanItem(raw,week,images){
  if(!raw||typeof raw!=='object'||!str(raw.id,80)||!str(raw.title,300))return null;
  const r=raw.review&&typeof raw.review==='object'?raw.review:null, f=raw.fact_check&&typeof raw.fact_check==='object'?raw.fact_check:null;
  const url=str(f?.url,500), id=`${week}:${str(raw.id,80)}`, cap=str(raw.capturedAt,10);
  return {id,title:str(raw.title,300),core:str(raw.core,2000),category:str(raw.category,40),
    credibility:str(raw.credibility,40),top:raw.top===true,quote:str(raw.quote,400),relevance:str(raw.relevance,1000),
    capturedAt:/^\d{4}-\d{2}-\d{2}$/.test(cap)?cap:'',
    review:r?{verdict:str(r.verdict,20),flaws:Array.isArray(r.flaws)?r.flaws.filter(x=>typeof x==='string').slice(0,5).map(x=>x.slice(0,20)):[],
      generalisation:str(r.generalisation,1000),boundary:str(r.boundary,1000),meaning:str(r.meaning,1500)}:null,
    fact:f?{status:str(f.status,20),note:str(f.note,1000),url:safeUrl(url)}:null,
    images:cleanImages(images?.[id])};
}
export function parse(json,images){
  const week=str(json?.week,10);
  if(json?.format!=='life-ledger-insights'||!/^\d{4}-W\d{2}$/.test(week)||!Array.isArray(json.items))throw new Error('invalid-insights');
  const items=json.items.map(i=>cleanItem(i,week,images)).filter(Boolean);
  // Delete, marks and pictures all go by id: a repeated (or 80-char-truncated) id gets a suffix so deleting
  // one item never takes another with it, and the repeat shows no pictures that belong to the first (M6-9).
  const taken=new Set(items.map(i=>i.id)),kept=new Set();
  for(const it of items){if(!kept.has(it.id)){kept.add(it.id);continue;}let n=2,id;do id=`${it.id}~${n++}`;while(taken.has(id));taken.add(id);kept.add(id);it.id=id;it.images=[];}
  if(!items.length)throw new Error('invalid-insights');
  return {week,items};
}
export function data(state){const d=state.insights;if(!(d&&typeof d==='object'&&d.weeks&&d.marks))return empty();if(!d.deleted||typeof d.deleted!=='object')d.deleted={};return d;}
export const live=(d,w)=>(d.weeks[w]?.items||[]).filter(i=>!d.deleted[i.id]);
// ponytail: whole-week last-writer-wins and per-item marks by updatedAt; enough for one person on a few devices.
export function merge(a,b){
  a=a&&a.weeks?a:empty(); b=b&&b.weeks?b:empty();
  const weeks={...a.weeks}; Object.entries(b.weeks).forEach(([k,w])=>{if(!weeks[k]||Number(w.importedAt||0)>=Number(weeks[k].importedAt||0))weeks[k]=w;});
  const marks={...a.marks}; Object.entries(b.marks).forEach(([k,m])=>{if(!marks[k]||Number(m.updatedAt||0)>=Number(marks[k].updatedAt||0))marks[k]=m;});
  const deleted={...(a.deleted||{}),...(b.deleted||{})};
  return {weeks,marks,deleted};
}
export function importInto(state,json,now=Date.now(),images){
  const {week,items}=parse(json,images), d=data(state);
  // Re-importing a week whose screenshots failed this time keeps the ones stored before (M6-8).
  const before=new Map((d.weeks[week]?.items||[]).map(i=>[i.id,i]));
  items.forEach(i=>{const old=before.get(i.id);if(!(i.images||[]).length&&old?.images?.length)i.images=old.images;});
  const generatedAt=Number(json?.generatedAt)||undefined;
  state.insights={weeks:{...d.weeks,[week]:{importedAt:now,...(generatedAt?{generatedAt}:{}),items}},marks:{...d.marks},deleted:{...d.deleted}};
  return {week,count:items.length};
}
export const top=(state,week)=>live(data(state),week).filter(i=>i.top).slice(0,3);
export function remove(state,id,now=Date.now()){const d=data(state);state.insights={weeks:d.weeks,marks:d.marks,deleted:{...d.deleted,[id]:now}};}
export function restore(state,id){const d=data(state),deleted={...d.deleted};delete deleted[id];state.insights={weeks:d.weeks,marks:d.marks,deleted};}

// ---- weeks: ISO key → Monday..Sunday ----
export function weekRange(key){
  const [y,w]=key.split('-W').map(Number), jan4=new Date(y,0,4,12), mon=new Date(jan4);
  mon.setDate(jan4.getDate()-((jan4.getDay()+6)%7)+(w-1)*7);
  const sun=new Date(mon); sun.setDate(mon.getDate()+6); return [mon,sun];
}
export const weeksBetween=(a,b)=>Math.round((weekRange(a)[0]-weekRange(b)[0])/(7*864e5));
// "Keep" on a card that failed its check: remembered per item, so the delete prompt never comes back.
export function keep(state,id,now=Date.now()){const d=data(state);state.insights={weeks:d.weeks,marks:{...d.marks,[id]:{...(d.marks[id]||{mark:''}),kept:true,updatedAt:now}},deleted:d.deleted};}
