import room from '../room.json' with {type:'json'}
export let L,H,W,D,n,d,w,eyeHeight,N,B,area,outline
export function configure(cfg){
  ;({length:L,height:H,widthAtWindow:W,widthAtDoor:D,niche:n,door:d,window:w,eyeHeight}=cfg)
  N=n.length
  B=W-n.depth
  area=N*W+(L-N)*(B+D)/2
  outline=[[0,0],[L,0],[L,D],[N,B],[N,W],[0,W]]
}
configure(room)
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export function constrain(x,z,r=.15){
  x=clamp(x,r,L-r)
  const edge=B+(D-B)*Math.max(0,x-N)/(L-N)
  if(x<N-r) z=clamp(z,r,W-r)
  else if(x<N && z>B-r) {
    if(z-B>x-N) {x=N-r; z=Math.min(z,W-r)}
    else z=B-r
  }else z=clamp(z,r,edge-r)
  return [x,z]
}

// The surround projects 8 mm beyond the mattress on each side.
export function mattressLeft(bed,layout,position){
  const windowEnd=layout.start+.008
  const doorEnd=layout.front-bed.frontInset-bed.width
  return windowEnd+(doorEnd-windowEnd)*position/100
}

export function beamHeight(x){
  const t=clamp(x/N,0,1)
  return n.head+4*(n.archRise??0)*t*(1-t)
}
export const beamGap=(mattressTop,x=0)=>Math.round((beamHeight(x)-mattressTop)*100)+' cm'
