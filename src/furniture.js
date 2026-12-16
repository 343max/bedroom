import * as T from 'three'
import {clamp,H,W,w,N,beamGap} from './geometry.js'

export const state={stored:false,desk:true,pulled:false}
export let bed,layout
const loftParts=new Set(['FrontLadder','Loft','Surround','Mattress','Steps','StairBox','Rails','Shade'])
let desk,active,deskBase,savedDesk
const deskParts=new Set(['Desk','Chair','ChairShadow'])
export const isFurnished=name=>loftParts.has(name)||deskParts.has(name)
export const showPart=name=>deskParts.has(name)?state.desk:true

const wallYaw=wall=>wall==='right'?-Math.PI/2:0
const deskOrigin=(wall,gap,along)=>wall==='right'
  ?{x:along,z:gap,yaw:wallYaw(wall)}
  :{x:gap,z:along,yaw:wallYaw(wall)}
export const defaultAlong=wall=>wall==='right'
  ?(.112+layout.header)/2
  :w.offset+w.width/2

export function chairPosition(){
  const yaw=layout.chairYaw||0,extra=state.pulled?desk.chair.pullOut:0
  return [layout.chair[0]+Math.cos(yaw)*extra,layout.chair[2]-Math.sin(yaw)*extra]
}
export function deskState(){
  return {wall:layout.desk.wall||'window',gap:Math.round(layout.desk.gap*100),along:Math.round(layout.desk.along*100)}
}
export function deskPresets(){
  return {
    window:{wall:'window',gap:5,along:Math.round((w.offset+w.width/2)*100+1e-6)},
    right:{wall:'window',gap:5,along:Math.ceil((.115+.12+layout.desk.width/2)*100-1e-9)}
  }
}
export function deskAtRight(){
  const now=deskState(),p=deskPresets().right
  return now.wall===p.wall&&Math.abs(now.gap-p.gap)<=1&&Math.abs(now.along-p.along)<=1
}
export const isDeskChanged=()=>{
  const now=deskState()
  return now.wall!==savedDesk.wall||now.gap!==savedDesk.gap||now.along!==savedDesk.along
}
export function clampDesk({wall,gap,along}){
  wall=wall==='right'?'right':'window'
  const margin=.12,d=layout.desk,cm=v=>Math.round(v*100)
  gap=clamp(cm(Number.isFinite(gap)?gap:0),0,30)/100
  if(!Number.isFinite(along))along=defaultAlong(wall)
  let lo,hi
  if(wall==='right'){
    lo=Math.ceil((.112+margin+d.width/2)*100-1e-9)
    hi=Math.floor((layout.header-margin-d.width/2)*100+1e-9)
  }else if(gap>=.112+margin-1e-9){
    // Forward of the corner post: the desk can touch the straight right wall.
    lo=Math.ceil((d.width/2)*100-1e-9)
    hi=Math.floor((layout.side-.02-d.width/2)*100+1e-9)
  }else{
    lo=Math.ceil((.115+margin+d.width/2)*100-1e-9)
    hi=Math.floor((layout.side-.10-margin-d.width/2)*100+1e-9)
  }
  hi=Math.max(lo,hi)
  along=clamp(cm(along),lo,hi)/100
  return {wall,gap,along}
}
export function setDeskPlacement(placement){
  const target=clampDesk(placement)
  const d=layout.desk,{wall,gap,along}=target
  d.wall=wall;d.gap=gap;d.along=along
  if(wall==='right'){
    d.x=along-d.width/2;d.x1=along+d.width/2;d.z=gap;d.z1=gap+d.depth
    layout.chair=[along,0,d.z1+.075];layout.chairYaw=-Math.PI/2
  }else{
    d.x=gap;d.x1=gap+d.depth;d.z=along-d.width/2;d.z1=along+d.width/2
    layout.chair=[d.x1+.075,0,along];layout.chairYaw=0
  }
  if(active&&deskBase){
    const mesh=active.getObjectByName('Desk')
    if(mesh){
      const p0=deskOrigin(deskBase.wall,deskBase.gap,deskBase.along)
      const p1=deskOrigin(wall,gap,along)
      const dy=p1.yaw-p0.yaw,c=Math.cos(dy),s=Math.sin(dy)
      mesh.rotation.set(0,dy,0)
      mesh.position.set(p1.x-(p0.x*c+p0.z*s),0,p1.z-(-p0.x*s+p0.z*c))
    }
  }
  sync(active)
  return deskState()
}
export function restoreDesk(){
  return setDeskPlacement({wall:savedDesk.wall,gap:savedDesk.gap/100,along:savedDesk.along/100})
}

