import {L,W,D,B,N,n,d,w,outline,area,H} from './geometry.js'
import {planBed,state} from './furniture.js'
export function plan(width,height,show,door=0,left=0,right=0){
  const compact=height>520&&(width<=1120||height<=690)
  const u=Math.min((width-18)/(L+1.6),(height-(height<=520?123:compact?286:218))/(W+1.43))
  const x=(width-u*L)/2+u*.06,y=(height-u*W)/2+(compact?28:-8)
  const to=([a,b])=>[x+a*u,y+b*u]
  const pt=(a,b)=>to([a,b]).join(',')
  const path=pts=>pts.map(p=>to(p).join(',')).join(' ')
  const font=Math.min(15,Math.max(11,u*.082))
  const meters=v=>v.toFixed(2)+' m'
  function label(a,b,t,angle=0,size=font,color='#28463d'){
    return `<text transform="translate(${pt(a,b)}) rotate(${angle})" fill="${color}" font-size="${size}" font-weight="550" text-anchor="middle" dominant-baseline="central">${t}</text>`
  }
  function dim(a,b,c,e,v,angle=0){
    const l=angle? .05:0, k=angle?0:.05
    return `<path d="M${pt(a,b)} L${pt(c,e)} M${pt(a-l,b-k)} L${pt(a+l,b+k)} M${pt(c-l,e-k)} L${pt(c+l,e+k)}" stroke="#71827b"/>`+
      label((a+c)/2+(angle?v:0),(b+e)/2+(angle?0:v),meters(Math.hypot(c-a,b-e)),angle)
  }
  const sill=w.offset,end=sill+w.width,q=d.offset+d.width
  const rect=(a,b,c,e,col)=>`<rect x="${x+u*a}" y="${y+u*b}" width="${c*u}" height="${e*u}" fill="${col}"/>`
  const hx=L-.05,r=d.width,tip=pt(hx-r*Math.sin(door),q-r*Math.cos(door))
  const sector=`M${pt(hx,q)} L${pt(hx,d.offset)} A${u*r} ${u*r} 0 0 0 ${pt(hx-r,q)} Z`
  const swing=`<path d="${sector}" stroke="#25796a" stroke-dasharray="5 4" stroke-width="1.6" fill="#d9ece4" fill-opacity=".72"/>
    ${label(hx-r*.42,q-r*.41,'R '+Math.round(r*100)+' cm',0,Math.min(font,u*.147))}
    <path d="${sector}" fill="transparent" data-part="Door"/>`
  const casement=(name,start,sign,a)=>{
    const x0=-w.depth+.081,span=w.width/2-.042
    const line=`M${pt(x0,start)} L${pt(x0+sign*span*Math.sin(a),start+sign*span*Math.cos(a))}`
    return `<path d="${line}" stroke="#457679" stroke-width="${Math.max(3,.035*u)}"/>
      <path d="${line}" stroke="transparent" stroke-width="16" data-part="${name}"/>`
  }
  const off=Math.max(.12,12/u)
  return `<defs><pattern id="grid" x="${x}" y="${y}" width="${u*.5}" height="${u*.5}" patternUnits="userSpaceOnUse"><path d="M0 ${u*.5} V0 H${u*.5}" fill="none" stroke="#dddcd5"/></pattern></defs>
    <polygon points="${path(outline)}" fill="#fffdf8" stroke="#24473e" stroke-width="${.13*u}"/>
    <polygon points="${path(outline)}" fill="#fffdf8"/>
    <polygon points="${path(outline)}" fill="url(#grid)"/>
    ${rect(-w.depth,sill,w.depth,w.width,'#deeceb')}
    <path d="M${pt(0,sill)} H${x-u*w.depth} v${u*w.width} H${x} M${pt(-w.depth+.05,sill)} v${u*w.width}" fill="none" stroke="#527c7e" stroke-width="2"/>
    ${rect(L-.006,d.offset,.09,d.width,'#f5e1c4')}
    ${planBed({u,to,pt,rect,label,font})}
    <rect x="${x-u*w.depth}" y="${y+u*sill}" width="${u*w.depth}" height="${u*w.width}" fill="transparent" data-part="Windows"/>
    ${casement('LowerLeft',sill+.037,1,left)}${casement('LowerRight',end-.037,-1,right)}
    ${show?swing:''}
    <path d="M${pt(hx,q)} L${tip}" stroke="#a56836" stroke-linecap="round" stroke-width="${Math.max(4,.05*u)}"/>
    <circle cx="${x+u*hx}" cy="${y+u*q}" r="${Math.max(4,.035*u)}" fill="#744925"/>
    <path d="M${pt(hx,q)} L${tip}" stroke="transparent" stroke-width="22" data-part="Door"/>
    <path d="M${pt(0,B)} H${x+N*u}" stroke="#8a938c" stroke-dasharray="5 5"/>
    ${state.bed?'':label(L/2,(state.desk ? .55 : 1.02),area.toFixed(2)+' m²',0,font*1.6)}
    ${state.bed?'':label(L/2,(state.desk ? .55 : 1.02)+2*font/u,meters(H)+' ceiling',0,font*.9,'#667870')}
    ${show?dim(0,-.25,L,-.25,-off)+dim(-.54,0,-.54,W,-off,-90)+dim(L+.33,0,L+.33,D,off,-90)+
    dim(0,W+.23,N,W+.23,off)+
    label(-w.depth*.44,(sill+end)/2,meters(w.width),-90)+
    label((N+L)/2,W+.23,'Recess  '+meters(n.depth),0,font*.94)+
    `<path stroke="#81958c" fill="none" d="M${pt(N+.04,W-.08)} h${.12*u} l${.12*u},${.31*u} h${.12*u}"/>`:''}`
}
