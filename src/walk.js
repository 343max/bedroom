import {clamp,eyeHeight,H,n} from './geometry.js'

// Walk mode uses the same forward/back input on the floor, box and ladders.
// Only catch a forward approach at the foot. Passing sideways stays on the floor.
export function ladderAt({x,z},yaw,bed,layout,stored){
  const towardWindow=Math.sin(yaw),towardBox=-Math.cos(yaw)
  const box=layout.stairBox
  if(box&&x>=box.x1-.47&&x<=box.x1+.14&&z>=box.z0-.32){
    const fromRoom=towardBox>.45&&z>=box.z0-.19
    const alongWall=towardWindow>.62&&x>=box.x1-.34&&towardBox>-.25
    if(fromRoom||alongWall)return 'corner'
  }
  const {center,width}=bed.ladder
  if(!stored&&towardWindow>.6&&Math.abs(z-center)<=width/2+.065&&
     x>=layout.foot+.08&&x<=layout.foot+.21)return 'front'
  return null
}

const mix=(a,b,t)=>a+(b-a)*t
function ease(t,start,end){
  const u=clamp((t-start)/(end-start),0,1)
  return u*u*(3-2*u)
}
export function beginWalkClimb(kind,{x,z},yaw,layout){
  // Turn toward the ladder by the shortest arc, including after a full spin.
  const turn=Math.PI/2-yaw
  return {kind,x,z,foot:layout.foot,turn:Math.atan2(Math.sin(turn),Math.cos(turn)),progress:0}
}

// Keep the walking position relative to the mattress during layout edits.
export const mattressEye=layout=>Math.min(layout.mattressTop+.5,H-.15)
export function stepOnBed(pos,dx,dz,bed,layout,stored){
  const inset=.14
  const x=clamp(pos.x+dx,inset,bed.width-inset)
  const z=clamp(pos.z+dz,inset,bed.length-inset)
  const {center,width}=bed.ladder
  let exit=null
  if(!stored&&dx>Math.abs(dz)*.4&&x===bed.width-inset&&Math.abs(z+layout.mattressOrigin[1]-center)<width/2+.065)exit='front'
  if(dz>Math.abs(dx)*.4&&z===bed.length-inset&&x<=layout.landing+.18)exit='corner'
  return {x,z,exit}
}

export function ladderFoot(kind,bed,layout){
  const box=layout.stairBox
  return kind==='front'?{x:layout.foot+.15,z:bed.ladder.center}:{x:box.x1+.1,z:box.z0-.25}
}
export function beginDescent(kind,top,forward,bed,layout){
  const route=beginWalkClimb(kind,ladderFoot(kind,bed,layout),Math.PI/2,layout)
  route.progress=1
  route.top=top
  // Backing onto a ladder and walking toward it should both continue down
  // until the user reverses the input.
  route.direction=forward>0?-1:1
  return route
}

// Evaluate the same route in both directions. Recomputing from the current
// layout also keeps a paused climber aligned during a height or width preview.
export function walkPose(route,bed,layout,eyes=eyeHeight){
  const {progress:t,kind,turn}=route
  const seated=mattressEye(layout)
  const [mx,mz]=layout.mattressOrigin
  if(kind==='front'){
    const align=ease(t,0,.24),rise=ease(t,.06,.81),over=ease(t,.74,1)
    const start=layout.foot+(route.x-route.foot)
    const x=mix(start,layout.foot+.13,align)-bed.ladder.run*rise
    return {
      x:mix(x,mx+(route.top?.x??bed.width-.32),over),
      y:mix(eyes,seated,rise),
      z:mix(mix(route.z,bed.ladder.center,align),route.top?mz+route.top.z:bed.ladder.center,over),
      yaw:turn*align,pitch:0
    }
  }

  const box=layout.stairBox
  const enter=ease(t,0,.23),step=ease(t,.17,.34),rise=ease(t,.32,.78)
  const cross=ease(t,.76,1)
  const landingX=box.x1-.16
  const x=mix(route.x,landingX,enter)+(layout.landing-landingX)*rise
  const z=mix(route.z,(box.z0+box.z1)/2,ease(t,.06,.27))
  // Cross the deck edge before rising, and stay below the low niche header
  // until the camera is back over the bed.
  const up=Math.min(seated,n.head-.12)
  const standing=Math.min(eyes+box.height,up)
  const y=mix(eyes,standing,step)+(up-standing)*rise
  return {
    x:mix(x,mx+(route.top?.x??.29),cross),z:mix(z,mz+(route.top?.z??bed.length-.32),cross),
    y:mix(y,seated,ease(t,.85,1)),
    yaw:turn*ease(t,.04,.34)-Math.PI/2*ease(t,.63,1),
    // Keep the landing in view as it passes below eye level.
    pitch:-.38*ease(t,.28,.66)+.24*cross
  }
}
