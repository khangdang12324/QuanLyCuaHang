export const branches=['115 Vũ Trang','90 Vũ Trang']
export const roles=['Admin','Nhân viên','Kế toán']
export const states=['Mới tiếp nhận','Đang kiểm tra','Chờ khách duyệt giá','Đang sửa','Chờ linh kiện','Sửa xong, chờ lấy','Đã thanh toán và trả máy','Trả máy, không sửa','Đã hủy']
export const paths=[[1],[2],[3,7],[4,5],[3],[6],[],[],[]]
export const categories=['Laptop','Máy tính bàn','Màn hình','Linh kiện','Phụ kiện']
export const techs=['Minh Khang','Đức Anh','Tuấn Nguyễn']
export function day(offset=0){let d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export const money=(n:string)=>Number(n).toLocaleString('vi-VN')+' ₫'
export function tickets(){return [
['Dell Inspiron 15','Không lên nguồn, đèn sạc nhấp nháy','Nguyễn Minh Tuấn'],
['PC Gaming','Máy tự khởi động khi chơi game','Trần Quốc Huy'],
['LG UltraGear 24”','Màn hình sọc ngang','Lê Hoài Nam'],
['MacBook Air M1','Bàn phím liệt một số phím','Phạm Thu Hà'],
['ASUS TUF F15','Quạt kêu to, máy nóng bất thường','Võ Đức Long'],
['PC văn phòng','Không nhận ổ cứng SSD','Lê Thanh Bình'],
['HP Pavilion 14','Thay pin và vệ sinh máy','Hoàng Anh Thư'],
['Lenovo ThinkPad T14','Thay màn hình bị vỡ','Vũ Hải Đăng'],
['Acer Nitro 5','Thay quạt tản nhiệt CPU','Đặng Gia Bảo'],
['PC đồ họa','Nâng cấp RAM lên 32 GB','Trần Khánh Linh'],
['Dell Latitude 5420','Sửa bản lề và thay vỏ','Bùi Văn An'],
['ASUS ZenBook 14','Thay cổng sạc USB-C','Mai Thùy Linh'],
['MSI Modern 15','Cài lại Windows','Đỗ Hồng Sơn']
].map(([device,issue,name],i)=>({device,issue,name,id:1048-i,phone:'09000000'+String(i).padStart(2,'0'),branch:branches[i%2],state:[0,0,0,1,1,1,2,2,3,3,3,4,5][i],due:day([1,2,2,-1,1,2,0,2,0,1,2,3,0][i]),tech:i<3?'':techs[i%3],type:categories[device.startsWith('PC')?1:i===2?2:0],serial:'',extras:'',price:i<6?'':String(250000*i),invoice:'',images:[] as string[]}))}
export function products(){return ['Dell Inspiron 15','ASUS TUF Gaming F15','PC văn phòng i5','LG UltraGear 24”','SSD Kingston NV2 500 GB','RAM DDR4 16 GB','Chuột Logitech M331','Bàn phím cơ AKKO'].map((name,i)=>({name,id:i,code:'VT00'+(i+1),category:categories[[0,0,1,2,3,3,4,4][i]],brand:'',barcode:'',cost:String([11,16,8,3,0.7,0.6,0.2,1][i]*1000000),sale:String([13,19,10,4,0.9,0.8,0.32,1.4][i]*1000000),stock:[String(i+1),String(i*2)],serial:false,warranty:'12',description:'',images:[] as string[]}))}
export type Service={code:string,name:string,qty:number,price:number,note:string,tech:string,done:string,order?:number}
export type Ticket=ReturnType<typeof tickets>[number] & {received?:string,updated?:string,receiver?:string,place?:string,note?:string,discount?:number,paid?:number,services?:Service[],completed?:string}
export type Product=ReturnType<typeof products>[number]
