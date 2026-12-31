"use client"
import {useGuard} from './close'
import {Photos} from './photos'
import {parts} from './purchase'
import {Direct,orders,Order} from './direct'
import {blank,passes,Transactions,Repair,stamp,net} from './repair'
import Revenue from './revenue'
import {ChartColumn,Truck,ClipboardList,Clock3,CircleCheck,TriangleAlert,Users,ChevronsUpDown,ArrowUpDown} from 'lucide-react'
import Invoices,{Bill} from './invoices'
import {ReceiptText,PackagePlus} from 'lucide-react'
import {Button} from "../components/ui/button"
import {useState as state,useRef,useEffect,FormEvent} from "react"
import {Wrench,Package,Store,ChevronDown,ChevronLeft,ChevronRight,Plus,Search,SlidersHorizontal,Moon,Sun,UserRound,Monitor,Laptop,Printer,Computer,CalendarDays,X,Info,LogOut,ArrowRight,ShieldCheck,Calculator,Columns3,List,Box,MapPin,ImagePlus} from 'lucide-react'
import {branches,roles,states,paths,categories,techs,day,money,tickets,products,Ticket,Product} from '../services/demo'
const colors=['#3376f6','#9061e9','#ef9714','#12ad89','#e2694c','#06a1c2','#219456','#828ea1','#df4964']
const fmt=(s:string)=>s?s.split('-').reverse().join('/'):'Chưa hẹn'
const clean=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d')
const match=(q:string,...values:string[])=>clean(values.join(' ')).includes(clean(q.trim()))
const options=(items:string[])=>items.map(x=><option key={x}>{x}</option>)
const logo=<div className="brand"><svg width="39" height="38" viewBox="0 0 40 38"><path fill="#2563eb" d="M0 4h11l9 17 9-17h11L23 35h-6Z"/><path fill="#75bcff" d="M15 4h10l-5 10Z"/></svg><div>Vũ Trang<small>COMPUTER</small></div></div>
function Icon({type}:{type:string}){const I=type==='Laptop'?Laptop:type==='Màn hình'?Monitor:type==='Máy tính bàn'?Computer:type==='Máy in'?Printer:Box;return <span className={'device d'+categories.indexOf(type)}><I size={21}/></span>}
function Field({title,k,value='',list,type='text',req=false,max,change}:{title:string,k:string,value?:string,list?:string[],type?:string,req?:boolean,max?:number,change?:(s:string)=>void}){
const props={name:k,required:req,defaultValue:value,onChange:(e:any)=>change?.(e.target.value)}
return <label>{title}{req&&<b className="red"> *</b>}{list?<select {...props}><option value="">Chọn {title.toLowerCase()}</option>{options(list)}</select>:<input {...props} type={type} min={type==='number'?0:undefined} maxLength={max} pattern={type==='tel'?'[0-9]{9,11}':type==='text'&&req?'.*\\S.*':undefined} title={type==='tel'?'Nhập 9 đến 11 chữ số':undefined}/>}</label>}
export default function App(){
const [role,R]=state(0),[goods,G]=state(false),[dark,D]=state(false),[branch,B]=state(''),[q,Q]=state(''),[filter,F]=state(''),[list,L]=state(true),[ts,T]=state<Ticket[]>([]),[ps,P]=state(products),[modal,M]=state(''),[t,A]=state<Ticket>(),[p,E]=state<Product>(),[imgs,I]=state<string[]>([]),[err,H]=state(''),[warn,W]=state(false),[busy,U]=state(false),[ready,J]=state(false)
const [report,setReport]=state(false)
const [billing,showBilling]=state(false),[bills,setBills]=state<Bill[]>([]),[invoiceKey,setKey]=state(0)
const [direct,DPage]=state(true),[os,O]=state(orders),[tech,K]=state(''),[metric,Z]=state(0),[sort,Y]=state(false)
const [advanced,setAdvanced]=state(blank),[source,setSource]=state<Ticket>()
function receive(o:Order){
 T(old=>old.map(x=>x.id===o.ticket&&o.step===3?{...x,invoice:o.ref,updated:stamp()}:x.id===o.ticket&&!x.services?.some(l=>l.order===o.id)?{...x,updated:stamp(),services:[...x.services||[],...parts(o,x.tech)]}:x))
}
useEffect(()=>{window.scrollTo(0,0)},[direct,goods,billing,report])
const operator=role===0?'Phúc Khang':role===1?'Minh Khang':'Thu Hà'
function invoice(item?:Product,repair?:Ticket){
 if(role===1)return;setReport(false);DPage(false)
 E(item);A(repair);M('');showBilling(true);setKey(k=>k+1)
}
function saveBill(b:Bill){
 setBills(old=>[b,...old])
 if(b.ticket){
 T(ts.map(x=>x.id===b.ticket?{...x,state:6,invoice:b.ref,paid:b.lines.reduce((s,l)=>s+l.qty*l.price,0),updated:stamp()}:x))
 O(old=>old.map(o=>o.ticket===b.ticket&&[2,3].includes(o.step)?{...o,step:4,ref:b.ref,time:stamp()}:o))
 }
}
function addProduct(){DPage(false);showBilling(false);G(true);reset();I([]);A(undefined);E(undefined);M('Thêm hàng hóa')}
const board=useRef<HTMLDivElement>(null)
const {dialog,events,request,prompt}=useGuard(modal,()=>M(''),imgs,busy)
useEffect(()=>{T(tickets().map((x,i)=>({...x,receiver:techs[i%3],place:'Tại cửa hàng',received:day(-Math.floor(i/3))+' 0'+(9-i%3)+':15',paid:i===8?200000:0})));J(true)},[])
useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close();dialog.current?.scrollTo(0,0);H('');W(false)},[modal])
const overdue=(x:Ticket)=>!!x.due&&x.due<day()&&x.state<6
const metrics=['Tất cả phiếu','Đang xử lý','Chờ trả máy','Trễ hẹn']
const group=(x:Ticket,i:number)=>[true,x.state<5,x.state===5,overdue(x)][i]
const scope=ts.filter(x=>!branch||x.branch===branch)
const admin=role===0,write=role!==2,title=goods?'Hàng hóa':'Yêu cầu sửa chữa',visible=scope.filter(x=>passes(x,advanced)&&group(x,metric)&&(!tech||(x.tech||'Chưa phân công')===tech)&&(!filter||states[x.state]===filter)&&match(q,x.name,x.phone,x.device,'SC'+x.id,'YCSC'+String(x.id).padStart(6,'0'),x.serial,x.issue,x.tech,x.receiver||'')).sort((a,b)=>sort?(a.due||"9999").localeCompare(b.due||"9999"):b.id-a.id),items=ps.filter(x=>(!filter||x.category===filter)&&match(q,x.name,x.code,x.barcode,x.brand))
function reset(){setAdvanced(blank);K('');Z(0);Y(false);Q('');F('');board.current?.scrollTo(0,0)}
function open(x:Ticket){G(false);A(x);M('Yêu cầu sửa chữa')}
function detail(x:Product){E(x);M('Chi tiết hàng hóa')}
function add(){I([]);A(undefined);E(undefined);M(goods?'Thêm hàng hóa':'Tiếp nhận máy')}
function save(e:FormEvent<HTMLFormElement>){
e.preventDefault();if(busy)return;const data=new FormData(e.currentTarget),v=(k:string)=>String(data.get(k)??'').trim()
if(goods&&admin){
if(ps.some(x=>x.id!==p?.id&&x.code.toLowerCase()===v('code').toLowerCase()))return H('Mã hàng đã tồn tại. Hãy chọn mã khác.')
let row={id:p?.id??ps.length,name:v('name'),code:v('code'),barcode:v('barcode'),category:v('category'),brand:v('brand'),cost:v('cost'),sale:v('sale'),stock:[v('s0'),v('s1')],serial:data.has('serial'),warranty:v('warranty'),description:v('description'),images:imgs}
P([row,...ps.filter(x=>x.id!==row.id)])
}else if(!goods&&write){
if(!v('issue'))return H('Vui lòng nhập tình trạng lỗi.')
let row={received:stamp(),place:v("place"),receiver:v("receiver"),note:v("note"),id:ts[0].id+1,device:v('device')||v('type'),name:v('name'),phone:v('phone'),branch:v('branch'),type:v('type'),state:0,issue:v('issue'),price:v('price'),serial:v('serial'),extras:v('extras'),tech:v('tech'),invoice:'',due:v('due'),images:imgs}
T([row,...ts]);if(branch)B(row.branch);L(true)
}
reset();M('')
}











