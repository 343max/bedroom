"""Variant 4 layout study. X points from the window to the door, Y upwards."""
import math
import numpy as np


def loft(cfg, mat, box, face, cap, grain):
    b = cfg['loft']
    clear, depth = b['clearBelow'], b['platformThickness']
    top = clear + depth
    base = top + b['frameHeight']
    high = base + b['mattressHeight']
    front = b['basePlatformWidth']+b['extensionCm']/100
    # 0% rests the surround at the window cutout. 100% keeps the
    # original inset from the door-facing edge as the platform widens.
    position = b.get('mattressPosition',100)
    assert 0<=position<=100
    window_limit = b['windowCutout']['depth']+.008
    door_limit = front-b['frontInset']-b['width']
    assert door_limit>=window_limit
    x0 = window_limit+(door_limit-window_limit)*position/100
    x1,z0 = x0+b['width'], b['mattressSideOffset']
    z1 = z0+b['length']
    end = cfg['widthAtWindow']-cfg['niche']['depth']-.015
    side = z1+.045
    # Only the casements interrupt the wall-to-wall edge. The handles sweep
    # slightly beyond the plaster opening when the leaves turn through 90°.
    win,cut = cfg['window'],b['windowCutout']
    start = cut['depth']
    near = win['offset']-cut['sideAllowance']
    far = win['offset']+win['width']+cut['sideAllowance']
    assert 0<near<far<side and x0>=start+.008
    back = cfg['niche']['length']+.005
    rail = top+.395
    ladder = b['ladder']
    center, span, run = ladder['center'],ladder['width'],ladder['run']
    tilt = math.atan2(run,top)
    foot = front+.04+run
    assert high<cfg['height'] and 0<start<x1<front<cfg['length']
    assert 0<z0<z1<side<end and center-span/2>0 and center+span/2<end
    layout = dict(front=front,mattressOrigin=[x0,z0],end=end,start=start,side=side,back=back,foot=foot,top=top,
                  mattressTop=high,tilt=tilt,posts=[],notch=[near,far])
    # White paint with a fine grain and a separate satin finish on the front rail.
    ash = mat('Painted ash',b['paint'],grain)
    metal = mat('Satin graphite',b['railColor'],metal=.26)
    enamel = mat('Ladder enamel',b.get('ladderColor','4a86b8'),metal=.035)
    stair_paint = mat('Stair paint',b.get('ladderColor','4a86b8'),metal=.035)
    feet = mat('Foot pads','39423f')
    linen = mat('Cotton ticking','f9f7ef')
    seam = mat('Bound seam','d3cabb')
    pad = mat('Mattress border','e6e1d5')
    # Platform has a cut-out along the stair side. Keep the four posts clear of
    # the skirting, the front access and the operable window.
    for x,z in [(.022,.025),(front-.099,.025),(front-.099,end-.10),(.022,side-.10)]:
        layout['posts'].append([x,z])
        box('Loft',ash,x,x+.09,0,clear,z,z+.09,.07)
    # Illustrative open joist frame. Keep the 19 mm skin and both
    # clearance planes unchanged. Neither the cutout nor the stairs are bridged.
    sheet = .019
    underside = top-sheet
    assert clear < underside
    header = front-.099
    width = .06
    joists = np.linspace(.075,side-.055,6)
    layout.update(sheet=sheet,joistWidth=width,joists=joists.tolist(),header=header)
    def beam(xa,xb,za,zb):
        box('Loft',ash,xa,xb,clear,underside,za,zb,.14)
    # Bearers above the two pairs of posts. The window-side bearer
    # steps inward around the casements.
    beam(header,front-.009,.025,end-.01)
    beam(.022,.112,.025,near)
    beam(.022,.112,far,side)
    beam(start,start+width,.025,side)
    for z in joists:
        beam(start+width,header,z-width/2,z+width/2)
        if z+width/2<=near or z-width/2>=far:
            beam(.112,start,z-width/2,z+width/2)
    beam(back,header,end-.075,end-.015)
    # Thin sheet on top. The separate rectangles follow the opening and stair return.
    for xa,xb,za,zb in [(0,start,.012,near),(0,start,far,side),
                        (start,back,.012,side),(back,front,.012,end)]:
        box('Loft',ash,xa,xb,underside,top,za,zb,.045)
    # Movable mattress base with open spaces between the rails and slats.
    slat=.018
    middle=(x0+x1)/2
    for a,c in [(x0-.008,x0+.044),(middle-.025,middle+.025),(x1-.044,x1+.008)]:
        box('Surround',ash,a,c,top,base-slat,z0-.008,z1+.008,.12)
    for z in np.linspace(z0+.035,z1-.035,16):
        box('Surround',ash,x0-.008,x1+.008,base-slat,base,z-.043,z+.043,.12)

    def bar(name,m,a,b,width,thick=None):
        # A rectangular extrusion along a sloping axis in the XY plane.
        a,b = np.array(a),np.array(b)
        x,y,_ = (b-a)/np.linalg.norm(b-a)
        u = np.array([y,-x,0])*width*.5
        v = np.array([0,0,(thick or width)*.5])
        p = [c+i*u+j*v for c in [a,b] for j in [-1,1] for i in [-1,1]]
        for order in [(0,1,3,2),(4,6,7,5),(0,2,6,4),(1,5,7,3),(0,4,5,1),(2,3,7,6)]:
            face(name,m,*(p[i] for i in order))

    # Stair treads climb toward the window, beside the mattress in the niche.
    edge = cfg['widthAtWindow']-.023
    first,last = back-.155,.315
    steps=b['steps']
    rise=top/(steps+1)
    pitch=(first-last)/(steps-1)
    # The two lowest treads are replaced by an open-front storage box using
    # the full width of the recess. Its top is the new entry landing.
    removed=2
    box_h=removed*rise
    box_x0=0.0
    box_x1=cfg['niche']['length']
    panel=.018
    assert 0<=box_x0<box_x1 and abs(box_h+rise-(removed+1)*rise)<1e-9
    layout['stairBox']=dict(removed=removed,x0=box_x0,x1=box_x1,z0=side,z1=edge,height=box_h,panel=panel)
    rail0=np.array([first+pitch*.85,.023])
    rail1=np.array([last-pitch*.76,top-.056])
    layout['stairSlope']=float((rail1[0]-rail0[0])/(rail1[1]-rail0[1]))
    rail_start=rail0+(rail1-rail0)*((box_h-rail0[1])/(rail1[1]-rail0[1]))
    for z in [side+.02,edge-.024]:
        bar('Steps',stair_paint,(rail_start[0],rail_start[1],z),(rail1[0],rail1[1],z),.096,.04)
    box('Steps',stair_paint,0,last,top-.09,top,side,edge)
    layout['landing']=last
    for i in range(removed,steps):
        x,y=first-i*pitch,(i+1)*rise
        box('Steps',stair_paint,x-.069,x+.069,y-.035,y,side+.01,edge-.01,.05)
    # Open-front cubby: sides, bottom, top and back; no face at z=side.
    box('StairBox',ash,box_x0,box_x0+panel,0,box_h,side,edge,.06)
    box('StairBox',ash,box_x1-panel,box_x1,0,box_h,side,edge,.06)
    box('StairBox',ash,box_x0+panel,box_x1-panel,0,panel,side,edge,.06)
    box('StairBox',ash,box_x0,box_x1,box_h-panel,box_h,side,edge,.05)
    box('StairBox',ash,box_x0+panel,box_x1-panel,panel,box_h-panel,edge-panel,edge,.06)
    # The front rail has a gap for the removable ladder.
    for a,c in [(.028,center-span/2-.055),(center+span/2+.055,end-.025)]:
        x=front-.033
        box('Rails',metal,x-.013,x+.013,rail-.024,rail,a-.012,c+.012)
        for z in (a,(a+c)/2,c):
            box('Rails',metal,x-.011,x+.011,top,rail-.024,z-.011,z+.011)
            box('Rails',metal,x-.019,x+.019,top,top+.025,z-.019,z+.019)
    # This entire node uses a local origin at the foot, for rigid wall storage.
    length=(top+.225)/math.cos(tilt)
    for z in [-span/2+.015,span/2-.015]:
        box('FrontLadder',enamel,-.016,.016,.012,length,z-.015,z+.015)
        hook=(top-.032)/math.cos(tilt)
        box('FrontLadder',enamel,-.052,-.014,hook-.014,hook+.014,z-.013,z+.013)
        box('FrontLadder',feet,-.018,.018,0,.03,z-.017,z+.017)
    for y in np.linspace(.205,(top-.14)/math.cos(tilt),8):
        box('FrontLadder',enamel,-.019,.019,y-.014,y+.014,-span/2+.03,span/2-.03)
    # Rounded mattress with two piped borders.
    def ring(y,inset):
        p=[]
        r=.064
        for a,bz,angle in [(x0+r,z0+r,180),(x1-r,z0+r,270),(x1-r,z1-r,0),(x0+r,z1-r,90)]:
            for t in np.deg2rad(np.linspace(angle,angle+90,8)):
                p.append(np.array([a+(r-inset)*math.cos(t),y,bz+(r-inset)*math.sin(t)]))
        return p
    def band(one,two,m):
        for i in range(len(one)):
            face('Mattress',m,one[i-1],two[i-1],two[i],one[i])
    prev=ring(base,.022)
    for y,inset,m in [(base+.01,.004,linen),(base+.015,0,seam),(base+.021,.002,linen),
                      (high-.024,.002,pad),(high-.019,0,seam),(high-.014,.002,linen),
                      (high-.004,.013,linen),(high,.026,linen)]:
        new=ring(y,inset)
        band(prev,new,m)
        prev=new
    cap('Mattress',linen,prev,True)
    cap('Mattress',pad,ring(base,.022),False)
    # Placeholder desk. It can stand against the window wall or the straight
    # right-hand wall. Leave clearance around the loft posts and front beam.
    desk=cfg['desk']
    dkw,dkd,h=desk['width'],desk['depth'],desk['height']
    gap=desk['wallGap']
    wall=desk.get('wall','window')
    assert wall in ('window','right')
    if wall=='window':
        along=desk.get('along',win['offset']+win['width']/2)
        x0,x1=gap,gap+dkd
        z0,z1=along-dkw/2,along+dkw/2
        chair=[x1+.075,0,along]
        chair_yaw=0
    else:
        along=desk.get('along',(.112+header)/2)
        x0,x1=along-dkw/2,along+dkw/2
        z0,z1=gap,gap+dkd
        chair=[along,0,z1+.075]
        chair_yaw=-math.pi/2
    margin=.12
    assert 0<=gap<=.30
    assert 0<=x0 and x1<=cfg['length'] and 0<=z0 and z1<=side
    for px,pz in layout['posts']:
        dx=max(px-(x1), x0-(px+.09), 0)
        dz=max(pz-(z1), z0-(pz+.09), 0)
        assert math.hypot(dx,dz)>=margin-1e-9, 'Desk too close to a loft post or beam'
    layout['desk']={**desk,'x':x0,'z':z0,'x1':x1,'z1':z1,'width':dkw,'depth':dkd,
                   'wall':wall,'gap':gap,'along':along}
    layout['chair']=chair
    layout['chairYaw']=chair_yaw
    def dbox(m,u0,u1,y0,y1,v0,v1,step=0):
        if wall=='window':
            box('Desk',m,gap+v0,gap+v1,y0,y1,along+u0,along+u1,step)
        else:
            box('Desk',m,along+u0,along+u1,y0,y1,gap+v0,gap+v1,step)
    desk_top=mat('Warm white laminate','f7f5ef')
    steel=mat('Desk legs','646e6b',metal=.22)
    dbox(desk_top,-dkw/2,dkw/2,h-.03,h,0,dkd,.05)
    dbox(steel,-dkw/2+.03,dkw/2-.03,h-.062,h-.03,.03,dkd-.03,.1)
    for u in [-dkw/2+.045,dkw/2-.045]:
        for v in [.045,dkd-.045]:
            dbox(steel,u-.018,u+.018,.014,h-.062,v-.018,v+.018,.06)
            dbox(feet,u-.016,u+.016,0,.014,v-.016,v+.016)
    return layout,ash


