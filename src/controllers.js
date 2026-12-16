import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// A pair of local, ring-free controller models. Grip and aiming ray have
// different poses in WebXR, so the laser always follows targetRaySpace.
export function makeController(left){
  const grip=new T.Group(),model=new T.Group(),side=left?-1:1
  grip.add(model)
  const ivory=new T.MeshStandardMaterial({color:0xf0f2ec})
  const graphite=new T.MeshStandardMaterial({color:0x212927})
  const rubber=new T.MeshStandardMaterial({color:0x414846})
  function mesh(geo,mat,x,y,z,parent=model){
    const part=new T.Mesh(geo,mat)
    part.position.set(x,y,z);parent.add(part)
    return part
  }
  const box=(...args)=>new RoundedBoxGeometry(...args,3,.009)
  const handle=mesh(box(.039,.112,.046),ivory,0,-.013,.009)
  handle.rotation.x=-.44
  const crown=new T.Group()
  crown.position.set(0,.034,-.012)
  crown.rotation.x=.30;model.add(crown)
  function disk(r,h,x,y,z,material,parent=crown){
    return mesh(new T.CylinderGeometry(r,r,h,32),material,x,y,z,parent)
  }
  disk(.036,.024,0,0,0,ivory)
  disk(.034,.003,0,.013,0,graphite)
  const stick=new T.Group()
  stick.position.set(side*.012,.014,-.009);crown.add(stick)
  disk(.005,.011,0,.005,0,rubber,stick)
  disk(.010,.005,0,.012,0,graphite,stick)
  disk(.008,.001,0,.015,0,rubber,stick)
  const caps=(left?['X','Y']:['A','B']).map((letter,i)=>{
    const cap=disk(.0075,.005,-side*(i ? .016 : .007),.017,i?-.007:.011,rubber)
    const c=document.createElement('canvas');c.width=c.height=64
    const ctx=c.getContext('2d')
    ctx.font='bold 50px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle='white';ctx.fillText(letter,32,34)
    const label=mesh(new T.PlaneGeometry(.012,.012),new T.MeshBasicMaterial({
      map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),0,.0027,0,cap)
    label.rotation.x=-Math.PI/2
    return cap
  })
  disk(.004,.002,side*.012,.016,.018,rubber)
  const trigger=mesh(box(.024,.029,.018),graphite,0,.008,-.032)
  const squeeze=mesh(box(.009,.038,.023),rubber,-side*.019,-.012,.003)
  squeeze.rotation.x=-.44
  function pose(transform,pad,tilt){
    // Adjust both shells around their grip centres, keeping the tracked ray
    // and wrist mount independent of this visual calibration.
    model.rotation.x=T.MathUtils.degToRad(tilt)
    grip.position.copy(transform.position);grip.quaternion.copy(transform.orientation)
    stick.rotation.set((pad?.axes?.[3]||0)*.39,0,-(pad?.axes?.[2]||0)*.39)
    caps.forEach((cap,i)=>{cap.position.y=pad?.buttons?.[4+i]?.pressed ? .015 : .017})
    trigger.rotation.x=.24-(pad?.buttons?.[0]?.value||0)*.55
    squeeze.position.x=-side*(.019-(pad?.buttons?.[1]?.value||0)*.003)
  }
  return {grip,pose}
}
