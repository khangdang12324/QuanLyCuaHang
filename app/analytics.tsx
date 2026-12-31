import {useState} from 'react'
import {amount,stamp} from './repair'
import {branches} from '../services/demo'
import type {Rows} from './revenue'

const colors=['#6757e9','#10ae95','#f6a137','#5998fa','#de6691']
export const percent=(n:number,d:number)=>d?(100*n/d).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'—'
export function shift(date:string,n:number){
 const t=new Date(date+'T00:00:00Z')
 t.setUTCDate(t.getUTCDate()+n)
 return t.toISOString().slice(0,10)
}
const format=(d:string)=>d.split('-').reverse().join('/')
export function examples():Rows{
 const today=stamp().slice(0,10)
 return Array.from({length:30},(_,day)=>Array.from({length:[3,5,4,7,6,8,4,5,2,6,4,7,3][day%13]},(_,i)=>{
  const n=day*10+i,value=50000*(2+(day*5+i*7)%26),paid=n%7===0?0:n%5===0?value/2:value
  return {code:'MẪU-'+n,ref:'',branch:branches[(day+i)%2],date:shift(today,-day),tech:n%3===0?['Đức Anh','Minh Khang','Tuấn Nguyễn'][i%3]:'Không có KTV',issuer:i%2?'Phúc Khang':'Thu Hà',source:['Sửa chữa','Bán lẻ','Đặt hàng'][n%3],name:['Vệ sinh laptop','Bàn phím','SSD','Thay màn hình','RAM','Mực in'][n%6],paid,value,due:value-paid}
 })).flat()
}
export function series(rows:Rows,from:string,to:string,monthly:boolean){
 const dates=rows.map(r=>r.date).sort()
 if(!dates.length)return []
 const first=from||dates[0],last=to||dates[dates.length-1]
 const month=monthly||(+new Date(last)- +new Date(first))/86400000>=62
 const year=+last.slice(0,4)- +first.slice(0,4)>5
 const len=year?4:month?7:10
 const map=new Map<string,{date:string,value:number,paid:number,count:number}>()
 for(let date=first.slice(0,len);date<=last.slice(0,len);){
  map.set(date,{date,value:0,paid:0,count:0})
  if(date===last.slice(0,len))break
  date=year?String(+date+1).padStart(4,'0'):month?shift(date+'-01',31).slice(0,7):shift(date,1)
 }
 for(const row of rows){
  const b=map.get(row.date.slice(0,len))
  if(b){b.count++;b.value+=row.value;b.paid+=row.paid}
 }
 return [...map.values()]
}
const compact=(n:number)=>new Intl.NumberFormat('vi-VN',{notation:'compact',maximumFractionDigits:1}).format(n)
export function Trend({rows,from,to}:{rows:Rows,from:string,to:string}){
 const [monthly,set]=useState(false),[focus,pick]=useState('')
 const dates=rows.map(r=>r.date).sort(),last=dates.at(-1)!
 const first=!from&&!to&&!monthly&&dates[0]===last?shift(last,-6):from
 const data=series(rows,first,to,monthly)
 if(!data.length)return null
 const max=Math.max(1,...data.map(d=>d.value)),step=Math.pow(10,Math.floor(Math.log10(max)))/2,cap=Math.ceil(max/step)*step
 const chosen=data.find(d=>d.date===focus)||data.filter(d=>d.count).at(-1)||data[0]
 const len=data[0].date.length
 return <div className="chartBox">
 <div className="row"><h2>Doanh thu theo {len===4?'năm':len===7?'tháng':'ngày'}</h2>
 {len!==4&&<button className="miniBtn" onClick={()=>{set(!monthly);pick('')}} disabled={!monthly&&len===7}>{monthly?'Xem theo ngày':'Theo tháng'}</button>}</div>
 <div className="chartKey"><span>Đã thu</span><span>Còn phải thu</span><small>Đơn vị ₫</small></div>
 <div className="plot">
 {[0,1,2,3,4].map(i=><div key={i} className="gridmark" style={{bottom:i*25+'%'}}><small>{compact(cap*i/4)}</small></div>)}
 {data.map((d,i)=><button key={d.date} className="column" aria-label={format(d.date)+' · '+amount(d.value)} aria-pressed={chosen===d} onMouseEnter={()=>pick(d.date)} onFocus={()=>pick(d.date)} onClick={()=>pick(d.date)}>
 <span style={{height:100*d.value/cap+'%'}}><i style={{height:(d.value?100*d.paid/d.value:0)+'%'}}/></span>
 {(i%Math.ceil(data.length/6)===0||i===data.length-1&&data.length<9)&&<small>{len===10?format(d.date).slice(0,5):format(d.date)}</small>}
 </button>)}
 </div>
 <div className="readout" aria-live="polite"><b>{format(chosen.date)}</b><strong>{amount(chosen.value)}</strong><small>{chosen.count} giao dịch · Đã thu {amount(chosen.paid)} · Còn lại {amount(chosen.value-chosen.paid)}</small></div>
 </div>
}
export function Collection({paid,due,rows,show}:{paid:number,due:number,rows:Rows,show:()=>void}){
 const gross=paid+due
 return <div className="chartBox"><h2>Tình hình thu tiền</h2>
 <div className="donut" style={{background:gross?'conic-gradient(#10ae95 '+paid/gross*360+'deg,#f6ac42 0)':'var(--tint)'}}><div><strong>{percent(paid,gross)}</strong><small>Đã thu</small></div></div>
 <div className="chartKey"><span>Đã thu</span><strong>{amount(paid)}</strong></div>
 <div className="chartKey"><span className="orangeDot">Còn phải thu</span><strong>{amount(due)}</strong></div>
 <button disabled={!due} className="miniBtn" onClick={show}>{rows.filter(r=>r.due>0).length} giao dịch còn nợ {due>0?'→':''}</button>
 </div>
}
export function Split({title,groups,select}:{title:string,groups:{name:string,value:number,list:Rows}[],select:(name:string)=>void}){
 const gross=groups.reduce((n,g)=>n+g.value,0)
 return <div className="chartBox"><h2>{title}</h2>
 {groups.map((g,i)=><button className="splitLine" key={g.name} onClick={()=>select(g.name)}><span>{g.name} <small>· {g.list.length} GD</small></span><b>{amount(g.value)}</b><i><em style={{background:colors[i%colors.length],width:(gross?100*g.value/gross:0)+'%'}}/></i><small>{percent(g.value,gross)}</small></button>)}</div>
}
