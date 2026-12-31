import {useState} from 'react'
import {Ticket,Product,Service,techs,states,paths,day,money} from '../services/demo'
import {Download,SlidersHorizontal,Columns3,ChevronRight,ChevronLeft,Plus,Trash2,ArrowRight,Truck,Check,CalendarClock,ClipboardList,ReceiptText,UserRound} from 'lucide-react'
export const amount=(n:number)=>money(String(n))
export const stamp=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).slice(0,16)
const date=(v?:string)=>v?v.slice(0,10).split('-').reverse().join('/')+' '+v.slice(11):'—'
export const fee=(x:Ticket)=>Number(x.price||0)+(x.services||[]).reduce((s,v)=>s+v.price*v.qty,0)
export const net=(x:Ticket)=>x.state>=7?0:fee(x)-(x.discount||0)
export const balance=(x:Ticket)=>net(x)-(x.paid||0)
const names=['Phúc Khang',...techs,'Thu Hà']
const opts=(a:string[])=>a.map(x=><option key={x}>{x}</option>)
const code=(x:Ticket)=>'YCSC'+String(x.id).padStart(6,'0')
const labels=['Mới tiếp nhận','Đang kiểm tra','Chờ duyệt giá','Đang sửa','Chờ linh kiện','Chờ trả máy','Đã trả máy','Không sửa','Đã hủy']
function Status({x}:{x:Ticket}){return <span className={'pill c'+x.state}><i/>{labels[x.state]}</span>}
function csv(rows:Ticket[]){
const data=[['Mã yêu cầu','Chi nhánh','Ngày nhận','Cập nhật','Khách hàng','SĐT','Người nhận','Nơi nhận','Thiết bị','Sê-ri','Lỗi','Kỹ thuật viên','Hẹn trả','Trạng thái','Dịch vụ / linh kiện','Giảm giá','Khách cần trả','Đã trả','Còn lại','Ghi chú','Hóa đơn'],...rows.map(x=>[code(x),x.branch,x.received,x.updated,x.name,x.phone,x.receiver,x.place,x.device,x.serial,x.issue,x.tech,x.due,states[x.state],x.services?.map(l=>l.name+' × '+l.qty+' @ '+l.price).join(' | '),x.discount||0,net(x),x.paid||0,balance(x),x.note,x.invoice])]
const body=data.map(row=>row.map(v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF',body],{type:'text/csv;charset=utf-8'}));link.download=(rows.length===1?code(rows[0]):'Phieu-sua-chua-'+day())+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
export const blank={from:'',to:'',since:'',until:'',owner:'',product:'',groups:[] as number[]}
export function passes(x:Ticket,f:typeof blank){
const r=x.received?.slice(0,10)||'',u=x.updated?.slice(0,10)||''
return (!f.owner||f.owner===x.receiver)&&(!f.from||r>=f.from)&&(!f.to||!!r&&r<=f.to)&&(!f.since||u>=f.since)&&(!f.until||!!u&&u<=f.until)&&(!f.groups.length||f.groups.includes(x.state<5?0:x.state<7?1:2))&&[x.device,x.serial,x.type,...(x.services||[]).map(l=>l.code+' '+l.name)].join(' ').toLowerCase().includes(f.product.toLowerCase().trim())
}
export function Transactions({rows,open,f,set,reset}:{rows:Ticket[],open:(x:Ticket)=>void,f:typeof blank,set:(v:typeof blank)=>void,reset:()=>void}){
const [panel,P]=useState(''),[chosen,C]=useState<number[]>([]),[size,N]=useState(10),[page,B]=useState(0),[hidden,H]=useState<string[]>([]),[sort,Y]=useState(''),[desc,D]=useState(false)
const columns=['Thiết bị','Khách hàng','Tiến độ','Kỹ thuật viên','Hẹn trả','Cần trả','Đã trả','Thời gian','Người nhận','Còn lại','Cập nhật']
const [more,M]=useState(false)
const val=(x:Ticket,k:string)=>[x.device,x.name,x.state,x.tech,x.due||'9999',net(x),x.paid||0,x.received||'',x.receiver||'',balance(x),x.updated||''][columns.indexOf(k)]
const sorted=sort?[...rows].sort((a,b)=>{const x=val(a,sort),y=val(b,sort);return (desc?-1:1)*(x<y?-1:x>y?1:0)}):rows
const pages=Math.max(1,Math.ceil(rows.length/size)),idx=Math.min(page,pages-1),shown=sorted.slice(idx*size,(idx+1)*size),picked=sorted.filter(x=>chosen.includes(x.id)),all=shown.length>0&&shown.every(x=>chosen.includes(x.id))
const toggle=<T,>(a:T[],x:T)=>a.includes(x)?a.filter(y=>y!==x):[...a,x]
const cols=columns.filter((k,i)=>!hidden.includes(k)&&(more||i<7))
const active=JSON.stringify(f)!==JSON.stringify(blank)
const sum=(fn:(x:Ticket)=>number)=>amount(rows.reduce((a,x)=>a+fn(x),0))
return <div className="ledger"><div className="bar">
{['Giao dịch','Lọc hàng hóa','Cột hiển thị'].map((s,i)=><button key={s} className={panel===s?'active':''} aria-expanded={panel===s} onClick={()=>P(panel===s?'':s)}>{i===2?<Columns3 size={16}/>:<SlidersHorizontal size={16}/>}{s}</button>)}
{active&&<button onClick={reset}>Bỏ lọc</button>}
<button className="export" disabled={!rows.length} onClick={()=>csv(picked.length?picked:sorted)}><Download size={16}/>Xuất CSV ({picked.length||rows.length})</button></div>
{panel&&<div className="subpanel">{panel==='Giao dịch'?<>
<div className="checks">{['Đang xử lý','Hoàn thành','Đã hủy / không sửa'].map((s,i)=><label key={s}><input type="checkbox" checked={f.groups.includes(i)} onChange={()=>set({...f,groups:toggle(f.groups,i)})}/>{s}</label>)}</div>
<div className="ranges">{(['from','to','since','until'] as const).map((k,i)=><label key={k}>{['Nhận từ','Nhận đến','Cập nhật từ','Cập nhật đến'][i]}<input type="date" value={f[k]} onChange={e=>set({...f,[k]:e.target.value})}/></label>)}<label>Người nhận<select value={f.owner} onChange={e=>set({...f,owner:e.target.value})}><option value="">Tất cả</option>{opts(names)}</select></label></div></>:panel==='Lọc hàng hóa'?<label>Thiết bị, sê-ri, mã hàng hoặc dịch vụ<input value={f.product} onChange={e=>set({...f,product:e.target.value})}/></label>:<div className="checks">{columns.slice(1).map((k,i)=><label key={k}><input type="checkbox" checked={!hidden.includes(k)&&(more||i<6)} onChange={()=>{if(!more&&i>=6){M(true);H([...hidden,...columns.slice(7).filter(v=>v!==k)])}else H(toggle(hidden,k))}}/>{k}</label>)}</div>}</div>}
<div className="sums"><span>{rows.length} phiếu</span><span>Cần trả <b>{sum(net)}</b></span><span>Đã trả <b>{sum(x=>x.paid||0)}</b></span><span>Còn lại <b>{sum(balance)}</b></span></div>
{!rows.length?<div className="empty">Không có phiếu phù hợp.<button onClick={reset}>Xóa bộ lọc</button></div>:<>
<div className="scrollgrid"><table><thead><tr><th><input type="checkbox" aria-label="Chọn trang" checked={all} onChange={()=>C(all?chosen.filter(id=>!shown.some(x=>x.id===id)):[...new Set([...chosen,...shown.map(x=>x.id)])])}/></th>{cols.map(k=><th key={k}><button onClick={()=>{D(sort===k&&!desc);Y(k);B(0)}}>{k}{sort===k?(desc?' ↓':' ↑'):''}</button></th>)}<th/></tr></thead>
<tbody>{shown.map(x=><tr key={x.id} onClick={()=>open(x)} className={chosen.includes(x.id)?'selectedRow':''}><td onClick={e=>e.stopPropagation()}><input type="checkbox" aria-label={'Chọn '+code(x)} checked={chosen.includes(x.id)} onChange={()=>C(toggle(chosen,x.id))}/></td>
{cols.map(k=><td key={k} data-label={k}>{k==='Thiết bị'?<button><div><strong>{x.device}</strong><small>{code(x)} · {x.branch}</small></div></button>:k==='Khách hàng'?<>{x.name}<small>{x.phone}</small></>:k==='Tiến độ'?<Status x={x}/>:k==='Kỹ thuật viên'?x.tech||'Chưa phân công':k==='Hẹn trả'?<span className={x.state<6&&x.due&&x.due<day()?'red':''}>{x.due===day()?'Hôm nay':date(x.due)}</span>:k==='Thời gian'?date(x.received):k==='Cập nhật'?date(x.updated):k==='Người nhận'?x.receiver:amount(+val(x,k))}</td>)}<td><ChevronRight size={16}/></td></tr>)}</tbody></table></div>
<div className="bar pager"><select aria-label="Số dòng" value={size} onChange={e=>{N(+e.target.value);B(0)}}>{[5,10,15,30,50].map(n=><option key={n} value={n}>{n} dòng</option>)}</select>{!!picked.length&&<button onClick={()=>C([])}>Bỏ chọn {picked.length}</button>}<button className="export" disabled={!idx} onClick={()=>B(idx-1)} aria-label="Trước"><ChevronLeft/></button>{idx+1} / {pages}<button disabled={idx+1>=pages} onClick={()=>B(idx+1)} aria-label="Sau"><ChevronRight/></button></div></>}</div>
}
export function Repair({value,products,role,save,invoice,order,blocked}:{value:Ticket,products:Product[],role:number,save:(x:Ticket)=>void,invoice:(x:Ticket)=>void,order:(x:Ticket)=>void,blocked:boolean}){
const [x,X]=useState(value),[tab,T]=useState(0),[msg,M]=useState('')
const closed=x.state>=6,editor=!closed&&role!==2,lines=x.services||[]
function patch(d:Partial<Ticket>){X({...x,...d});M('')}
function line(i:number,d:Partial<Service>){patch({services:lines.map((l,j)=>i===j?{...l,...d}:l)})}
function add(p?:Product){patch({services:[...lines,{code:p?.code||'DV'+(lines.length+1),name:p?.name||'',price:Number(p?.sale||0),qty:1,tech:x.tech,done:'',note:''}]})}
function commit(n=x.state,action=''){
if(!x.name.trim()||!x.device.trim()||!x.issue.trim()||!/^\d{9,11}$/.test(x.phone))return M('Kiểm tra tên khách, số điện thoại, thiết bị và tình trạng lỗi.')
if(lines.some(l=>!l.name.trim()||!Number.isInteger(l.qty)||l.qty<=0||!Number.isInteger(l.price)||l.price<0))return M('Điền tên, số lượng nguyên dương và đơn giá hợp lệ cho từng dòng.')
if([+x.price,x.paid||0,x.discount||0].some(v=>!Number.isSafeInteger(v)||v<0)||balance(x)<0)return M('Kiểm tra tiền công, giảm giá và số đã thu. Không được thu vượt tổng tiền.')
if((n===8||n===7)&&lines.some(l=>l.order))return M('Có linh kiện đã nhập. Hãy đối soát đơn trước khi hủy.')
if((n===8||n===7)&&x.paid)return M('Cần xử lý khoản đã thu trước khi đóng phiếu.')
if(blocked&&[5,7,8].includes(n))return M('Còn đơn linh kiện chưa nhập. Xử lý đơn trong mục Đặt hàng trước.')
if([7,8].includes(n)&&!confirm(n===7?'Trả máy không sửa?':'Hủy yêu cầu sửa chữa?'))return
const updated=stamp(),next={...x,state:n,updated,...n===5?{completed:x.completed||updated,services:lines.map(l=>({...l,done:l.done||day()}))}:{}}
if(!closed){save(next);X(next)}
M(n===x.state?'Đã lưu trong phiên':'Đã chuyển sang '+labels[n])
if(action==='bill')invoice(next)
if(action==='order')order(next)
}
return <div className="job"><div className="row"><div><h3>{x.device}</h3><small>{code(x)} · {x.branch}</small></div><Status x={x}/></div>
<div className="bar">{['Thông tin','Dịch vụ & linh kiện','Thanh toán'].map((s,i)=><button key={s} className={tab===i?'active':''} onClick={()=>T(i)}>{s}{i===1&&lines.length?' ('+lines.length+')':''}</button>)}</div>
{tab===0?<><div className="sums"><span>Nhận · {date(x.received)}</span><span>Cập nhật · {date(x.updated)}</span>{x.completed&&<span>Hoàn tất · {date(x.completed)}</span>}</div>
<fieldset disabled={!editor}><h4><UserRound size={18}/>Khách hàng và tiếp nhận</h4>
<div className="fields"><label>Tên khách<input value={x.name} onChange={e=>patch({name:e.target.value})}/></label><label>Điện thoại<input value={x.phone} onChange={e=>patch({phone:e.target.value})}/></label>
<label>Người nhận<select value={x.receiver} onChange={e=>patch({receiver:e.target.value})}>{opts(names)}</select></label><label>Nơi tiếp nhận<select value={x.place} onChange={e=>patch({place:e.target.value})}>{opts(['Tại cửa hàng','Tại nhà khách','Qua vận chuyển'])}</select></label></div>
<h4><ClipboardList size={18}/>Thiết bị · {x.type}</h4>
<div className="fields"><label>Tên máy / cấu hình<input value={x.device} onChange={e=>patch({device:e.target.value})}/></label><label>Số sê-ri<input value={x.serial} onChange={e=>patch({serial:e.target.value})}/></label></div>
<label>Tình trạng máy<textarea value={x.issue} onChange={e=>patch({issue:e.target.value})}/></label>
<label>Phụ kiện đi kèm<input value={x.extras} onChange={e=>patch({extras:e.target.value})}/></label>
<div className="fields"><label>Kỹ thuật viên<select value={x.tech} onChange={e=>patch({tech:e.target.value})}><option value="">Chưa phân công</option>{opts(techs)}</select></label><label>Ngày hẹn trả<input type="date" value={x.due} onChange={e=>patch({due:e.target.value})}/></label></div>
<label>Ghi chú nội bộ<textarea value={x.note||''} onChange={e=>patch({note:e.target.value})}/></label></fieldset>
{x.images.map((src,i)=><img key={i} src={src} width="150" alt="Khi nhận máy"/>)}</>:tab===1?<><h4>Bảng giá chung</h4>
<fieldset disabled={!editor}><label>Tiền công cơ bản (₫)<input type="number" min="0" value={x.price} onChange={e=>patch({price:e.target.value})}/></label>
{lines.map((l,i)=><div className="part" key={i}><div className="row"><strong>{l.code} · {amount(l.qty*l.price)}</strong>{editor&&!l.order&&<button aria-label="Xóa dòng" onClick={()=>patch({services:lines.filter((_,j)=>j!==i)})}><Trash2 size={18}/></button>}</div>
<label>Tên hàng / dịch vụ<input disabled={!!l.order} value={l.name} onChange={e=>line(i,{name:e.target.value})}/></label>
<div className="fields"><label>Số lượng<input disabled={!!l.order} type="number" min={1} value={l.qty||''} onChange={e=>line(i,{qty:+e.target.value})}/></label><label>Đơn giá<input disabled={!!l.order} type="number" min={0} value={l.price} onChange={e=>line(i,{price:+e.target.value})}/></label>
<label>Kỹ thuật viên<select value={l.tech} onChange={e=>line(i,{tech:e.target.value})}><option value="">Chưa phân công</option>{opts(techs)}</select></label><label>{l.done?'Đã xong':'Đang xử lý'} · Ngày xong<input type="date" value={l.done} onChange={e=>line(i,{done:e.target.value})}/></label></div>
<label>Ghi chú<input value={l.note} onChange={e=>line(i,{note:e.target.value})}/></label></div>)}
{editor&&<><label>Thêm hàng từ kho<select value="" onChange={e=>add(products.find(p=>p.code===e.target.value))}><option value="" disabled>Chọn linh kiện có sẵn</option>{products.map(p=><option key={p.id} value={p.code}>{p.code} · {p.name} · {money(p.sale)}</option>)}</select></label><div className="shortcuts"><button className="outlineBtn" onClick={()=>add()}><Plus size={16}/>Thêm dịch vụ</button>{x.state<5&&<button className="outlineBtn" onClick={()=>commit(x.state,'order')}><Truck size={16}/>Đặt linh kiện</button>}</div></>}</fieldset></>:<>
<h4><ReceiptText size={18}/>Chi phí sửa chữa</h4><div className="pair">Công sửa máy<strong>{money(x.price)}</strong></div>
{lines.map((l,i)=><div className="pair" key={i}>{l.name} × {l.qty}<strong>{amount(l.qty*l.price)}</strong></div>)}
<div className="pair">Tổng tiền<strong>{amount(fee(x))}</strong></div>
<div className="fields mt-4"><label>Giảm giá (₫)<input disabled={closed||role!==0} type="number" min={0} value={x.discount||0} onChange={e=>patch({discount:+e.target.value})}/></label>
<label>Khách đã trả (₫)<input disabled={closed||role===1} type="number" min={0} value={x.paid||0} onChange={e=>patch({paid:+e.target.value})}/></label></div>
<div className="pair">Khách cần trả<strong>{amount(net(x))}</strong></div>{x.invoice&&<div className="pair">Mã hóa đơn<strong>{x.invoice}</strong></div>}</>}
<div className="jobfoot"><div className="row"><button onClick={()=>T(2)}>Còn phải thu <strong>{amount(balance(x))}</strong></button><button onClick={()=>csv([x])}><Download size={16}/>Xuất phiếu</button></div>
{msg&&<p role="status">{msg}</p>}
<div className="shortcuts">{!closed&&<button className="outlineBtn" onClick={()=>commit()}><Check size={16}/>Lưu</button>}
{editor&&paths[x.state].filter(n=>n!==6).map(n=><button className={n===7||n===4?'outlineBtn':'primary'} key={n} onClick={()=>commit(n)}>{['','Bắt đầu kiểm tra','Chờ khách duyệt giá',x.state===4?'Tiếp tục sửa':'Khách duyệt · Bắt đầu sửa','Chờ linh kiện','Hoàn tất sửa chữa','','Trả máy, không sửa'][n]}</button>)}
{x.state===5&&role!==1&&<button className="primary" onClick={()=>commit(5,'bill')}>Thanh toán & trả máy</button>}
{!closed&&role===0&&<button className="red" onClick={()=>commit(8)}>Hủy phiếu</button>}</div></div></div>
}
