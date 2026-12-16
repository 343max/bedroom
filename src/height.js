import {bed,layout,sync,isDeskChanged,restoreDesk,clampDesk,setDeskPlacement} from './furniture.js'
import {H,mattressLeft} from './geometry.js'

const slider=document.querySelector('#height')
const extension=document.querySelector('#extension')
const position=document.querySelector('#mattressPosition')
const restore=document.querySelector('#restoreHeight')
const save=document.querySelector('#saveHeight')
const actions=document.querySelector('#heightActions')
let savedExtension,savedPosition,front,posts,foot,mattressX
let model,original,redraw,send,loft,stairs,ladder

export function refreshActions(){
  if(actions&&Number.isFinite(original))actions.hidden=slider.valueAsNumber===Math.round(original*100)&&extension.valueAsNumber===savedExtension&&position.valueAsNumber===savedPosition&&!isDeskChanged()
}

// Preview from the same reference positions on every input. Only stretch
// posts below the deck, never the mattress, platform thickness or rail.
export function bindHeight(scene,invalidate,broadcast){
  model=scene
  redraw=invalidate
  send=broadcast
  savedExtension=bed.extensionCm
  savedPosition=bed.mattressPosition??100
  position.disabled=false
  mattressX=layout.mattressOrigin[0]
  front=layout.front
  foot=layout.foot
  posts=layout.posts.map(([x])=>x)
  extension.min=layout.minExtension
  extension.max=layout.maxExtension
  extension.disabled=false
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
  save.textContent='Save changes'
  updateHeight(Math.round(original*100),savedExtension)
}
export function updateHeight(cm,extra=savedExtension,percent=savedPosition){
  if(!Number.isInteger(percent)||percent<0||percent>100)return
  if(!Number.isInteger(extra)||extra<+extension.min||extra>+extension.max)return
  if(!model||!Number.isInteger(cm)||cm<+slider.min||cm>+slider.max)return
  const clear=cm/100,delta=clear-original,deck=clear+bed.platformThickness
  const oldDeck=original+bed.platformThickness
  const run=bed.ladder.run
  const shift=(extra-savedExtension)/100
  bed.extensionCm=extra
  layout.front=front+shift
  layout.header=layout.front-.099
  bed.mattressPosition=percent
  layout.mattressOrigin[0]=mattressLeft(bed,layout,percent)
  const mattressShift=layout.mattressOrigin[0]-mattressX
  layout.foot=foot+shift
  layout.posts.forEach((post,i)=>{post[0]=posts[i]+(posts[i]>front-.10?shift:0)})
  bed.clearBelow=clear
  layout.top=deck
  layout.mattressTop=deck+bed.frameHeight+bed.mattressHeight
  layout.tilt=Math.atan2(run,deck)
  for(const [geo,base] of loft){
    const pos=geo.attributes.position
    // Stretch the span after the stair return, moving the header and
    // front posts rigidly. Interpolate all the board and joist vertices
    // so the faces stay ordered even when reducing a saved wide deck.
    for(let i=0;i<base.length;i+=3){
      const x=base[i],y=base[i+1]
      const fraction=Math.min(1,Math.max(0,(x-layout.back)/(front-.099-layout.back)))
      pos.array[i]=x+fraction*shift
      pos.array[i+1]=y+delta*Math.min(1,y/original)
    }
    pos.needsUpdate=true
    geo.computeBoundingBox();geo.computeBoundingSphere()
  }
  model.getObjectByName('Rails').position.set(shift,delta,0)
  for(const name of ['Mattress','Surround'])model.getObjectByName(name).position.set(mattressShift,delta,0)
  const shade=model.getObjectByName('Shade')
  shade.scale.x=layout.front/front
  shade.position.x=1.325*shade.scale.x
  stairs.scale.y=deck/oldDeck
  const box=model.getObjectByName('StairBox')
  if(box){
    box.scale.y=stairs.scale.y
    layout.stairBox.height=deck*layout.stairBox.removed/(bed.steps+1)
  }
  ladder.scale.y=Math.hypot(deck,run)/Math.hypot(oldDeck,run)
  if(layout.desk.wall==='right'){
    const t=clampDesk({wall:'right',gap:layout.desk.gap,along:layout.desk.along})
    if(t.gap!==layout.desk.gap||t.along!==layout.desk.along)setDeskPlacement(t)
  }
  sync(model)
  slider.value=cm
  slider.setAttribute('aria-valuetext',cm+' cm below bed, '+Math.round((H-layout.mattressTop)*100)+' cm above mattress')
  position.value=percent
  const distance=(layout.mattressOrigin[0]*100).toFixed(1)+' cm'
  document.getElementById('windowDistance').textContent=distance
  position.setAttribute('aria-valuetext',distance+' from the window wall')
  extension.value=extra
  extension.setAttribute('aria-valuetext',document.getElementById('platformWidth').textContent+' wide, '+document.getElementById('doorGap').textContent+' to door swing')
  refreshActions()
  redraw()
}
slider.oninput=extension.oninput=position.oninput=()=>{
  const cm=slider.valueAsNumber
  updateHeight(cm,extension.valueAsNumber,position.valueAsNumber)
  send?.('preview',cm,extension.valueAsNumber)
}
restore.onclick=()=>{
  restoreDesk()
  updateHeight(Math.round(original*100),savedExtension)
  send?.('preview',slider.valueAsNumber,savedExtension)
}
save.onclick=()=>{
  if(send?.('save',slider.valueAsNumber,extension.valueAsNumber)){
    save.disabled=true
    save.textContent='Saving…'
  }else heightError()
}
export function heightError(){
  save.disabled=false
  save.textContent='Retry save'
}
