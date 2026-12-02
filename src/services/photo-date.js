export async function photoCaptureDate(file) {
 const data=new DataView(await file.slice(0,256*1024).arrayBuffer())
 if(data.byteLength<4||data.getUint16(0)!==0xffd8)return ''
 try{
  for(let pos=2;pos+4<=data.byteLength;){
   const marker=data.getUint16(pos)
   if(marker===0xffda||marker===0xffd9)break
   const size=data.getUint16(pos+2)
   if(size<2||pos+2+size>data.byteLength)break
   if(marker===0xffe1&&size>=16&&data.getUint32(pos+4)===0x45786966&&data.getUint16(pos+8)===0){
    return readExifDate(new DataView(data.buffer,pos+10,size-8))
   }
   pos+=2+size
  }
 }catch(error){
  if(!(error instanceof RangeError))throw error
 }
 return ''
}

function readExifDate(tiff){
 const order=tiff.getUint16(0)
 if(order!==0x4949&&order!==0x4d4d)return ''
 const little=order===0x4949
 const u16=offset=>tiff.getUint16(offset,little)
 const u32=offset=>tiff.getUint32(offset,little)
 if(u16(2)!==42)return ''
 function find(directory,tag){
  const count=u16(directory)
  for(let index=0;index<count;index++){
   const offset=directory+2+index*12
   if(u16(offset)===tag)return offset
  }
 }
 const exif=find(u32(4),0x8769)
 if(exif===undefined)return ''
 const date=find(u32(exif+8),0x9003)
 if(date===undefined||u16(date+2)!==2||u32(date+4)<19)return ''
 const text=new TextDecoder().decode(new Uint8Array(tiff.buffer,tiff.byteOffset+u32(date+8),19))
 const match=/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text)
 if(!match)return ''
 const time=new Date(match.slice(1,4).join('-')+'T'+match.slice(4).join(':'))
 return Number.isFinite(time.getTime())?time.toISOString():''
}
