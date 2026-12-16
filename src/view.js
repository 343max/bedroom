import {beamLabel,makeBeamGuide} from './beam.js'
import {ladderAt,beginWalkClimb,walkPose,mattressEye,stepOnBed,beginDescent} from './walk.js'
import {wristControls} from './wrist.js'
import {bindHeight,updateHeight,heightError} from './height.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {configure,L,W,H,D,N,B,n,w,d,clamp,constrain,eyeHeight} from './geometry.js'
import {installOpenings,toggle as toggleOpening,angle,animate,aim,pointer,avoidDoor,isWindow} from './openings.js'
import {state,prepare,sync,avoidFurniture,isFurnished,showPart,bed,layout,deskState} from './furniture.js'
import {plan} from './plan.js'
import {bindDesk,setDesk,toggleDeskPosition} from './desk.js'

const $=s=>document.querySelector(s)
const icons={
 ladder:'M6 2v20M18 2v20 M6 5h12M6 10h12M6 15h12M6 20h12',
 desk:'M2 7h20v3H2z M4 10v11 M20 10v11 M14 10v5h6',

 door:'M3 21h18 M5 21V3h14v18 M5 3l10 3v15 M12 13v1',
 windows:'M3 3h18v18H3z M12 3v18 M3 10h18 M9 14v2 M15 14v2',
 room:'M3 6.5 12 2l9 4.5v11L12 22l-9-4.5z M3 17.5l9-4.5 9 4.5 M12 2v11 M6 16V9l3-1.5v7',
 cube:'M3 6.5 12 2l9 4.5v11L12 22l-9-4.5z M3 6.5l9 5 9-5 M12 11.5V22',
 plan:'M3 3h18v18H3z M3 11h6m5 0h7M12 3v4m0 9v5',
 walk:'M15 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 1 1 15 4 M5 13l1.5-4 5-2 2.5 1 2 4 4 1 M12 7l-2 7 5 3 1 5 M10 14l-2 5-4 3',
 measure:'M3 14 14 3l7 7-11 11z M6 11l2 2m1-5 3 3m0-6 2 2',
 reset:'M4 10a8.3 8.3 0 1 1 1 7 M4 4v6h6',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.2',
 vr:'M6 5h12q3 0 3.5 4l.5 7q0 3-3 3h-2l-4-3h-2l-4 3H5q-3 0-3-3l.5-7Q3 5 6 5Z M6 12a1.6 1.6 0 1 1 3.2 0A1.6 1.6 0 1 1 6 12 M15 12a1.6 1.6 0 1 1 3.2 0A1.6 1.6 0 1 1 15 12'
}
for(const el of document.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',`<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[el.dataset.icon]}"/></svg>`)
const furniturePanel=$('#furniture'),furnitureToggle=$('#furnitureToggle'),furnitureBody=$('#furnitureBody')
function setPanelCollapsed(collapsed,persist=true){
  furniturePanel.classList.toggle('collapsed',collapsed)
  furnitureToggle.setAttribute('aria-expanded',String(!collapsed))
  const label=collapsed?'Show room controls':'Hide room controls'
  furnitureToggle.title=label;furnitureToggle.setAttribute('aria-label',label)
  furnitureBody.toggleAttribute('inert',collapsed)
  furnitureBody.setAttribute('aria-hidden',String(collapsed))
  if(persist)try{localStorage.setItem('bedroom-furniture-collapsed',collapsed?'1':'0')}catch{}
}
let storedPanel=null
try{storedPanel=localStorage.getItem('bedroom-furniture-collapsed')}catch{}
setPanelCollapsed(storedPanel!=null?storedPanel==='1':matchMedia('(max-width:680px)').matches,false)
furnitureToggle.onclick=()=>setPanelCollapsed(!furniturePanel.classList.contains('collapsed'))
const fmt=x=>x.toFixed(2)+' m'
function dialog(title,content){
  const box=$('#dialog')
  box.querySelector('h2').textContent=title
  box.querySelector('div').innerHTML=content
  if(!box.open)box.showModal()
  keys.clear()
}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
if(!document.fullscreenEnabled)$('#full').hidden=true
const canvas=$('#canvas'),labels=$('#labels'),floorplan=$('#plan'),stick=$('#stick')
let renderer
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
catch(e){$('#status').textContent='WebGL 2 is unavailable. Try a browser with hardware acceleration.';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.xr.enabled=true
renderer.xr.setReferenceSpaceType('local-floor')
const scene=new T.Scene(),rig=new T.Group(),cam=new T.PerspectiveCamera(76,1,.025,40)
const iso=new T.OrthographicCamera(-1,1,1,-1,.1,80)
scene.add(rig);rig.add(cam)
const beamGuide=makeBeamGuide(scene)
const sky=new T.HemisphereLight(0xfffcf6,0xfff6eb,2.44)
const sun=new T.DirectionalLight(0xfff8ec,1.14)
sun.position.set(-3,6,3)
const fill=new T.DirectionalLight(0xe4f1ff,.72)
fill.position.set(3,3,-4)
scene.add(sky,sun,fill)
// A feathered contact shadow for the tabletop model only.
const sheet=document.createElement('canvas')
sheet.width=sheet.height=512
const ctx=sheet.getContext('2d')
ctx.filter='blur(22px)';ctx.fillStyle='#4b392d70';ctx.fillRect(60,70,392,380)
const shadow=new T.Mesh(new T.PlaneGeometry((L+.2)*1.32,(W+.18)*1.34),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(sheet),depthWrite:false}))
shadow.rotation.x=-Math.PI/2;shadow.position.set(L/2,-.102,W/2+.03);scene.add(shadow)
let model,mode='model',measured=true,yaw,pitch,az,el,zoom,dirty=true
let width,height,vrSession=null,prior='model',last=0,snap=false
const keys=new Set(),touch=matchMedia('(pointer:coarse)').matches
const center=new T.Vector3(L/2-.07,H/2-.04,W/2)
const V=(...a)=>new T.Vector3(...a)
const pointers=new Map()
let stickX=0,stickY=0,walkRoute=null,bedPosition=null
const walkHint=touch?'Pad to move  ·  Push forward at a ladder to climb':'W A S D to move  ·  Drag to look  ·  Walk forward at a ladder to climb'
function climbHint(){
  const hint=$('#hint')
  let text=walkHint
  if(bedPosition)text=touch?'Move across the mattress  ·  Approach a ladder to descend':'W A S D to move on the mattress  ·  Walk or back into a ladder opening to descend'
  else if(walkRoute){
    const reversed=walkRoute.direction===-1
    text=touch?(reversed?'Forward to descend  ·  Back to climb':'Forward to climb  ·  Back to descend'):
      (reversed?'W or ↑ to descend  ·  S or ↓ to climb':'W or ↑ to climb  ·  S or ↓ to descend')+'  ·  Release to pause'
  }
  if(hint.textContent!==text)hint.textContent=text
}
function reset(){
  walkRoute=null;bedPosition=null
  if(mode==='walk')climbHint()
  az=1.02;el=.48;zoom=1;yaw=Math.PI/2;pitch=-.09
  rig.position.set(0,0,0);rig.rotation.y=0
  cam.position.set(L-.46,eyeHeight,D*.235)
  yaw+=.25
  cam.rotation.set(pitch,yaw,0,'YXZ')
  keys.clear();pointers.clear();release();dirty=true
}
function change(m){
  if(vrSession)return
  mode=m;reset()
  const walk=m==='walk'
  document.body.classList.toggle('walk',walk)
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
  labels.toggleAttribute('hidden',walk||m==='plan'||!measured)
  floorplan.toggleAttribute('hidden',m!=='plan')
  canvas.hidden=m==='plan'
  stick.hidden=!walk||!touch
  $('#measure').hidden=false
  $('#reset').hidden=m==='plan'
  $('#hint').textContent=m==='plan'?'0.50 m grid  ·  Tap the desk, chair or arc':walk?
    walkHint:
    (touch?'Drag to orbit  ·  Pinch to zoom':'Drag to orbit  ·  Scroll to zoom  ·  Click ladder, chair or desk to move it')
}
function resize(){
  if(renderer.xr.isPresenting)return
  width=innerWidth;height=innerHeight
  renderer.setSize(width,height,false)
  cam.aspect=width/height;cam.updateProjectionMatrix();dirty=true
}
window.addEventListener('resize',resize)
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>change(b.dataset.mode)
$('#reset').onclick=reset
function toggle(name){
  if(name==='FrontLadder')name='stored'
  if(name==='Chair')name='pulled'
  if(name==='Desk'){if(state.desk){toggleDeskPosition();dirty=true}return}
  if(!['stored','desk','pulled'].includes(name))return toggleOpening(name)
  state[name]=!state[name]
  sync(model)
  dirty=true
}
for(const id of ['stored','desk'])$('#'+id).onclick=()=>toggle(id)
for(const id of ['Door','Windows'])$('#'+id).onclick=()=>toggle(id)
$('#deskWall').onclick=()=>{if(!state.desk)return;toggleDeskPosition();dirty=true}
floorplan.onclick=e=>{const part=e.target.dataset.part;if(part)toggle(part)}

