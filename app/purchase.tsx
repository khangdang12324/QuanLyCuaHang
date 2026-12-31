import {useEffect,useState} from 'react'
import {Building2,Plus,Send,Trash2,X,Inbox} from 'lucide-react'
import {branches,type Product,type Ticket} from '../services/demo'
import {useGuard} from './close'
import type {Order} from './direct'
import {amount,stamp} from './repair'

export type Item={name:string,code:string,qty:number,price:number,cost:number,unit:string,note:string}
export type Purchase={items?:Item[],sent?:string,creator?:string,contact?:string,phone?:string,address?:string,deadline?:string,note?:string,priority?:string,approved?:string}
export function lines(o:Order):Item[]{return o.items??[{name:o.name,qty:o.qty,price:o.price,cost:o.cost,unit:'cái',code:'',note:''}]}
export function total(o:Order){return lines(o).reduce((s,l)=>s+l.qty*l.price,0)}
export function parts(o:Order,tech:string){return lines(o).map((l,i)=>({name:l.name,qty:l.qty,price:l.price,order:o.id,code:l.code||'DH'+o.id+'-'+(i+1),tech,done:'',note:l.note||'Nhập từ đơn DH'+o.id}))}
const empty=()=>({name:'',code:'',qty:'1',price:'',cost:'',unit:'cái',note:''})
const companyKey=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase()
export function companies(all:Order[]){return [...new Set(all.filter(o=>o.sent).map(o=>o.supplier))]}
export function CreateOrder({all,products,branch,operator,tickets,initial,role,close,save}:{all:Order[],products:Product[],branch:string,operator:string,tickets:Ticket[],initial:number,role:number,close:()=>void,save:(o:Order)=>void}){
 const [list,set]=useState([empty()]),[source,choose]=useState(initial)
 const ticket=tickets.find(t=>t.id===source)
 const {dialog,request,events,prompt}=useGuard('order',close,[])
 useEffect(()=>{dialog.current?.showModal()},[])
 function patch(i:number,fields:Partial<ReturnType<typeof empty>>){set(list.map((l,j)=>i===j?{...l,...fields}:l))}
 const sum=list.reduce((s,l)=>s+Number(l.qty)*Number(l.price),0)
 const suppliers=companies(all)
 return <><dialog aria-label="Tạo đơn đặt hàng" className="productModal purchase" ref={dialog} {...events}>
 <div className="row top"><h3>Tạo đơn đặt hàng</h3><button aria-label="Đóng" onClick={request}><X/></button></div>
 <form onSubmit={e=>{
  e.preventDefault()
  const data=new FormData(e.currentTarget),read=(s:string)=>String(data.get(s)||'').trim()
  const items=list.map(l=>({...l,name:l.name.trim(),qty:+l.qty,cost:+l.cost,price:+l.price}))
  const supplier=suppliers.find(n=>companyKey(n)===companyKey(read('supplier')))||read('supplier').replace(/\s+/g,' ')
  if(companyKey(supplier)==='vũ trang computer')return alert('Chọn công ty nhận khác bên gửi.')
  if(!Number.isSafeInteger(sum))return alert('Tổng tiền vượt giới hạn. Hãy kiểm tra số lượng và đơn giá.')
  const now=stamp()
  save({id:Math.max(0,...all.map(o=>o.id))+1,step:0,ticket:ticket?.id,branch:ticket?.branch||read('branch'),name:items[0].name,qty:items.reduce((n,l)=>n+l.qty,0),price:items[0].price,cost:items[0].cost,ref:'',reason:'',supplier,items,creator:operator,contact:read('contact'),phone:read('phone'),address:read('address'),deadline:read('deadline'),priority:read('priority'),note:read('note'),time:now,sent:now})
 }}>
 <div className="orderPad">
 <div className="sender"><Building2/><div>Vũ Trang Computer<small>Bên gửi · {operator}</small></div></div>
 <div className="fields"><label>Công ty nhận *<input required pattern=".*\S.*" name="supplier" list="partners" placeholder="Nhập tên công ty hoặc chọn từ danh sách"/></label>
 <datalist id="partners">{suppliers.map(n=><option key={n} value={n}/>)}</datalist>
 <label>Nguồn đơn<select value={source} onChange={e=>choose(+e.target.value)}><option value={0}>Đặt hàng chung</option>{tickets.filter(t=>t.state<5&&(!branch||branch===t.branch)).map(t=><option value={t.id} key={t.id}>SC{t.id} · {t.device}</option>)}</select></label>
 <label>Người liên hệ<input name="contact" defaultValue={operator}/></label><label>Điện thoại liên hệ<input type="tel" name="phone" placeholder="Số điện thoại nhận hàng"/></label>
 <label>Nơi nhận hàng<select name="branch" disabled={!!ticket} key={source} defaultValue={ticket?.branch||branch||'Vũ Trang Computer'}>{['Vũ Trang Computer',...branches].filter(b=>!branch||b===branch).map(b=><option key={b}>{b}</option>)}</select></label>
 <label>Địa chỉ giao hàng<input name="address" placeholder="Số nhà, đường, phường, thành phố"/></label>
 <label>Ngày cần hàng<input name="deadline" type="date"/></label><label>Ưu tiên<select name="priority"><option>Bình thường</option><option>Gấp</option></select></label></div>
 <h4>Hàng cần đặt · {list.length}</h4>
 {list.map((l,i)=><div className="poItem" key={i}>
 <div className="row"><strong>Mặt hàng {i+1}</strong><button type="button" className="red" aria-label={'Xóa mặt hàng '+(i+1)} disabled={list.length===1} onClick={()=>set(list.filter((_,j)=>i!==j))}><Trash2 size={18}/></button></div>
 <div className="fields"><label>Chọn từ kho<select value={l.code} onChange={e=>{const p=products.find(x=>x.code===e.target.value);patch(i,p?{code:p.code,name:p.name,price:p.sale,cost:role===0?p.cost:''}:empty())}}><option value="">Nhập hàng mới</option>{products.map(p=><option key={p.code} value={p.code}>{p.code} · {p.name}</option>)}</select></label>
 <label>Tên hàng *<input required pattern=".*\S.*" value={l.name} onChange={e=>patch(i,{name:e.target.value,code:''})}/></label></div>
 <div className="poNums"><label>Số lượng *<input type="number" required min="1" max="99999" value={l.qty} onChange={e=>patch(i,{qty:e.target.value})}/></label>
 <label>Đơn vị<input required pattern=".*\S.*" value={l.unit} onChange={e=>patch(i,{unit:e.target.value})}/></label>
 {role===0&&<label>Giá nhập dự kiến (₫)<input type="number" min="0" max="9999999999" value={l.cost} onChange={e=>patch(i,{cost:e.target.value})}/></label>}
 <label>Giá bán nội bộ (₫) *<input type="number" required min="0" max="9999999999" value={l.price} onChange={e=>patch(i,{price:e.target.value})}/></label></div>
 <label>Quy cách, bảo hành<input value={l.note} placeholder="Model, thông số, màu sắc…" onChange={e=>patch(i,{note:e.target.value})}/></label>
 <strong>{amount(+l.qty * +l.price)}</strong></div>)}
 <button type="button" className="outlineBtn" onClick={()=>set([...list,empty()])}><Plus size={17}/>Thêm mặt hàng</button>
 <label className="mt-4">Ghi chú cho công ty nhận<textarea name="note" placeholder="Yêu cầu giao hàng, chứng từ…"/></label>
 <small>Đơn gửi vào hộp chờ duyệt trong phiên demo. Công ty nhận không thấy giá nội bộ.</small></div>
 <div className="actions"><div>Tổng giá bán<strong>{amount(sum)}</strong></div><button type="button" onClick={request}>Đóng</button><button className="primary"><Send size={17}/>Gửi duyệt</button></div>
 </form></dialog>{prompt}</>
}
export function Specs({order:o,partner=false,role=1}:{order:Order,partner?:boolean,role?:number}){
 return <div className="specs">
 {o.sent&&<><strong>Vũ Trang Computer → {o.supplier}</strong><small>{[o.sent,o.priority,o.deadline&&'Cần trước ngày '+o.deadline].filter(Boolean).join(' · ')}</small>
 <p>{[o.contact,o.phone,o.branch,o.address].filter(Boolean).join(' · ')}</p></>}
 {lines(o).map((l,i)=><div className="poPart" key={i}><div>{l.name}<small>{[l.code,l.note].filter(Boolean).join(' · ')}</small></div><b>{l.qty} {l.unit}</b>{!partner&&<div>× {amount(l.price)} = {amount(l.price*l.qty)}{role!==1&&<small>Giá nhập / {l.unit} · {amount(l.cost)}</small>}</div>}</div>)}
 {o.note&&<p>{o.note}</p>}{o.approved&&<small>Đã duyệt · {o.approved}</small>}
 </div>
}
export function InboxView({all,update,close}:{all:Order[],update:(v:Order[])=>void,close:()=>void}){
 const names=companies(all)
 const [name,pick]=useState(names[0]||''),[history,toggle]=useState(false),[msg,m]=useState('')
 const subset=all.filter(o=>o.sent&&o.supplier===name)
 const pending=subset.filter(o=>o.step===0)
 const rows=history?subset.filter(o=>o.step!==0):pending
 function decide(o:Order,yes:boolean){
  const reason=yes?'':window.prompt('Lý do từ chối đơn DH'+o.id)?.trim()
  if(!yes&&!reason)return
  if(yes&&!confirm('Duyệt đơn DH'+o.id+' và chuyển sang chờ nhập hàng?'))return
  const now=stamp()
  update(all.map(x=>x.id===o.id?{...x,step:yes?1:5,approved:yes?now:undefined,reason:reason||'',time:now}:x))
  m('DH'+o.id+(yes?' đã duyệt, chờ nhập hàng.':' đã từ chối.'))
 }
 return <><div className="row heading"><h1>Hộp đơn công ty</h1><button className="outlineBtn" onClick={close}>Quay lại đặt hàng</button></div>
 <p className="notice">Mô phỏng công ty nhận đơn trong phiên này. Chưa gửi ra ngoài.</p>
 <div className="panel orderPad"><label>Công ty nhận<select value={name} onChange={e=>{pick(e.target.value);toggle(false);m('')}}>{names.map(n=><option key={n}>{n}</option>)}</select></label>
 <div className="segments"><button aria-pressed={!history} onClick={()=>toggle(false)}><Inbox size={17}/>Chờ duyệt · {pending.length}</button><button aria-pressed={history} onClick={()=>toggle(true)}>Lịch sử</button></div>
 {msg&&<p role="status" className="notice">{msg}</p>}
 {!rows.length&&<p className="my-5">{!names.length?'Tạo đơn và chọn Gửi duyệt để xem đơn tại đây.':'Không có đơn trong mục này.'}</p>}
 {rows.map(o=><div key={o.id} className="poItem"><h4>DH{o.id} · {['Chờ duyệt','Chờ nhập','Chờ hóa đơn','Chờ thanh toán','Hoàn tất','Từ chối','Tạm giữ'][o.step]}</h4><Specs order={o} partner/>{o.step===5&&<p>{o.reason}</p>}{!history&&<div className="shortcuts"><button className="primary" onClick={()=>decide(o,true)}>Duyệt đơn</button><button className="red" onClick={()=>decide(o,false)}>Từ chối</button></div>}</div>)}</div></>
}
