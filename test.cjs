const path=require('path'),fs=require('fs'),m=require('module'),req=m.createRequire(path.resolve('package.json')),ts=req('typescript'),React=req('react'),{renderToStaticMarkup:render}=req('react-dom/server'),assert=require('node:assert/strict')
require.extensions['.tsx']=require.extensions['.ts']=(m,file)=>m._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}),file)
const r=req('./app/repair.tsx'),d=req('./services/demo.ts'),a=req('./app/direct.tsx')
let x={...d.tickets()[0],price:'350000',discount:50000,paid:100000,received:'2026-12-30 10:30',updated:'2026-12-31 08:00',services:[{code:'VT01',name:'Quạt',qty:2,price:80000}]}
assert.equal(r.net(x),460000);assert.equal(r.balance(x),360000)
assert(r.passes(x,{...r.blank,from:'2026-12-30',until:'2026-12-31',product:'vt01'}))
assert(!r.passes(x,{...r.blank,since:'2027-01-01'}))
for(let role=0;role<3;role++){
let html=render(React.createElement(r.Repair,{role,value:x,products:d.products()}))
assert(html.includes('360.000'))
assert.equal(html.includes('Hủy phiếu'),role===0)
let direct=render(React.createElement(a.Direct,{role,all:a.orders(),tickets:d.tickets(),branch:''}))
assert(direct.includes('Chờ thanh toán'));assert(direct.includes('Tạm giữ'))
}
console.log('OK')
let all=a.orders(), store=[],idx=0,els=[]
React.useState=v=>{const k=idx++;return [store[k]??v,n=>store[k]=n]}
function flat(node){if(Array.isArray(node))return node.forEach(flat);if(!node?.props)return;els.push(node.props);flat(node.props.children)}
function draw(role=0){idx=0;els=[];flat(a.Direct({role,all,update:v=>all=v,tickets:d.tickets(),branch:''}))}
function get(cls){return els.find(e=>e.className===cls)}
draw();els.find(e=>e.placeholder?.startsWith('Tìm mã đơn')).onChange({target:{value:'muc may'}})
draw();assert.equal(els.filter(e=>e.className==='gridline entry').length,1)
els.find(e=>e['aria-label']==='Xóa tìm kiếm').onClick()
draw();get('gridline entry').onClick();draw()
for(let i=0;i<3;i++){
 if(i===2){els.find(e=>e.value===''&&e.onChange&&!e.placeholder).onChange({target:{value:'HD500'}});draw()}
 els.filter(e=>e.className==='primary').at(-1).onClick()
 draw();assert.equal(all[0].step,i+1)
}
global.confirm=()=>true
els.filter(e=>e.className==='primary').at(-1).onClick()
assert.equal(all[0].step,4)
console.log('Direct workflow OK')
const rev=req('./app/revenue.tsx')
const inp={tickets:[{id:1,tech:'A'}],bills:[{code:'HD1',issued:'2026-12-31',branch:'B',ticket:1,operator:'K',lines:[{price:500,qty:2},{price:-100,qty:1}],prepaid:300,paid:900},{code:'HD2',issued:'2026-12-31',branch:'A',lines:[{price:150,qty:2}],paid:80}],orders:[{id:2,step:4,ticket:1,price:500,qty:1},...[1,2,3,4,5,6].map(step=>({step,branch:'A',time:'2026-12-30',qty:2,price:100}))]}
let rows=rev.ledger(inp)
assert.equal(rows.length,4)
assert.equal(rev.ledger({...inp,branch:'A'}).length,3)
assert.equal(rows[0].tech,'A')
assert.deepEqual(rev.ranking(rows,'branch','value',false).map(g=>[g.name,g.value,g.paid,g.due]),[['B',900,900,0],['A',700,280,420]])
assert.equal(rev.ranking(rows,'branch','due',false)[0].name,'A')
assert.equal(rev.ranking(rows,'branch','value',true)[0].name,'A')
store=[];idx=0
const html=render(React.createElement(rev.default,{orders:a.orders(),tickets:d.tickets(),bills:[],branch:''}))
assert(html.includes('720.000'));assert(html.includes('870.000'))
console.log('Revenue OK')
const {Photos}=req('./app/photos.tsx')
React.useRef=()=>({current:null})
let photos=['one','two','three']
function gallery(){
 idx=0;store=[];els=[]
 flat(Photos({images:photos,change:v=>photos=v,busy:false,setBusy:()=>{}}))
}
gallery();assert(els.find(e=>e.capture==='environment'))
els.find(e=>e['aria-label']==='Đặt ảnh 2 làm đại diện').onClick()
assert.deepEqual(photos,['two','one','three'])
gallery();els.find(e=>e['aria-label']==='Xóa ảnh 1').onClick()
assert.deepEqual(photos,['one','three'])
console.log('Product images OK')
const po=req('./app/purchase.tsx')
const one={...a.orders()[0],sent:'today',supplier:'A',items:[{name:'Ram',qty:2,price:210000,cost:100000},{name:'ssd',qty:3,price:310000,cost:200000}]}
const two={...one,id:400,supplier:'B'}
assert.equal(po.total(one),1350000)
assert.equal(po.parts(one,'Jane').length,2)
assert.equal(rev.ledger({orders:[{...one,step:3}],bills:[],tickets:[]})[0].value,1350000)
const spec=render(React.createElement(po.Specs,{order:one,partner:true}))
assert(!spec.includes('210.000')); assert(spec.includes('Ram')&&spec.includes('ssd'))
idx=0;store=[];els=[]
let batch
flat(po.InboxView({all:[one,two],update:next=>batch=next}))
els.find(e=>e.children==='Duyệt đơn').onClick()
assert.equal(batch[0].step,1);assert.equal(batch[1].step,0)
console.log('Multi-item totals, partner view, approval OK')
const charts=req('./app/analytics.tsx')
for(const dataset of [rows,charts.examples(),rev.ledger({orders:a.orders(),bills:[],tickets:[]})]){
for(const m of [false,true]){
 const s=charts.series(dataset,'','',m)
 for(const k of ['value','paid'])assert.equal(s.reduce((n,r)=>r[k]+n,0),dataset.reduce((n,r)=>r[k]+n,0))
 assert.equal(s.reduce((n,r)=>r.count+n,0),dataset.length)
}}
assert.equal(charts.series(charts.examples(),'','',false).length,30)
assert.equal(charts.shift('2026-01-01',-1),'2025-12-31')
assert.equal(charts.percent(0,0),'—')
console.log('Analytics OK')
