import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures} from './check/src/procedures/search.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const d=process.env.D, c=await loadProcedureCatalog(process.cwd())
const rows=readFileSync(d+'/pairs.txt','utf8').trim().split('\n').flatMap(l=>{const [group,ids,...qs]=l.split('|');const targets=ids.split(' ');assert(targets.every(x=>c.has(x)));return qs.map((q,i)=>({q,group,targets,type:i?'口语':'直接'}))})
for(const q of ['帮我整理一下这段 JS 代码','给我订一张机票','修一下登录页按钮','把电脑桌面收拾一下','不使用 ResearchSpec，直接说一下这段话的意思','继续昨天的工作'])rows.push({q,group:'对照',targets:[],type:'对照'})
for(const row of rows){
for(const mode of ['offline','hybrid']){
const t=performance.now()
const r=await searchProcedures(c,row.q,{mode})
const ms=Math.round(performance.now()-t)
assert.equal(r.retrieval.effective_mode,mode,JSON.stringify(r.retrieval))
const ids=r.items.map(i=>i.procedure.id)
row[mode]={ms,rank:ids.findIndex(id=>row.targets.includes(id))+1,total:ids.length,top:ids.slice(0,10),profiles:[...new Set(ids.slice(0,10).flatMap(id=>c.get(id).profiles))],best:r.items[0]?.match}
}
console.log(JSON.stringify(row))
}