def desk_chair(cfg,layout,mat,face,cap):
    """Rounded armless task chair in local coordinates, facing the window (-X)."""
    seat=mat('Sage upholstery',cfg['desk']['chair']['fabric'])
    edge=mat('Woven edge','596f66')
    iron=mat('Graphite swivel base','394343',metal=.22)
    chrome=mat('Brushed column','a0a9a5',metal=.45)
    tyre=mat('Soft caster','292e30')
    spec=cfg['desk']['chair']
    h=spec['seatHeight']

    def cylinder(a,b,r,m,sides=12):
        start,end=np.array(a),np.array(b)
        axis=(end-start)/np.linalg.norm(end-start)
        u=np.cross(axis,[1,0,0] if abs(axis[0])<.9 else [0,1,0])
        u/=np.linalg.norm(u)
        v=np.cross(axis,u)
        ring=np.array([r*(math.cos(t)*u+math.sin(t)*v) for t in np.arange(sides)*2*math.pi/sides])
        for i in range(sides):
            a,c=ring[i-1],ring[i]
            face('Chair',m,start+a,start+c,end+c,end+a)
        for i in range(1,sides//2):
            a,c,d,e=ring[0],ring[2*i-1],ring[2*i],ring[2*i+1]
            face('Chair',m,end+a,end+c,end+d,end+e)
            face('Chair',m,start+e,start+d,start+c,start+a)

    # Five radiating spokes, twin wheels, lift cylinder and backrest support.
    for t in np.arange(5)*math.tau/5:
        step=np.array([math.cos(t),0,math.sin(t)])
        cross=np.array([-step[2],0,step[0]])
        caster=step*.266+[0,.031,0]
        cylinder([0,.124,0],caster+[0,.049,0],.017,iron)
        cylinder(caster,caster+[0,.049,0],.012,iron)
        for sign in [-1,1]:
            cylinder(caster+cross*.003*sign,caster+cross*.021*sign,.031,tyre)
    cylinder([0,.079,0],[0,.267,0],.037,iron,20)
    cylinder([0,.267,0],[0,h-.065,0],.023,chrome,20)
    cylinder([0,h-.094,0],[0,h-.057,0],.12,iron,24)
    cylinder([0,h-.082,0],[.255,h-.076,0],.021,iron)
    cylinder([.255,h-.076,0],[.282,h+.234,0],.022,iron)

    def cushion(a,b,rad,transform,thickness):
        rings=[]
        for inset,level in [(.022,0),(.006,.14),(0,.31),(0,.63),(.004,.8),(.014,.95),(.033,1)]:
            points=[]
            for x,z,angle in [(-a+rad,-b+rad,180),(a-rad,-b+rad,270),(a-rad,b-rad,0),(-a+rad,b-rad,90)]:
                for t in np.deg2rad(np.linspace(angle,angle+90,7)):
                    points.append(np.array(transform(x+(rad-inset)*math.cos(t),level*thickness,z+(rad-inset)*math.sin(t))))
            rings.append(points)
        for j,(prev,nxt) in enumerate(zip(rings,rings[1:])):
            for i in range(len(prev)):
                face('Chair',edge if j in (0,2) else seat,prev[i-1],nxt[i-1],nxt[i],prev[i])
        cap('Chair',seat,rings[0],False)
        cap('Chair',seat,rings[-1],True)

    cushion(.225,.238,.078,lambda x,y,z:[x-.01,h-.074+y,z],.074)
    # Rotate the same rounded profile upright, bow it around the sitter.
    cushion(.195,.227,.098,lambda x,y,z:[.266+.11*x-y-.78*z*z,h+.252+x,z],.052)


def bedding(cfg, layout, mat, batches):
    """Soft goods in mattress coordinates, parented to the mattress in glTF."""
    bed = cfg['loft']
    x0,z0 = layout['mattressOrigin']
    y0 = layout['mattressTop']
    half = bed['width']/2
    cotton = mat('Ivory percale','fbf7ef')
    linen = mat('Washed blue linen','819fb0')
    pieces = []

    def textile(name, material, x, z, height, shade):
        # Shared vertices give the fabric smooth normals. Close the perimeter
        # with a tucked-under rim and a flat underside against the mattress.
        pieces.append(name)
        p = np.stack((x,y0+height,z),axis=-1)
        dv,du = np.gradient(p,axis=(0,1))
        normals = np.cross(dv,du)
        normals /= np.linalg.norm(normals,axis=-1,keepdims=True)
        grid = np.arange(x.size).reshape(x.shape)
        a,b,c,d = grid[:-1,:-1],grid[1:,:-1],grid[1:,1:],grid[:-1,1:]
        triangles = np.stack((a,b,c,a,c,d),axis=-1).ravel()
        rim = np.r_[grid[:-1,0],grid[-1,:-1],grid[:0:-1,-1],grid[0,:0:-1]]
        points = p.reshape(-1,3)
        lower = points[rim].copy()
        center = np.array([x.mean(),y0,z.mean()])
        lower = center+(lower-center)*[.985,0,.985]
        points = np.vstack((points,lower,center))
        inner = np.arange(len(rim))+x.size
        sides = np.stack((rim,inner,np.roll(inner,-1),rim,np.roll(inner,-1),np.roll(rim,-1),
                          inner,len(points)-1+np.zeros_like(inner),np.roll(inner,-1)),axis=-1)
        down = np.tile([0.,-1.,0.],(len(rim)+1,1))
        normal = np.vstack((normals.reshape(-1,3),down))
        rgb = np.vstack((shade.reshape(-1,3),np.full((len(rim)+1,3),.40)))
        batches[name,material].append((points,normal,points[:,[0,2]],rgb,np.r_[triangles,sides.ravel()]))

    for i in range(2):
        cx = x0+half*(i+.5)
        phase = i*2.35
        # Plump centres, a pinched seam and small gathers along the edges.
        v,u = np.mgrid[-1:1:29j,-1:1:43j]
        x = cx+u*(half-.13)*.5*(1-.055*v**8)+.004*np.sin(5*v+phase)
        z = .248+.234*v*(1-.076*u**8)+.008*u*(1-2*i)
        puff = ((1-u**2)*(1-v**2)).clip(0)**.46
        crease = np.exp(-5*(1-abs(u)))*np.sin(21*v+4*u+phase)
        crease += np.exp(-6*(1-abs(v)))*np.sin(32*u-5*v+phase)
        h = .018+.131*puff+.012*crease*puff-.009*puff*np.exp(-6*(u*u+v*v))
        tone = (.60+.37*puff+.045*crease)[...,None]*np.array([1,.99,.97])
        textile('Pillow'+str(i+1),cotton,x,z,h,tone)

        # The two throws have distinct drape and slightly uneven folded cuffs.
        t,u = np.mgrid[0:1:77j,-1:1:45j]
        head = .49+.012*i+.011*np.sin(3*u+phase)
        foot = z0+bed['length']-.029
        x = cx+u*(half-.033)*.5*(1-.045*(2*t-1)**14)
        x += .007*np.sin(11*t+phase)+.003*np.cos(26*t+u)
        z = head+(foot-head)*t+.012*np.sin(4*u+phase)*t-.024*u**10*(2*t-1)
        loft = ((1-u**10)*(1-(2*t-1)**18)).clip(0)**.46
        wave = np.sin(11*u+4*t+phase+1.4*np.sin(8*t))
        folds = .010*wave+.005*np.sin(18*u-13*t+phase)+.004*np.sin(26*t+3*u)
        cuff = .122+.008*np.sin(3*u+phase)
        roll = np.exp(-((t-cuff)/.018)**2)
        h = .011+loft*(.042+folds+.019*(t<cuff)+.024*roll)
        # Light reverse fabric at the fold, with a woven double stripe.
        reverse = np.clip((cuff-t)*170+.5,0,1)
        stripe = np.exp(-((t-cuff+.026)/.006)**2)+.55*np.exp(-((t-cuff+.048)/.005)**2)
        tone = (.64+.28*loft+.035*wave-.15*stripe-.24*np.exp(-((t-cuff-.018)/.011)**2))
        rgb = tone[...,None]*np.array([.88,.96,1]) + reverse[...,None]*np.array([.52,.34,.23])
        textile('Blanket'+str(i+1),linen,x,z,h,rgb.clip(0,1))
    return pieces
