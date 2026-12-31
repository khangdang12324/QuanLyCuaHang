import {useState} from 'react'
import {CreateOrder,InboxView,Specs,lines,total,type Purchase} from './purchase'
import {Inbox} from 'lucide-react'
import type {Product} from '../services/demo'
import {StageArt} from './stage-art'
import {Printer,Monitor,HardDrive,MemoryStick,Usb,BatteryMedium,Package,X,Wrench,Clock3,ChevronRight,Plus,ChevronDown,Search,CheckCircle2,RefreshCw,Link2,ShieldAlert} from 'lucide-react'
import {branches,money,Ticket,Service} from '../services/demo'
import {stamp} from './repair'
function ProductIcon({name}:{name:string}){
 const Icon=/mực|in /i.test(name)?Printer:/màn|lcd/i.test(name)?Monitor:/ssd|hdd/i.test(name)?HardDrive:/ram/i.test(name)?MemoryStick:/usb|thẻ/i.test(name)?Usb:/pin/i.test(name)?BatteryMedium:Package
 return <span className="productIcon"><Icon size={21}/></span>
}
const norm=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
const stages=['Chờ đặt hàng','Đã đặt · Chờ nhập','Đã nhập · Chờ hóa đơn','Đã có hóa đơn · Chờ thanh toán','Hoàn tất','Đã từ chối','Tạm giữ']
const short=['Chờ đặt','Chờ nhập','Chờ hóa đơn','Chờ thanh toán','Hoàn tất','Từ chối','Tạm giữ']
export type Order=Purchase & {issued?:string,issuer?:string,id:number,name:string,branch:string,qty:number,price:number,cost:number,step:number,ref:string,reason:string,ticket?:number,previous?:number,time:string,supplier:string}
export const orders=():Order[]=>['Mực máy in Brother TN-2385','Màn hình laptop 15.6” FHD','SSD Kingston NV2 500 GB','RAM DDR4 16 GB','Bộ chuyển USB Bluetooth','Hộp mực Canon 337','Pin laptop 3 cell','Đầu đọc thẻ nhớ'].map((name,i)=>({id:1016-i,name,branch:branches[i%2],qty:i%2+1,price:[260000,1250000,900000,800000,150000,320000,720000,160000][i],cost:0,step:[0,1,2,1,4,5,3,6][i],ref:i===4?'HD1009':i===6?'HD1010':'',reason:i===5?'Khách đổi mẫu':i===7?'Thiếu thông tin nhà cung cấp':'',previous:0,ticket:i===1?1037:undefined,supplier:'',time:'2026-12-30 09:00'}))
export function Direct({products=[],operator,all,update,branch,role,tickets,link,initial,open}:{products?:Product[],operator?:string,all:Order[],update:(v:Order[])=>void,branch:string,role:number,tickets:Ticket[],link:(o:Order)=>void,initial?:Ticket,open:(x:Ticket)=>void}){
const [q,Q]=useState(''),[step,S]=useState(-1),[active,A]=useState(0),[adding,N]=useState(!!initial),[source,V]=useState(initial?.id||0),[queue,U]=useState(false),[msg,M]=useState(''),[cost,C]=useState(''),[ref,R]=useState(''),[why,W]=useState(''),[mode,G]=useState(''),[sup,H]=useState('')
const [inbox,view]=useState(false),[costs,prices]=useState<string[]>([])
if(inbox&&role===0)return <InboxView all={all} update={update} close={()=>{view(false);A(0);S(-1);Q('');M('')}}/>

const rows=all.filter(x=>(!branch||x.branch===branch)&&norm('DH'+x.id+' '+x.supplier+' '+(x.ticket?'SC'+x.ticket:'')+' '+lines(x).map(l=>l.name+' '+l.code).join(' ')+' '+x.ref+' '+(x.ticket?'YCSC'+String(x.ticket).padStart(6,'0'):'')).includes(norm(q.trim())))
const pending=tickets.filter(x=>(x.state===4||all.some(o=>o.ticket===x.id&&o.step<2))&&(!branch||x.branch===branch))
const filtered=rows.filter(x=>step===-1||step===7&&x.step<4||x.step===step)
function select(x:Order){A(active===x.id?0:x.id);G('');M('');W('');R('');C(String(x.cost||''));H(x.supplier);prices(lines(x).map(l=>String(l.cost)))}
function move(x:Order,action=''){
if(!action&&x.sent&&x.step===0)return M('Công ty nhận cần duyệt đơn trước.')
if(!action&&x.items&&x.step===1&&role===0&&costs.some(c=>!c||!Number.isSafeInteger(+c)||+c<0))return M('Kiểm tra giá nhập của từng mặt hàng.')
if(action&&action!=='restore'&&!why.trim())return M('Vui lòng ghi lý do.')
if(!action&&x.step===2&&x.ticket&&all.some(v=>v.ticket===x.ticket&&v.ref&&v.ref!==ref.trim()))return M('Dùng cùng mã hóa đơn cho các linh kiện thuộc một phiếu.')
if(!action&&x.step===2&&(!ref.trim()||all.some(v=>v.ref.toLowerCase()===ref.trim().toLowerCase()&&(!x.ticket||v.ticket!==x.ticket))))return M('Kiểm tra mã hóa đơn.')
if(!action&&x.step===1&&(!Number.isSafeInteger(+cost)||+cost<0))return M('Giá nhập không hợp lệ.')
if(!action&&x.ticket&&x.step===3)return M('Mở phiếu sửa chữa để thu tiền và trả máy cùng lúc.')
if(!action&&x.step===3&&!confirm('Đã nhận đủ '+money(String(total(x)))+' cho đơn DH'+x.id+' trong bản demo?'))return
const next={...x,...(x.step===2&&!action?{issued:stamp(),issuer:operator}:{}),step:action==='restore'?x.previous??0:action==='reject'?5:action==='hold'?6:x.step+1,previous:x.step,reason:action==='restore'?'':why.trim(),ref:x.step===2&&!action?ref.trim():x.ref,supplier:sup.trim(),cost:role!==1&&x.step===1&&!action?(x.items?+costs[0]:+cost):x.cost,items:x.items?.map((l,i)=>role===0&&x.step===1&&!action?{...l,cost:+costs[i]}:l),time:stamp()}
update(all.map(o=>o.id===x.id?next:o))
if(x.ticket&&!action&&[2,3].includes(next.step))link(next)
G('');S(-1);W('');R('');M('DH'+x.id+' · '+stages[next.step])
}
function start(id=0){V(id);N(true);M('')}
return <><div className="row heading dh"><h1>Đặt hàng</h1><div className="shortcuts">
{role===0&&<button className="outlineBtn" onClick={()=>view(true)}><Inbox size={17}/>Hộp đơn công ty <b>{all.filter(o=>o.sent&&o.step===0).length}</b></button>}
<button className="outlineBtn" aria-pressed={queue} onClick={()=>{U(!queue);N(false);M('')}}><Wrench size={16}/>{queue?'Vận hành':'YCSC chờ xử lý'} <b>{pending.length}</b></button>{role!==2&&<button className="primary" onClick={()=>adding?N(false):start()}><Plus/>{adding?'Đóng':'Tạo đơn'}</button>}</div></div>
{!queue&&<div className="pipeline">{short.slice(0,4).map((label,i)=><button className={'tone'+i} key={i} aria-pressed={step===i} onClick={()=>{S(step===i?-1:i);M('')}}><span>{i===0?'Chờ đặt / duyệt':label}<strong>{rows.filter(x=>x.step===i).length}</strong></span><StageArt index={i}/></button>)}</div>}
{msg&&(!active||adding||queue||!filtered.some(o=>o.id===active))&&<div className="notice" role="status">{msg}</div>}
{adding&&role!==2&&<CreateOrder products={products} all={all} branch={branch} operator={operator||''} tickets={tickets} initial={source} role={role} close={()=>N(false)} save={next=>{update([next,...all]);select(next);N(false);U(false);Q('');S(-1);M('Đã gửi DH'+next.id+' vào hộp chờ duyệt của '+next.supplier+' trong phiên demo.')}}/>}
{queue?<div className="panel">{!pending.length&&<p className="p-5">Không có máy chờ linh kiện.</p>}{pending.map(x=><div className="order" key={x.id}><div><strong>{x.device}</strong><small>SC{x.id} · {x.branch} · {x.issue}</small><small>{all.filter(o=>o.ticket===x.id&&o.step!==5).length} đơn liên quan</small></div><button onClick={()=>open(x)}>Mở phiếu</button>{role!==2&&<button className="primary" onClick={()=>start(x.id)}>Đặt linh kiện</button>}</div>)}</div>:<>
<div className="panel desk">
<div className="desktools"><div className="search"><Search size={18}/><input aria-label="Tìm đơn" placeholder="Tìm mã đơn, tên hàng, nhà cung cấp…" value={q} onChange={e=>Q(e.target.value)}/>{q&&<button aria-label="Xóa tìm kiếm" onClick={()=>Q('')}><X size={17}/></button>}</div>
<button className="refresh" onClick={()=>{Q('');S(-1);A(0);M('Đã tính lại từ dữ liệu trong phiên lúc '+stamp()+'. Chưa kết nối KiotViet.')}}><RefreshCw size={16}/>Làm mới</button></div>
<div className="segments">{[-1,7,4,5,6].map((v,i)=><button key={v} aria-pressed={step===v} onClick={()=>{S(v);M('')}}>{['Tất cả','Đang xử lý','Hoàn tất','Từ chối','Tạm giữ'][i]}<b>{rows.filter(x=>v===-1||v===7&&x.step<4||x.step===v).length}</b></button>)}{step>=0&&step<4&&<button aria-pressed="true" onClick={()=>S(-1)}>{short[step]}<X size={14}/></button>}</div>
<div className="gridline legend"><span>Hàng hóa</span><span>Chi nhánh</span><span>SL</span><span>Thành tiền</span><span>Trạng thái</span></div>
{!filtered.length&&<div className="emptyD"><Package/>Không có đơn phù hợp.<button className="primary" onClick={()=>{Q('');S(-1)}}>Xem tất cả</button></div>}
{filtered.map(x=><div key={x.id}><button className="gridline entry" aria-expanded={active===x.id} onClick={()=>select(x)}><span className="product"><ProductIcon name={x.name}/><span>{x.name}{x.items&&x.items.length>1?' + '+(x.items.length-1)+' mặt hàng':''}<small>DH{x.id}{x.sent?' · '+x.supplier:''}　·　{x.ticket?'YCSC'+String(x.ticket).padStart(6,'0'):'Đặt trực tiếp'}</small></span></span><span>{x.branch}</span><span>{x.qty}</span><strong>{money(String(total(x)))}</strong><span title={stages[x.step]} className={'stateD tone'+x.step}>{x.step===0?(x.sent?'Chờ duyệt':'Chờ đặt hàng'):short[x.step]}</span><ChevronDown size={17}/></button>
{active===x.id&&<div className="expanded"><h4>{x.sent&&x.step===0?'Chờ công ty duyệt':stages[x.step]}</h4>{msg&&<p className="notice" role="status">{msg}</p>}<Specs order={x} role={role}/><div className="row"><small>DH{x.id} · {x.time} · {x.supplier||'Chưa chọn nhà cung cấp'}</small><strong>{money(String(total(x)))}</strong></div>
{x.reason?<p className="notice">{x.step===5?'Từ chối':'Tạm giữ'} · {x.reason}</p>:<div className="trail">{short.slice(0,5).map((s,i)=><span key={s} className={x.step>=i?'done':''}>{i<x.step||x.step===4?<CheckCircle2 size={16}/>:i===x.step?<Clock3 size={16}/>:<ChevronRight size={16}/>}{i===0&&x.sent?'Chờ duyệt':s}</span>)}</div>}
{x.ref&&<p>Hóa đơn · {x.ref}</p>}
{!x.sent&&x.step===0&&role!==2&&<label>Nhà cung cấp<input value={sup} onChange={e=>H(e.target.value)}/></label>}
{x.step===1&&role===0&&x.items?.map((l,i)=><label key={i}>Giá nhập mỗi {l.unit} · {l.name}<input type="number" min="0" value={costs[i]??''} onChange={e=>prices(costs.map((c,j)=>i===j?e.target.value:c))}/></label>)}
{x.step===1&&role===0&&!x.items&&<label>Đơn giá nhập (₫)<input type="number" min="0" value={cost} onChange={e=>C(e.target.value)}/></label>}
{x.step===2&&role!==1&&<label>Mã hóa đơn KiotViet<input value={ref} onChange={e=>R(e.target.value)}/></label>}
{(mode==='hold'||x.step===6)&&<p className="notice">Tạm giữ sẽ dừng xử lý đơn để kiểm tra. Admin có thể khôi phục về bước trước đó.</p>}
{mode?<><label>Lý do {mode==='hold'?'tạm giữ':'từ chối'}<input value={why} onChange={e=>W(e.target.value)}/></label><div className="shortcuts"><button className="primary" onClick={()=>move(x,mode)}>Xác nhận</button><button onClick={()=>{G('');W('')}}>Quay lại</button></div></>:<div className="shortcuts">{x.step<4&&<>{x.sent&&x.step===0?<p>Đang chờ {x.supplier} duyệt đơn.</p>:(x.step>=2?role!==1:role!==2)?<button className="primary" onClick={()=>x.ticket&&x.step===3?open(tickets.find(t=>t.id===x.ticket)!):move(x)}>{x.ticket&&x.step===3?'Mở phiếu thanh toán':['Đã đặt nhà cung cấp','Đã nhập hàng','Chuyển hóa đơn','Xác nhận đã thanh toán'][x.step]}</button>:<p>{x.step>=2?'Chờ kế toán xác nhận':'Chờ nhân viên xử lý'}</p>}{role===0&&<><button className="outlineBtn" onClick={()=>G('hold')}>Tạm giữ</button>{x.step<2&&<button className="red" onClick={()=>G('reject')}>Từ chối / Hủy</button>}</>}</>}{role===0&&x.step===6&&<button className="primary" onClick={()=>move(x,'restore')}>Khôi phục đơn</button>}
<button className="outlineBtn" onClick={()=>M('Chưa kết nối API KiotViet. Không có dữ liệu nào được gửi.')}>Đồng bộ KiotViet</button>
{x.ticket&&<button onClick={()=>open(tickets.find(t=>t.id===x.ticket)!)}>Mở phiếu SC{x.ticket}</button>}</div>}</div>}</div>)}</div></>}</>
}
