import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures,buildSearchDocuments} from './check/src/procedures/search.js'
import {searchSemanticDocuments} from './check/src/procedures/runtime.js'
import {readFileSync} from 'node:fs'
const c=await loadProcedureCatalog(process.cwd()),docs=buildSearchDocuments(c)
const queries=['organize this workspace','formulate a research question','design research methods','search and synthesize the literature','monitor new publications','assess the risk of bias in included studies','screen article titles and abstracts','write a paper abstract','generate figures for a paper','verify that the citations are real','peer review this manuscript','split reviewer comments into individual issues']
const rows=readFileSync(process.env.D+'/results.jsonl','utf8').trim().split('\n').map(JSON.parse)
for(const [i,id] of [0,4,5,6,7,9,10,13,15,18,22,23].entries()){
const {q,targets}=rows[id*2]
for(const query of [q,queries[i]]){
const a=(await searchProcedures(c,query)).items.map(i=>i.procedure.id)
const sem=await searchSemanticDocuments(docs,query), b=sem.map(i=>i.id)
const h=(await searchProcedures(c,query,{mode:'hybrid',semanticSearch:async()=>sem})).items.map(i=>i.procedure.id)
const check=items=>({rank:items.findIndex(i=>targets.includes(i))+1,top:items[0]})
console.log(JSON.stringify({query,targets,lex:check(a),sem:check(b),fusion:check(h)}))
}}
