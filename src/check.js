import assert from 'node:assert/strict'
import {beginGripClimb,advanceGripClimb} from './climb.js'
import {ladderFoot,ladderAt,beginWalkClimb,walkPose,platformStep,stepOnBed,beginDescent,mattressEye} from './walk.js'
import validator from 'gltf-validator'
import {BufferGeometry,BufferAttribute,Mesh,Raycaster,Vector3} from 'three'
import cfg from '../room.json' with {type:'json'}
import {L,H,W,D,N,B,area,outline,constrain,mattressLeft,beamGap,beamHeight} from './geometry.js'

const data=new Uint8Array(await Bun.file('Bedroom.glb').arrayBuffer())
const result=await validator.validateBytes(data)
assert.equal(result.issues.numErrors+result.issues.numWarnings,0,JSON.stringify(result.issues))
const jsonLength=new DataView(data.buffer).getUint32(12,true)
const gltf=JSON.parse(new TextDecoder().decode(data.subarray(20,20+jsonLength)))
assert.deepEqual(gltf.scenes[0].extras.room,cfg,'Rebuild after editing room.json')
function positions(name,material){
  const mesh=gltf.meshes.find(m=>m.name===name)
  const primitive=mesh.primitives.find(p=>gltf.materials[p.material].name===material)
  const a=gltf.accessors[primitive.attributes.POSITION],v=gltf.bufferViews[a.bufferView]
  return new Float32Array(data.buffer,28+jsonLength+v.byteOffset,a.count*3)
}
const near=(a,b)=>assert(Math.abs(a-b)<.00001,`${a} vs ${b}`)
const floor=positions('Floor','Oak boards')
for(const [x,z] of outline){
  assert(floor.some((a,i)=>i%3===0&&Math.abs(a-x)<1e-5&&Math.abs(floor[i+2]-z)<1e-5))
}
near(area,Math.abs(outline.reduce((sum,[x,z],i)=>{
  const [a,b]=outline[(i+1)%outline.length]
  return sum+x*b-z*a
},0))/2)
for(const [name,y] of [['Floor',0],['Ceiling',H]]){
  const a=name==='Floor'?floor:positions(name,'Chalk plaster')
  for(let i=1;i<a.length;i+=3)near(a[i],y)
}
const sash=positions('Sash','Painted timber').filter((_,i)=>i%3===2)
near(Math.max(...sash)-Math.min(...sash),cfg.window.width)
near(Math.min(...sash),cfg.window.offset)
for(let x=-1;x<L+1;x+=.02)for(let z=-1;z<W+1;z+=.025){
  const [a,b]=constrain(x,z)
  assert(a>=.15&&a<=L-.15&&b>=.15)
  assert(b<= (a<=N-.15? W : B+Math.max(0,a-N)*(D-B)/(L-N))-.15+.00001)
}
console.log('Dimensions, window, floor, ceiling, collision bounds and glTF passed.',result.info.totalTriangleCount,'triangles')

const parts=['Door','UpperLeft','UpperRight','LowerLeft','LowerRight']
for(const name of parts){
  const node=gltf.nodes.find(n=>n.name===name)
  assert(node&&node.translation)
  const clip=gltf.animations.find(a=>a.name==='Open '+name)
  assert.equal(clip.channels[0].target.node,gltf.nodes.indexOf(node))
  assert.equal(clip.channels[0].target.path,'rotation')
  const track=gltf.accessors[clip.samplers[0].output]
  const rot=new Float32Array(data.buffer,28+jsonLength+gltf.bufferViews[track.bufferView].byteOffset,track.count*4)
  near(rot[3],1)
  near(2*Math.atan2(rot.at(-3),rot.at(-1)),node.extras.openAngle)
  near(node.extras.openAngle,(name.endsWith('Right')?-1:1)*Math.PI/2)
  if(name==='Door'){
    const z=positions(name,'Honey oak').filter((_,i)=>i%3===2)
    near(Math.min(...z),-cfg.door.width)
    near(Math.max(...z),0)
    near(node.translation[2],cfg.door.offset+cfg.door.width)
    near(node.translation[0],L-.05)
  }
}
console.log('Door swing, hinge coordinates and all five opening tracks passed.')

