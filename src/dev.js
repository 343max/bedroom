import {watch} from 'node:fs'
import {generate,bundle} from './build.js'

// Keep the last successful model for reconnects. A client gets a single
// binary packet with both geometry and measurements, never a page refresh.
let latest=await generate()
let html=await bundle()
const port=Number(process.env.PORT||8080)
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
    open(ws){ws.subscribe('room');ws.sendBinary(latest)},
    message(){},close(ws){ws.unsubscribe('room')}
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
    html=page;latest=next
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