$('#measure').onclick=()=>{
  measured=!measured;$('#measure').setAttribute('aria-pressed',measured)
  labels.toggleAttribute('hidden',!measured||mode!=='model');dirty=true
}
function project(v){
  const p=v.clone().project(iso)
  return [(1+p.x)*width/2,(1-p.y)*height/2]
}
function dim(a,b,value){
  let [x,y]=project(a),[u,v]=project(b)
  const dist=Math.hypot(u-x,v-y)
  if(dist<72)return ''
  let rot=Math.atan2(v-y,u-x)*180/Math.PI
  if(rot>90)rot-=180
  if(rot< -90)rot+=180
  return `<g transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${rot})"><path d="M${-dist/2} -5 v10 m0 -5 h${dist} v5 m0 -5 v-5" fill="none" stroke="#637b71"/><rect x="-32" y="-12" width="64" height="24" rx="6" fill="#f3f3ee"/><text font-weight="550" fill="#234439" font-size="14" text-anchor="middle" y="5">${fmt(value)}</text></g>`
}
function orbit(){
  const v=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  iso.position.copy(center).addScaledVector(v,15);iso.lookAt(center)
  const compact=height>520&&width<=980
  const scale=Math.min((width-28)/6.36,(height-(height<=520?118:compact?365:190))/5.97)*zoom
  iso.left=-width/scale/2;iso.right=-iso.left
  iso.top=(height/2+(compact?69:-9))/scale;iso.bottom=iso.top-height/scale
  iso.updateProjectionMatrix();iso.updateMatrixWorld()
  const right=v.x>0,front=v.z>0
  const x=right?L+.38:-.42,z=front?W+.37:-.39
  const a=right?-.50:L+.32,b=front?W+.19:-.16
  labels.innerHTML=measured?dim(V(0,0,z),V(L,0,z),L)+dim(V(x,0,0),V(x,0,right?D:W),right?D:W)+dim(V(a,0,b),V(a,H,b),H)+beamLabel(project,front,project(V(a,0,b))[0],width):''
  return {right,front}
}
const outside=new T.Color(0xdce9ef)
function display(){
  dirty=false
  if(mode==='plan'){floorplan.innerHTML=plan(width,height,measured,angle('Door'),angle('LowerLeft'),angle('LowerRight'));return}
  const tabletop=mode==='model'
  scene.background=tabletop?null:outside
  shadow.visible=tabletop
  beamGuide(measured&&!tabletop)
  const {right,front}=tabletop?orbit():{}
  for(const part of model.children){
    const name=part.userData.name||part.name
    let visible=isFurnished(name)?showPart(name):name!=='Swing'||measured
    if(tabletop){
      if(name==='Ceiling')visible=false
      else if(isWindow(name)||['Window wall','Sash','Sill','Reveal'].includes(name))visible=right
      else if(name==='Entry wall')visible=!right
      else if(name==='Door'||name==='Casing')visible=!right||angle('Door')>0
      else if(name==='Long wall')visible=front
      else if(name==='Niche header')visible=measured||!front
      else if(['Niche','Taper','Return'].includes(name))visible=!front
    }
    part.visible=visible
  }
  renderer.render(scene,tabletop?iso:cam)
}
function applyWalkLook(){
  cam.rotation.set(clamp(pitch+(walkRoute?.pitch||0),-1.5,1.5),yaw+(walkRoute?.yaw||0),0,'YXZ')
}
function look(dx,dy){
  if(mode==='model'){az-=dx*.008;el=clamp(el+dy*.006,.13,1.48)}
  if(mode==='walk'){yaw-=dx*.004;pitch=clamp(pitch-dy*.004,-1.5,1.5);applyWalkLook()}
  dirty=true
}
const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
const pick=e=>pointer(model,mode==='model'?iso:cam,e)
let tap
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  tap=pointers.size===0&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
}
canvas.onpointerup=e=>{
  if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<6)toggle(pick(e))
  tap=null
  pointers.delete(e.pointerId)
}
canvas.onpointermove=e=>{
  const a=pointers.get(e.pointerId)
  if(!a){canvas.style.cursor=pick(e)?'pointer':'grab';return}
  if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<6)return
  tap=null
  const old=pointers.size===2?pinch():0
  const dx=e.clientX-a.x,dy=e.clientY-a.y
  a.x=e.clientX;a.y=e.clientY
  if(old&&mode==='model'){zoom=clamp(zoom*pinch()/old,.55,2.7);dirty=true}
  else look(dx,dy)
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onwheel=e=>{if(mode==='model'){zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.55,2.7);dirty=true}}
window.onkeydown=e=>{
  if($('#dialog').open||vrSession||e.target.type==='range')return
  keys.add(e.code);if(e.code==='KeyR')reset()
}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>{keys.clear();release()}
function release(){stickX=stickY=0;stick.firstElementChild.style.transform=''}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onlostpointercapture=release
stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  const r=stick.getBoundingClientRect()
  stickX=clamp((e.clientX-r.left-51)/34,-1,1);stickY=clamp((e.clientY-r.top-51)/34,-1,1)
  stick.firstElementChild.style.transform=`translate(${stickX*29}px,${stickY*29}px)`
}
function move(pos,angle,x,z,dt){
  const speed=dt*.94/Math.max(1,Math.hypot(x,z))
  const delta=V(x*speed,0,z*speed).applyAxisAngle(V(0,1,0),angle)
  return constrain(...avoidFurniture(avoidDoor(constrain(pos.x+delta.x,pos.z+delta.z))))
}
function walk(dt){
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  const turn=axis('ArrowRight','ArrowLeft')
  if(turn)look(turn*dt*390,0)
  const x=axis('KeyD','KeyA')+stickX,z=axis('KeyS','KeyW')+axis('ArrowDown','ArrowUp')+stickY
  const forward=clamp(-z,-1,1)
  if(bedPosition){
    if(!x&&!z&&!dirty)return
    const speed=dt*.55/Math.max(1,Math.hypot(x,z))
    const step=V(x*speed,0,z*speed).applyAxisAngle(V(0,1,0),yaw)
    bedPosition=stepOnBed(bedPosition,step.x,step.z,bed,layout,state.stored)
    const [mx,mz]=layout.mattressOrigin
    cam.position.set(mx+bedPosition.x,mattressEye(layout),mz+bedPosition.z)
    dirty=true
    if(!bedPosition.exit||Math.abs(forward)<.1||Math.abs(forward)<Math.abs(x)*.65)return
    walkRoute=beginDescent(bedPosition.exit,bedPosition,forward,bed,layout)
    // Keep the current view when rejoining the route from either direction.
    const top=walkPose(walkRoute,bed,layout)
    yaw-=top.yaw;pitch-=top.pitch
    bedPosition=null
  }
  if(!walkRoute&&forward>.1&&forward>Math.abs(x)*.65){
    const kind=ladderAt(cam.position,yaw,bed,layout,state.stored)
    if(kind)walkRoute=beginWalkClimb(kind,cam.position,yaw,layout)
  }
  if(walkRoute){
    const front=walkRoute.kind==='front'
    const progress=front&&state.stored?0:clamp(walkRoute.progress+(walkRoute.direction??1)*forward*dt/(front?2.5:3.4),0,1)
    if(progress===walkRoute.progress&&!dirty&&progress>0)return
    walkRoute.progress=progress
    const pose=walkPose(walkRoute,bed,layout)
    cam.position.set(pose.x,pose.y,pose.z)
    walkRoute.yaw=pose.yaw
    walkRoute.pitch=pose.pitch
    applyWalkLook()
    if(progress===1){
      const [mx,mz]=layout.mattressOrigin
      bedPosition={x:pose.x-mx,z:pose.z-mz}
      yaw=cam.rotation.y;pitch=cam.rotation.x
      walkRoute=null
    }else if(progress===0)walkRoute=null
    climbHint()
    dirty=true
  }else if(x||z){
    const [a,b]=move(cam.position,yaw,x,z,dt)
    cam.position.set(a,eyeHeight,b);dirty=true
  }
}
// WebXR uses the headset's floor-relative pose. Rotate around the user's
// current head location, preserving the tracked physical offset.
const dots=[0,1].map(()=>{
  const dot=new T.Mesh(new T.SphereGeometry(.012,12,8),new T.MeshBasicMaterial({color:0x06826a}))
  dot.visible=false;scene.add(dot);return dot
})
let wrist
const climb={hands:new Map(),slide:null,x0:0,dxdy:0}
const buttonDown=(source,i)=>{
  const b=source.gamepad?.buttons?.[i]
  return !!b&&(b.pressed||b.value>.5)
}
const gripping=source=>buttonDown(source,1)||buttonDown(source,0)
const handPose=(source,frame,ref)=>{
  const space=source.gripSpace||source.targetRaySpace
  return space&&frame.getPose(space,ref)
}
const handY=(source,frame,ref)=>{
  const pose=handPose(source,frame,ref)
  return pose?pose.transform.position.y:null
}
function updateClimb(frame,ref,panelPointer,head,headY,dt){
  if(wrist.onBed){climb.hands.clear();climb.slide=null}
  if(!wrist.onBed&&!climb.hands.size&&!climb.slide){
    const ladder=!state.stored&&model?.getObjectByName('FrontLadder')
    const ladderBox=ladder?new T.Box3().setFromObject(ladder).expandByScalar(.28):null
    const steps=model?.getObjectByName('Steps'),cubby=model?.getObjectByName('StairBox')
    const stairBox=steps&&cubby?new T.Box3().setFromObject(steps).union(new T.Box3().setFromObject(cubby)).expandByScalar(.28):null
    for(const source of frame.session.inputSources){
      if(source===panelPointer||source.hand||!gripping(source))continue
      const hit=aim(model,rig,source,frame,ref)
      const near=hit&&Math.hypot(head.x-hit.point.x,head.z-hit.point.z)<=1.6
      let kind=null
      if(near&&hit.name==='FrontLadder'&&!state.stored)kind='front'
      else if(near&&(hit.name==='Steps'||hit.name==='StairBox'))kind='stairs'
      if(!kind){
        const pose=handPose(source,frame,ref),world=pose&&rig.localToWorld(V().copy(pose.transform.position))
        if(world&&ladderBox&&ladderBox.containsPoint(world))kind='front'
        else if(world&&stairBox&&stairBox.containsPoint(world))kind='stairs'
      }
      if(!kind)continue
      const y=handY(source,frame,ref)
      if(y!=null){
        climb.hands.set(source.handedness||source,y)
        climb.dxdy=kind==='stairs'?(layout.stairSlope??0):-Math.tan(layout.tilt||0)
        climb.x0=rig.position.x-rig.position.y*climb.dxdy
        break
      }
    }
  }
  if(!wrist.onBed&&climb.hands.size){
    const active=new Map(),maxY=Math.max(.01,wrist.upperRigY())
    for(const source of frame.session.inputSources){
      const key=source.handedness||source
      if(source.hand||!climb.hands.has(key))continue
      if(!gripping(source))continue
      const last=climb.hands.get(key),y=handY(source,frame,ref)??last
      rig.position.y=clamp(rig.position.y-(y-last),0,maxY)
      rig.position.x=climb.x0+rig.position.y*climb.dxdy
      active.set(key,y)
    }
    if(active.size){
      // A second controller can take over while the first still holds the ladder.
      for(const source of frame.session.inputSources){
        const key=source.handedness||source
        if(source===panelPointer||source.hand||active.has(key)||!gripping(source))continue
        const y=handY(source,frame,ref)
        if(y!=null)active.set(key,y)
      }
      climb.hands.clear()
      for(const [key,y] of active)climb.hands.set(key,y)
    }else{
      climb.hands.clear()
      if(rig.position.y+headY>=layout.mattressTop){
        wrist.enterBed()
      }else{
        climb.slide={from:rig.position.y,t:0,duration:.35+rig.position.y*.35}
      }
    }
  }
  if(!wrist.onBed&&climb.slide){
    climb.slide.t+=dt
    const p=clamp(climb.slide.t/climb.slide.duration,0,1)
    rig.position.y=climb.slide.from*(1-p*p*(3-2*p))
    rig.position.x=climb.x0+rig.position.y*climb.dxdy
    if(p>=1){rig.position.y=0;rig.position.x=climb.x0;climb.slide=null}
  }
}
function immersive(frame,dt){
  const ref=renderer.xr.getReferenceSpace()
  const pose=frame.getViewerPose(ref)
  if(!pose)return
  const panelPointer=wrist.frameUpdate(frame,ref,pose)
  let x=0,z=0,turn=0
  const axis=v=>Math.abs(v)>.19?v:0
  for(const source of frame.session.inputSources){
    const axes=source.gamepad?.axes
    if(!axes||axes.length<2)continue
    if(source.handedness==='left'){x=axis(axes.at(-2));z=axis(axes.at(-1))}
    if(source.handedness==='right')turn=axes.at(-2)
  }
  const local=V().copy(pose.transform.position)
  const head=rig.localToWorld(local.clone())
  updateClimb(frame,ref,panelPointer,head,local.y,dt)
  if(Math.abs(turn)>.62&&!snap){
    rig.rotation.y-=Math.sign(turn)*Math.PI/6
    const shift=head.clone().sub(rig.localToWorld(local.clone()))
    rig.position.x+=shift.x;rig.position.z+=shift.z
    snap=true
  }
  if(Math.abs(turn)<.32)snap=false
  if((x||z)&&!climb.hands.size&&!climb.slide){
    const f=V(0,0,-1).applyQuaternion(new T.Quaternion().copy(pose.transform.orientation))
    const yaw=rig.rotation.y+Math.atan2(-f.x,-f.z)
    let a,b
    if(wrist.onBed){
      const [x0,z0]=layout.mattressOrigin
      const step=V(x,0,z).applyAxisAngle(V(0,1,0),yaw).multiplyScalar(dt*.43)
      a=clamp(head.x+step.x,x0+.2,x0+bed.width-.2)
      b=clamp(head.z+step.z,z0+.2,z0+bed.length-.2)
    }else [a,b]=move(head,yaw,x,z,dt*.81)
    rig.position.x+=a-head.x;rig.position.z+=b-head.z
  }
  let i=0
  for(const dot of dots)dot.visible=false
  for(const source of frame.session.inputSources){
    if(source===panelPointer)continue
    const hit=aim(model,rig,source,frame,renderer.xr.getReferenceSpace())
    if(hit&&i<dots.length){dots[i].position.copy(hit.point);dots[i++].visible=true}
  }
  dirty=true
}
function help(reason){
 dialog('Open on Meta Quest',`<p>${reason}</p><p>Serve the viewer from a secure address and open it in Quest Browser. For USB setup, see the README in the bedroom folder.</p><p>Choose <b>Enter VR</b>. Press X or A for the wrist controls. B or Y switches between bed and floor. Use the left thumbstick to move and the right to turn 30°. Aim at the door, its arc or a window and press the trigger to open or close it. Hold the grip or trigger while aiming at either the attached front ladder or the corner stair ladder (or with the controller beside it) to climb: pull the controller down to rise along that ladder's angle. Let go with your head above the mattress to step onto the bed; otherwise you slide back down.</p><p>Stay inside your headset boundary. The virtual walls do not track real obstacles.</p>`)
}
const vrButton=$('#vr')
if(isSecureContext&&navigator.xr){
  navigator.xr.isSessionSupported('immersive-vr').then(supported=>{vrButton.hidden=!supported}).catch(()=>{})
}
$('#vr').onclick=async()=>{
  if(!model)return
  if(!isSecureContext||!navigator.xr)return help('Immersive WebXR is unavailable in this browser.')
  try{
    const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
    prior=mode;change('walk');vrSession=session;snap=false
    cam.position.set(0,0,0);cam.rotation.set(0,0,0)
    rig.position.set(L-.46,0,D*.235);rig.rotation.y=Math.PI/2+.25
    wrist??=wristControls(rig,toggle)
    const panelSelected=wrist.start(session,()=>renderer.xr.getReferenceSpace())
    session.addEventListener('select',e=>{
      if(panelSelected(e))return
      if(climb.hands.size||climb.slide)return
      const hit=aim(model,rig,e.inputSource,e.frame,renderer.xr.getReferenceSpace())
      if(hit&&!(hit.name==='FrontLadder'&&!state.stored))toggle(hit.name)
    })
    session.addEventListener('end',()=>{
      for(const dot of dots)dot.visible=false
      climb.hands.clear();climb.slide=null
      vrSession=null
      requestAnimationFrame(()=>{resize();change(prior)})
    },{once:true})
    await renderer.xr.setSession(session)
  }catch(error){
    if(vrSession)await vrSession.end().catch(()=>{})
    help('The headset session could not start. Check headset access and allow immersive VR when prompted.')
  }
}
function tick(time,frame){
  const dt=Math.max(0,Math.min(.05,(time-last)/1000));last=time
  if(animate(dt))dirty=true
  if(vrSession&&frame)immersive(frame,dt)
  else if(mode==='walk')walk(dt)
  if(dirty)display()
}
resize();change('model')
const loader=new GLTFLoader()
let generation=0
function dispose(part){
  const materials=new Set(),textures=new Set()
  part.traverse(o=>{
    if(o.geometry)o.geometry.dispose()
    if(o.material)materials.add(o.material)
  })
  for(const mat of materials){if(mat.map)textures.add(mat.map);mat.dispose()}
  for(const tex of textures){tex.source.data?.close?.();tex.dispose()}
}
function live(){}
async function install(bytes){
  const id=++generation
  try{
    const next=(await loader.parseAsync(bytes,'')).scene
    if(id!==generation){dispose(next);return}
    const cfg=next.userData.room
    next.traverse(o=>{if(o.material?.map)o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())})
    const previous=model
    const oldL=L,oldW=W
    configure(cfg)
    installOpenings(next)
    prepare(next)
    center.set(L/2-.07,H/2-.04,W/2)
    shadow.scale.x*=(L+.2)/(oldL+.2)
    shadow.scale.y*=(W+.18)/(oldW+.18)
    shadow.position.set(L/2,-.102,W/2+.03)
        scene.add(next);model=next
    bindHeight(next,()=>{dirty=true},MODEL?null:sendState)
    bindDesk(()=>{dirty=true},MODEL?null:()=>sendState('preview',$('#height').valueAsNumber,$('#extension').valueAsNumber))
    if(pendingPreview){
      const {cm,extension,desk,mattressPosition}=pendingPreview
      updateHeight(cm,extension,mattressPosition)
      if(desk)setDesk(desk,false)
    }
    if(previous){
      scene.remove(previous);dispose(previous)
      if(!vrSession&&mode==='walk'&&!walkRoute&&!bedPosition){
        const [x,z]=constrain(cam.position.x,cam.position.z)
        cam.position.set(x,eyeHeight,z)
      }
    }else{
      $('#status').hidden=true
      renderer.setAnimationLoop(tick)
    }
    dirty=true
    if(!MODEL)live('● Live · revision '+id)
  }catch(e){console.error(e);if(!model)$('#status').textContent='Could not load the bedroom.';else live('Update failed')}
}
let socket,pendingPreview=null
function sendState(action,cm,extension){
  if(socket?.readyState!==WebSocket.OPEN)return false
  socket.send(JSON.stringify({action,cm,extension,mattressPosition:bed.mattressPosition,desk:deskState()}))
  return true
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live')
  socket.binaryType='arraybuffer'
  socket.onmessage=({data})=>{
    if(typeof data!=='string'){pendingPreview=null;install(data);return}
    if(data==='error'){heightError();live('Update failed · check terminal');return}
    const msg=JSON.parse(data)
    if(msg.action==='preview'){
      pendingPreview=msg
      updateHeight(msg.cm,msg.extension,msg.mattressPosition)
      if(msg.desk)setDesk(msg.desk,false)
    }
  }
  socket.onclose=()=>{heightError();live('Reconnecting…');setTimeout(connect,1400)}
}
if(MODEL)install(Uint8Array.from(atob(MODEL),s=>s.charCodeAt(0)).buffer)
else connect()
