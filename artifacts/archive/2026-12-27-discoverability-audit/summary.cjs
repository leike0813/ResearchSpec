const fs=require('node:fs'),d=process.env.D, c=require(d+'/catalog.json')
const read=name=>fs.readFileSync(d+'/'+name+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
const all=read('results'),r=all.filter(x=>x.type!=='对照')
const ok=(rank,n=10)=>rank>0&&rank<=n
const score=a=>['offline','hybrid'].map(m=>[1,3,5,10,Infinity].map(k=>a.filter(i=>ok(i[m].rank,k)).length).join('/')).join(' | ')
for(const [name,a] of Object.entries({all:r,...Object.groupBy(r,x=>x.type),...Object.groupBy(r,x=>x.group),flow:read('flows').slice(0,15),base:r.filter(x=>x.targets.every(id=>c.find(i=>i.id==id).kind!=='plugin')),nonip:r.filter(x=>x.group!=='知识产权')}))console.log(name,a.length,score(a))
const pat=id=>id?.includes('patent')
for(const m of ['offline','hybrid']){
const t=all.map(i=>i[m].ms).sort((a,b)=>a-b)
console.log(m,'timings',t[41],t[79],'zeros',r.filter(i=>!i[m].total).length,'patent nonIP',r.filter(i=>i.group!=='知识产权'&&pat(i[m].top[0])).length,'patents nonIP Chinese',r.filter(i=>i.group!=='知识产权'&&/[\u4e00-\u9fff]/.test(i.q)&&pat(i[m].top[0])).length,'n',r.filter(i=>i.group!=='知识产权'&&/[\u4e00-\u9fff]/.test(i.q)).length)
const casual=r.filter(i=>i.type=='口语')
console.log('rewrite from missed',casual.filter(x=>!ok(x[m].rank)&&ok(r[r.indexOf(x)-1][m].rank)).length,'of',casual.filter(x=>!ok(x[m].rank)).length)
}
for(const k of [1,5,10])for(const m of ['offline','hybrid'])console.log(k,m,r.filter(x=>ok(x[m].rank,k)&&!ok(x[m=='offline'?'hybrid':'offline'].rank,k)).map(x=>x.q))
for(const x of all.slice(-6))console.log(x.q,x.offline.total,x.offline.top[0],x.hybrid.total,x.hybrid.top[0])
