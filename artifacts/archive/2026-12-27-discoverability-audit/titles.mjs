import {loadProcedureCatalog} from './check/src/procedures/catalog.js'
import {searchProcedures} from './check/src/procedures/search.js'
const c=await loadProcedureCatalog(process.cwd())
for (const {id,title,kind,domains} of c.values()){
const {items}=await searchProcedures(c,title)
console.log(JSON.stringify({id,title,kind,domains,rank:items.findIndex(x=>x.procedure.id===id)+1,top:items[0]?.procedure.id}))
}
