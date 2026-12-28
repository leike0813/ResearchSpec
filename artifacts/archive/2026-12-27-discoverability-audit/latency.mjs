import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const d=process.env.D
for(const [i,q] of ['整理工作区','文献检索与综合','准备软著登记材料','这个目录太乱了，帮我收拾一下','核查引用真实性'].entries()){
for(const ws of (i%2?['hyb','off']:['off','hyb'])){
const t=performance.now(), r=JSON.parse(execFileSync(process.execPath,[d+'/check/src/cli/bin.js','list','procedures','--query',q,'--json'],{cwd:d+'/'+ws,env:{...process.env,RESEARCHSPEC_SEARCH_CACHE:d+'/cache'}})).data
const ms=Math.round(performance.now()-t)
assert.equal(r.retrieval.effective_mode,ws==='off'?'offline':'hybrid')
console.log(JSON.stringify({q,mode:r.retrieval.effective_mode,ms}))
}}
