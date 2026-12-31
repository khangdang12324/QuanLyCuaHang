import {useRef, useEffect, type MouseEvent} from 'react'

function snapshot(d:HTMLDialogElement|null){
 return JSON.stringify(Array.from(d?.querySelectorAll('form input,form select,form textarea')||[]).map(el=>{
  const c=el as HTMLInputElement
  return [c.name,c.type==='checkbox'?c.checked:c.value,c.validity.badInput]
 }))
}
export function useGuard(key:string,close:()=>void,images:string[],busy=false){
 const dialog=useRef<HTMLDialogElement>(null),ask=useRef<HTMLDialogElement>(null)
 const before=useRef(''),photos=useRef<string[]>([]),outside=useRef(false)
 useEffect(()=>{
  before.current=snapshot(dialog.current);photos.current=images
 },[key])
 function request(){
  if(busy)return
  if(snapshot(dialog.current)!==before.current||images.length!==photos.current.length||images.some((v,i)=>photos.current[i]!==v))ask.current?.showModal()
  else close()
 }
 function backdrop(e:MouseEvent<HTMLDialogElement>){
  const r=e.currentTarget.getBoundingClientRect()
  return e.target===e.currentTarget&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
 }
 const events={onPointerDown:(e:MouseEvent<HTMLDialogElement>)=>{outside.current=backdrop(e)},onClick:(e:MouseEvent<HTMLDialogElement>)=>{if(outside.current&&backdrop(e))request();outside.current=false},onCancel:(e:React.SyntheticEvent)=>{e.preventDefault();request()}}
 const prompt=<dialog className="leave" ref={ask} aria-label="Bỏ thay đổi?"><h3>Bỏ thay đổi?</h3><p>Dữ liệu vừa nhập chưa được lưu. Bạn có muốn thoát khỏi biểu mẫu?</p><div className="shortcuts"><button type="button" className="primary" onClick={()=>ask.current?.close()}>Tiếp tục nhập</button><button type="button" className="red" onClick={()=>{ask.current?.close();close()}}>Thoát và bỏ thay đổi</button></div></dialog>
 return {dialog,request,events,prompt}
}
