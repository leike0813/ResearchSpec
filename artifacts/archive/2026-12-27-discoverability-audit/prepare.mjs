import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {buildSearchDocuments,searchProcedures} from './check/src/procedures/search.js'
import {prepareSemanticSearch,defaultSemanticRuntimeEnvironment} from './check/src/procedures/runtime.js'
import {writeFileSync} from 'node:fs'
const c=await loadProcedureCatalog(process.cwd())
writeFileSync(process.env.D+'/catalog.json',JSON.stringify([...c.values()].map(({id,title,domains,kind,profiles,intents,description,modes})=>({id,title,domains,kind,profiles,intents,description,modes}))))
console.log((await searchProcedures(c,'整理工作区',{mode:'hybrid'})).retrieval)
const blocked=async()=>{throw Error('no installs/downloads')};
console.log(await prepareSemanticSearch(buildSearchDocuments(c),{cacheRoot:process.env.D+'/cache',environment:{...defaultSemanticRuntimeEnvironment(),installRuntime:blocked,downloadModelFile:blocked},onProgress:p=>{if(p.status!='progress')console.log(p)}}))
