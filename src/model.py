"""Generate the complete Y-up glTF shell in metres from room.json."""
import io, json, math, struct
from pathlib import Path
from collections import defaultdict
import numpy as np
from loft import loft, desk_chair, bedding
from PIL import Image

cfg = json.loads(Path('room.json').read_text())
L,H,W,D,T = (cfg[k] for k in ['length','height','widthAtWindow','widthAtDoor','wall'])
n,w,d = (cfg[k] for k in ['niche','window','door'])
N,B,J = n['length'], W-n['depth'], n['head']
A,C,S,U,R,F,M = (w[k] for k in ['offset','width','sill','head','depth','frameHead','transom'])
E=A+C
P,Q,Y,K=d['offset'],d['offset']+d['width'],d['height'],d['casing']
assert 0<N<L and 0<B<W and 0<J<H and 0<A<E<W and 0<S<M<F<U<H
assert 0<P-K<Q+K<D and 0<Y+K<H and R>T>0
g={'asset':{'version':'2.0','generator':'Bedroom study'},'scene':0,'scenes':[{'nodes':[]}],
   **{k:[] for k in 'nodes meshes accessors bufferViews materials textures images'.split()}}
g['scenes'][0]['extras']={'room':cfg}
data=bytearray()
def add(k,item):
    g[k].append(item)
    return len(g[k])-1
def view(blob):
    off=len(data)
    data.extend(blob)
    data.extend(bytes(-len(data)%4))
    return add('bufferViews',dict(buffer=0,byteOffset=off,byteLength=len(blob)))
def accessor(a,dim,position=False):
    a=np.asarray(a,dtype='<u4' if dim==1 else '<f4').reshape(-1,dim)
    info=dict(bufferView=view(a.tobytes()),componentType=5125 if dim==1 else 5126,
              count=len(a),type='SCALAR' if dim==1 else 'VEC'+str(dim))
    g["bufferViews"][info["bufferView"]]["target"]=34963 if dim==1 else 34962
    if position: info.update(min=a.min(0).tolist(),max=a.max(0).tolist())
    return add('accessors',info)

# Seamless long grain. Boards run in the short direction, as in the scan.
def texture(rgb,boards=False,contrast=1):
    rng=np.random.default_rng(16)
    h,w=1024,1024
    def noise(a,b):
        src=rng.standard_normal((b,a)).astype('f')
        return np.array(Image.fromarray(np.pad(src,2,mode='wrap')).resize(
            (w,h),Image.Resampling.BICUBIC,box=(2,2,a+2,b+2)))
    y,x=np.mgrid[:h,:w]
    u=x+noise(24,7)*2.1+noise(12,3)*5
    grain=noise(640,15)*.042+noise(150,7)*.043+noise(25,4)*.028
    grain+=np.sin(.33*u+np.sin(.12*u)*2.8+noise(18,6))*0.034
    grain+=rng.normal(0,.026,(h,w))+.024*np.sin(1.9*u)
    if boards:
        for i in range(8):
            sl=slice(128*i,128*i+128)
            grain[:,sl]+=rng.uniform(-.073,.058)
            grain[:,128*i]-=.51
            grain[:,128*i+1]-=.13
            grain[:,128*i+127]+=.05
            seam=rng.integers(h)
            grain[seam,sl]-=.25
            grain[seam:,sl]+=.04
    im=Image.fromarray(np.clip((grain[:,:,None]*contrast+1)*rgb,0,255).astype('uint8'))
    f=io.BytesIO()
    im.save(f,'JPEG',quality=90)
    return add('textures',{'source':add('images',dict(mimeType='image/jpeg',bufferView=view(f.getvalue())))})
def mat(name,color,tex=None,metal=0,emit=None):
    rgb=[(a/255)**2.2 for a in bytes.fromhex(color)]
    p=dict(baseColorFactor=rgb+[1],metallicFactor=metal,roughnessFactor=.48 if metal else .82)
    if tex is not None:p['baseColorTexture']={'index':tex}
    item=dict(name=name,pbrMetallicRoughness=p)
    if emit:item['emissiveFactor']=emit
    return add('materials',item)
