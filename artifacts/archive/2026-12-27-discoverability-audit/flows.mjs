import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures} from './check/src/procedures/search.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const c=await loadProcedureCatalog(process.cwd())
const flows={
minimal:'快速调研一下，给个简短研究报告',
'research-main':'从提出问题开始做一轮完整的深度研究，最后给我带出处的报告',
'academic-pipeline':'从找文献到写完论文，再帮我做评审、返修和定稿',
'academic-paper':'我已有研究结果，带我写完整篇论文直到投稿',
'academic-paper-reviewer':'请组织多位同行对这篇稿子做一轮完整评审',
'review-response':'期刊要求大修，帮我改全文，逐条回复审稿人并核对改动',
'sr-screener':'从制定纳排标准到出最终筛选报告，完整走一遍系统综述筛选',
'paper-humanizer':'去 AI 味',
'patent-intelligence':'帮我做一套专利情报分析，从检索到生成专利地图',
'patent-informed-paper':'把专利里的技术证据整理后用到论文写作中',
'research-to-patent':'把科研成果转成专利，从研究资料开始做技术交底',
'patent-disclosure':'走完整个专利交底流程，包括挖掘发明点和最后审查',
'patent-application':'用交底书起草专利申请文件并完成核查',
'patent-oa':'帮我走一遍审查意见答复流程，写好后再核查',
'patent-docket':'统筹专利交底书、申请书和多轮修改，直到结案'}
assert.deepEqual(Object.keys(flows).sort(),JSON.parse(readFileSync('skills/arsu/profiles/registry.json')).profiles.map(p=>p.profile_id).sort())
for(const [id,q] of [...Object.entries(flows),['academic-pipeline','我已经写好初稿，从评审开始继续到返修和排版']]){
const row={id,q}
for(const mode of ['offline','hybrid']){
const {items,retrieval}=await searchProcedures(c,q,{mode})
assert.equal(mode,retrieval.effective_mode)
row[mode]={rank:items.findIndex(x=>x.procedure.profiles.includes(id))+1,top:items.slice(0,10).map(x=>x.procedure.id)}
}
console.log(JSON.stringify(row))
}