// Use the exported vertices, including handles and ladder feet, for conservative
// swept envelopes. Comparing the complete horizontal radius covers all angles.
const {loft:b}=cfg
const {layout}=gltf.scenes[0].extras
const verts=name=>gltf.meshes.find(m=>m.name===name).primitives.flatMap(p=>{
  const a=gltf.accessors[p.attributes.POSITION],v=gltf.bufferViews[a.bufferView]
  const arr=new Float32Array(data.buffer,28+jsonLength+v.byteOffset,a.count*3)
  return Array.from({length:a.count},(_,i)=>arr.subarray(i*3,i*3+3))
})
const limits=(points,i)=>points.reduce(([l,h],p)=>[Math.min(l,p[i]),Math.max(h,p[i])],[Infinity,-Infinity])
// The plaster arch continues through the recess to the backing above the
// rectangular sash. Ignore the full-height jambs at the two shared edges.
const win=cfg.window
const header=verts('Window wall').filter(([,y,z])=>y>=win.head-1e-5&&z>=win.offset-1e-5&&z<=win.offset+win.width+1e-5)
const reveal=verts('Reveal')
const back=limits(reveal,0)[1]
const middleDepth=header.reduce((best,[x])=>Math.abs(x-back/2)<Math.abs(best-back/2)?x:best,0)
near(limits(reveal,1)[0],win.frameHead)
near(limits(verts('Sash'),1)[1],win.frameHead)
for(let i=0;i<=32;i++){
  const t=i/32,z=win.offset+win.width*t
  const height=win.head+4*(win.archRise??0)*t*(1-t)
  near(limits(reveal.filter(p=>Math.abs(p[2]-z)<1e-5),1)[1],height)
  for(const x of [0,middleDepth,-win.depth]){
    const row=header.filter(p=>Math.abs(p[2]-z)<1e-5&&Math.abs(p[0]-x)<1e-5)
    near(limits(row,1)[0],height)
    near(limits(row,1)[1],H)
  }
}
console.log('Window arch, matching reveal and level frame passed.')
const mattress=verts('Mattress')
// Check the actual exported faces, including the side recess footprint.
const beam=verts('Niche header')
const [beamBottom,beamTop]=limits(beam,1)
near(beamBottom,cfg.niche.head);near(beamTop,H)
near(limits(beam,0)[0],0);near(limits(beam,0)[1],N)
near(limits(beam,2)[0],B);near(limits(beam,2)[1],W)
const mattressTop=limits(mattress,1)[1]
near(layout.mattressTop,mattressTop)
// Read the exported underside along both edges and an interior row of vertices.
const rise=cfg.niche.archRise??0
const midDepth=beam.reduce((best,p)=>Math.abs(p[2]-(B+W)/2)<Math.abs(best-(B+W)/2)?p[2]:best,B)
for(const z of [B,midDepth,W]){
  for(let i=0;i<=64;i++){
    const x=N*i/64
    const underside=limits(beam.filter(p=>Math.abs(p[0]-x)<1e-5&&Math.abs(p[2]-z)<1e-5),1)[0]
    near(underside,beamHeight(x))
    if(i===0||i===64)near(underside,cfg.niche.head)
    if(i===32)near(underside,cfg.niche.head+rise)
    // Float32 export can move an exact half-centimetre across the rounding boundary.
    const shown=beamGap(layout.mattressTop,x)
    assert(/^\d+ cm$/.test(shown)&&Math.abs(parseInt(shown)-(underside-mattressTop)*100)<=.50005)
  }
}
console.log('Beam ends, crown, mattress and vertical differences (cm)',
  ...[beamBottom,beamBottom+rise,mattressTop,beamBottom-mattressTop,beamBottom+rise-mattressTop].map(m=>Math.round(m*100)))

