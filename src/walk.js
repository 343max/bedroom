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

// Evaluate the same route in both directions. Recomputing from the current
// layout also keeps a paused climber aligned during a height or width preview.
export function walkPose(route,bed,layout){
  const {progress:t,kind,turn}=route
  const seated=Math.min(layout.mattressTop+.5,H-.15)
  if(kind==='front'){
    const align=ease(t,0,.24),rise=ease(t,.06,.81),over=ease(t,.74,1)
    const start=layout.foot+(route.x-route.foot)
    const x=mix(start,layout.foot+.13,align)-bed.ladder.run*rise
    return {
      x:mix(x,layout.front-bed.frontInset-.32,over),
      y:mix(eyeHeight,seated,rise),z:mix(route.z,bed.ladder.center,align),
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
  const standing=eyeHeight+box.height
  const up=Math.min(seated,n.head-.12)
  const y=mix(eyeHeight,standing,step)+(up-standing)*rise
  const [mx,mz]=layout.mattressOrigin
  return {
    x:mix(x,mx+.29,cross),z:mix(z,mz+bed.length-.32,cross),
    y:mix(y,seated,ease(t,.85,1)),
    yaw:turn*ease(t,.04,.34)-Math.PI/2*ease(t,.63,1),
    // Keep the landing in view as it passes below eye level.
    pitch:-.38*ease(t,.28,.66)+.24*cross
  }
}
