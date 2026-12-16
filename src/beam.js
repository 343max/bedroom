import * as T from 'three'
import {n,N,B,W,beamGap} from './geometry.js'
import {bed,layout} from './furniture.js'

// The beam is over the stair opening. Extend the mattress level across
// the gap so that the dimension measures only the vertical difference.
function endpoints(){
  const [mx,mz]=layout.mattressOrigin
  const x=(mx+Math.min(N,mx+bed.width))/2
  return {x,edge:mz+bed.length-.026,bottom:layout.mattressTop,top:n.head}
}

export function beamLabel(project,front,ceilingX,screenWidth){
  const {x,edge,bottom,top}=endpoints()
  const [a,b]=project(new T.Vector3(x,bottom,edge))
  // Use the visible lower edge of the beam in the cutaway.
  const z=front?W:B
  const [u,v]=project(new T.Vector3(x,bottom,z))
  const [,y]=project(new T.Vector3(x,top,z))
  const mid=(y+v)/2
  // Put the label outside the interval so it also fits on a low loft gap.
  let side=u<a?-1:1
  const proposed=u+side*48
  if(Math.abs(proposed-ceilingX)<44||proposed<34||proposed>screenWidth-34)side*=-1
  const tx=u+side*48
  return `<g data-dimension="beam">
    <title>Mattress top to underside of corner beam</title>
    <path d="M${a} ${b} L${u} ${v}" fill="none" stroke="#14604e" stroke-width="1.5" stroke-dasharray="3 2"/>
    <path d="M${u} ${v} V${y} m-6 0 h12 M${u-6} ${v} h12 M${u} ${mid} h${side*20}" fill="none" stroke="#14604e" stroke-width="2"/>
    <circle cx="${a}" cy="${b}" r="2.6" fill="#14604e"/>
    <rect x="${tx-30}" y="${mid-12}" width="60" height="24" rx="7" fill="#153e35"/>
    <text x="${tx}" y="${mid+4.5}" font-size="13" font-weight="600" text-anchor="middle" fill="#fff">${beamGap(bottom)}</text>
  </g>`
}

// A world-space ruler for Walk and WebXR, independent of room hit testing.
export function makeBeamGuide(scene){
  const group=new T.Group()
  scene.add(group)
  const material=new T.MeshBasicMaterial({color:0x14604e})
  const cube=new T.BoxGeometry()
  const lines=Array.from({length:4},()=>new T.Mesh(cube,material))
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
    const {edge,bottom,top}=endpoints()
    // Keep the 3D ruler away from the head path on the corner stairs.
    const x=N-.12
    const mid=(top+bottom)/2
    const thickness=.007
    lines[0].position.set(x,mid,B)
    lines[0].scale.set(thickness,top-bottom,thickness)
    lines[1].position.set(x,bottom,(B+edge)/2)
    lines[1].scale.set(thickness,thickness,B-edge)
    for(const [i,y] of [bottom,top].entries()){
      lines[2+i].position.set(x,y,B)
      lines[2+i].scale.set(.09,thickness,thickness)
    }
    label.position.set(x,mid,B)
    const text=beamGap(bottom)
    if(text===last)return
    last=text
    ctx.clearRect(0,0,384,144)
    ctx.fillStyle='#153e35';ctx.beginPath();ctx.roundRect(0,0,384,144,38);ctx.fill()
    ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='600 82px sans-serif';ctx.fillText(text,192,76)
    map.needsUpdate=true
  }
}
