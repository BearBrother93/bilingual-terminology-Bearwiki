// BearWiki V1.0: lightweight index first; validated detail fetch on demand.
export const normalize=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export const metrics={requests:0,cacheHits:0,bytes:0};
const cache=new Map();
export async function getJSON(url,{timeout=15000,fresh=false}={}){
 if(!fresh&&cache.has(url)){metrics.cacheHits++;return cache.get(url);}
 const p=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const r=await fetch(url,{signal:controller.signal,cache:'no-cache'});if(!r.ok)throw Error(`HTTP ${r.status}: ${url}`);const t=await r.text();metrics.requests++;metrics.bytes+=new TextEncoder().encode(t).length;return JSON.parse(t);}finally{clearTimeout(timer);}})();
 if(!fresh)cache.set(url,p);try{return await p;}catch(e){if(cache.get(url)===p)cache.delete(url);throw e;}
}
const shardName=/^zh-en-(?:[0-5][0-9]|6[0-3])\.json$/;
const tiers=['已经过人工初审','已完成人工精审'];
function forms(v){return String(v??'').split(/[／/]/u).flatMap(s=>[s,s.replace(/[（(].*?[）)]/gu,'')]).map(normalize).filter(Boolean);}
function keys(r,dir){const zh=[...new Set([r.w,r.zh_cn,r.zh_tw].flatMap(forms))],en=[r.t,...String(r.t).split(/[|;；]/u)].map(normalize).filter(Boolean);return dir==='zh-en'?zh:dir==='en-zh'?en:[...zh,...en];}
export function rank(row,q,dir='auto',mode='auto'){
 const k=keys(row,dir),v=normalize(q);if(!v)return 0;if(mode!=='prefix'&&mode!=='contains'&&k.includes(v))return 0;
 if(mode==='exact')return -1;if(mode!=='contains'&&k.some(s=>s.startsWith(v)))return 1;if(mode==='prefix')return -1;if(k.some(s=>s.includes(v)))return 2;return -1;
}
// Execute optional user regex off the main thread with hard time limit.
function regexMatches(rows,q,dir){if(q.length>120)throw Error('正则表达式最多 120 个字符。');try{new RegExp(q,'iu');}catch{throw Error('正则表达式格式无效。');}
 if(typeof Worker==='undefined')throw Error('当前浏览器不支持安全正则检索。');
 return new Promise((resolve,reject)=>{const source=`onmessage=e=>{try{const re=new RegExp(e.data.q,'iu');postMessage(e.data.keys.map((v,i)=>v.some(s=>re.test(s))?i:-1).filter(i=>i>=0));}catch(err){postMessage({error:err.message});}}`;const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));let worker;try{worker=new Worker(url);}catch(e){URL.revokeObjectURL(url);reject(e);return;}const finish=()=>{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url);};const timer=setTimeout(()=>{finish();reject(Error('正则搜索超时，请简化表达式。'));},900);worker.onmessage=e=>{finish();e.data.error?reject(Error(e.data.error)):resolve(e.data.map(i=>rows[i]));};worker.onerror=()=>{finish();reject(Error('正则搜索不可用。'));};worker.postMessage({q,keys:rows.map(r=>keys(r,dir))});});
}
export class LocalDictionary{
 constructor(base='./data/zh-en/'){this.base=base;this.loading=null;this.details=new Map();}
 load(){return this.loading??=(this.build().catch(e=>{this.loading=null;throw e;}));}
 async build(){const m=await getJSON(this.base+'manifest.json',{fresh:true});if(!Array.isArray(m.shards)||new Set(m.shards).size!==m.shards.length||m.shards.some(n=>!shardName.test(n)))throw Error('发布清单格式不合法');const rows=[],seen=new Set();
 for(const shard of m.shards){const index=await getJSON(this.base+'indexes/'+shard);if(!Array.isArray(index.items)||index.total_entries!==index.items.length||typeof index.release_version!=='string')throw Error('检索索引格式错误：'+shard);const refs=new Set();for(const item of index.items){const group=item.origin==='new_entry'?'new_entries':item.origin==='shard_'+shard.slice(6,8)?'shard_entries':null;const ref=group+':'+item.ref_index;if(!group||!Number.isInteger(item.ref_index)||item.ref_index<0||refs.has(ref)||typeof item.w!=='string'||!item.w.trim()||typeof item.t!=='string'||!tiers.includes(item.review_tier)||seen.has(item.w))throw Error('索引记录无效或重复：'+item.w);refs.add(ref);seen.add(item.w);rows.push({...item,shard,group,release_version:index.release_version,id:shard+':'+ref});}}
 return {rows,shardCount:m.shards.length};}
 async search({q='',dir='auto',mode='auto',tier='all',script='all'}={}){const {rows}=await this.load();let pool=rows.filter(r=>tier==='all'||r.review_tier===tier);if(!q.trim())return pool;const query=q.trim();if(mode==='regex')return regexMatches(pool,query,dir);return pool.map((r,i)=>({r,i,rank:rank(r,query,dir,mode)})).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank||a.i-b.i).map(x=>x.r);}
 async record(item){const shard=item.shard;if(!this.details.has(shard)){const p=getJSON(this.base+'shards/'+shard).then(data=>{if(data.release_version!==item.release_version||!Array.isArray(data.shard_entries)||!Array.isArray(data.new_entries))throw Error('索引与详情版本不一致，请同时更新两份 JSON 后刷新。');return data;});this.details.set(shard,p);p.catch(()=>this.details.delete(shard));}const data=await this.details.get(shard);const r=data[item.group][item.ref_index];if(!r||['w','zh_cn','zh_tw','t','review_tier','source_index'].some(k=>r[k]!==item[k]))throw Error('索引与详情不匹配，已阻止错误显示。');return r;}
}
