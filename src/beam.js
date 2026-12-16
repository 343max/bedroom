import * as T from 'three'
import {N,B,W,beamGap,beamHeight} from './geometry.js'
import {bed,layout} from './furniture.js'

// The beam is over the stair opening. Extend the mattress level across
// the gap so that the dimension measures only the vertical difference.
function endpoints(){
  const [mx,mz]=layout.mattressOrigin
  const x=0,contact=mx+.065
  return {x,contact,edge:mz+bed.length-.026,bottom:layout.mattressTop,top:beamHeight(x)}
}

export function beamLabel(project,front,ceilingX,screenWidth){
  const {x,contact,edge,bottom,top}=endpoints()
  const [a,b]=project(new T.Vector3(contact,bottom,edge))
  // Use the visible lower edge of the beam in the cutaway.
  const z=front?W:B
  const [u,v]=project(new T.Vector3(x,bottom,z))
  const [,y]=project(new T.Vector3(x,top,z))
  const mid=(y+v)/2
  // The projected parabola is an exact quadratic in the orthographic view.
  const [cx,cyTop]=project(new T.Vector3(N/2,beamHeight(N/2),z))
  const [right,ry]=project(new T.Vector3(N,beamHeight(N),z))
  const cy=2*cyTop-(y+ry)/2
  // Put the label outside the interval so it also fits on a low loft gap.
  let side=u<a?-1:1
  const proposed=u+side*48
  if(Math.abs(proposed-ceilingX)<44||proposed<34||proposed>screenWidth-34)side*=-1
  const tx=u+side*48
  return `<g data-dimension="beam">
    <title>Mattress top to beam at the window wall</title>
    <path d="M${u} ${y} Q${cx} ${cy} ${right} ${ry}" fill="none" stroke="#14604e" stroke-opacity=".72" stroke-width="1.5"/>
    <path d="M${a} ${b} L${u} ${v}" fill="none" stroke="#14604e" stroke-width="1.5" stroke-dasharray="3 2"/>
    <path d="M${u} ${v} V${y} m-6 0 h12 M${u-6} ${v} h12 M${u} ${mid} h${side*20}" fill="none" stroke="#14604e" stroke-width="2"/>
    <circle cx="${a}" cy="${b}" r="2.6" fill="#14604e"/>
    <rect x="${tx-30}" y="${mid-12}" width="60" height="24" rx="7" fill="#153e35"/>
    <text x="${tx}" y="${mid+4.5}" font-size="13" font-weight="600" text-anchor="middle" fill="#fff">${beamGap(bottom,x)}</text>
  </g>`
}

// A world-space ruler for Walk and WebXR, independent of room hit testing.
export function makeBeamGuide(scene){
  const group=new T.Group()
  scene.add(group)
  const material=new T.MeshBasicMaterial({color:0x14604e})
  const cube=new T.BoxGeometry()
  const lines=Array.from({length:6},()=>new T.Mesh(cube,material))
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=144
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
  label.scale.set(.18,.0675,1)
  group.add(...lines,label)
  let last=''
  return visible=>{
    group.visible=visible
    if(!visible)return
    const {x,contact,edge,bottom,top}=endpoints()
    // Place the ruler just off the plaster, with the label inside the room.
    const z=B-.13
    const mid=(top+bottom)/2
    const thickness=.007
    lines[0].position.set(x+thickness,mid,z)
    lines[0].scale.set(thickness,top-bottom,thickness)
    lines[1].position.set((x+contact)/2,bottom,(z+edge)/2)
    lines[1].rotation.y=Math.atan2(x-contact,z-edge)
    lines[1].scale.set(thickness,thickness,Math.hypot(x-contact,z-edge))
    lines[4].position.set(x+thickness,top,(B+z)/2)
    lines[4].scale.set(thickness,thickness,B-z)
    for(const [i,y] of [bottom,top].entries()){
      lines[2+i].position.set(x+.045,y,z)
      lines[2+i].scale.set(.09,thickness,thickness)
    }
    lines[5].position.set(x+.06,mid,z)
    lines[5].scale.set(.12,thickness,thickness)
    label.position.set(x+.15,mid,z)
    const text=beamGap(bottom,x)
    if(text===last)return
    last=text
    ctx.clearRect(0,0,384,144)
    ctx.fillStyle='#153e35';ctx.beginPath();ctx.roundRect(0,0,384,144,38);ctx.fill()
    ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='600 82px sans-serif';ctx.fillText(text,192,76)
    map.needsUpdate=true
  }
}