for(const [axis,size] of [[0,b.width],[1,b.mattressHeight],[2,b.length]]){
  const [min,max]=limits(mattress,axis)
  near(max-min,size)
}
near(limits(mattress,1)[1],b.clearBelow+b.platformThickness+b.frameHeight+b.mattressHeight)
near(limits(verts('Loft').filter(([x,y,z])=>y>0&&z>.25&&z<1.75),1)[0],b.clearBelow)
// Shoot rays up through the exported timber to distinguish the lower
// faces of joists from the recessed sheet and verify gaps between slats.
function underside(name){
  const mesh=gltf.meshes.find(m=>m.name===name)
  const prim=mesh.primitives.find(p=>gltf.materials[p.material].name==='Painted ash')
  const a=gltf.accessors[prim.indices],v=gltf.bufferViews[a.bufferView]
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(positions(name,'Painted ash'),3))
  geometry.setIndex(new BufferAttribute(new Uint32Array(data.buffer,28+jsonLength+v.byteOffset,a.count),1))
  const timber=new Mesh(geometry)
  return (x,z)=>new Raycaster(new Vector3(x,0,z),new Vector3(0,1,0)).intersectObject(timber)[0]?.distance
}
const belowDeck=underside('Loft'),belowBase=underside('Surround')
const sampleX=(layout.start+layout.header)/2
for(const [i,z] of layout.joists.entries()){
  near(belowDeck(sampleX,z),b.clearBelow)
  if(i)near(belowDeck(sampleX,(z+layout.joists[i-1])/2),layout.top-layout.sheet)
}
const [mx,mz]=layout.mattressOrigin
near(belowBase(mx+b.width/4,mz+.035),layout.top+b.frameHeight-.018)
assert.equal(belowBase(mx+b.width/4,mz+.1),undefined,'Gap between slats is filled')
console.log('Exposed joists, recessed sheet and open mattress slats passed.')
const ladder=verts('FrontLadder').map(([x,y,z])=>[
  layout.foot+x*Math.cos(layout.tilt)-y*Math.sin(layout.tilt),
  .003+x*Math.sin(layout.tilt)+y*Math.cos(layout.tilt),b.ladder.center+z])
