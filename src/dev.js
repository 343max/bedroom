import {watch,readFileSync,writeFileSync} from 'node:fs'
import {generate,bundle} from './build.js'

// Keep the last successful model for reconnects. A client gets a single
// binary packet with both geometry and measurements, never a page refresh.
let latest=await generate()
function metadata(buffer){
  const length=new DataView(buffer).getUint32(12,true)
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length))).scenes[0].extras
}
let settings=metadata(latest)
let html=await bundle()
function validDesk(desk,front,room,layout){
  if(!desk||!['window','right'].includes(desk.wall))return false
  if(!Number.isInteger(desk.gap)||desk.gap<0||desk.gap>30)return false
  if(!Number.isInteger(desk.along))return false
  const margin=.12,width=room.desk.width
  let lo,hi
  if(desk.wall==='right'){
    lo=.112+margin+width/2
    hi=front-.099-margin-width/2
  }else if(desk.gap/100>=.112+margin-1e-9){
    lo=width/2
    hi=layout.side-.02-width/2
  }else{
    lo=.115+margin+width/2
    hi=layout.side-.10-margin-width/2
  }
  return hi>=lo&&desk.along>=lo*100-1e-6&&desk.along<=hi*100+1e-6
}
const port=Number(process.env.PORT||8080)
// Tailgate terminates TLS before proxying to loopback. Only trust the
// configured external origin, never an arbitrary forwarded Host header.
const external=process.env.BEDROOM_ORIGIN?new URL(process.env.BEDROOM_ORIGIN):null
if(external && external.protocol!=='https:')throw Error('BEDROOM_ORIGIN requires HTTPS')
let preview=null
const server=Bun.serve({
  hostname:'127.0.0.1',port,
  fetch(req,s){
    const u=new URL(req.url)
    const local=['127.0.0.1','localhost'].includes(u.hostname)
    const remote=external && u.host===external.host
    if(!local&&!remote)return new Response('Unknown host',{status:403})
    if(u.pathname==='/live'){
      const origin=req.headers.get('origin')
      const trusted=(local&&origin===u.origin)||(external&&origin===external.origin)
      if(!trusted)return new Response('Unknown origin',{status:403})
      if(s.upgrade(req))return
    }
    if(u.pathname==='/')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
    return new Response(null,{status:404})
  },
  websocket:{
    idleTimeout:0,backpressureLimit:32*1024*1024,
    open(ws){
      ws.subscribe('room')
      ws.sendBinary(latest)
      if(preview)ws.send(preview)
    },
    message(ws,data){
      if(typeof data!=='string'||data.length>220)return
      try{
        const msg=JSON.parse(data)
        const {action,cm}=msg
        const {layout,room}=settings
        const extension=msg.extension??room.loft.extensionCm
        if(!Number.isInteger(extension)||extension<layout.minExtension||extension>layout.maxExtension)return
        if(!Number.isInteger(cm)||cm<170||cm>225)return
        const mattressPosition=msg.mattressPosition??room.loft.mattressPosition??100
        if(!Number.isInteger(mattressPosition)||mattressPosition<0||mattressPosition>100)return
        const desk=msg.desk
        if(!validDesk(desk,room.loft.basePlatformWidth+extension/100,room,layout))return
        if(action==='preview'){
          preview=JSON.stringify({action,cm,extension,mattressPosition,desk})
          ws.publish('room',preview)
        }else if(action==='save'){
          // Save the loft and desk placement. Preserve unrelated manual edits.
          const text=readFileSync('room.json','utf8')
          const cfg=JSON.parse(text)
          if(cfg.height-cm/100-cfg.loft.platformThickness<.4)throw Error('Insufficient height')
          cfg.loft.clearBelow=cm/100
          cfg.loft.extensionCm=extension
          cfg.loft.mattressPosition=mattressPosition
          cfg.desk.wall=desk.wall
          cfg.desk.wallGap=desk.gap/100
          cfg.desk.along=desk.along/100
          const next=JSON.stringify(cfg,null,2)+'\n'
          const nextBed=JSON.parse(next).loft
          if(nextBed.clearBelow!==cm/100||nextBed.extensionCm!==extension||nextBed.mattressPosition!==mattressPosition)throw Error('Cannot update loft')
          writeFileSync('room.json',next)
          edited()
        }
      }catch(e){console.error(e);ws.send('error')}
    },
    close(ws){ws.unsubscribe('room')}
  }
})
console.log('Bedroom live at http://localhost:'+port)
let timer,busy=false,pending=false
async function update(){
  if(busy){pending=true;return}
  busy=true
  try{
    const next=await generate()
    const page=await bundle()
    settings=metadata(next);html=page;latest=next;preview=null
    server.publish('room',new Uint8Array(latest))
    console.log(new Date().toLocaleTimeString(),'Updated',server.subscriberCount('room'),'viewer(s)')
  }catch(e){console.error(e);server.publish('room','error')}
  finally{busy=false;if(pending){pending=false;update()}}
}
function edited(){
  clearTimeout(timer)
  timer=setTimeout(update,160)
}
watch('.',(_,file)=>{if(file==='room.json')edited()})
watch('src',(_,file)=>{if(file==='model.py'||file==='loft.py')edited()})
