import {clamp,constrain,eyeHeight,H,n,B,N} from './geometry.js'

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

export const mattressEye=layout=>Math.min(layout.mattressTop+.5,H-.15)

// These are viewpoint limits, in room coordinates. The window cutout is
// shallow enough to look into, and the wall still stops the camera.
const lean=.25,wallGap=.075
export function platformView(x,z,layout,eyes=mattressEye(layout)){
  x=Math.min(x,layout.front+lean)
  if(x<=N-wallGap&&eyes+wallGap<=n.head){
    z=Math.min(z,layout.side+lean)
  }else if(x<N){
    // At higher settings the niche header closes off the space above the stairs.
    z=Math.min(z,B-wallGap)
  }
  return constrain(x,z,wallGap)
}

export function platformStep(pos,dx,dz,layout,eyes=mattressEye(layout)){
  let x=pos.x+dx
  // Slide along the return wall instead of jumping out of the stair recess.
  if(pos.x<=N-wallGap&&pos.z>B-wallGap&&pos.z+dz>B-wallGap)x=Math.min(x,N-wallGap)
  return platformView(x,pos.z+dz,layout,eyes)
}

// Moving the mattress only carries a viewer positioned over it.
export function mattressShift(x,z,previous,bed,layout){
  const [mx,mz]=layout.mattressOrigin
  return x>=previous&&x<=previous+bed.width&&z>=mz&&z<=mz+bed.length?mx-previous:0
}

// Ladder exits stay fixed to the platform even when the mattress moves.
export function stepOnBed(pos,dx,dz,bed,layout,stored){
  const [mx,mz]=layout.mattressOrigin
  const previous=pos.mattressX??mx
  const head={x:previous+pos.x,z:mz+pos.z}
  head.x+=mattressShift(head.x,head.z,previous,bed,layout)
  const [x,z]=platformStep(head,dx,dz,layout)
  const {center,width}=bed.ladder
  let exit=null
  if(!stored&&dx>Math.abs(dz)*.4&&x>=layout.front&&Math.abs(z-center)<width/2+.065)exit='front'
  if(dz>Math.abs(dx)*.4&&z>=layout.side&&x<=layout.landing+.32)exit='corner'
  return {x:x-mx,z:z-mz,mattressX:mx,exit}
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
