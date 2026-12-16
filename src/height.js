import {bed,layout,sync} from './furniture.js'
import {H} from './geometry.js'

const slider=document.querySelector('#height')
const restore=document.querySelector('#restoreHeight')
const save=document.querySelector('#saveHeight')
const actions=document.querySelector('#heightActions')
let model,original,redraw,send,loft,stairs,ladder

// Preview from the same reference positions on every input. Only stretch
// posts below the deck, never the mattress, platform thickness or rail.
export function bindHeight(scene,invalidate,broadcast){
  model=scene
  redraw=invalidate
  send=broadcast
  original=bed.clearBelow
  slider.min=Math.min(170,Math.floor(original*100))
  slider.max=Math.max(Math.round(original*100),Math.min(225,Math.floor((H-bed.platformThickness-.4)*100)))
  slider.disabled=false
  loft=[]
  model.getObjectByName('Loft').traverse(o=>{
    if(o.isMesh)loft.push([o.geometry,o.geometry.attributes.position.array.slice()])
  })
  stairs=model.getObjectByName('Steps')
  ladder=model.getObjectByName('FrontLadder')
  save.hidden=!send
  save.disabled=false
  save.textContent='Save height'
  updateHeight(Math.round(original*100))
}
export function updateHeight(cm){
  if(!model||!Number.isInteger(cm)||cm<+slider.min||cm>+slider.max)return
  const clear=cm/100,delta=clear-original,deck=clear+bed.platformThickness
  const oldDeck=original+bed.platformThickness
  const run=bed.ladder.run
  bed.clearBelow=clear
  layout.top=deck
  layout.mattressTop=deck+bed.frameHeight+bed.mattressHeight
  layout.tilt=Math.atan2(run,deck)
  for(const [geo,base] of loft){
    const pos=geo.attributes.position
    for(let i=1;i<base.length;i+=3)pos.array[i]=base[i]+delta*Math.min(1,base[i]/original)
    pos.needsUpdate=true
    geo.computeBoundingSphere()
  }
  for(const name of ['Mattress','Rails'])model.getObjectByName(name).position.y=delta
  stairs.scale.y=deck/oldDeck
  ladder.scale.y=Math.hypot(deck,run)/Math.hypot(oldDeck,run)
  sync(model)
  slider.value=cm
  slider.setAttribute('aria-valuetext',cm+' cm below bed, '+Math.round((H-layout.mattressTop)*100)+' cm above mattress')
  actions.hidden=cm===Math.round(original*100)
  redraw()
}
slider.oninput=()=>{
  const cm=slider.valueAsNumber
  updateHeight(cm)
  send?.('preview',cm)
}
restore.onclick=()=>{
  updateHeight(Math.round(original*100))
  send?.('preview',slider.valueAsNumber)
}
save.onclick=()=>{
  if(send?.('save',slider.valueAsNumber)){
    save.disabled=true
    save.textContent='Saving…'
  }else heightError()
}
export function heightError(){
  save.disabled=false
  save.textContent='Retry save'
}