export function prepare(model){
  bed=model.userData.room.loft
  layout=model.userData.layout
  desk=layout.desk
  active=model
  if(layout.chairYaw==null)layout.chairYaw=wallYaw(desk.wall)
  deskBase={wall:desk.wall||'window',gap:desk.gap,along:desk.along}
  savedDesk={wall:deskBase.wall,gap:Math.round(deskBase.gap*100),along:Math.round(deskBase.along*100)}
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.filter='blur(30px)'
  ctx.fillStyle='#4228114b';ctx.fillRect(35,10,395,500)
  ctx.filter='blur(7px)'
  ctx.fillStyle='#23150078'
  for(const [x,z] of layout.posts)ctx.fillRect(512*x/2.65,512*z/W,24,24)
  const shade=new T.Mesh(new T.PlaneGeometry(2.65,W),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2;shade.position.set(1.325,.001,W/2)
  shade.name='Shade';model.add(shade)
  const disk=document.createElement('canvas')
  disk.width=disk.height=128
  const context=disk.getContext('2d')
  const gradient=context.createRadialGradient(64,64,5,64,64,63)
  gradient.addColorStop(0,'#2d170a66');gradient.addColorStop(.7,'#2d170a33');gradient.addColorStop(1,'#2d170a00')
  context.fillStyle=gradient;context.fillRect(0,0,128,128)
  const contact=new T.Mesh(new T.PlaneGeometry(.76,.76),new T.MeshBasicMaterial({map:new T.CanvasTexture(disk),transparent:true,depthWrite:false}))
  contact.name='ChairShadow';contact.rotation.x=-Math.PI/2;contact.renderOrder=1;model.add(contact)
  sync(model)
}
export function sync(model){
  if(!model)return
  const ladder=model.getObjectByName('FrontLadder')
  const [cx,cz]=chairPosition()
  const chair=model.getObjectByName('Chair')
  chair.position.set(cx,0,cz);chair.rotation.y=layout.chairYaw||0
  model.getObjectByName('ChairShadow').position.set(cx,.002,cz)
  const {stored}=state
  ladder.rotation.set(0,stored?Math.PI/2:0,stored?0:layout.tilt)
  ladder.position.set(stored?bed.ladder.wallX:layout.foot,.003,stored ? .057 : bed.ladder.center)
  const elem=id=>document.getElementById(id)
  elem('desk').setAttribute('aria-pressed',state.desk)
  elem('desk').title=`Desk · ${Math.round(desk.width*100)} × ${Math.round(desk.depth*100)} cm`
  const wall=elem('deskWall'),action=elem('deskWallAction')
  if(wall){
    const right=deskAtRight()
    const title=right?'Move desk in front of the window':'Move desk to the right against the wall'
    wall.title=title;wall.setAttribute('aria-label',title)
    wall.disabled=!state.desk
    if(action)action.textContent=right?'To window':'To the right'
  }
  elem('stored').setAttribute('aria-pressed',stored)
  elem('ladderAction').textContent=stored?'Attach ladder':'Store ladder'
  elem('below').textContent=bed.clearBelow.toFixed(2)+' m'
  elem('platformWidth').textContent=(layout.front*100).toFixed(1)+' cm'
  elem('doorGap').textContent=((layout.doorLimit-layout.front)*100).toFixed(1)+' cm'
  elem('beamGap').textContent=beamGap(layout.mattressTop)
  elem('archGap').textContent=beamGap(layout.mattressTop,N/2)
  elem('above').textContent=Math.round(100*(H-layout.mattressTop))+' cm'
}

export function avoidFurniture([x,z]){
  if(!layout)return [x,z]
  function block(x1,z1,x2,z2){
    if(x<x1||x>x2||z<z1||z>z2)return
    const dist=Math.min(x-x1,x2-x,z-z1,z2-z)
    if(dist===x-x1)x=x1
    else if(dist===x2-x)x=x2
    else if(dist===z-z1)z=z1
    else z=z2
  }
  {
    for(const [a,c] of layout.posts)block(a-.135,c-.135,a+.225,c+.225)
    if(x<layout.back+.08)z=Math.min(z,layout.side-.125)
    const {center,width,wallX}=bed.ladder
    if(state.stored&&Math.abs(x-wallX)<width/2+.12)z=Math.max(z,.22)
    if(!state.stored)block(layout.front-.105,center-width/2-.14,layout.foot+.15,center+width/2+.14)
  }
  if(state.desk){
    const [cx,cz]=chairPosition()
    const dx=x-cx,dz=z-cz,dist=Math.hypot(dx,dz)
    if(dist<.415){
      x=cx+.415*(dist?dx/dist:1)
      z=cz+.415*(dist?dz/dist:0)
    }
    const {x:x0,z:z0,x1,z1}=layout.desk
    block(x0-.14,z0-.14,x1+.14,z1+.14)
  }
  return [x,z]
}

export function planBed({u,to,pt,rect,label,font}){
  if(!bed)return ''
  let result=''
  {
    const {start,front,end,side,back,foot,posts,landing,notch:[near,far]}=layout
    const {width,length,steps,ladder}=bed
    const [x,z]=layout.mattressOrigin
    const {center,width:span,wallX}=ladder
    const midX=x+width/2, midZ=z+length*(state.desk ? .215 : .5)
    const size=clamp(u*.105,10,15)
    const [a,c]=to([x,z])
    result+=`<path d="M${pt(0,.012)} L${pt(front,.012)} L${pt(front,end)} L${pt(back,end)} L${pt(back,side)} L${pt(0,side)} L${pt(0,far)} L${pt(start,far)} L${pt(start,near)} L${pt(0,near)} Z" fill="#e3e7e5" fill-opacity=".72" stroke="#708079"/>
      <rect x="${a}" y="${c}" width="${width*u}" height="${length*u}" rx="${u*.068}" stroke="#ac9e85" fill="#fffdf7"/>
      ${[0,1].map(i=>{
        const left=a+i*u*width/2
        return `<rect x="${left+.065*u}" y="${c+.016*u}" width="${(width/2-.13)*u}" height="${.43*u}" rx="${.065*u}" fill="#f8f5ed" stroke="#dad5c9"/>
          <rect x="${left+.018*u}" y="${c+.47*u}" width="${(width/2-.036)*u}" height="${(length-.5)*u}" rx="${.05*u}" fill="#dae6ec"/>
          <path d="M${left+.018*u} ${c+.65*u} h${(width/2-.036)*u}" stroke="#b3c9d4"/>`
      }).join('')}
      ${label(midX,midZ,'Loft bed',0,size*1.25)}
      ${label(midX,midZ+1.65*size/u,Math.round(width*100)+' × '+Math.round(length*100)+' cm',0,size,'#766957')}`
    result+=`<path d="M${pt(0,near)} H${to([start,near])[0]} V${to([start,far])[1]} H${to([0,far])[0]}" fill="none" stroke="#975827" stroke-width="2"/>`
    for(const [x,z] of posts)result+=rect(x,z,.09,.09,'#82958e')
    const stairBox=layout.stairBox,removed=stairBox?.removed||0
    if(stairBox){
      const {x0,x1,z0,z1,panel}=stairBox
      result+=rect(x0,z0,x1-x0,z1-z0,'#d7e3df')
      result+=`<path d="M${pt(x0+panel,z0)} H${pt(x1-panel,z0)}" stroke="#4f6f66" stroke-width="2"/>`
    }
    result+=rect(0,side,landing,W-side-.023,'#dee5e1')
    for(let i=removed;i<steps;i++){
      const left=landing+i*(back-landing)/steps
      result+=rect(left,side+.01,(back-landing)/steps-.011,W-side-.034,'#b2c2bd')
    }
    const [lx,lz]=state.stored?[wallX-span/2,.046]:[front,center-span/2]
    const len=state.stored?span:foot-front
    const wide=state.stored ? .05 : span
    result+=rect(lx,lz,len,wide,'#d7e3df')
    if(!state.stored)for(let i=0;i<7;i++)result+=rect(lx+len*i/7,lz,.009,wide,'#46615c')
    for(const z of [lz,lz+wide-.02])result+=rect(lx,z,len,.02,'#213e38')
    result+=`<rect x="${to([lx,lz])[0]-4}" y="${to([lx,lz])[1]-4}" width="${u*len+8}" height="${u*wide+8}" fill="transparent" data-part="FrontLadder"/>`
  }
  if(state.desk){
    const {x,z,x1,z1,wall}=layout.desk
    result+=`<rect data-part="Desk" x="${to([x,z])[0]}" y="${to([x,z])[1]}" width="${(x1-x)*u}" height="${(z1-z)*u}" rx="3" fill="#${desk.woodColor}" fill-opacity=".75" stroke="#946c45" stroke-dasharray="5 3"/>`+
      label((x+x1)/2,(z+z1)/2,'Desk',wall==='right'?0:-90,font)
    const [cx,cz]=chairPosition(),angle=-((layout.chairYaw||0)*180/Math.PI)
    const [cpx,cpz]=to([cx,cz])
    result+=`<g transform="translate(${cpx} ${cpz}) rotate(${angle}) scale(${u})">
      <rect x="-.235" y="-.238" width=".45" height=".476" rx=".08" stroke="#455d53" stroke-width=".012" fill="#${desk.chair.fabric}"/>
      <path d="M.21 -.21 Q.29 0 .21 .21" stroke="#40574e" fill="none" stroke-width=".042" stroke-linecap="round"/>
    </g><circle cx="${cpx}" cy="${cpz}" r="${.235*u}" fill="transparent" data-part="Chair"/>`
  }
  return result
}