const radial=name=>verts(name).reduce((max,[x,,z])=>Math.max(max,Math.hypot(x,z)),0)
const doorX=L-.05-radial('Door')
const gap=doorX-limits(ladder,0)[1]
const winX=-cfg.window.depth+.081+Math.max(...parts.slice(1).map(radial))
const windowGap=layout.start-winX
const [low,high]=layout.notch
const deck=verts('Loft')
near(limits(deck.filter(([x,y,z])=>y>=b.clearBelow&&z<low),0)[0],0)
near(limits(deck.filter(([x,y,z])=>y>=b.clearBelow&&z>high),0)[0],0)
near(limits(deck.filter(([x,y,z])=>z>low+1e-5&&z<high-1e-5),0)[0],layout.start)
assert(limits(verts('Rails'),0)[0]>layout.front-.06,'Only the front edge should have rails')
near(limits(mattress,0)[0],layout.mattressOrigin[0])
near(limits(mattress,2)[0],layout.mattressOrigin[1])
near(mx,mattressLeft(b,layout,b.mattressPosition??100))
const bedding=gltf.nodes.find(node=>node.name==='Mattress').children.map(id=>gltf.nodes[id].name)
assert.deepEqual(bedding.slice().sort(),['Blanket1','Blanket2','Pillow1','Pillow2'])
for(const name of bedding){
  const piece=verts(name)
  const [left,right]=limits(piece,0),[head,foot]=limits(piece,2)
  const start=mx+(name.endsWith('1')?0:b.width/2)
  near(limits(piece,1)[0],layout.mattressTop)
  assert(left>=start&&right<=start+b.width/2&&head>=0&&foot<=mz+b.length)
  if(name.startsWith('Pillow'))assert(head<mz&&foot<.51,'Pillows must lie beside the straight right wall')
}
console.log('Paired pillows and blankets attached to the mattress passed.')
const surround=limits(verts('Surround'),0)
near(surround[0],layout.mattressOrigin[0]-.008)
near(surround[1],mx+b.width+.008)
// The whole sash (including its handle) must fit between the two returns
// wherever it extends inside the room. Sample the full sweep at 0.5 degrees.
let sideGap=Infinity
for(const name of parts.slice(1)){
  const node=gltf.nodes.find(n=>n.name===name)
  const [px,py,pz]=node.translation,points=verts(name)
  assert(py+limits(points,1)[1]<win.head,'Sash reaches window arch')
  for(let i=0;i<=180;i++){
    const t=i*node.extras.openAngle/180,c=Math.cos(t),s=Math.sin(t)
    for(const [x,,z] of points){
      if(px+x*c+z*s<=0)continue
      const worldZ=pz-x*s+z*c
      sideGap=Math.min(sideGap,worldZ-low,high-worldZ)
    }
  }
}
assert(sideGap>0,'Window hardware would hit cutout sides')
console.log('Narrowest sash side clearance (cm)',(100*sideGap).toFixed(1))
near(layout.doorLimit,doorX)
near(layout.front,b.basePlatformWidth+b.extensionCm/100)
near(limits(deck,0)[1],layout.front)
const ladderNode=gltf.nodes.find(n=>n.name==='FrontLadder')
near(ladderNode.translation[0],layout.foot)
near(ladderNode.translation[2],b.ladder.center)
near(ladderNode.rotation[2],Math.sin(layout.tilt/2))
for(let extra=layout.minExtension;extra<=layout.maxExtension;extra++){
  const delta=(extra-b.extensionCm)/100
  assert(layout.front+delta<=doorX-.02,'Platform in door sweep')
  const current={...layout,front:layout.front+delta}
  const min=mattressLeft(b,current,0),max=mattressLeft(b,current,100)
  assert(min<=max)
  near(min,layout.start+.008)
  near(max+b.width,current.front-b.frontInset)
  for(const percent of [0,25,50,75,100]){
    const shift=mattressLeft(b,current,percent)-mx
    assert(surround[0]+shift>=layout.start-1e-6,'Surround overhangs window cutout')
    assert(surround[1]+shift<current.front-.052,'Rail overlaps mattress surround')
  }
  assert(b.ladder.wallX-b.ladder.width/2>layout.front+delta+.02,'Stored ladder overlaps platform')
}
console.log('Platform extensions checked (cm)',layout.minExtension,layout.maxExtension,'across mattress positions from window to door')
assert(windowGap>0,'Check platform position against sash travel')
assert(limits(verts('Steps'),0)[1]<N,'Steps cross the end of the niche')
const sb=layout.stairBox,stairBox=verts('StairBox')
assert(sb&&sb.removed===2,'Stair box metadata missing')
const [sbx0,sbx1]=limits(stairBox,0),[sby0,sby1]=limits(stairBox,1),[sbz0,sbz1]=limits(stairBox,2)
near(sbx0,sb.x0);near(sbx1,sb.x1);near(sbz0,sb.z0);near(sbz1,sb.z1)
near(sby0,0);near(sby1,sb.height)
const stairRise=(cfg.loft.clearBelow+cfg.loft.platformThickness)/(cfg.loft.steps+1)
near(sb.height,2*stairRise)
near(sb.x0,0);near(sb.x1,cfg.niche.length)
assert(sb.height<3*stairRise-.035-.01,'Stair box must sit below the remaining lowest tread')
assert(limits(verts('Steps'),1)[0]>sb.height-.08,'Lowest stair treads were not removed')
{
  const mesh=gltf.meshes.find(m=>m.name==='StairBox')
  const prim=mesh.primitives.find(p=>gltf.materials[p.material].name==='Painted ash')
  const a=gltf.accessors[prim.indices],v=gltf.bufferViews[a.bufferView]
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(positions('StairBox','Painted ash'),3))
  geometry.setIndex(new BufferAttribute(new Uint32Array(data.buffer,28+jsonLength+v.byteOffset,a.count),1))
  const hit=new Raycaster(new Vector3((sb.x0+sb.x1)/2,sb.height/2,sb.z0-.1),new Vector3(0,0,1)).intersectObject(new Mesh(geometry))[0]
  assert(hit&&hit.distance>sb.z1-sb.z0-.03,'Stair box front should be open')
}
console.log('Open-front stair storage box, removed lowest treads and new entry height passed.',(sb.height*100).toFixed(1),'cm')
// Check the Walk routes against the exported furniture, including the
// low ceiling above the box and the edge of the deck on the way up.
const towardWindow=Math.PI/2
const corner={x:sb.x1+.1,z:sb.z0-.28}
const besideBox={x:sb.x1-.15,z:sb.z0-.125}
const frontFoot={x:layout.foot+.15,z:b.ladder.center}
assert.equal(ladderAt(corner,towardWindow,b,layout,false),'corner')
assert.equal(ladderAt(besideBox,Math.PI,b,layout,true),'corner')
assert.equal(ladderAt(besideBox,0,b,layout,false),null)
assert.equal(ladderAt(frontFoot,towardWindow,b,layout,true),null)
assert.equal(ladderAt(frontFoot,0,b,layout,false),null)
assert.equal(ladderAt(frontFoot,towardWindow,b,layout,false),'front')
for(const [kind,origin,yaw] of [['corner',corner,towardWindow],['corner',besideBox,Math.PI],['front',frontFoot,towardWindow]]){
  const route=beginWalkClimb(kind,origin,yaw,layout)
  let last=cfg.eyeHeight
  for(let i=0;i<=200;i++){
    route.progress=i/200
    const {x,y,z}=walkPose(route,b,layout)
    assert(y>=last-1e-6&&y-last<.05&&y<H,'Unexpected camera jump or ceiling collision')
    if(z>B)assert(x<N&&y<cfg.niche.head-.03,'Camera clips stair niche')
    if(kind==='corner'&&z<layout.side+.025&&route.progress<.5)assert(y<b.clearBelow-.025,'Camera enters deck from below')
    if(kind==='front'&&x<=layout.front)assert(y>layout.mattressTop,'Camera enters mattress')
    if(i===200){
      assert(x>mx&&x<mx+b.width&&z>mz&&z<mz+b.length)
      assert(y>layout.mattressTop)
    }
    last=y
  }
  route.progress=0
  const floorPose=walkPose(route,b,layout)
  near(floorPose.x,origin.x);near(floorPose.z,origin.z);near(floorPose.y,cfg.eyeHeight)
}
// The platform limits are in room coordinates, independent of the bedding.
for(const extra of [layout.minExtension,layout.maxExtension]){
  const front=b.basePlatformWidth+extra/100
  for(const percent of [0,100]){
    const left=mattressLeft(b,{...layout,front},percent)
    const deck={...layout,front,mattressOrigin:[left,mz]}
    const origin={x:b.width/2,z:b.length/2}
    const step=(p,dx,dz)=>stepOnBed(p,dx,dz,b,deck,false)
    const window=step(origin,-4,0)
    near(left+window.x,.075)
    near(mz+step(origin,0,-4).z,.075)
    const edge=step({x:origin.x,z:.4},4,0)
    near(left+edge.x,front+.25);assert.equal(edge.exit,null)
    const shifted={...deck,mattressOrigin:[mattressLeft(b,deck,100-percent),mz]}
    const stationary=stepOnBed(window,0,0,b,shifted,false)
    near(stationary.x+shifted.mattressOrigin[0],.075)
    const moving=stepOnBed(step(origin,0,0),0,0,b,shifted,false)
    near(moving.x,origin.x)
    const entry={x:front-.03-left,z:b.ladder.center-mz}
    assert.equal(step(entry,.02,0).exit,null)
    assert.equal(step(entry,.04,0).exit,'front')
  }
}
const recess={x:N*.65,z:layout.side}
const [rx,rz]=platformStep(recess,0,1,layout,cfg.niche.head-.15)
near(rz,layout.side+.25)
const [stopX,stopZ]=platformStep({x:rx,z:rz},1,0,layout,cfg.niche.head-.15)
near(stopX,N-.075);near(stopZ,rz)
near(platformStep(recess,0,1,layout,cfg.niche.head+.1)[1],B-.075)
const taperX=layout.front
near(platformStep({x:taperX,z:1},0,3,layout)[1],B+(D-B)*(taperX-N)/(L-N)-.075)
// From the middle of the mattress only the two ladder openings are exits.
const middle={x:b.width/2,z:b.length/2}
const step=(p,dx,dz,stored=false)=>stepOnBed(p,dx,dz,b,layout,stored)
const across=step(middle,.2,-.25)
near(across.x,middle.x+.2);near(across.z,middle.z-.25)
assert.equal(across.exit,null)
assert.equal(step(middle,-2,0).exit,null)
assert.equal(step(middle,0,2).exit,null)
assert.equal(step({x:middle.x,z:.3},2,0).exit,null)
const opening={x:middle.x,z:b.ladder.center-mz}
assert.equal(step(opening,2,0,true).exit,null)
const upperFront=step(opening,2,0),upperCorner=step({x:layout.landing-mx,z:middle.z},0,2,true)
assert.equal(upperFront.exit,'front')
assert.equal(upperCorner.exit,'corner')
for(const top of [upperFront,upperCorner]){
  for(const input of [-1,1]){
    const descent=beginDescent(top.exit,top,input,b,layout)
    assert.equal(descent.direction*input,-1)
    const start=walkPose(descent,b,layout)
    near(start.x,mx+top.x);near(start.z,mz+top.z);near(start.y,mattressEye(layout))
    for(let i=100;i>=0;i--){
      descent.progress=i/100
      const {x,y,z}=walkPose(descent,b,layout)
      if(z>B)assert(x<N&&y<cfg.niche.head-.03,'Descent clips stair niche')
      if(i===0)near(y,cfg.eyeHeight)
    }
  }
}
console.log('Full platform travel, open edges, walls, beam and both descent directions passed.')
console.log('Walk ladder entrances, clearances, mattress arrivals and floor returns passed.')
// A short hand-over-hand pull crosses halfway. Releasing must complete the
// trip without a jump, including when started away from the ladder center.
for(const kind of ['front','corner']){
  const foot=ladderFoot(kind,b,layout),eyes=1.54
  const top=walkPose({...beginWalkClimb(kind,foot,0,layout),progress:1},b,layout)
  for(const fromBed of [false,true]){
    const start=fromBed?{x:mx+b.width/2,y:top.y,z:mz+b.length/2}:{...foot,y:eyes,z:foot.z-.22}
    const end=fromBed?{...foot,y:eyes}:top
    const c=beginGripClimb(kind,start,eyes,fromBed,b,layout)
    let p=start
    function frame(hands={}){
      const last=p
      p=advanceGripClimb(c,new Map(Object.entries(hands)),1/72,b,layout,false)
      assert(Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)<.019,'VR ladder movement jumped')
      if(p.z>B)assert(p.x<N&&p.y<cfg.niche.head-.03)
    }
    const sign=fromBed?1:-1
    frame({left:1.3})
    frame({left:1.3+.32*sign})
    const amount=c.target
    frame({right:1.1})
    near(c.target,amount)
    frame({right:1.1+.32*sign})
    for(let i=0;i<500&&!p.done;i++)frame()
    assert(p.done)
    near(p.x,end.x);near(p.y,end.y);near(p.z,end.z)
  }
  const c=beginGripClimb(kind,{...foot,y:eyes},eyes,false,b,layout)
  const pull=y=>advanceGripClimb(c,new Map([['left',y],['right',y]]),1/72,b,layout,false)
  pull(1.45);pull(1.12);near(c.target,.3) // Holding both must not double travel.
  pull(1.34);near(c.target,.1)
  let p
  for(let i=0;i<150&&!p?.done;i++)p=advanceGripClimb(c,new Map(),1/72,b,layout,false)
  assert(p.done);near(p.y,eyes)
}
console.log('VR alignment, hand-offs, reversals, mattress landings and descents passed.')
assert(limits(verts('FrontLadder'),1)[1]<H)
assert(b.ladder.wallX+b.ladder.width/2<L-.02&&b.ladder.wallX-b.ladder.width/2>layout.front)
assert(.057+.052<cfg.door.offset-.02,'Wall storage too close to door')
console.log('Estimated headroom below / above (m)',b.clearBelow,(H-layout.mattressTop).toFixed(2))
console.log('Gaps (cm), platform to door, ladder to door, platform to window', ((doorX-layout.front)*100).toFixed(1),(gap*100).toFixed(1),(windowGap*100).toFixed(1))

