import {watch,readFileSync,writeFileSync} from 'node:fs'
import {generate,bundle} from './build.js'

// Keep the last successful model for reconnects. A client gets a single
// binary packet with both geometry and measurements, never a page refresh.
let latest=await generate()
let html=await bundle()
const port=Number(process.env.PORT||8080)
let preview=null
const server=Bun.serve({
  hostname:'127.0.0.1',port,
  fetch(req,s){
    const u=new URL(req.url)
    if(!['127.0.0.1','localhost'].includes(u.hostname))return new Response('Local access only',{status:403})
    if(u.pathname==='/live'&&req.headers.get('origin')===u.origin&&s.upgrade(req))return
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
      if(typeof data!=='string'||data.length>120)return
      try{
        const {action,cm}=JSON.parse(data)
        if(!Number.isInteger(cm)||cm<170||cm>225)return
        if(action==='preview'){
          preview=JSON.stringify({action,cm})
          ws.publish('room',preview)
        }else if(action==='save'){
          // Save only the numeric loft setting. Preserve unrelated manual edits.
          const text=readFileSync('room.json','utf8')
          const cfg=JSON.parse(text)
          if(cfg.height-cm/100-cfg.loft.platformThickness<.4)throw Error('Insufficient height')
          const next=text.replace(/("clearBelow"\s*:\s*)[\d.]+/,(_,key)=>key+(cm/100).toFixed(2))
          if(JSON.parse(next).loft.clearBelow!==cm/100)throw Error('Cannot update height')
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
    html=page;latest=next;preview=null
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
