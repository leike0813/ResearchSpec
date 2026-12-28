import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures,buildSearchDocuments} from './check/src/procedures/search.js'
import {searchSemanticDocuments} from './check/src/procedures/runtime.js'
const c=await loadProcedureCatalog(process.cwd()),docs=buildSearchDocuments(c)
for(const [q,target] of [['准备软著登记材料','plugin-software-copyright-materials'],['文献检索与综合','deep-research'],['去 AI 味','check-paper-humanization-review'],['这个目录太乱了，帮我收拾一下','workspace-organization'],['两位筛选员意见不一致，帮忙判一下','screening-adjudicate'],['把散落的文件归归类','workspace-organization']]){
const a=(await searchProcedures(c,q)).items.map(i=>i.procedure.id)
const sem=await searchSemanticDocuments(docs,q), b=sem.map(i=>i.id)
const h=(await searchProcedures(c,q,{mode:'hybrid',semanticSearch:async()=>sem})).items.map(i=>i.procedure.id)
const inspect=id=>({id,lex:a.indexOf(id)+1,sem:b.indexOf(id)+1,fusion:h.indexOf(id)+1})
console.log(JSON.stringify({q,target:inspect(target),first:inspect(h[0]),semanticFirst:b[0]}))
}
