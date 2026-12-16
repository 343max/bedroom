import * as T from 'three'
import {makeController} from './controllers.js'
import {state,bed,layout} from './furniture.js'
import {clamp,H} from './geometry.js'

const V=(...p)=>new T.Vector3(...p)
const $=id=>document.getElementById(id)
const width=900,height=748

export function wristControls(rig,toggle){
  const group=new T.Group()
  rig.add(group);group.visible=false
  const hands={left:makeController(true),right:makeController(false)}
  for(const hand of Object.values(hands))group.add(hand.grip)
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const panel=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
  // One fixed-size mount in grip space. The cuff marks the estimated wrist.
  const mount=new T.Group()
  const cuff=new T.Mesh(new T.CylinderGeometry(.036,.038,.033,32,1,true),
    new T.MeshStandardMaterial({color:0x234d44,side:T.DoubleSide}))
  cuff.rotation.x=Math.PI/2
  cuff.position.y=-.037
  mount.add(cuff,panel);panel.renderOrder=500
  const panelPose=new T.Matrix4(),panelInverse=new T.Matrix4()
  const normalRotation=new T.Quaternion()
  const minTilt=-75,maxTilt=-54
  let tilt=-60,orientMount=true
  try{
    const saved=localStorage.getItem('quest-controller-tilt')
    if(saved!==null&&Number.isFinite(+saved))tilt=clamp(Math.round(+saved),minTilt,maxTilt)
  }catch{}
  const cursor=new T.Mesh(new T.RingGeometry(.006,.009,32),new T.MeshBasicMaterial({
    color:0xffae51,side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false}))
  cursor.renderOrder=503;group.add(cursor)
  const laser=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(0,0,-1)]),
    new T.LineBasicMaterial({color:0xffd692,transparent:true,opacity:.8,depthTest:false,depthWrite:false}))
  laser.frustumCulled=false;laser.renderOrder=502;group.add(laser)
  const ray=new T.Raycaster()
  let expanded=false,buttons=[],hover='',last='',drag=null,anchor,previous=new Set()
  let onBed=false,returnSpot,eyeAtJump,localHead=V(),heading=0
  const slider=$('height')
  const inside=(x,y)=>buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.key
  function draw(){
    const cm=slider.valueAsNumber,space=Math.round((H-layout.mattressTop)*100)
    const changed=!$('heightActions').hidden
    const key=[expanded,tilt,cm,space,hover,onBed,state.desk,state.stored,state.pulled,changed,
      $('saveHeight').textContent,$('saveHeight').disabled,$('Door').ariaPressed,$('Windows').ariaPressed].join('/')
    if(last===key)return
    last=key;buttons=[]
    const ink='#143f36',paper='#fafbf6',soft='#e2ede6',accent='#ffcf80'
    const rect=(x,y,w,h,r,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
    }
    const label=(text,x,y,size,color=ink,align='left')=>{
      ctx.font='600 '+size+'px sans-serif';ctx.textAlign=align;ctx.textBaseline='middle'
      ctx.fillStyle=color;ctx.fillText(text,x,y)
    }
    function button(key,title,x,y,w,h,active=false,enabled=true){
      if(enabled)buttons.push({key,x,y,w,h})
      rect(x,y,w,h,19,hover===key?accent:active?ink:soft)
      label(title,x+w/2,y+h/2,31,!enabled?'#879790':hover===key||!active?ink:paper,'center')
    }
    ctx.clearRect(0,0,width,height)
    if(!expanded){
      const size=280
      map.repeat.y=size/height;map.offset.y=1-size/height
      rect(0,0,width,size,65,hover==='expand'?accent:ink)
      const fg=hover==='expand'?ink:paper
      label('Room controls',54,85,69,fg)
      label('X / A    ·    '+cm+' cm below',54,192,50,fg)
      label('+',800,126,98,fg,'center')
      buttons.push({key:'expand',x:0,y:0,w:width,h:size})
    }else{
      map.repeat.y=1;map.offset.y=0
      rect(0,0,width,height,40,paper)
      label('Bedroom',37,59,46)
      label('X / A   •   Menu',724,58,27,'#55736a','right')
      button('close','×',766,19,106,76)
      rect(28,114,844,227,23,ink)
      label('Below bed',57,163,32,soft)
      label(cm+' cm',58,219,54,paper)
      label('Above mattress',842,163,32,soft,'right')
      label(space+' cm',842,219,54,paper,'right')
      button('less','−',48,258,94,66)
      button('more','+',758,258,94,66)
      const f=(cm-slider.min)/(slider.max-slider.min)
      rect(184,282,532,14,7,'#719387')
      rect(184,282,532*f,14,7,accent)
      rect(162+532*f,267,44,44,22,hover==='range'?accent:paper)
      buttons.push({key:'range',x:147,y:249,w:606,h:89})
      button('restore','Revert',28,361,204,76,false,changed)
      if(!$('saveHeight').hidden)button('save',$('saveHeight').textContent,244,361,254,76,false,changed&&!$('saveHeight').disabled)
      button('travel',onBed?'Back to floor':'Get on bed',510,361,362,76,true)
      button('stored',state.stored?'Attach ladder':'Store ladder',28,458,410,84)
      button('desk',state.desk?'Hide desk':'Show desk',455,458,417,84)
      button('Door',$('Door').title,28,558,410,84)
      button('Windows',$('Windows').title,455,558,417,84)
      button('away','Tilt away',28,657,240,74,false,tilt>minTilt)
      label('Controls  '+tilt+'°',450,694,31,ink,'center')
      button('closer','Tilt closer',632,657,240,74,false,tilt<maxTilt)
    }
    map.needsUpdate=true
  }
  function change(cm){
    const value=clamp(Math.round(cm),Number(slider.min),Number(slider.max))
    if(value===slider.valueAsNumber)return
    slider.value=value
    slider.dispatchEvent(new Event('input'))
  }
  function positionEye(x,z,yaw){
    rig.rotation.y=yaw
    const offset=localHead.clone().applyQuaternion(rig.quaternion)
    rig.position.set(x-offset.x,0,z-offset.z)
  }
  function elevation(){
    if(onBed)rig.position.y=layout.mattressTop+Math.min(.5,H-layout.mattressTop-.15)-eyeAtJump
  }
  function travel(){
    if(onBed){
      onBed=false
      positionEye(returnSpot.x,returnSpot.z,returnSpot.yaw)
    }else{
      const head=rig.localToWorld(localHead.clone())
      returnSpot={x:head.x,z:head.z,yaw:rig.rotation.y}
      eyeAtJump=localHead.y
      const [x,z]=bed.mattressOrigin
      positionEye(x+.33*bed.width,z+.5*bed.length,-Math.PI/2-heading)
      onBed=true;elevation()
    }
    expanded=false;drag=null;orientMount=true
  }
  function activate(key,x){
    if(key==='expand'||key==='close'){expanded=!expanded;orientMount=true}
    else if(key==='away'||key==='closer'){
      tilt=clamp(tilt+(key==='away'?-1:1),minTilt,maxTilt)
      try{localStorage.setItem('quest-controller-tilt',String(tilt))}catch{}
    }
    else if(key==='travel')travel()
    else if(key==='restore')$('restoreHeight').click()
    else if(key==='save')$('saveHeight').click()
    else if(key==='less'||key==='more')change(slider.valueAsNumber+(key==='more'?1:-1))
    else if(key==='range')change(+slider.min+(x-184)/532*(slider.max-slider.min))
    else if(key)toggle(key)
  }
  function point(source,frame,ref){
    if(!panel.visible||!source.targetRaySpace||source.handedness===anchor)return
    const pose=frame.getPose(source.targetRaySpace,ref)
    if(!pose)return
    // Panel, head and both hands share the same floor-relative coordinate system.
    ray.ray.origin.copy(pose.transform.position)
    ray.ray.direction.set(0,0,-1).applyQuaternion(pose.transform.orientation)
    const local=ray.ray.clone().applyMatrix4(panelInverse)
    if(local.direction.z>=0)return
    const p=local.at(-local.origin.z/local.direction.z,V())
    if(local.origin.z<=0||Math.abs(p.x)>.5||Math.abs(p.y)>.5)return
    const x=(p.x+.5)*width,y=(.5-p.y)*(expanded?height:280)
    return {key:inside(x,y),x,point:p.applyMatrix4(panelPose)}
  }
  function frameUpdate(frame,ref,pose){
    group.visible=true
    localHead.copy(pose.transform.position)
    const forward=V(0,0,-1).applyQuaternion(pose.transform.orientation)
    heading=Math.atan2(-forward.x,-forward.z)
    const down=new Set()
    for(const hand of Object.values(hands))hand.grip.visible=false
    for(const s of frame.session.inputSources){
      const hand=hands[s.handedness]
      if(!hand||s.hand)continue
      const g=s.gripSpace&&frame.getPose(s.gripSpace,ref)
      if(g){hand.grip.visible=true;hand.pose(g.transform,s.gamepad,tilt)}
      for(const i of [4,5])if(s.gamepad?.buttons?.[i]?.pressed)down.add(i)
    }
    if(down.has(4)&&!previous.has(4)){expanded=!expanded;drag=null;orientMount=true}
    if(down.has(5)&&!previous.has(5))travel()
    previous=down
    elevation()
    // Keep the panel on the left through brief tracking losses.
    anchor=Array.from(frame.session.inputSources).some(s=>s.handedness==='left'&&s.gripSpace&&!s.hand)?'left':'right'
    const grip=hands[anchor].grip
    panel.visible=grip.visible
    cursor.visible=laser.visible=false
    hover=''
    if(!panel.visible)return
    if(mount.parent!==grip){
      grip.add(mount)
      mount.position.set(anchor==='left'?-.012:.012,-.008,.092)
      orientMount=true
    }
    const w=expanded ? .28 : .102
    const h=w*(expanded?height:280)/width
    panel.scale.set(w,h,1)
    if(orientMount){
      // Set a comfortable reading angle once on opening. From then on the
      // lower edge, scale and orientation are rigid relative to the wrist.
      if(expanded){
        const wrist=mount.position.clone().applyQuaternion(grip.quaternion).add(grip.position)
        const center=wrist.clone();center.y+=h/2
        panel.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(localHead,center,V(0,1,0)))
        panel.quaternion.premultiply(grip.quaternion.clone().invert())
      }else panel.rotation.set(-Math.PI/4,0,0)
      panel.position.set(0,expanded?h/2:0,.003).applyQuaternion(panel.quaternion)
      orientMount=false
    }
    // Project the pointer into the same mounted plane used for rendering.
    grip.updateMatrix();mount.updateMatrix();panel.updateMatrix()
    panelPose.multiplyMatrices(grip.matrix,mount.matrix).multiply(panel.matrix)
    panelInverse.copy(panelPose).invert()
    normalRotation.multiplyQuaternions(grip.quaternion,panel.quaternion)
    let target
    for(const source of frame.session.inputSources){
      const result=point(source,frame,ref)
      if(!result)continue
      target=source
      hover=result.key||''
      if(drag===source&&hover==='range')activate('range',result.x)
      cursor.visible=laser.visible=true
      cursor.position.copy(result.point);cursor.quaternion.copy(normalRotation)
      cursor.scale.setScalar(.60)
      const points=laser.geometry.attributes.position
      points.setXYZ(0,...ray.ray.origin.toArray());points.setXYZ(1,...result.point.toArray());points.needsUpdate=true
      break
    }
    draw()
    return target
  }
  function start(session,reference){
    expanded=false;onBed=false;drag=null;previous.clear();orientMount=true;panel.visible=false
    const captured=new Set()
    const select=(e,start)=>{
      const s=e.inputSource
      if(!start&&captured.delete(s))return true
      const pick=point(s,e.frame,reference())
      if(!pick)return false
      if(start){
        captured.add(s)
        if(pick.key==='range')drag=s
      }
      activate(pick.key,pick.x)
      return true
    }
    session.addEventListener('selectstart',e=>{captured.delete(e.inputSource);select(e,true)})
    session.addEventListener('selectend',e=>{if(drag===e.inputSource)drag=null})
    session.addEventListener('end',()=>{group.visible=false;onBed=false;drag=null},{once:true})
    return e=>select(e,false)
  }
  return {start,frameUpdate,get onBed(){return onBed}}
}
