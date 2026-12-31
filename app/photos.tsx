import {Camera,ImagePlus,Images,X,Star} from 'lucide-react'
import {useRef,useState} from 'react'

async function prepare(file:File){
 const url=URL.createObjectURL(file)
 try{
  const img=new Image()
  img.src=url
  await img.decode()
  const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
  const context=canvas.getContext('2d')
  if(!context)throw Error()
  context.drawImage(img,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/webp',0.9)
 }finally{URL.revokeObjectURL(url)}
}

export function Photos({images,change,busy,setBusy}:{images:string[],change:(a:string[])=>void,busy:boolean,setBusy:(b:boolean)=>void}){
 const camera=useRef<HTMLInputElement>(null),library=useRef<HTMLInputElement>(null)
 const [error,message]=useState(''),[drag,highlight]=useState(false)
 async function add(files:FileList|null){
  if(busy||!files?.length)return
  const batch=Array.from(files)
  setBusy(true);message('')
  const added:string[]=[],failed:string[]=[]
  try{
   for(const file of batch){
    try{added.push(await prepare(file))}catch{failed.push(file.name)}
   }
   change([...images,...added])
   if(failed.length)message('Không đọc được '+failed.join(', ')+'. Hãy thử ảnh JPG hoặc PNG.')
  }finally{setBusy(false)}
 }
 return <div className="photos">
 <h4>Ảnh sản phẩm</h4>
 <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={e=>{add(e.target.files);e.target.value=''}}/>
 <input ref={library} hidden type="file" accept="image/*" multiple onChange={e=>{add(e.target.files);e.target.value=''}}/>
 <button type="button" className={'photoDrop'+(drag?' drag':'')} disabled={busy} aria-label="Chọn thêm ảnh sản phẩm" onClick={()=>library.current?.click()} onDragOver={e=>{e.preventDefault();highlight(true)}} onDragLeave={()=>highlight(false)} onDrop={e=>{e.preventDefault();highlight(false);add(e.dataTransfer.files)}}>
 {images.length?<><img src={images[0]} alt="Ảnh đại diện sản phẩm"/><span>Ảnh đại diện</span></>:<><Images size={35}/>Kéo ảnh vào đây<small>hoặc chọn ảnh từ thiết bị</small></>}
 </button>
 <div className="photoOptions"><button type="button" className="outlineBtn" disabled={busy} onClick={()=>library.current?.click()}><ImagePlus size={17}/>Chọn ảnh</button><button type="button" className="outlineBtn" disabled={busy} onClick={()=>camera.current?.click()}><Camera size={17}/>Chụp ảnh</button></div>
 {busy&&<small role="status">Đang xử lý ảnh…</small>}{error&&<p role="alert" className="red">{error}</p>}
 {images.length>0&&<><div className="thumbs">{images.map((src,i)=><div key={i}>
 <button type="button" disabled={busy||i===0} aria-label={'Đặt ảnh '+(i+1)+' làm đại diện'} onClick={()=>change([src,...images.filter((_,j)=>j!==i)])}><img src={src} alt={'Ảnh '+(i+1)}/>{!i&&<Star size={15} fill="currentColor"/>}</button>
 <button type="button" aria-label={'Xóa ảnh '+(i+1)} disabled={busy} onClick={()=>change(images.filter((_,j)=>i!==j))}><X size={15}/></button></div>)}</div>
 {images.length>1&&<small>Chọn ảnh nhỏ để đặt làm ảnh đại diện.</small>}</>}
 </div>
}
