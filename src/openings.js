import * as T from 'three'
import {d} from './geometry.js'

// The GLB nodes use hinge-local coordinates. Store motion separately from the
// meshes so replacement GLBs can inherit any partially open state.
const motion=new Map()
let pivots=[],guide
const ray=new T.Raycaster()
export function installOpenings(model){
  pivots=model.children.filter(node=>node.userData.openAngle)
  for(const node of pivots){
    if(!motion.has(node.name))motion.set(node.name,{value:0,target:0})
  }
  guide=sweep(door().position)
  model.add(guide)
  animate(0)
}
const door=()=>pivots.find(node=>node.name==='Door')
export const angle=name=>pivots.find(node=>node.name===name)?.rotation.y||0
export const isWindow=name=>name.startsWith('Upper')||name.startsWith('Lower')
export function toggle(name){
  if(!name)return
  const all=name==='Windows'||isWindow(name)
  const selected=pivots.filter(node=>all?isWindow(node.name):node.name===name)
  if(!selected.length)return
  const target=selected.every(node=>motion.get(node.name).target)?0:1
  for(const node of selected)motion.get(node.name).target=target
  for(const id of ['Door','Windows']){
    const parts=pivots.filter(node=>id==='Door'?node.name===id:isWindow(node.name))
    const open=parts.every(node=>motion.get(node.name).target)
    const button=document.getElementById(id)
    button.title=(open?'Close ':'Open ')+(id==='Door'?'door':'all windows')
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-pressed',open)
  }
}
export function animate(dt){
  let changed=false
  for(const node of pivots){
    const s=motion.get(node.name)
    const v=s.value+T.MathUtils.clamp(s.target-s.value,-dt/.78,dt/.78)
    if(v!==s.value)changed=true
    s.value=v
    node.rotation.y=node.userData.openAngle*v*v*(3-2*v)
  }
  return changed
}
function sweep(pivot){
  const c=document.createElement('canvas')
  c.width=c.height=768
  const ctx=c.getContext('2d')
  const r=720
  ctx.translate(744,744)
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,Math.PI,1.5*Math.PI);ctx.closePath()
  ctx.fillStyle='rgba(16,87,75,.16)';ctx.fill()
  ctx.strokeStyle='#174e43';ctx.lineWidth=10;ctx.stroke()
  ctx.beginPath();ctx.arc(0,0,r-1,Math.PI,Math.PI*1.5);ctx.setLineDash([35,19])
  ctx.lineWidth=4;ctx.strokeStyle='#f9fff0';ctx.stroke()
  ctx.fillStyle='#174e43';ctx.beginPath();ctx.arc(0,0,17,0,Math.PI*2);ctx.fill()
  ctx.translate(-304,-302)
  ctx.rotate(Math.PI*0.25)
  ctx.fillStyle='#fffcf2';ctx.beginPath();ctx.roundRect(-138,-42,276,84,21);ctx.fill()
  ctx.font='600 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#154c40';ctx.fillText('R '+Math.round(d.width*100)+' cm',0,2)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const size=d.width*768/r
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(pivot.x-d.width/2,.003,pivot.z-d.width/2)
  mesh.name='Swing'
  return mesh
}
export function hit(model){
  if(!model)return
  for(const h of ray.intersectObjects(model.children.filter(n=>n.visible),true)){
    let part=h.object
    while(part.parent!==model)part=part.parent
    if(part.name==='Shade'||part.name==='ChairShadow')continue
    if(part.name==='FrontLadder'||part.name==='Chair'||part.name==='Desk')return {name:part.name,point:h.point}
    if(part.name==='Steps'||part.name==='StairBox')return {name:part.name,point:h.point}
    if(part===guide){
      const p=door().position
      if(h.point.x>p.x||h.point.z>p.z||Math.hypot(h.point.x-p.x,h.point.z-p.z)>d.width)continue
      return {name:'Door',point:h.point}
    }
    if(part.userData.openAngle)return {name:part.name,point:h.point}
    if(part.name==='Sash')return {name:'Windows',point:h.point}
    if(part.name==='Casing')return {name:'Door',point:h.point}
    return
  }
}
export function pointer(model,camera,e){
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
  return hit(model)?.name
}
export function aim(model,rig,source,frame,reference,handles){
  if(!source.targetRaySpace)return
  const pose=frame.getPose(source.targetRaySpace,reference)
  if(!pose)return
  rig.localToWorld(ray.ray.origin.copy(pose.transform.position))
  ray.ray.direction.set(0,0,-1).applyQuaternion(pose.transform.orientation).applyQuaternion(rig.quaternion)
  // From above, the deck can hide the rungs. Extend the grab area just
  // above each opening and use the same target for the aiming dot.
  if(handles)for(const {box,name} of handles){
    const point=ray.ray.intersectBox(box,new T.Vector3())
    if(point&&point.distanceTo(ray.ray.origin)<=1.35)return {name,point}
  }
  return hit(model)
}
export function avoidDoor([x,z]){
  const node=door()
  if(!node||node.rotation.y===0)return [x,z]
  const p=node.position,a=node.rotation.y,u=-Math.sin(a),v=-Math.cos(a)
  const t=T.MathUtils.clamp((x-p.x)*u+(z-p.z)*v,0,d.width)
  const dx=x-p.x-t*u,dz=z-p.z-t*v
  const distance=Math.hypot(dx,dz)
  if(distance>=.18||distance<1e-6)return [x,z]
  return [x+dx*(.18/distance-1),z+dz*(.18/distance-1)]
}