const dc=cfg.desk,dwall=dc.wall||'window',dWidth=dc.width,dDepth=dc.depth,dGap=dc.wallGap
const dAlong=dc.along??(dwall==='right'?(.112+layout.header)/2:cfg.window.offset+cfg.window.width/2)
assert.equal(layout.desk.wall,dwall);near(layout.desk.gap,dGap);near(layout.desk.along,dAlong)
const deskVerts=verts('Desk')
const [dX0,dX1]=limits(deskVerts,0),[dZ0,dZ1]=limits(deskVerts,2)
const tableTop=limits(deskVerts,1)[1]
if(dwall==='right'){
  near(dX0,dAlong-dWidth/2);near(dX1,dAlong+dWidth/2)
  near(dZ0,dGap);near(dZ1,dGap+dDepth)
}else{
  near(dX0,dGap);near(dX1,dGap+dDepth)
  near(dZ0,dAlong-dWidth/2);near(dZ1,dAlong+dWidth/2)
}
near(tableTop,dc.height)
assert(tableTop<layout.top,'Desktop would hit the loft frame')
const deskMargin=.12
assert(dX0>=0&&dX1<=L&&dZ0>=0&&dZ1<=layout.side,'Desk outside the usable wall span')
for(const [x,z] of layout.posts){
  const dx=Math.max(x-dX1,dX0-(x+.09),0),dz=Math.max(z-dZ1,dZ0-(z+.09),0)
  assert(Math.hypot(dx,dz)>=deskMargin-1e-5,'Desk too close to a loft post or beam')
}
const sashBottom=Math.min(...['LowerLeft','LowerRight'].map(name=>
  gltf.nodes.find(n=>n.name===name).translation[1]+limits(verts(name),1)[0]))