wall=mat("Chalk plaster",cfg["paint"])
trim=mat('Painted timber','fffdf4')
cut=mat('Section','afa798')
oak=mat('Oak boards','ffffff',texture([192,151,108],boards=True))
wood=mat('Honey oak','ffffff',texture([175,115,68]))
dark=mat('Panel bevel','ccad91',1)
brass=mat('Aged brass','b08749',metal=.48)
glass=mat('Diffuse daylight','accad9',emit=[.53,.61,.68])
gap=mat('Shadow line','55372a')
batches=defaultdict(list)
def lighting(p,material):
    x,y,z=p.T
    zedge=np.where(x<N,W,B+(D-B)*(x-N)/(L-N))
    def fade(v,size):return np.exp(-abs(v)/size)
    def ao(a):
        return 1-.16*fade(a,.13)-.16*fade(a,.034) if np.ptp(a)>.002 else 1
    light=(.77+.20*y/H)*ao(y)*ao(H-y)*ao(x)*ao(L-x)*ao(z)*ao(zedge-z)
    # Broad daylight falloff and a softened patch of light beneath the window.
    center=(A+E)*.5
    bounce=np.exp(-((z-center)/1.04)**2-((y-1.42)/1.48)**2-abs(x)/1.86)
    light+=.38*bounce
    if material==oak:
        def edge(q):
            return 1/(1+np.exp(-np.clip(q/.035,-40,40)))
        cross=z+.37*x
        patch=edge(cross-A-.09)*edge(E-.09-cross)*edge(x-.72)*edge(2.31-x)
        patch*=(1-.78*np.exp(-((cross-center)/.048)**2))*(1-.64*np.exp(-((x-1.77)/.06)**2))
        light=light*.76+.45*patch
        light+=.09*np.exp(-((x-.72)/.98)**2-((z-center+.22*x)/.61)**2)
    if material in (wood,dark,brass):light+=.14
    if material==glass: light=.58+.29*y/H
    return np.clip(light[:,None]*np.array([1,.989,.97]),.14,1)

def face(group,m,a,b,c,d,step=0):
    a,b,c,d=np.array([a,b,c,d],float)
    normal=np.cross(b-a,d-a)
    normal/=np.linalg.norm(normal)
    nx,ny=[max(1,math.ceil(np.linalg.norm(v)/step)) if step else 1 for v in (b-a,d-a)]
    v,u=np.mgrid[:ny+1,:nx+1].reshape(2,-1,1)
    u,v=u/nx,v/ny
    p=((1-u)*a+u*b)*(1-v)+((1-u)*d+u*c)*v
    i=np.arange(len(p)).reshape(ny+1,nx+1)[:-1,:-1].ravel()
    ids=(i[:,None]+[0,1,nx+2,0,nx+2,nx+1]).ravel()
    uv=p[:,[0,2]]/[1.16,2.95] if m==oak else p[:,[2,1]]/[1.1,2.7]
    batches[group,m].append((p,np.tile(normal,(len(p),1)),uv,lighting(p,m),ids))
def box(group,m,x0,x1,y0,y1,z0,z1,step=0,skew=0):
    assert x1>x0 and y1>y0 and z1>z0,(group,x0,x1,y0,y1,z0,z1)
    p=[(x,y,z+(skew if x==x1 else 0)) for y in (y0,y1) for z in (z0,z1) for x in (x0,x1)]
    for ids in [(0,1,3,2),(4,6,7,5),(0,2,6,4),(1,5,7,3),(0,4,5,1),(2,3,7,6)]:
        face(group,m,*(p[i] for i in ids),step=step)

