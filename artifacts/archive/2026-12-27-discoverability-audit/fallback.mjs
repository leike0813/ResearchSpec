import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures} from './check/src/procedures/search.js'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const d=process.env.D, c=await loadProcedureCatalog(process.cwd())
const queries=['这个目录太乱了，帮我收拾一下','文献检索与综合','看看哪些文件可以删','准备软著登记材料']
for(const q of queries){
const o=await searchProcedures(c,q)
for(const [why,opts] of [['index_stale',{}],['semantic_runtime_failed',{semanticSearch:async()=>{throw Error()}}],['semantic_timeout',{semanticSearch:()=>new Promise(()=>{}),timeoutMs:15}]]){
const r=await searchProcedures(c,q,{mode:'hybrid',...opts});assert.equal(r.retrieval.fallback_reason,why);assert.equal(r.retrieval.effective_mode,'offline');assert.deepEqual(r.items,o.items);console.log(q,why,r.items.length)
}}
function cli(ws,cache,q,extra=[]){
const t=performance.now(), r=JSON.parse(execFileSync(process.execPath,[d+'/check/src/cli/bin.js','list','procedures','--query',q,'--json',...extra],{cwd:d+'/'+ws,env:{...process.env,...cache&&{RESEARCHSPEC_SEARCH_CACHE:d+'/'+cache}}})).data
console.log(q,ws,cache,Math.round(performance.now()-t),r.retrieval.effective_mode,r.retrieval.fallback_reason,r.items.length,r.items[0]?.selector,r.items[0]?.eligibility?.state)
return r}
for(const q of [queries[0],queries[3],queries[1]]){
const o=cli('off','empty',q)
for(const [cache,reason,extra] of [['','index_stale'],['empty','runtime_missing'],['cache','dry_run',['--dry-run']]]){
const r=cli('hyb',cache,q,extra);assert.equal(r.retrieval.fallback_reason,reason);assert.deepEqual(r.items,o.items)}
assert.equal(cli('hyb','cache',q).retrieval.effective_mode,'hybrid')
}