assert(sashBottom>tableTop,'Desktop obstructs the lower window')
console.log('Vertical gap between desktop and lower sashes (cm)',((sashBottom-tableTop)*100).toFixed(1))

const chairNode=gltf.nodes.find(n=>n.name==='Chair')
assert(chairNode&&chairNode.translation,'Chair node missing')
const cq=chairNode.rotation||[0,0,0,1],cYaw=2*Math.atan2(cq[1],cq[3])
near(cq[0],0);near(cq[2],0)
near(cYaw,layout.chairYaw)
const [ctx,,ctz]=chairNode.translation
near(ctx,layout.chair[0]);near(ctz,layout.chair[2])
const cCos=Math.cos(cYaw),cSin=Math.sin(cYaw)
const chairVerts=verts('Chair').map(([x,y,z])=>[ctx+x*cCos+z*cSin,y,ctz-x*cSin+z*cCos])
near(Math.min(...chairVerts.map(p=>p[1])),0)
const depthCoord=p=>dwall==='right'?p[2]:p[0]
const deskFront=dwall==='right'?dZ1:dX1
assert(Math.min(...chairVerts.map(depthCoord))<deskFront,'Chair should tuck under desk')
const chairHigh=chairVerts.filter(p=>p[1]>=tableTop-.07)
assert(Math.min(...chairHigh.map(depthCoord))>deskFront,'Chair back should stay outside desk')
if(dwall==='right')assert(Math.max(...chairVerts.map(depthCoord))+dc.chair.pullOut<W-.15,'Pulled chair leaves the room')
else assert(Math.max(...chairVerts.map(depthCoord))+dc.chair.pullOut<layout.front,'Pulled chair crosses loft front')
console.log('Desk placement, post / beam clearance and chair alignment passed.')
