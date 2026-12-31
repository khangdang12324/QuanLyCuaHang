import {useState,FormEvent} from 'react'
import {stamp} from './repair'
import {Plus,Printer,Download,Trash2,ReceiptText} from 'lucide-react'
import {branches,money,Ticket,Product} from '../services/demo'
type Line={name:string,qty:number,price:number}
export type Bill={issued:string,paid:number,code:string,date:string,branch:string,customer:string,phone:string,operator:string,lines:Line[],ticket?:number,ref:string,prepaid:number}
const amount=(v:number)=>money(String(v))
const total=(lines:Line[])=>lines.reduce((sum,l)=>sum+l.qty*l.price,0)
const demo='Bản demo nội bộ • Không phải hóa đơn điện tử hoặc hóa đơn VAT'
async function download(b:Bill){
 const {jsPDF}=await import('jspdf')
 const res=await fetch('/DejaVuSans.ttf')
 if(!res.ok)throw Error()
 const bytes=new Uint8Array(await res.arrayBuffer())
 let raw=''
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
 const doc=new jsPDF()
 doc.addFileToVFS('vt.ttf',btoa(raw));doc.addFont('vt.ttf','VT','normal');doc.setFont('VT')
 let y=20
 const txt=(s:string,x=16,right=false)=>doc.text(s.normalize('NFC'),x,y,{align:right?'right':'left'})
 const room=(n:number)=>{if(y+n>278){doc.addPage();y=20}}
 const section=(s:string)=>{for(const line of doc.splitTextToSize(s.normalize('NFC'),175)){room(8);txt(line);y+=7}}
 doc.setTextColor('#2563eb').setFontSize(17);txt('VŨ TRANG COMPUTER');txt(b.code,194,true)
 y+=12;doc.setFontSize(13).setTextColor('#17253d');section('HÓA ĐƠN BÁN HÀNG VÀ DỊCH VỤ')
 doc.setFontSize(10);section(b.branch+'   •   '+b.date+'   •   '+b.operator)
 section('Khách hàng: '+b.customer+'   '+b.phone)
 if(b.ticket)section('Phiếu SC'+b.ticket+'   •   KiotViet: '+b.ref)
 y+=6;doc.setTextColor('#2563eb');txt('Hàng hóa / dịch vụ');txt('SL',103,true);txt('Đơn giá',148,true);txt('Thành tiền',194,true)
 y+=5;doc.setTextColor('#17253d')
 for(const l of b.lines){
 const lines:string[]=doc.splitTextToSize(l.name.normalize('NFC'),70)
 room(lines.length*6+9);doc.setDrawColor('#d5dceb').line(16,y,194,y);y+=7
 txt(String(l.qty),103,true);txt(amount(l.price),148,true);txt(amount(l.qty*l.price),194,true)
 for(const line of lines){txt(line);y+=6}
 }
 room(48);y+=7;doc.setFontSize(13);txt('Tổng cộng');txt(amount(total(b.lines)),194,true)
 room(22);y+=8;doc.setFontSize(10);section("Đã thu "+amount(b.paid)+"   •   Còn lại "+amount(total(b.lines)-b.paid))
 if(b.prepaid){y+=8;doc.setFontSize(10);section('Đã thu trước: '+amount(b.prepaid)+'   •   Thu khi trả máy: '+amount(total(b.lines)-b.prepaid))}
 y+=14;doc.setFontSize(9);section(demo);doc.save(b.code+'.pdf')
}
type Props={products:Product[],tickets:Ticket[],branch:string,operator:string,bills:Bill[],save:(b:Bill)=>void,product?:Product,ticket?:Ticket}
export default function Invoices({products,tickets,branch,operator,bills,save,product,ticket}:Props){
 const [view,V]=useState<Bill>(),[selected,S]=useState(ticket),[location,B]=useState(ticket?.branch||branch||branches[0]),[error,E]=useState(''),[busy,U]=useState(false)
 const line=(p:Product)=>({name:p.name,price:+p.sale,qty:1})
 const [rows,R]=useState<Line[]>(product?[line(product)]:[]),[fee,F]=useState(ticket?.price||'')
 const lines=selected?[{name:'Sửa chữa '+selected.device,price:+fee,qty:1},...(selected.services||[]).map(({name,qty,price})=>({name,qty,price})),...(selected.discount?[{name:'Giảm giá',qty:1,price:-selected.discount}]:[]),...rows]:rows
 function change(i:number,patch:Partial<Line>){R(rows.map((x,j)=>i===j?{...x,...patch}:x))}
 function clear(){V(undefined);S(undefined);R([]);F('');E('');B(branch||branches[0])}
 function issue(e:FormEvent<HTMLFormElement>){
 e.preventDefault()
 const data=new FormData(e.currentTarget),value=(k:string)=>String(data.get(k)||'').trim()
 if(!lines.length||lines.some(l=>!l.name.trim()))return E('Hãy thêm hàng hóa hoặc dịch vụ có tên.')
 const ref=value('ref')
 if(selected&&(!ref||bills.some(b=>b.ref.toLowerCase()===ref.toLowerCase())))return E('Nhập mã hóa đơn KiotViet chưa sử dụng.')
 if(selected&&total(lines)<(selected.paid||0))return E("Tổng tiền thấp hơn số đã thu.")
 if(selected&&!confirm('Xác nhận đã thu tiền và trả máy cho phiếu SC'+selected.id+' trong bản demo?'))return
 const paid=selected?total(lines):Number(value('received'))
 if(!Number.isSafeInteger(paid)||paid<0||paid>total(lines))return E('Số đã thu phải nằm trong tổng hóa đơn.')
 const bill={issued:stamp(),paid,prepaid:selected?.paid||0,code:'HD'+String(bills.length+1).padStart(5,'0'),date:new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),branch:location,operator,lines,customer:value('customer')||'Khách lẻ',phone:value('phone'),ticket:selected?.id,ref}
 save(bill);V(bill);E('');window.scrollTo(0,0)
 }
 return <div className="billing"><div className="row heading"><h1>Hóa đơn</h1>{view&&<button className="primary" onClick={clear}><Plus/>Lập hóa đơn mới</button>}</div>
 <div className="billingGrid"><div className="paper">
 {view?<><article><div className="row"><h3>Vũ Trang Computer</h3><strong>{view.code}</strong></div>
 <p>{view.branch} · {view.date}</p><h4>Hóa đơn bán hàng và dịch vụ</h4>
 <p>Người lập · {view.operator}</p><p>Khách hàng · {view.customer} {view.phone}</p>
 {view.ticket&&<p>SC{view.ticket} · KiotViet {view.ref}</p>}
 {view.lines.map((l,i)=><div className="pair" key={i}><div>{l.name}<small>{l.qty} × {amount(l.price)}</small></div><strong>{amount(l.qty*l.price)}</strong></div>)}
 <h4 className="justify-between">Tổng cộng <span>{amount(total(view.lines))}</span></h4><p>Đã thu {amount(view.paid)} · Còn lại {amount(total(view.lines)-view.paid)}</p>{view.prepaid>0&&<p>Đã thu trước {amount(view.prepaid)} · Thu khi trả máy {amount(total(view.lines)-view.prepaid)}</p>}<small>{demo}</small></article>
 <div className="actions"><button onClick={()=>window.print()}><Printer size={18}/>In hóa đơn</button><button className="primary" disabled={busy} onClick={async()=>{U(true);E('');try{await download(view)}catch{E('Không tải được PDF. Bạn có thể dùng In hóa đơn và chọn lưu PDF.')}finally{U(false)}}}><Download size={18}/>Tải PDF</button></div></>:
 <form onSubmit={issue} onChange={()=>E('')}><h3>Lập hóa đơn</h3>
 <div className="fields"><label>Chi nhánh<select disabled={!!selected} value={location} onChange={e=>B(e.target.value)}>{branches.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Nguồn đơn<select value={selected?.id||''} onChange={e=>{const x=tickets.find(t=>t.id===+e.target.value);S(x);R([]);F(x?.price||'');if(x)B(x.branch)}}><option value="">Bán hàng trực tiếp</option>{tickets.filter(x=>x.state===5&&x.branch===location).map(x=><option key={x.id} value={x.id}>SC{x.id} · {x.name}</option>)}</select></label></div>
 <div className="fields" key={selected?.id||0}><label>Khách hàng<input name="customer" defaultValue={selected?.name} placeholder="Khách lẻ" maxLength={100}/></label><label>Điện thoại<input name="phone" defaultValue={selected?.phone} maxLength={20}/></label>
 {selected&&<><label>Tiền công (₫)<input readOnly type="number" min="0" max="9999999999" value={fee} onChange={e=>F(e.target.value)}/></label><label>Mã hóa đơn KiotViet<input defaultValue={selected.invoice} readOnly={!!selected.invoice} required name="ref" maxLength={40} placeholder="Nhập thủ công"/></label></>}</div>
 <h4>Hàng hóa và dịch vụ</h4>
 {selected&&lines.slice(1,lines.length-rows.length).map((l,i)=><div key={i} className="pair">{l.name} × {l.qty}<strong>{amount(l.price*l.qty)}</strong></div>)}{!selected&&<><label>Chọn hàng hóa<select value="" onChange={e=>{const p=products.find(p=>p.code===e.target.value);if(p){const i=rows.findIndex(l=>l.name===p.name&&l.price===+p.sale);if(i<0)R([...rows,line(p)]);else change(i,{qty:rows[i].qty+1})}}}><option value="" disabled>Thêm từ danh sách hàng hóa</option>{products.map(x=><option value={x.code} key={x.id}>{x.code} · {x.name} · {money(x.sale)}</option>)}</select></label>
 {rows.map((l,i)=><div className="billLine" key={i}><label>Tên hàng / dịch vụ<input required maxLength={100} value={l.name} onChange={e=>change(i,{name:e.target.value})}/></label>
 <label>SL<input required type="number" min="1" max="9999" value={l.qty||''} onChange={e=>change(i,{qty:+e.target.value})}/></label>
 <label>Đơn giá (₫)<input type="number" min="0" max="9999999999" required value={Number.isNaN(l.price)?'':l.price} onChange={e=>change(i,{price:e.target.valueAsNumber})}/></label><button aria-label="Xóa dòng" type="button" onClick={()=>R(rows.filter((_,j)=>i!==j))}><Trash2 size={18}/></button></div>)}
 <button type="button" onClick={()=>R([...rows,{name:'',qty:1,price:0}])}><Plus size={16}/>Thêm dịch vụ</button></>}
 <h4 className="justify-between">Tổng cộng <span>{amount(total(lines)||0)}</span></h4>
 {!selected&&<label>Đã thu (₫)<input name="received" type="number" required min="0" max={total(lines)||0} defaultValue="0" /><button type="button" onClick={e=>{(e.currentTarget.form!.elements.namedItem('received') as HTMLInputElement).value=String(total(lines)||0)}}>Điền đủ số tiền</button></label>}
 {selected&&<><div className="pair">Đã thu trước<strong>{amount(selected.paid||0)}</strong></div><div className="pair">Còn phải thu<strong>{amount(total(lines)-(selected.paid||0))}</strong></div></>}
 <p className="mb-4">{selected?'Mã KiotViet do bạn nhập, chưa được xác minh. ':''}Bản demo không trừ tồn kho.</p>
 <button className="primary"><ReceiptText size={18}/>{selected?'Xác nhận trả máy và xuất hóa đơn':'Xuất hóa đơn'}</button></form>}
 {error&&<p className="red" role="alert">{error}</p>}</div>
 <div className="paper"><h3>Đã lập trong phiên</h3>{!bills.some(b=>!branch||b.branch===branch)&&<p>Chưa có hóa đơn.</p>}{bills.filter(b=>!branch||b.branch===branch).map(b=><button className="pair w-full text-left" key={b.code} onClick={()=>{V(b);E('')}}><div>{b.code}<small>{b.customer}</small></div>{amount(total(b.lines))}</button>)}</div></div></div>
}
