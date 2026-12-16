import {clamp} from './geometry.js'
import {ladderFoot,beginWalkClimb,walkPose} from './walk.js'

// Use the same entry, box step, slope and mattress landing in both directions.
// Only translate the XR rig. Orientation and leaning remain headset-controlled.
export function beginGripClimb(kind,head,eyes,fromBed,bed,layout){
  const foot=ladderFoot(kind,bed,layout)
  const route=beginWalkClimb(kind,foot,Math.PI/2,layout)
  route.progress=Number(fromBed)
  const entry=walkPose(route,bed,layout,eyes)
  const distance=Math.hypot(entry.x-head.x,entry.y-head.y,entry.z-head.z)
  return {route,eyes,fromBed,start:head,align:0,duration:Math.max(.12,distance*1.25),
    target:route.progress,released:0,hands:new Map()}
}

// Hands are tracked in local-floor space, so moving the rig cannot feed back
// into the next pull. Hand-offs start at the incoming controller's own height.
export function advanceGripClimb(c,hands,dt,bed,layout,stored){
  let pull=0,count=0
  for(const [key,y] of hands){
    const prev=c.hands.get(key)
    if(prev!=null&&y!=null){pull+=prev-y;count++}
  }
  c.hands=hands
  const route=c.route
  if(stored&&route.kind==='front')c.target=0
  else if(hands.size){
    c.released=0
    if(count)c.target=clamp(c.target+pull/count/1.1,0,1)
  }else{
    // Allow a brief gap between grips before easing to the nearer end.
    c.released+=dt
    if(c.released>=.28)c.target=Math.round(c.target)
  }
  const pose=()=>walkPose(route,bed,layout,c.eyes)
  if(c.align<1){
    c.align=Math.min(1,c.align+dt/c.duration)
    const t=c.align*c.align*(3-2*c.align)
    const p=pose()
    for(const axis of ['x','y','z'])p[axis]=c.start[axis]+(p[axis]-c.start[axis])*t
    return p
  }
  // Limit speed along the curve, including the horizontal crossing at the
  // top of a wide platform, even if a controller moves very quickly.
  const before=pose(),start=route.progress
  const limit=dt/(route.kind==='front'?1.8:2.3)
  route.progress+=clamp(c.target-start,-limit,limit)
  const p=pose()
  const distance=Math.hypot(p.x-before.x,p.y-before.y,p.z-before.z)
  if(distance>dt*1.05)route.progress=start+(route.progress-start)*dt*1.05/distance
  const atEnd=route.progress===0||route.progress===1
  const done=atEnd&&route.progress===c.target&&(!hands.size||route.progress!==Number(c.fromBed))
  return {...pose(),done}
}
