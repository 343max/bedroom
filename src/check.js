import assert from 'node:assert/strict'
import validator from 'gltf-validator'
import cfg from '../room.json' with {type:'json'}
import {L,H,W,D,N,B,area,outline,constrain} from './geometry.js'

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