# The floor and ceiling follow the interior polygon. Each wall is separately
# addressable so the viewer can remove the near faces in the model overview.
for a,b,c,e in [(0,N,W,W),(N,L,B,D)]:
    face('Floor',oak,(a,0,0),(a,0,c),(b,0,e),(b,0,0),.035)
    face('Ceiling',wall,(a,H,0),(b,H,0),(b,H,e),(a,H,c),.075)
    box('Slab',cut,a,b,-.095,-.001,0,c,skew=e-c)
box('Long wall',wall,-T,L+T,0,H,-T,0,.065)
box('Niche',wall,-T,N+T,0,H,W,W+T,.06)
box('Return',wall,N,N+T,0,H,B+T,W,.05)
box('Taper',wall,N,L+T,0,H,B,B+T,.055,(D-B)*(L+T-N)/(L-N))
# Bend the underside of a header or the matching top of the plaster behind
# the sash. Even subdivisions put a vertex at the crown of the parabola.
def arched_box(group,x0,x1,y0,y1,z0,z1,axis,rise,upper=False,segments=32):
    start,span=(x0,x1-x0) if axis==0 else (z0,z1-z0)
    assert 0<=rise and (y1+rise<H if upper else y0+rise<y1)
    first=len(batches[group,wall])
    box(group,wall,x0,x1,y0,y1,z0,z1,span/segments)
    for points,normals,_,colour,_ in batches[group,wall][first:]:
        t=(points[:,axis]-start)/span
        weight=(points[:,1]-y0)/(y1-y0)
        points[:,1]+=4*rise*t*(1-t)*(weight if upper else 1-weight)
        direction=1 if upper else -1
        if normals[0,1]*direction>.99:
            normals[:,axis]=-direction*4*rise*(1-2*t)/span
            normals/=np.linalg.norm(normals,axis=1,keepdims=True)
        colour[:]=lighting(points,wall)

arched_box('Niche header',0,N,J,H,B,W,0,n.get('archRise',0),segments=64)
for a,b,c,e in [(0,A,0,H),(E,W,0,H),(A,E,0,S-.036)]:
    box('Window wall',wall,-R,0,c,e,a,b,.05)
window_rise=w.get('archRise',0)
arched_box('Window wall',-R,0,U,H,A,E,2,window_rise)
# Recess, white joinery and four lights
box('Sill',trim,-R+.001,.047,S-.036,S,A-.035,E+.035,.05)
arched_box('Reveal',-R,-R+.034,F,U,A,E,2,window_rise,upper=True)
# Y-axis hinges are modelled in metres. Positive rotation takes -Z into -X.
hinges={'Door':([L-.05,0,Q],1)}
mid=(A+E)/2
for z in [A,E-.034]:
    box('Sash',trim,-R,-R+.076,S,F,z,z+.034,.05)
for a,b in [(S,S+.049),(M-.019,M+.019),(F-.04,F)]:
    box('Sash',trim,-R,-R+.076,a,b,A+.034,E-.034,.05)
for side,sign,l,r in [('Left',1,A+.037,mid-.005),('Right',-1,mid+.005,E-.037)]:
    for row,lo,hi in [('Lower',S+.052,M-.022),('Upper',M+.022,F-.043)]:
        name=row+side
        hinges[name]=([-R+.081,lo,l if sign==1 else r],sign)
        for z in [l,r-.034]:
            box(name,trim,-R+.02,-R+.081,lo,hi,z,z+.034,.05)
        for a,b in [(lo,lo+.037),(hi-.037,hi)]:
            box(name,trim,-R+.02,-R+.081,a,b,l+.034,r-.034,.05)
        box(name,glass,-R+.035,-R+.045,lo+.037,hi-.037,l+.034,r-.034,.06)
        z=r-.017 if sign==1 else l+.017
        y=(lo+hi)/2
        box(name,brass,-R+.081,-R+.112,y-.012,y+.012,z-.009,z+.009)
        box(name,brass,-R+.112,-R+.126,y-.093,y+.012,z-.008,z+.008)
for a,b,c,e in [(0,P,0,H),(Q,D,0,H),(P,Q,Y,H)]:
    box('Entry wall',wall,L,L+T,c,e,a,b,.06)