async function upload(files:FileList|null){
if(!files)return
U(true);H('')
try{const a=await Promise.all(Array.from(files).map(f=>new Promise<string>((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result));reader.onerror=no;reader.readAsDataURL(f)})));I([...imgs,...a])}catch{H('Không đọc được ảnh, vui lòng chọn lại.')}finally{U(false)}
}
const images=(arr:string[])=><div className="flex gap-2 flex-wrap">{arr.map((s,i)=><img key={i} src={s} alt={'Ảnh '+(i+1)} className="w-28 rounded-lg"/>)}</div>
const form=modal==='Tiếp nhận máy'||modal==='Thêm hàng hóa'||modal==='Sửa hàng hóa'
const nav=<>{[Wrench,Package].map((Ic,i)=><button key={i} className={!report&&!direct&&!billing&&goods===!!i?'active':''} onClick={()=>{setReport(false);showBilling(false);DPage(false);G(!!i);reset()}}><Ic/>{i?'Hàng hóa':'Sửa chữa'}</button>)}<button className={direct?'active':''} onClick={()=>{setReport(false);setSource(undefined);DPage(true);showBilling(false);reset()}}><Truck/>Đặt hàng</button>{role!==1&&<button className={billing?'active':''} onClick={()=>{if(!billing)invoice()}}><ReceiptText/>Hóa đơn</button>}{role!==1&&<button className={report?'active':''} onClick={()=>{DPage(false);showBilling(false);setReport(true)}}><ChartColumn/>Doanh thu</button>}</>
return <div className={dark?'shell dark':'shell'}>
<aside>{logo}<small>VẬN HÀNH</small>{nav}<div className="demo"><strong><Info size={17}/> Bản demo</strong>Chưa kết nối KiotViet. Tải lại trang sẽ xóa thay đổi.</div><button onClick={()=>M('Đăng nhập demo')}><UserRound/>Đổi vai trò</button><button onClick={()=>M('Đã đăng xuất')}><LogOut/>Đăng xuất</button></aside>
<header><div className="branch"><Store/><select aria-label="Chi nhánh" value={branch} onChange={e=>{setSource(undefined);B(e.target.value);if(billing)invoice()}}><option value="">Tất cả chi nhánh</option>{options(branches)}</select><ChevronDown size={16}/></div><div className="grow"/><button aria-label="Đổi giao diện" onClick={()=>D(!dark)}>{dark?<Sun/>:<Moon/>}</button><button className="profile" onClick={()=>M('Đăng nhập demo')}><span className="avatar">{admin?'PK':role===1?'MK':'TH'}</span><div>{operator}<small>{roles[role]}</small></div><ChevronDown size={16}/></button></header>
<main><div className="mobile">Bản demo • Dữ liệu mất khi tải lại trang</div>
 {report&&role!==1?<Revenue key={branch} collect={code=>setBills(old=>old.map(b=>b.code===code?{...b,paid:b.lines.reduce((n,l)=>n+l.qty*l.price,0)}:b))} bills={bills} tickets={ts} orders={os} branch={branch}/>:direct?<Direct products={ps} key={branch+'-'+(source?.id||0)} initial={source} tickets={ts} link={receive} open={open} all={os} operator={operator} update={O} branch={branch} role={role}/>:billing&&role!==1?<Invoices key={invoiceKey} branch={branch} operator={operator} bills={bills} save={saveBill} products={ps} tickets={ts.filter(x=>!os.some(o=>o.ticket===x.id&&[0,1,6].includes(o.step)))} product={p} ticket={t}/>:<>
<div className="row heading quick"><h1>{title}</h1><div className="shortcuts">{admin&&!goods&&<button className="outlineBtn" onClick={addProduct}><PackagePlus size={18}/>Thêm hàng hóa</button>}{role!==1&&<button className="outlineBtn" onClick={()=>invoice()}><ReceiptText size={18}/>Xuất hóa đơn</button>}{(goods?admin:write)&&<Button onClick={add}><Plus/>{goods?'Thêm hàng hóa':'Tiếp nhận máy'}</Button>}</div></div>
{!goods&&<div className="metrics">{[ClipboardList,Clock3,CircleCheck,TriangleAlert].map((Ic,i)=><button key={i} aria-pressed={metric===i} className={'metric m'+i} onClick={()=>{reset();Z(i===metric?0:i);L(true)}}><span><Ic size={23}/></span><div>{metrics[i]}<strong>{scope.filter(x=>group(x,i)).length}</strong></div></button>)}</div>}
<div className={'panel '+(!goods&&!list?'asBoard':'')}>
<div className="row tools"><div className="search"><Search/><input placeholder={goods?'Tìm tên, mã hàng, mã vạch…':'Tìm mã phiếu, khách, SĐT…'} value={q} onChange={e=>Q(e.target.value)}/>{q&&<button aria-label="Xóa tìm kiếm" onClick={()=>Q('')}><X/></button>}</div>
<div className="filter"><SlidersHorizontal/><select aria-label="Lọc" value={filter} onChange={e=>{F(e.target.value);board.current?.scrollTo(0,0)}}><option value="">{goods?'Tất cả nhóm':'Trạng thái'}</option>{options(goods?categories:states)}</select><ChevronDown size={15}/></div>
{!goods&&<><div className="filter tech"><Users/><select value={tech} aria-label="Kỹ thuật viên" onChange={e=>K(e.target.value)}><option value="">Kỹ thuật viên</option>{options([...techs,'Chưa phân công'])}</select><ChevronDown/></div><div className="grow"/><div className="switch">{[List,Columns3].map((Ic,i)=><button aria-label={i?'Kanban':'Danh sách'} className={list===!i?'chosen':''} key={i} onClick={()=>L(!i)}><Ic/>{i?'Kanban':'Danh sách'}</button>)}</div>
{!list&&!filter&&<div className="arrows">{[ChevronLeft,ChevronRight].map((Ic,i)=><button key={i} aria-label={i?'Sang phải':'Sang trái'} onClick={()=>board.current?.scrollBy({left:(i?1:-1)*((board.current?.firstElementChild?.clientWidth||280)+16),behavior:'smooth'})}><Ic/></button>)}</div>}</>}</div>
{!ready?'Đang tải…':(goods||!list)&&!(goods?items:visible).length?<div className="empty">Không có {goods?'hàng hóa':'phiếu'} phù hợp.<button onClick={reset}>Xóa bộ lọc</button></div>:goods?<div className="table"><table><thead><tr><th>Hàng hóa</th><th>Nhóm hàng</th>{role!==1&&<th>Giá vốn</th>}<th>Giá bán</th>{branches.map(b=>(!branch||branch===b)&&<th key={b}>{b}</th>)}</tr></thead><tbody>{items.map(x=><tr key={x.id} onClick={()=>detail(x)}><td><button>{x.images[0]?<img className="size-11 rounded-lg object-cover" src={x.images[0]} alt=""/>:<Icon type={x.category}/>}<div>{x.name}<small>{x.code}</small></div></button></td><td>{x.category}</td>{role!==1&&<td>{money(x.cost)}</td>}<td>{money(x.sale)}</td>{x.stock.map((v,i)=>(!branch||branch===branches[i])&&<td key={i}>{v}</td>)}</tr>)}</tbody></table></div>:list?<Transactions rows={visible} open={open} f={advanced} set={setAdvanced} reset={reset}/>:









<div className="board" ref={board}>{states.map((s,i)=>{
let rows=visible.filter(x=>x.state===i)
if(filter&&s!==filter||!filter&&i>=6&&!rows.length)return null
return <section key={s}><h2><i style={{background:colors[i]}}/>{s}<span>{rows.length}</span></h2>
{!rows.length&&<small className="text-center p-6">Chưa có phiếu</small>}
{rows.map(x=><button key={x.id} className="card" onClick={()=>open(x)}>
<div className="row"><span className="code">SC{x.id}</span><small className="flex items-center gap-1"><MapPin size={14}/>{x.branch}</small></div>
<div className="deviceRow"><Icon type={x.type}/><strong>{x.device}</strong></div>
<p>{x.issue}</p><div className="customer"><UserRound size={16}/>{x.name}</div>
<footer><span className={x.due&&x.due<day()&&i<5?'red':''}><CalendarDays size={16}/>{fmt(x.due)}</span>{x.tech?<span title={x.tech} className={'avatar a'+techs.indexOf(x.tech)}>{x.tech.split(' ').map(w=>w[0])}</span>:<small>Chưa phân công</small>}</footer>
</button>)}</section>})}</div>}
</div></>}</main><nav>{nav}</nav>
<dialog aria-label={modal} className={form?(goods?"productModal":"intakeModal"):modal==="Yêu cầu sửa chữa"?"wide":""} ref={dialog} onCancel={e=>{if(busy||modal==='Đã đăng xuất')e.preventDefault();else M('')}} {...(form?events:{})}><div className="row top"><h3>{modal}</h3>{modal!=='Đã đăng xuất'&&<button disabled={busy} aria-label="Đóng" onClick={()=>form?request():M('')}><X/></button>}</div>
{(modal==='Đăng nhập demo'||modal==='Đã đăng xuất')?<><p>Chọn vai trò để dùng thử</p>{[ShieldCheck,UserRound,Calculator].map((Ic,i)=><button className="role" key={i} onClick={()=>{setReport(false);DPage(false);R(i);showBilling(false);M('');reset()}}><Ic/>{roles[i]}<ArrowRight className="ml-auto"/></button>)}</>:form?
<form onSubmit={save} onChange={e=>{H('');let f=e.currentTarget;if(goods)W(+f.sale.value<+f.cost.value&&!!f.sale.value)}}>
{goods?<div className="productBody"><Photos images={imgs} change={I} busy={busy} setBusy={U}/><div><h4>Thông tin hàng hóa</h4><div className="fields">
<Field title="Tên hàng" k="name" req value={p?.name}/><Field title="Mã hàng" k="code" req value={p?.code}/>
<Field title="Mã vạch" k="barcode" max={16} value={p?.barcode}/><Field title="Nhóm hàng" k="category" list={categories} req value={p?.category}/>
<Field title="Thương hiệu" k="brand" value={p?.brand}/><Field title="Mô tả" k="description" value={p?.description}/></div>
<h4>Giá và tồn kho</h4><div className="fields"><Field title="Giá vốn (₫)" k="cost" type="number" req value={p?.cost}/><Field title="Giá bán (₫)" k="sale" type="number" req value={p?.sale}/>
{branches.map((b,i)=><Field key={b} title={'Tồn tại '+b} k={'s'+i} type="number" req value={p?.stock[i]}/>)}</div>
{warn&&<p className="red">Giá bán đang thấp hơn giá vốn.</p>}
<div className="fields items-center"><label className="flex gap-2 my-4"><input type="checkbox" name="serial" defaultChecked={p?.serial}/>Theo dõi số sê-ri</label>
<Field title="Bảo hành (tháng)" type="number" k="warranty" value={p?.warranty}/></div></div></div>:<>
<div className="fields"><Field title="Chi nhánh" k="branch" list={branches} req value={branch}/><Field title="Người nhận" k="receiver" list={['Phúc Khang',...techs,'Thu Hà']} req value={operator}/><Field title="Nơi tiếp nhận" k="place" list={['Tại cửa hàng','Tại nhà khách','Qua vận chuyển']} req value="Tại cửa hàng"/>
<Field title="Số điện thoại" k="phone" type="tel" req change={v=>{const x=ts.find(y=>y.phone===v);if(x)(dialog.current!.querySelector('input[name=name]') as HTMLInputElement).value=x.name}}/>
<Field title="Tên khách hàng" k="name" req/><Field title="Loại máy" k="type" list={[...categories.slice(0,3),'Máy in','Khác']} req/>
<Field title="Tên máy" k="device"/><Field title="Số sê-ri" k="serial"/></div>
<label>Tình trạng lỗi *<textarea name="issue" required placeholder="Mô tả lỗi và tình trạng bên ngoài của máy"/></label><Field title="Phụ kiện kèm theo" k="extras"/>
<div className="fields"><Field title="Ngày hẹn trả" k="due" type="date"/><Field title="Công dự kiến (₫)" k="price" type="number"/><Field title="Kỹ thuật viên" k="tech" list={techs}/></div><label>Ghi chú nội bộ<textarea name="note"/></label></>}
{!goods&&<><label className="upload"><ImagePlus/>Ảnh lúc nhận<input hidden type="file" multiple accept="image/*" onChange={e=>upload(e.target.files)}/></label>{images(imgs)}
{imgs.length>0&&<button type="button" onClick={()=>I([])}>Xóa ảnh</button>}</>}
{err&&<p className="red">{err}</p>}<div className="actions"><button disabled={busy} type="button" onClick={request}>Đóng</button><Button disabled={busy}>{goods?'Lưu hàng hóa':'Tạo phiếu'}</Button></div></form>
:p&&goods?<>{images(p.images)}<h4>{p.name}</h4>{Object.entries({'Mã hàng':p.code,'Nhóm hàng':p.category,'Thương hiệu':p.brand,'Mã vạch':p.barcode,...(role!==1?{'Giá vốn':money(p.cost)}:{}),'Giá bán':money(p.sale),[branches[0]]:p.stock[0],[branches[1]]:p.stock[1],'Theo dõi sê-ri':p.serial?'Có':'Không','Bảo hành':p.warranty&&p.warranty+' tháng','Mô tả':p.description}).map(([k,v])=><div className="pair" key={k}>{k}<strong>{v||'—'}</strong></div>)}
{role!==1&&<button className="outlineBtn mt-5" onClick={()=>invoice(p)}><ReceiptText size={18}/>Xuất hóa đơn</button>}{admin&&<button className="primary mt-5" onClick={()=>{I(p.images);M('Sửa hàng hóa')}}>Sửa hàng hóa</button>}</>:t?<Repair key={t.id} value={t} products={ps} role={role} blocked={os.some(o=>o.ticket===t.id&&[0,1,6].includes(o.step))} save={next=>{A(next);T(old=>old.map(x=>x.id===next.id?next:x))}} invoice={x=>invoice(undefined,x)} order={x=>{setSource({...x});M('');DPage(true);showBilling(false);if(branch)B(x.branch);window.scrollTo(0,0)}}/>:null}</dialog>{prompt}</div>}