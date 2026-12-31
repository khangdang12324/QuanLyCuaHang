import {useState} from 'react'
import {Trend,Collection,Split,examples,percent,shift} from './analytics'
import {ChevronDown,Download,ChartColumn,Wallet,Clock3} from 'lucide-react'
import type {Bill} from './invoices'
import {total,lines} from './purchase'
import type {Order} from './direct'
import type {Ticket} from '../services/demo'
import {amount,stamp} from './repair'

type Data={bills:Bill[],tickets:Ticket[],orders:Order[],branch:string}
export function ledger({bills,tickets,orders,branch}:Data){
 const sales=bills.map(b=>({
 code:b.code, ref:b.ref, date:b.issued.slice(0,10), branch:b.branch,
 tech:b.ticket?tickets.find(t=>t.id===b.ticket)?.tech||'Chưa phân công':'Không có KTV',
 issuer:b.operator,source:b.ticket?'Sửa chữa':'Bán lẻ',name:b.customer,
 value:b.lines.reduce((n,l)=>n+l.price*l.qty,0),paid:b.paid
 }))
 const direct=orders.filter(o=>!o.ticket&&[3,4].includes(o.step)).map(o=>({
 code:'DH'+o.id,ref:o.ref,date:(o.issued||o.time).slice(0,10),branch:o.branch,
 tech:'Không có KTV',issuer:o.issuer||'Chưa ghi nhận',source:'Đặt hàng',name:lines(o).map(l=>l.name).join(', '),
 value:total(o),paid:o.step===4?total(o):0
 }))
 return [...sales,...direct].filter(r=>!branch||branch===r.branch).map(r=>({...r,due:r.value-r.paid}))
}
export type Rows=ReturnType<typeof ledger>
const groups={branch:'Chi nhánh',tech:'Kỹ thuật viên',issuer:'Người lập hóa đơn',source:'Nguồn đơn',date:'Ngày'}
const measures={value:'Doanh thu',paid:'Đã thu',due:'Còn phải thu'}
type Group=keyof typeof groups
type Measure=keyof typeof measures
const fields=Object.keys(measures) as Measure[]
const sum=(rows:Rows,key:Measure)=>rows.reduce((n,r)=>n+r[key],0)
const fmt=(date:string)=>date.split('-').reverse().join('/')
export function ranking(rows:Rows,by:Group,key:Measure,asc:boolean){
 const map=new Map<string,Rows>()
 rows.forEach(r=>{const name=r[by];if(!map.has(name))map.set(name,[]);map.get(name)!.push(r)})
 return Array.from(map,([name,list])=>({name,list,value:sum(list,'value'),paid:sum(list,'paid'),due:sum(list,'due')}))
 .sort((a,b)=>(asc?1:-1)*(a[key]-b[key])||a.name.localeCompare(b.name,'vi'))
}
export default function Revenue(props:Data&{collect:(code:string)=>void}){
 const [by,group]=useState<Group>('branch'),[key,metric]=useState<Measure>('value'),[asc,flip]=useState(false)
 const [from,start]=useState(''),[to,end]=useState('')
 const [demo,preview]=useState(false),[src,source]=useState(''),[unit,choose]=useState(''),[debt,owing]=useState(false)
 const input=demo?examples().filter(r=>!props.branch||props.branch===r.branch):ledger(props)
 const rows=input.filter(r=>(!from||r.date>=from)&&(!to||r.date<=to)&&(!src||src===r.source)&&(!unit||unit===r.branch)&&(!debt||r.due>0))
 const gross=sum(rows,'value'),paid=sum(rows,'paid'),due=gross-paid,open=rows.filter(r=>r.due>0).length
 function clear(){start('');end('');source('');choose('');owing(false)}
 const dates=rows.map(r=>r.date).sort()
 const best=ranking(rows,'date','value',false)[0]
 const ranked=ranking(rows,by,key,asc),max=Math.max(1,...ranked.map(r=>r[key]))
 function csv(){
 const data=[['Hạng',groups[by],'Mã','Tham chiếu','Ngày','Chi nhánh','Nguồn','Khách / Hàng','KTV','Người lập',...Object.values(measures)],...ranked.flatMap((g,i)=>g.list.map(r=>[i+1,g.name,r.code,r.ref,r.date,r.branch,r.source,r.name,r.tech,r.issuer,r.value,r.paid,r.due]))]
 const file=data.map(line=>line.map(x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.download=demo?'MINH-HOA-Doanh-thu.csv':'Doanh-thu.csv';a.href=URL.createObjectURL(new Blob(['\ufeff',file],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return <div className="revenue">
 <div className="row heading"><div><h1>Doanh thu</h1><small>{props.branch||'Tất cả chi nhánh'} · {demo?'Dữ liệu minh họa':'Dữ liệu trong phiên'}</small></div><div className="shortcuts"><button className="outlineBtn" onClick={()=>{preview(!demo);clear()}}>{demo?'Về dữ liệu trong phiên':'Xem mẫu 30 ngày'}</button><button className="primary" disabled={!rows.length} onClick={csv}><Download size={17}/>Xuất CSV</button></div></div>
 {demo&&<div className="notice">Đang xem số liệu minh họa trong 30 ngày. Các giao dịch trong phiên được giữ riêng.</div>}
 <div className="revFilters period"><label>Từ ngày<input type="date" value={from} max="9999-12-31" onChange={e=>start(e.target.value)}/></label><label>Đến ngày<input type="date" max="9999-12-31" value={to} onChange={e=>end(e.target.value)}/></label>
 <button onClick={()=>{start(stamp().slice(0,10));end(stamp().slice(0,10))}}>Hôm nay</button>
 <button onClick={()=>{start(shift(stamp().slice(0,10),-6));end(stamp().slice(0,10))}}>7 ngày</button>
 <button onClick={()=>{start(stamp().slice(0,7)+'-01');end(stamp().slice(0,10))}}>Tháng này</button>
 <button onClick={clear}>Tất cả</button>
 {src&&<button onClick={()=>source('')}>{src} ×</button>}{unit&&<button onClick={()=>choose('')}>{unit} ×</button>}{debt&&<button onClick={()=>owing(false)}>Còn nợ ×</button>}</div>
 <div className="revCards">{fields.map((k,i)=>{const Icon=[ChartColumn,Wallet,Clock3][i];return <button key={k} aria-pressed={key===k} onClick={()=>{metric(k);flip(false)}}><Icon size={19}/>{measures[k]}<strong>{amount(sum(rows,k))}</strong><small>{[rows.length+' giao dịch',percent(paid,gross)+' doanh thu',open+' giao dịch còn nợ'][i]}</small></button>})}
 <div className="average"><ChartColumn size={19}/>Trung bình / giao dịch<strong>{rows.length?amount(Math.round(gross/rows.length)):'—'}</strong><small>{rows.length-open} giao dịch đã thu đủ</small></div>
 </div>
 {rows.length>0&&<>
 <div className="graphs"><Trend rows={rows} from={from} to={to}/><Collection paid={paid} due={due} rows={rows} show={()=>{owing(true);metric('due');flip(false)}}/></div>
 <div className="highDay"><span>Ngày có doanh thu cao nhất</span><b>{fmt(best.name)} · {amount(best.value)}</b><small>{new Set(dates).size} ngày có giao dịch</small></div>
 <div className="graphs halves"><Split title="Doanh thu theo chi nhánh" groups={ranking(rows,'branch','value',false)} select={n=>choose(n===unit?'':n)}/><Split title="Doanh thu theo nguồn" groups={ranking(rows,'source','value',false)} select={n=>source(n===src?'':n)}/></div></>}
 <div className="panel"><div className="revFilters"><h2>Xếp hạng</h2><select aria-label="Nhóm theo" value={by} onChange={e=>group(e.target.value as Group)}>{Object.entries(groups).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select><button onClick={()=>flip(!asc)}>{measures[key]} {asc?'↑ Tăng dần':'↓ Giảm dần'}</button></div>
 {by==='tech'&&<p>Toàn bộ giá trị phiếu sửa chữa tính cho kỹ thuật viên chính.</p>}
 {!rows.length&&<p role="status">{to&&from>to?'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.':'Chưa có hóa đơn trong khoảng này. Hãy đổi ngày hoặc chi nhánh.'}</p>}
 {ranked.map((g,i)=><details key={by+g.name}><summary><b>{i+1}</b><div>{by==='date'?fmt(g.name):g.name}<small>{g.list.length} giao dịch</small></div><strong>{amount(g[key])}</strong><ChevronDown size={17}/><i style={{width:g[key]/max*100+'%'}}/></summary>
 {g.list.map(r=><div className="revLine" key={r.code}><div>{r.code} · {r.name}<small>{fmt(r.date)} · {r.branch} · {r.source} {r.ref}</small><small>Người lập · {r.issuer} · {r.tech}</small></div>
 {fields.map(f=><div key={f}><small>{measures[f]}</small>{amount(r[f])}</div>)}
 {r.due>0&&!demo&&(r.source==='Đặt hàng'?<small>Thu tại Đặt hàng</small>:<button className="outlineBtn" onClick={()=>{if(confirm('Xác nhận đã thu thêm '+amount(r.due)+' cho '+r.code+'?'))props.collect(r.code)}}>Thu đủ</button>)}</div>)}</details>)}
 </div><p>Doanh thu sau giảm giá theo ngày lập hóa đơn. Đã thu gồm cả tiền cọc của các hóa đơn đã chọn. Đơn đặt hàng gắn phiếu sửa chữa chỉ tính khi xuất hóa đơn trả máy.</p>
 </div>
}