for a,b in [(P-K,P),(Q,Q+K)]:
    box('Casing',wood,L-.038,L+.001,0,Y,a,b,.05)
    box('Casing',dark,L-.048,L-.038,0,Y,a+.012,b-.012,.05)
box('Casing',wood,L-.042,L+.001,Y,Y+K,P-K,Q+K,.05)
box('Door',wood,L,L+.042,.009,Y-.004,P,Q,.075)
box('Door',wood,L+.042,L+.045,.02,Y-.012,P+.01,Q-.01,.07)
box('Door',brass,L+.045,L+.098,1.039,1.064,P+.047,P+.07)
box('Door',brass,L+.098,L+.12,1.039,1.064,P+.047,P+.19)
box('Door',wood,L-.012,L,.012,Y-.006,P+.006,Q-.006,.07)
for a,b in [( .17,.82),(.95,Y-.14)]:
    for j in range(2):
        l=P+.105+j*(Q-P-.16)/2
        r=l+(Q-P-.16)/2-.05
        box('Door',dark,L-.023,L-.012,a,b,l,r,.04)
        box('Door',wood,L-.03,L-.023,a+.024,b-.024,l+.024,r-.024,.04)
box('Door',brass,L-.037,L-.012,.925,1.136,P+.034,P+.083)
box('Door',brass,L-.085,L-.037,1.039,1.064,P+.047,P+.07)
box('Door',brass,L-.098,L-.074,1.039,1.064,P+.047,P+.19)
# Skirting follows the interior faces and stops at the casing.
for group,a,b,c,e,f in [('Long wall',0,L,0,.017,0),('Niche',0,N,W-.017,W,0),
                        ('Return',N-.017,N,B-.017,W,0),('Taper',N,L,B-.017,B,D-B),
                        ('Window wall',0,.017,0,W,0),('Entry wall',L-.017,L,0,P-K,0),
                        ('Entry wall',L-.017,L,Q+K,D,0)]:
    box(group,trim,a,b,0,.104,c,e,.075,f)
    box(group,trim,a,b,.104,.116,c+.003,e-.003,.075,f)

def cap(group,m,ring,up):
    p=np.asarray([np.mean(ring,axis=0),*ring])
    ids=np.array([[0,i+1,(i+1)%len(ring)+1] for i in range(len(ring))])
    if up:ids=ids[:,::-1]
    a,b,c=p[ids[0]]
    n=np.cross(b-a,c-a)
    normal=np.tile(n/np.linalg.norm(n),(len(p),1))
    color=np.tile([.91,.91,.9],(len(p),1))
    batches[group,m].append((p,normal,p[:,[0,2]],color,ids.ravel()))

desk_oak=mat('Light oak desktop','ffffff',texture(list(bytes.fromhex(cfg['desk']['woodColor']))))
layout,ash=loft(cfg,mat,box,face,cap,texture([251,251,251],contrast=.18),desk_oak)
desk_chair(cfg,layout,mat,face,cap)
linens=bedding(cfg,layout,mat,batches)
g['scenes'][0]['extras']['layout']=layout
groups=defaultdict(list)
for (name,m),parts in batches.items():
    p,norm,uv,col,ids=zip(*parts)
    offsets=np.cumsum([0]+[len(a) for a in p[:-1]])
    indices=np.concatenate([a+i for a,i in zip(ids,offsets)])
    coords=np.vstack(p)
    if name=='Loft' and m==ash:
        # Soft contact shading on the underside where each beam meets the sheet.
        x,y,z=coords.T
        underside=layout['top']-layout['sheet']
        under=(np.abs(y-underside)<1e-6)&(np.vstack(norm)[:,1]<-.9)
        dist=np.abs(x-layout['header'])
        for center in layout['joists']:
            dist=np.minimum(dist,np.maximum(0,np.abs(z-center)-layout['joistWidth']/2))
        shade=np.where(under,1-.34*np.exp(-dist/.042),1)
        shade*=np.where((y<underside+.0001)&(y>layout['top']-cfg['loft']['platformThickness'])&~under,.83,1)
        col=[np.vstack(col)*shade[:,None]]
    if name in hinges:
        if name=='Door':coords[:,0]-=.038
        coords-=hinges[name][0]
    if name=='Door':
        # The entire door, including hardware, stays inside this swept radius.
        radius=float(np.hypot(coords[:,0],coords[:,2]).max())
        layout['doorLimit']=min(layout.get('doorLimit',L),hinges[name][0][0]-radius)
    attrs=dict(POSITION=accessor(coords,3,True),NORMAL=accessor(np.vstack(norm),3),
               COLOR_0=accessor(np.vstack(col),3))
    if m in (ash,desk_oak):
        # Grain follows the longest dimension on each face.
        for points,tex in zip(p,uv):
            axes=np.argsort(np.ptp(points,axis=0))
            tex[:]=points[:,axes[-2:]]/[.95,2.1]
    if m in (oak,wood,dark,ash,desk_oak):attrs['TEXCOORD_0']=accessor(np.vstack(uv),2)
    groups[name].append(dict(attributes=attrs,indices=accessor(indices,1),material=m))
# Keep a 2 cm modelling margin at the swing and at least 7 cm of
# platform past the mattress for its surround and the rail feet.
b=cfg['loft']
origin=b['basePlatformWidth']
limit=layout['doorLimit']-.02
layout['minExtension']=math.ceil((layout['start']+.008+b['width']+b['frontInset']-origin)*100)
layout['maxExtension']=math.floor((limit-origin)*100)
assert layout['minExtension']<=b['extensionCm']<=layout['maxExtension'], 'Platform outside adjustment range'
assert layout['front']+.02<b['ladder']['wallX']-b['ladder']['width']/2
# Independent rotation tracks also work in external animation players.
g['animations']=[]
times=np.linspace(0,.78,25,dtype='<f4')
time_id=add('accessors',dict(bufferView=view(times.tobytes()),componentType=5126,count=len(times),
    type='SCALAR',min=[0],max=[float(times[-1])]))
for name,prims in groups.items():
    mesh=add('meshes',dict(name=name,primitives=prims))
    node=dict(name=name,mesh=mesh)
    index=add('nodes',node)
    if name in linens:
        mattress_node.setdefault('children',[]).append(index)
    else:
        g['scenes'][0]['nodes'].append(index)
    if name=='Mattress':mattress_node=node
    if name=='Chair':
        node.update(translation=layout['chair'])
        yaw=layout.get('chairYaw',0)
        if yaw:node['rotation']=[0,math.sin(yaw/2),0,math.cos(yaw/2)]
    if name=='FrontLadder':
        t=layout['tilt']*.5
        node.update(translation=[layout['foot'],.003,b['ladder']['center']],rotation=[0,0,math.sin(t),math.cos(t)])
    if name in hinges:
        pivot,sign=hinges[name]
        node.update(translation=pivot,extras=dict(openAngle=sign*math.pi/2))
        t=times/times[-1]
        a=sign*math.pi/4*t*t*(3-2*t)
        keys=np.stack((0*t,np.sin(a),0*t,np.cos(a)),axis=1).astype('<f4')
        rot=add('accessors',dict(bufferView=view(keys.tobytes()),componentType=5126,count=len(t),type='VEC4'))
        g['animations'].append(dict(name='Open '+name,samplers=[dict(input=time_id,output=rot)],
            channels=[dict(sampler=0,target=dict(node=index,path='rotation'))]))
g['buffers']=[dict(byteLength=len(data))]
js=json.dumps(g,separators=(',',':'),allow_nan=False).encode()
js+=b' '*(-len(js)%4)
out=struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(data),len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data
Path('Bedroom.tmp').write_bytes(out)
Path('Bedroom.tmp').replace('Bedroom.glb')
print(len(out),'bytes')
