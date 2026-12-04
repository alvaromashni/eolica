"""Author the approved v4 turnarounds as metric, flat-colour Blender meshes.

Blender 4.5 --background --factory-startup --python scripts/build-static-characters.py
No reconstruction model, generated texture, rig, animation, or paid service.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'public/models/characters-v4'
SOURCE = PROJECT / 'art/models/characters-v4'
HEIGHTS = {'mago': 1.80, 'nobre': 1.78, 'aventureira': 1.68,
           'colecionador': 1.56, 'elfo': 1.92, 'goblin': 1.05, 'orc': 2.20}
COLORS = {'skin': '#e9ad7c', 'skinShade': '#cb8559', 'cream': '#ead4ab',
          'beard': '#f3e1bd', 'eye': '#39271d', 'hair': '#754628',
          'leather': '#80502f', 'darkLeather': '#533520', 'gold': '#d4a347',
          'blue': '#526b88', 'purple': '#825181', 'green': '#63723b',
          'forest': '#35573d', 'teal': '#327571', 'wine': '#862f35',
          'rust': '#a94f30', 'ochre': '#cd9028', 'pants': '#43452c',
          'redHair': '#bf4e21', 'blond': '#c9b28a', 'goblin': '#91a34d',
          'goblinInner': '#73883e', 'orc': '#7e8d42', 'orcInner': '#667535',
          'blackHair': '#302c25', 'iron': '#8b8f8b', 'wood': '#ad7b3d',
          'charcoal': '#3c3a32', 'crystal': '#a563d5', 'vertexColors': '#ffffff',
          'nose': '#df946a', 'goblinNose': '#9eac53'}
SECTION = [(-.70,-1),(.70,-1),(1,-.45),(1,.5),(.65,1),(-.65,1),(-1,.5),(-1,-.45)]
FACTOR = 1
ROOT = None
PARTS = []
MATERIALS = {}

# Art-directed normalized landmarks following the approved turnarounds. The crown stays at 1.8,
# so enlarging the face or widening a coat never changes the metre scale.
SILHOUETTES = {
    'aventureira': {'z': [(0,0),(.64,.64),(.955,.955),(1.41,1.29),(1.47,1.39),(1.8,1.8)], 'x': [(0,1),(.95,1.05),(1.4,1.12),(1.8,1.14)]},
    'nobre': {'z': [(0,0),(.64,.64),(.955,.955),(1.41,1.32),(1.47,1.40),(1.8,1.8)], 'x': [(0,1.02),(.64,1.12),(.955,1.06),(1.4,1.08),(1.8,1.12)]},
    'mago': {'z': [(0,0),(.95,.95),(1.41,1.32),(1.47,1.40),(1.8,1.8)], 'x': [(0,1),(.95,1.06),(1.4,1.10),(1.8,1.12)]},
    'elfo': {'z': [(0,0),(.64,.64),(.955,.955),(1.41,1.35),(1.47,1.43),(1.8,1.8)], 'x': [(0,1),(.95,1.02),(1.4,1.02),(1.8,1.09)]},
    'goblin': {'z': [(0,0),(.68,.68),(.84,.81),(1.28,1.20),(1.34,1.26),(1.8,1.8)], 'x': [(0,1.06),(.8,1.07),(1.28,1.08),(1.4,1.12),(1.8,1.14)]},
    'orc': {'z': [(0,0),(.77,.74),(1.0,.97),(1.38,1.32),(1.40,1.36),(1.8,1.8)], 'x': [(0,1.06),(.6,1.10),(1.18,1.08),(1.4,1.04),(1.8,1.04)]},
    'colecionador': {'z': [(0,0),(.35,.39),(.82,.82),(1.27,1.24),(1.4,1.36),(1.8,1.8)], 'x': [(0,1.16),(.35,1.35),(1.02,1.30),(1.27,1.18),(1.4,1.15),(2.1,1.15)], 'y': [(0,1),(.35,1.12),(.82,1.27),(1.02,1.30),(1.4,1.08),(1.8,1.08)]},
}


def interpolate(samples, value):
    if value<=samples[0][0]:return samples[0][1]
    for (a,x),(b,y) in zip(samples,samples[1:]):
        if value<=b:return x+(y-x)*(value-a)/(b-a)
    return samples[-1][1]


def refine_silhouette(kind):
    profile=SILHOUETTES[kind]
    for obj in PARTS:
        for vertex in obj.data.vertices:
            x,y,z=vertex.co/FACTOR
            scale_x=interpolate(profile['x'],z)
            if kind=='colecionador' and obj.name.startswith(('arm.','hand.','sleeve.')):scale_x=min(scale_x,1.15)
            scale_y=interpolate(profile.get('y',[(0,1)]),z)
            new_z=interpolate(profile['z'],z) if z<=1.8 else z
            vertex.co=(x*scale_x*FACTOR,y*scale_y*FACTOR,new_z*FACTOR)
        obj.data.update()


def rgb(key):
    color = COLORS.get(key, key).lstrip('#')
    srgb = [int(color[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in srgb)+(1,)


def material(key):
    if key not in MATERIALS:
        m=bpy.data.materials.new(key); m.diffuse_color=rgb(key); m.use_nodes=True
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value=rgb(key); bsdf.inputs['Roughness'].default_value=1
        MATERIALS[key]=m
    return MATERIALS[key]


def mesh(name, vertices, faces, color, face_colors=None):
    data=bpy.data.meshes.new(name); data.from_pydata([tuple(FACTOR*v for v in p) for p in vertices],[],faces); data.update()
    obj=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(obj); obj.parent=ROOT
    keys=list(dict.fromkeys(face_colors or [color]))
    for key in keys:data.materials.append(material(key))
    if face_colors:
        for polygon,key in zip(data.polygons,face_colors):polygon.material_index=keys.index(key)
    PARTS.append(obj)
    return obj


def loft(name, rings, color, section=SECTION, bands=None, skip_front=False):
    # Ring = (z, half-width, half-depth, centre-x, centre-y).
    vertices=[(cx+u*rx,cy+v*ry,z) for z,rx,ry,cx,cy in rings for u,v in section]
    n=len(section); faces=[tuple(reversed(range(n)))]; colors=[color]
    for k in range(len(rings)-1):
        for j in range(n):
            if skip_front and j==0:continue
            faces.append((k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j))
            colors.append(bands[k] if bands else color)
    faces.append(tuple((len(rings)-1)*n+j for j in range(n))); colors.append(color)
    return mesh(name,vertices,faces,color,colors)


def limb_loft(name, rings, color, bands=None, shoulder_cap=False):
    """Cross sections perpendicular to the limb, rather than stacked horizontal slabs."""
    centers=[Vector((cx,cy,z)) for z,rx,ry,cx,cy in rings]
    vertices=[]
    for i,(z,rx,ry,cx,cy) in enumerate(rings):
        tangent=(centers[min(i+1,len(rings)-1)]-centers[max(0,i-1)]).normalized()
        lateral=Vector((tangent.z,0,-tangent.x)).normalized()
        if shoulder_cap and i==len(rings)-1:
            lateral=Vector((1,0,-.35*(1 if cx>0 else -1))).normalized()
        vertices.extend(tuple(centers[i]+lateral*(u*rx)+Vector((0,v*ry,0))) for u,v in SECTION)
    faces=[tuple(reversed(range(8)))];colors=[color]
    for i in range(len(rings)-1):
        for j in range(8):
            faces.append((i*8+j,i*8+(j+1)%8,(i+1)*8+(j+1)%8,(i+1)*8+j));colors.append(bands[i] if bands else color)
    faces.append(tuple((len(rings)-1)*8+j for j in range(8)));colors.append(color)
    return mesh(name,vertices,faces,color,colors)


def prism(name, outline, y, depth, color):
    n=len(outline); vertices=[(x,yy,z) for yy in [y,y+depth] for x,z in outline]
    faces=[tuple(reversed(range(n))),tuple(n+i for i in range(n))]
    faces.extend((j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n))
    return mesh(name,vertices,faces,color)


def panel(name, points, color, thickness=.008):
    n=len(points); back=[(x,y+thickness,z) for x,y,z in points]
    return mesh(name,points+back,[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],color)


def ribbon(name, points, width, color):
    for i,(a,b) in enumerate(zip(points,points[1:])):
        a,b=Vector(a),Vector(b); direction=b-a
        sideways=Vector((direction.z,0,-direction.x)).normalized()*width/2
        panel(f'{name}.{i}',[tuple(a-sideways),tuple(a+sideways),tuple(b+sideways),tuple(b-sideways)],color)


def front_strip(name, rows, color):
    """Follow the garment section with planar bands, avoiding intersecting ngons."""
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        za,lefta,righta,ya=a;zb,leftb,rightb,yb=b
        panel(f'{name}.{i}',[(lefta,ya,za),(righta,ya,za),(rightb,yb,zb),(leftb,yb,zb)],color)


def box(name, center, size, color):
    x,y,z=center; w,d,h=size
    return mesh(name,[(x+sx*w/2,y+sy*d/2,z+sz*h/2) for sz in [-1,1] for sy in [-1,1] for sx in [-1,1]],
                [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],color)


def cylinder(name, start, end, radius, color, vertices=8, radius_end=None):
    a,b=Vector(start),Vector(end); direction=(b-a).normalized()
    tangent=direction.cross(Vector((0,1,0)))
    if tangent.length<.01:tangent=direction.cross(Vector((1,0,0)))
    tangent.normalize(); bitangent=direction.cross(tangent)
    points=[]
    for p,r in [(a,radius),(b,radius if radius_end is None else radius_end)]:
        points += [tuple(p+(tangent*math.cos(i*math.tau/vertices)+bitangent*math.sin(i*math.tau/vertices))*r) for i in range(vertices)]
    faces=[tuple(reversed(range(vertices))),tuple(vertices+i for i in range(vertices))]
    faces += [(i,(i+1)%vertices,vertices+(i+1)%vertices,vertices+i) for i in range(vertices)]
    return mesh(name,points,faces,color)


def oval(name,x,y,z,rx,rz,color,depth=.004):
    return prism(name,[(x+rx*math.cos(i*math.tau/12),z+rz*math.sin(i*math.tau/12)) for i in range(12)],y,depth,color)


def buckle(name,x,y,z,size=.065,angle=0):
    corners=[]
    for xx,zz in [(-1,-1),(1,-1),(1,1),(-1,1),(-1,-1)]:
        xx*=size/2;zz*=size/2
        corners.append((x+xx*math.cos(angle)-zz*math.sin(angle),y,z+xx*math.sin(angle)+zz*math.cos(angle)))
    ribbon(name,corners,.013,'gold')


def belt(z,rx,ry,color='leather',height=.065):
    loft('waist.belt',[(z-height/2,rx,ry,0,0),(z+height/2,rx,ry,0,0)],color)
    buckle('waist.buckle',0,-ry-.009,z,.074)


def pouch(x,z,y=-.13):
    loft('belt.pouch',[(z-.13,.075,.047,x,y),(z-.10,.082,.055,x,y),(z+.055,.075,.05,x,y)],'leather')
    prism('pouch.flap',[(x-.075,z+.06),(x+.075,z+.06),(x+.06,z-.015),(x,z-.04),(x-.06,z-.015)],y-.058,.012,'wood')


def head_profile(kind):
    green=kind in ['goblin','orc']
    chin=1.34 if kind=='goblin' else 1.40 if kind in ['orc','colecionador'] else 1.47
    width=.245 if green else .225 if kind=='colecionador' else .165 if kind=='elfo' else .175
    depth=.19 if green else .165 if kind=='colecionador' else .145
    rings=[(chin,width*.48,depth*.64,0,0),(chin+.035,width*.72,depth*.83,0,-.004),
           (chin+.095,width*.94,depth*.98,0,0),(1.635,width,depth,0,0),
           (1.72,width*.94,depth*.97,0,0),(1.775,width*.82,depth*.88,0,0),(1.80,width*.66,depth*.74,0,0)]
    if kind=='orc':
        rings[0]=(chin,width*.74,depth*.82,0,0);rings[1]=(chin+.035,width*.90,depth*.94,0,0)
    return chin,width,depth,rings


def head(kind):
    green=kind in ['goblin','orc']; skin=kind if green else 'skin'
    chin,width,depth,rings=head_profile(kind)
    loft('neck',[(chin-.12,width*.46,depth*.62,0,0),(chin+.08,width*.52,depth*.64,0,0)],skin)
    face_section=[(-.52,-1),(.52,-1),(.84,-.83),(1,-.35),(.94,.50),(.55,1),(-.55,1),(-.94,.50),(-1,-.35),(-.84,-.83)]
    loft('head.face',rings,skin,section=face_section)
    def face_y(z):
        for a,b in zip(rings,rings[1:]):
            if a[0]<=z<=b[0]:return -(a[2]+(b[2]-a[2])*(z-a[0])/(b[0]-a[0]))
        return -depth
    eye_z=1.635 if kind=='goblin' else 1.655
    eye_x=width*.43
    for sign in [-1,1]:
        oval('eye.L' if sign<0 else 'eye.R',sign*eye_x,face_y(eye_z)-.004,eye_z,.016 if not green else .019,.029,'eye')
        brow='beard' if kind=='mago' else 'cream' if kind=='orc' else 'hair'
        x=sign*eye_x;z=eye_z+(.045 if kind=='mago' else .058);bw=.035 if kind=='mago' else .026
        panel('eyebrow',[(x-bw,face_y(z)-.008,z-.007),(x+bw,face_y(z)-.008,z-.002),(x+bw,face_y(z+.017)-.008,z+.017),(x-bw,face_y(z+.017)-.008,z+.012)],brow)
    nose_z=eye_z-.042; nose_w=.024 if not green else .045
    nose_depth=.043 if kind!='goblin' else .095
    if kind=='colecionador':
        outline=[(-.036,.005),(-.026,.034),(.026,.034),(.036,.005),(.025,-.022),(-.025,-.022)]
        points=[(x,face_y(nose_z),nose_z+z) for x,z in outline]+[(0,face_y(nose_z)-.055,nose_z+.002)]
        mesh('nose',points,[(i,(i+1)%6,6) for i in range(6)]+[tuple(reversed(range(6)))],'nose')
    else:
        mesh('nose',[(-nose_w,face_y(nose_z),nose_z-.018),(nose_w,face_y(nose_z),nose_z-.018),(0,face_y(nose_z+.055),nose_z+.055),(0,face_y(nose_z)-nose_depth,nose_z-.006)],[(0,1,3),(1,2,3),(2,0,3),(0,2,1)],'goblinNose' if kind=='goblin' else skin if green else 'nose')
    mouth_z=chin+.085
    if kind not in ['mago','nobre','colecionador']:
        width_m=.10 if green else .047
        ribbon('smile',[(-width_m,face_y(mouth_z+.013)-.003,mouth_z+.013),(-width_m*.4,face_y(mouth_z)-.005,mouth_z),(width_m*.4,face_y(mouth_z)-.005,mouth_z),(width_m,face_y(mouth_z+.013)-.003,mouth_z+.013)],.004,'orcInner' if kind=='orc' else 'goblinInner' if green else 'skinShade')
    if green or kind=='elfo':
        ear_w=.29 if kind=='goblin' else .14 if kind=='elfo' else .10
        for sign in [-1,1]:
            base=width*.92
            vertices=[(sign*base,-.025,1.69),(sign*(base+ear_w),.025,1.76 if kind!='goblin' else 1.73),
                      (sign*(base+ear_w*.73),.005,1.57),(sign*base,-.015,1.53),(sign*(base+ear_w*.36),-.065,1.64),
                      (sign*(base+ear_w*.28),.055,1.64)]
            mesh('ear.pointed',vertices,[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(0,5,1),(1,5,2),(2,5,3),(3,5,0)],skin,[skin,skin+'Inner' if green else 'skinShade',skin,skin,skin,skin,skin,skin])
    else:
        for sign in [-1,1]:
            prism('ear',[(sign*(width-.012),1.68),(sign*(width+.032),1.665),(sign*(width+.04),1.62),(sign*(width+.018),1.575),(sign*(width-.006),1.59)],-.045,.075,'skin')
    if kind=='orc':
        for sign in [-1,1]:cylinder('tusk',(sign*.115,-depth-.025,1.485),(sign*.125,-depth-.050,1.605),.032,'beard',5,.002)
    if kind=='goblin':prism('tooth',[(.062,mouth_z-.015),(.089,mouth_z-.012),(.083,mouth_z+.023),(.065,mouth_z+.018)],face_y(mouth_z)-.008,.006,'beard')
    if kind in ['nobre','colecionador']:
        z=chin+.10;y=face_y(z)-.01
        for sign in [-1,1]:
            lobe_width=1.15 if kind=='colecionador' else 1
            lobe=[(.004,.018),(.028,.035),(.055,.030),(.085,.012),(.125,.035),(.120,-.004),(.095,-.028),(.060,-.033),(.025,-.020),(.004,-.005)]
            prism('moustache',[(sign*x*lobe_width,z+dz*(1.15 if kind=='colecionador' else .85)) for x,dz in lobe],y-.005,.022,'hair')
    if kind=='colecionador':
        for sign in [-1,1]:
            x=sign*eye_x; points=[(x+.058*math.cos(i*math.tau/16),face_y(eye_z)-.012,eye_z+.058*math.sin(i*math.tau/16)) for i in range(17)]
            ribbon('glasses.frame',points,.006,'darkLeather')
        ribbon('glasses.bridge',[(-.038,face_y(eye_z)-.013,eye_z+.007),(.038,face_y(eye_z)-.013,eye_z+.007)],.005,'darkLeather')
        for sign in [-1,1]:ribbon('glasses.arm',[(sign*.135,-depth-.012,eye_z+.01),(sign*.205,0,eye_z+.018)],.006,'darkLeather')
    return width,depth


def hair(kind,width,depth):
    color='beard' if kind=='mago' else 'redHair' if kind=='aventureira' else 'blond' if kind=='elfo' else 'blackHair' if kind=='orc' else 'hair'
    # Follow the skull at each latitude. A straight cone from the hairline to
    # the crown cuts THROUGH the skull and exposes skin on side/back views.
    section=[(-.52,-1),(.52,-1),(.84,-.83),(1,-.35),(.94,.50),(.55,1),(0,1.06),(-.55,1),(-.94,.50),(-1,-.35),(-.84,-.83)]
    hems={
        'mago':[1.745,1.745,1.65,1.51,1.47,1.48,1.42,1.48,1.47,1.51,1.65],
        'nobre':[1.745,1.745,1.68,1.64,1.55,1.51,1.50,1.51,1.55,1.64,1.68],
        'colecionador':[1.745,1.745,1.68,1.62,1.49,1.45,1.40,1.45,1.49,1.62,1.68],
        'aventureira':[1.745,1.745,1.67,1.63,1.51,1.47,1.45,1.47,1.51,1.63,1.67],
        'elfo':[1.75,1.75,1.53,1.43,1.34,1.29,1.22,1.29,1.34,1.43,1.53],
        'goblin':[1.745,1.745,1.67,1.55,1.43,1.46,1.40,1.46,1.43,1.55,1.67],
        'orc':[1.755,1.755,1.72,1.64,1.51,1.52,1.48,1.52,1.51,1.64,1.72],
    }
    rings=head_profile(kind)[3]
    def radius(z):
        if z>1.8:
            return (interpolate([(1.8,width*.66+.026),(1.83,width*.42+.012),(1.86,0)],z),
                    interpolate([(1.8,depth*.74+.024),(1.83,depth*.45+.012),(1.86,0)],z))
        return (max(interpolate([(r[0],r[1]) for r in rings],z),width*.94 if z<1.60 else 0)+.026,
                max(interpolate([(r[0],r[2]) for r in rings],z),depth*.98 if z<1.60 else 0)+.024)
    levels=[1.20,1.34,1.44,1.52,1.60,1.635,1.72,1.775,1.80,1.83,1.86]
    points=[];indices={}
    def vertex(point):
        key=tuple(round(v,8) for v in point)
        if key not in indices:indices[key]=len(points);points.append(point)
        return indices[key]
    shells=[]
    for inner in [False,True]:
        rows=[]
        for level in levels:
            row=[]
            for (x,y),hem in zip(section,hems[kind]):
                z=max(level,hem);rx,ry=radius(z)
                if inner:rx=max(0,rx-.012);ry=max(0,ry-.012)
                xx=x*rx;yy=y*ry
                if kind=='elfo' and y>0 and z<1.52:
                    # Long locks fall over the cape rather than disappearing
                    # inside its shoulder panels. The rear hem forms the 2D V.
                    yy += interpolate([(1.22,.20),(1.34,.18),(1.44,.10),(1.52,0)],z)*min(1,y/.5)
                    xx *= interpolate([(1.22,.50),(1.34,.85),(1.44,1)],z)
                row.append(vertex((xx,yy,z-(.01 if inner and level==1.86 else 0))))
            rows.append(row)
        shells.append(rows)
    faces=[]
    def face(corners):
        clean=[]
        for index in corners:
            if not clean or clean[-1]!=index:clean.append(index)
        if len(clean)>1 and clean[0]==clean[-1]:clean.pop()
        if len(set(clean))>=3:faces.append(tuple(clean))
    n=len(section)
    for shell,rows in enumerate(shells):
        for a,b in zip(rows,rows[1:]):
            for j in range(n):
                corners=[a[j],a[(j+1)%n],b[(j+1)%n],b[j]]
                face(corners if shell==0 else list(reversed(corners)))
    for j in range(n):face([shells[0][0][j],shells[1][0][j],shells[1][0][(j+1)%n],shells[0][0][(j+1)%n]])
    mesh('hair.cap',points,faces,color)
    if kind=='aventureira':
        prism('hair.fringe',[(-.20,1.59),(-.17,1.77),(-.07,1.85),(.07,1.83),(-.025,1.72),(-.13,1.65),(-.11,1.72)],-depth-.022,.025,color)
        prism('hair.fringe.side',[(.01,1.82),(.16,1.79),(.19,1.60),(.13,1.66),(.11,1.73)],-depth-.019,.026,color)
        loft('hair.ponytail',[(1.50,.008,.012,0,.36),(1.61,.085,.055,.01,.35),(1.77,.13,.082,.035,.30),(1.87,.10,.07,.09,.25),(1.94,.02,.025,.10,.22)],color)
        cylinder('hair.root',(.03,.13,1.80),(.05,.25,1.82),.045,color,8)
        cylinder('hair.tie',(.038,.17,1.807),(.043,.195,1.812),.048,'darkLeather',8)
    elif kind=='elfo':
        for sign in [-1,1]:prism('hair.part',[(0,1.83),(sign*.14,1.78),(sign*.18,1.66),(sign*.10,1.70),(sign*.035,1.76)],-depth-.018,.022,color)
    elif kind=='goblin':
        prism('hair.tuft',[(-.13,1.78),(-.04,1.91),(.02,1.87),(.09,1.91),(.11,1.85),(.18,1.81)],-.08,.17,color)
    elif kind=='orc':
        loft('hair.topknot',[(1.82,.045,.05,0,.035),(1.88,.065,.055,.02,.045),(1.98,.055,.05,.025,.055),(2.015,.018,.025,-.02,.04)],color)
        loft('hair.tie',[(1.87,.057,.053,.018,.04),(1.90,.06,.055,.02,.045)],'rust')
    # The part/fringe follows the shrinking crown in depth. Keeping its upper
    # vertices on the forehead plane produces a detached blade in profile.
    for obj in PARTS:
        if not obj.name.startswith(('hair.part','hair.fringe')):continue
        for vertex in obj.data.vertices:
            z=vertex.co.z/FACTOR
            if z>1.72:vertex.co.y+=(depth-radius(z)[1])*FACTOR
        obj.data.update()


def legs(kind):
    broad=kind=='orc';short=kind in ['goblin','colecionador']
    hip=.71 if short else .77 if broad else .85
    spread=.16 if broad else .14 if short else .12
    pants='charcoal' if broad else 'darkLeather' if kind=='aventureira' else 'pants' if kind!='goblin' else 'leather'
    cuff=.34 if kind=='goblin' else .28 if kind=='colecionador' else .32
    for sign in [-1,1]:
        side='L' if sign<0 else 'R';x=sign*spread
        width=.13 if broad else .11 if short else .082
        if kind=='goblin':
            loft(f'leg.{side}',[(.35,.075,.075,x,.015),(.41,.115,.095,x,.015),(.53,.13,.11,x,0),(hip,.12,.11,x*.9,0)],pants)
        else:
            loft(f'leg.{side}',[(.13,width*.64,.065,x,.015),(cuff,width*(1.12 if kind=='colecionador' else .80),.085,x,.015),(.48,width,.095,x,0),(hip,width*1.15,.11,x*.9,0)],pants)
        if kind=='goblin':loft(f'leg.exposed.{side}',[(.12,.055,.06,x,0),(.37,.06,.065,x,0)],'goblin')
        boot_top=.18 if short or kind=='mago' else .32
        loft(f'boot.{side}',[(.0,.082 if not broad else .11,.13,x,-.055),(.045,.09 if not broad else .12,.16,x,-.065),(.10,.085 if not broad else .11,.135,x,-.025),(.17,.065 if not broad else .10,.075,x,.015),(boot_top,.075 if not broad else .10,.08,x,.015)],'darkLeather' if kind in ['mago','colecionador'] else 'leather')
        if boot_top>.2:loft(f'boot.cuff.{side}',[(boot_top-.045,width*1.10,.10,x,0),(boot_top+.045,width*1.25,.115,x,0)],'leather')


def arms(kind):
    orc=kind=='orc';goblin=kind=='goblin';collector=kind=='colecionador'
    skin=kind if orc or goblin else 'skin'
    shoulder=1.36 if orc else 1.28 if goblin else 1.39
    width=.33 if orc else .28 if collector else .24
    elbow=1.03 if orc else 1.02 if goblin else 1.12
    wrist=.77 if orc else .77 if goblin else .90
    radius=.14 if orc else .085 if collector else .07
    top_color=skin if orc else 'cream' if kind in ['elfo','goblin'] else 'green' if kind=='aventureira' else 'blue' if kind=='mago' else 'wine' if kind=='nobre' else 'ochre'
    for sign in [-1,1]:
        x0=sign*width;x1=sign*(width+.105);x2=sign*(width+.19)
        rings=[(wrist,.053 if not orc else .085,.055,x2,0),(wrist+.065,.063 if not orc else .105,.064,x2-sign*.014,0),
               (elbow-.07,radius*.85,radius*.85,x1+sign*.03,0),(elbow,radius*.94,radius*.90,x1,0),
               (shoulder-.07,radius*1.2,radius*1.1,x0+sign*.035,0),(shoulder,radius*(.60 if orc else .9),radius*.90,x0-sign*(.035 if orc else 0),.015)]
        bands=[skin,skin,skin,top_color,top_color]
        if kind in ['mago','nobre','colecionador','elfo']:bands=[top_color]*5
        if kind=='aventureira':bands=['leather','leather',skin,'green','green']
        if goblin:bands=[skin,skin,skin,'cream','cream']
        limb_loft('arm.L' if sign<0 else 'arm.R',rings,top_color,bands=bands,shoulder_cap=True)
        cuff_color='gold' if kind=='mago' else 'cream' if kind=='nobre' else 'darkLeather' if orc or collector else None
        if cuff_color:limb_loft('sleeve.cuff',[(wrist-.005,.062 if not orc else .093,.064 if not orc else .095,x2,0),(wrist+.065,.069 if not orc else .10,.07 if not orc else .102,x2-sign*.012,0)],cuff_color)
        if kind=='mago':
            # A bell sleeve is a single clean cloth volume, never a floating shell.
            limb_loft('sleeve.bell',[(wrist-.025,.12,.10,x2-sign*.015,.025),(elbow,.085,.085,x1,.015),(shoulder,.077,.08,x0,.025)],'blue',shoulder_cap=True)
            limb_loft('sleeve.gold',[(wrist-.026,.122,.102,x2-sign*.015,.025),(wrist+.018,.118,.099,x2-sign*.020,.025)],'gold')
        hand_scale=1.30 if orc else .93 if collector else 1
        outline=[(-.042,0),(.04,0),(.059,-.045),(.054,-.112),(.025,-.15),(-.01,-.143),(-.025,-.095),(-.018,-.055),(-.043,-.088),(-.062,-.072),(-.06,-.027)]
        prism('hand.L' if sign<0 else 'hand.R',[(x2+sign*x*hand_scale,wrist+z*hand_scale) for x,z in outline],-.045,.083,skin)


def cape(kind):
    long=kind=='elfo';bottom=.34 if long else 1.01
    top=[(-.07,-.18,1.44),(-.28,-.10,1.40),(-.25,.19,1.40),(0,.23,1.42),(.25,.19,1.40),(.28,-.10,1.40),(.07,-.18,1.44)]
    hem=[(-.31,-.18,1.20),(-.33,.08,bottom+.12),(-.29,.29,bottom+.04),(0,.33,bottom),(.29,.29,bottom+.04),(.33,.08,bottom+.12),(.31,-.18,1.20)]
    if long:
        hem=[(-.29,-.19,1.22),(-.33,.12,bottom),(-.31,.29,bottom),(0,.34,bottom-.015),(.31,.29,bottom),(.33,.12,bottom),(.29,-.19,1.22)]
    for i in range(6):panel('cape.panel',[top[i],top[i+1],hem[i+1],hem[i]],'forest' if long else 'green',.014)
    if not long:
        for i in range(6):panel('cape.gold.edge',[hem[i],hem[i+1],(hem[i+1][0],hem[i+1][1]-.002,hem[i+1][2]+.026),(hem[i][0],hem[i][1]-.002,hem[i][2]+.026)],'gold')
        prism('cape.collar',[(-.13,1.46),(-.24,1.43),(-.19,1.39),(0,1.355),(.19,1.39),(.24,1.43),(.13,1.46),(0,1.415)],-.20,.05,'cream')


def hood_collar():
    section=[(-.70,-1),(0,-1.03),(.70,-1),(1,-.45),(1,.5),(.65,1),(-.65,1),(-1,.5),(-1,-.45)]
    heights=[1.42,1.365,1.42,1.455,1.48,1.48,1.48,1.48,1.455]
    n=len(section)
    vertices=[(x*.17,y*.125,1.35) for x,y in section]
    vertices += [(x*.19,y*.14,z) for (x,y),z in zip(section,heights)]
    vertices += [(x*.105,y*.08,z-.018) for (x,y),z in zip(section,heights)]
    vertices += [(x*.10,y*.075,1.35) for x,y in section]
    faces=[]
    for ring,next_ring in [(0,1),(1,2),(2,3),(3,0)]:
        for j in range(n):faces.append((ring*n+j,ring*n+(j+1)%n,next_ring*n+(j+1)%n,next_ring*n+j))
    mesh('hood.collar',vertices,faces,'green')


def clothes(kind):
    if kind=='mago':
        loft('robe',[(.17,.33,.19,0,0),(.5,.30,.18,0,0),(.96,.205,.14,0,0),(1.24,.23,.15,0,0),(1.43,.23,.13,0,0)],'blue')
        loft('robe.gold.hem',[(.17,.335,.194,0,0),(.225,.328,.191,0,0)],'gold')
        loft('sash.belt',[(.94,.215,.151,0,0),(1.005,.216,.153,0,0)],'purple')
        prism('sash.tail',[(-.057,.96),(.057,.96),(.061,.46),(0,.40),(-.061,.46)],-.194,.008,'purple')
        pouch(-.22,.91,-.08)
        # Three broad beard planes and a solid backing, not a painted photograph.
        vertices=[(-.13,-.15,1.565),(.13,-.15,1.565),(.14,-.155,1.46),(.07,-.16,1.24),(0,-.16,1.10),(-.07,-.16,1.24),(-.14,-.155,1.46),(0,-.235,1.47),(0,-.20,1.25)]
        mesh('beard',vertices,[(0,7,6),(0,1,7),(1,2,7),(2,3,8,7),(3,4,8),(4,5,8),(5,6,7,8),(0,6,5,4,3,2,1)],'beard')
        for sign in [-1,1]:
            prism('beard.moustache',[(0,1.59),(sign*.06,1.575),(sign*.13,1.535),(sign*.07,1.54),(0,1.56)],-.237,.035,'beard')
        loft('hat.brim',[(1.72,.36,.265,0,0),(1.74,.36,.265,0,0),(1.82,.235,.19,0,.015)],'blue')
        loft('hat.crown',[(1.82,.235,.19,0,.015),(1.96,.19,.15,.015,.025),(2.16,.115,.09,.06,.02),(2.23,.075,.055,.16,.005),(2.16,.035,.025,.25,-.02),(2.08,.003,.003,.285,-.025)],'blue')
        loft('hat.band',[(1.825,.235,.189,0,.015),(1.88,.218,.173,.005,.02)],'leather')
    elif kind in ['nobre','aventureira','elfo']:
        color='wine' if kind=='nobre' else 'teal' if kind=='elfo' else 'green'
        loft('tunic',[(.64,.25,.15,0,0),(.92,.19,.14,0,0),(1.21,.225,.15,0,0),(1.41,.23,.13,0,0)],color)
        if kind=='nobre':
            for sign in [-1,1]:ribbon('tunic.gold.trim',[(sign*.10,-.156,.645),(sign*.075,-.151,.92),(sign*.10,-.159,1.22),(sign*.12,-.14,1.39)],.020,'gold')
            cape(kind)
            beret=loft('beret',[(1.745,.225,.19,-.025,0),(1.81,.265,.22,.025,.005),(1.91,.21,.18,.08,.01),(1.93,.15,.14,.08,.01)],'wine')
            for vertex in beret.data.vertices:
                x=vertex.co.x;z=vertex.co.z-1.80*FACTOR
                vertex.co.x=x*math.cos(-.24)+z*math.sin(-.24)
                vertex.co.z=-x*math.sin(-.24)+z*math.cos(-.24)+1.80*FACTOR
            prism('feather',[(-.06,1.86),(-.06,2.035),(-.14,2.13),(-.255,2.14),(-.36,2.08),(-.405,1.96),(-.40,1.91),(-.33,2.00),(-.25,2.045),(-.17,2.03),(-.13,1.94)],.035,.025,'cream')
        elif kind=='elfo':
            cape(kind);prism('shirt.neckline',[(-.065,1.445),(.065,1.445),(0,1.345)],-.14,.014,'cream')
        else:
            loft('leather.bodice',[(.975,.194,.148,0,-.005),(1.23,.229,.157,0,-.005),(1.36,.20,.14,0,0)],'leather')
            hood_collar()
            ribbon('chest.strap',[(-.16,-.157,1.38),(-.04,-.171,1.24),(.15,-.161,1.025)],.038,'darkLeather')
            buckle('chest.buckle',-.025,-.177,1.23,.075,math.pi/4)
            cylinder('shield.wood',(0,.22,1.15),(0,.285,1.15),.235,'wood',12)
            # A hollow rim keeps the broad wooden face visible from the rear.
            points=[(math.cos(i*math.tau/12),math.sin(i*math.tau/12)) for i in range(12)]
            vertices=[(x*r,y,z*r+1.15) for r,y in [(.24,.293),(.205,.294),(.24,.24),(.205,.24)] for x,z in points]
            faces=[]
            for i in range(12):
                j=(i+1)%12;faces += [(i,j,12+j,12+i),(i,24+i,24+j,j),(12+i,12+j,36+j,36+i)]
            mesh('shield.rim',vertices,faces,'iron')
            cylinder('shield.boss',(0,.29,1.15),(0,.335,1.15),.065,'iron',8,.028)
            prism('sword.sheath',[(.235,1.01),(.28,1.025),(.36,.58),(.32,.53),(.29,.58)],-.015,.055,'darkLeather')
            prism('sword.tip',[(.30,.60),(.355,.615),(.36,.56),(.325,.51)],-.023,.065,'iron')
            cylinder('sword.grip',(.245,-.015,.99),(.225,-.015,1.10),.025,'leather',6)
            cylinder('sword.guard',(.18,-.015,1.005),(.30,-.015,1.03),.018,'gold',4)
            cylinder('sword.pommel',(.225,-.015,1.10),(.223,-.015,1.125),.027,'gold',6)
        belt(.955,.207,.157);pouch(-.235,.89,-.095)
    elif kind=='colecionador':
        rings=[(.35,.40,.21,0,.025),(.82,.34,.24,0,0),(1.02,.35,.25,0,0),(1.27,.30,.19,0,0),(1.40,.25,.13,0,0)]
        loft('coat',rings,'ochre',skip_front=True)
        for sign in [-1,1]:
            front_strip('coat.front',[(z,sign*inner,sign*rx*.70,cy-ry-.005) for (z,rx,ry,cx,cy),inner in zip(rings,[.13,.15,.15,.10,.08])],'ochre')
            front_strip('coat.lapel',[(1.02,sign*.15,sign*.19,-.262),(1.27,sign*.105,sign*.20,-.203),(1.40,sign*.085,sign*.125,-.144)],'gold')
        front_strip('vest',[(.80,-.15,.15,-.253),(1.02,-.15,.15,-.259),(1.27,-.10,.10,-.199),(1.37,-.075,.075,-.154)],'teal')
        for sign in [-1,1]:
            panel('shirt.collar',[(sign*.10,-.176,1.405),(0,-.189,1.35),(sign*.055,-.217,1.29),(sign*.11,-.207,1.35)],'cream')
        front_strip('tie',[(1.14,-.03,.03,-.24),(1.27,-.018,.018,-.211),(1.34,-.03,.03,-.18)],'rust')
        for z,y in [(1.08,-.26),(.96,-.27)]:oval('vest.button',0,y,z,.012,.012,'gold')
        pouch(-.235,.72,-.22)
        box('backpack.body',(0,.365,1.09),(.43,.25,.63),'leather')
        for sign in [-1,1]:
            ribbon('backpack.front.strap',[(sign*.20,-.11,1.40),(sign*.26,-.205,1.23),(sign*.26,-.255,1.02),(sign*.24,-.235,.86)],.033,'darkLeather')
            box('backpack.back.strap',(sign*.14,.499,1.1),(.028,.012,.64),'darkLeather')
        cylinder('backpack.bedroll',(-.26,.38,1.47),(.26,.38,1.47),.095,'green',8)
        cylinder('backpack.scroll',(.25,.41,1.36),(.30,.42,1.69),.042,'cream',8)
        cylinder('scroll.opening',(.30,.42,1.6905),(.30,.42,1.692),.025,'wood',8)
        loft('topHat.brim',[(1.77,.255,.215,0,0),(1.797,.255,.215,0,0)],'pants')
        loft('topHat.crown',[(1.79,.18,.16,0,0),(2.05,.20,.175,0,.015)],'pants')
        loft('topHat.band',[(1.81,.182,.162,0,.001),(1.87,.187,.166,0,.005)],'rust')
    elif kind=='goblin':
        loft('shirt',[(.71,.225,.15,0,0),(1.02,.21,.16,0,0),(1.27,.235,.14,0,0)],'cream')
        loft('vest.back',[(.68,.235,.158,0,0),(1.02,.225,.17,0,0),(1.28,.24,.15,0,0)],'rust',skip_front=True)
        for sign in [-1,1]:panel('vest.front',[(sign*.035,-.175,.68),(sign*.165,-.175,.68),(sign*.17,-.18,1.04),(sign*.17,-.16,1.26),(sign*.09,-.16,1.28),(sign*.055,-.18,1.02)],'rust')
        belt(.84,.24,.182,height=.08);pouch(-.245,.78,-.12)
    else:
        loft('vest',[(.59,.30,.205,0,0),(.87,.30,.225,0,0),(1.18,.36,.24,0,0),(1.38,.30,.19,0,0)],'darkLeather')
        front_strip('shirt',[(.89,-.055,.055,-.235),(1.18,-.085,.085,-.248),(1.38,-.145,.145,-.20)],'cream')
        belt(.89,.308,.236,'rust',.08)
        prism('sash.tail',[(.045,.89),(.13,.89),(.17,.50),(.10,.44),(.06,.49)],-.242,.012,'rust')


def staff():
    old_root=ROOT
    prop=bpy.data.objects.new('staff',None);bpy.context.collection.objects.link(prop);prop.parent=old_root
    start=len(PARTS)
    loft('staff.shaft',[(0,.022,.022,-.62,0),(.70,.025,.024,-.625,0),(1.39,.023,.023,-.61,0)],'leather',section=[(math.cos(i*math.tau/6),math.sin(i*math.tau/6)) for i in range(6)])
    for sign in [-1,1]:
        cylinder('staff.fork',(-.61,0,1.36),(-.61+sign*.075,0,1.51),.027,'leather',5,.023)
        cylinder('staff.fork',(-.61+sign*.075,0,1.51),(-.61+sign*.06,0,1.63),.023,'leather',5,.017)
    loft('staff.crystal',[(1.48,.004,.004,-.61,0),(1.58,.062,.05,-.61,0),(1.77,.067,.052,-.61,0),(1.85,.003,.003,-.61,0)],'crystal',section=[(math.cos(i*math.tau/6),math.sin(i*math.tau/6)) for i in range(6)])
    prop.location.x=-.61*FACTOR
    for obj in PARTS[start:]:
        obj.parent=prop
        for vertex in obj.data.vertices:vertex.co.x+=.61*FACTOR
    grip=bpy.data.objects.new('staff.grip',None);bpy.context.collection.objects.link(grip);grip.parent=prop
    grip.location.z=.95*FACTOR;grip.empty_display_size=.06
    prop['separateRigidProp']=True
    return prop


def export_group(objects,name,parent):
    copies=[]
    for obj in objects:
        copy=obj.copy();copy.data=obj.data.copy();bpy.context.collection.objects.link(copy);copy.parent=parent
        copy.data.transform(obj.matrix_world)
        data=copy.data;colors=data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        for polygon in data.polygons:
            color=data.materials[polygon.material_index].diffuse_color
            for loop in polygon.loop_indices:colors.data[loop].color=color
        data.materials.clear();data.materials.append(material('vertexColors'))
        copy.vertex_groups.new(name=obj.name).add(list(range(len(data.vertices))),1,'REPLACE')
        copies.append(copy)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in copies:obj.select_set(True)
    bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join()
    joined=copies[0];joined.name=name
    joined['parts']=[obj.name for obj in objects]
    return joined


def audit_hair_coverage(kind):
    def tree(obj):
        return BVHTree.FromPolygons([v.co.copy() for v in obj.data.vertices],[tuple(p.vertices) for p in obj.data.polygons])
    skull=tree(next(obj for obj in PARTS if obj.name.startswith('head.face')))
    cap=tree(next(obj for obj in PARTS if obj.name.startswith('hair.cap')))
    rays=[(z,angle) for z in [1.565,1.635,1.72,1.775] for angle in [-math.pi/3,-math.pi/6,0,math.pi/6,math.pi/3]]
    rays += [(z,angle) for z in [1.72,1.775] for angle in [-math.pi/2,math.pi/2]]
    margins=[]
    for raw_z,angle in rays:
        z=interpolate(SILHOUETTES[kind]['z'],raw_z)*FACTOR
        origin=Vector((0,0,z));direction=Vector((math.sin(angle),math.cos(angle),0))
        skin_hit=skull.ray_cast(origin,direction);hair_hit=cap.ray_cast(origin,direction)
        if skin_hit[0] is None or hair_hit[0] is None or hair_hit[3]-skin_hit[3]<.001*FACTOR:
            raise RuntimeError(f'{kind}: exposed scalp at z={raw_z}, angle={math.degrees(angle):.0f}; skin={skin_hit[3]}, hair={hair_hit[3]}')
        margins.append(hair_hit[3]-skin_hit[3])
    return {'id':kind,'samples':len(rays),'minimumClearanceMeters':round(min(margins),5),
            'skinColor':list(rgb(kind if kind in ['goblin','orc'] else 'skin')[:3]),
            'exportCheckHeights':[interpolate(SILHOUETTES[kind]['z'],z)*FACTOR for z in [1.635,1.72]]}


def export_character(id,root,prop):
    # Vertex colours keep the flat palette in one draw per body (one for staff).
    white=material('vertexColors');white.diffuse_color=(1,1,1,1)
    nodes=white.node_tree.nodes;bsdf=nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(1,1,1,1)
    color_node=nodes.get('Palette') or nodes.new('ShaderNodeVertexColor');color_node.name='Palette';color_node.layer_name='Color'
    white.node_tree.links.new(color_node.outputs['Color'],bsdf.inputs['Base Color'])
    export_root=bpy.data.objects.new(id,None);bpy.context.collection.objects.link(export_root)
    export_root['bodyHeightMeters']=HEIGHTS[id];export_root['sourceConcept']=f'art/concept/characters-v4/{id}.png'
    bpy.context.view_layer.update()
    body=export_group([o for o in PARTS if o.parent==root],id+'.body',export_root)
    copies=[body]
    if prop:
        staff_mesh=export_group([o for o in PARTS if o.parent==prop],'staff',export_root)
        staff_mesh.location.x=-.61*FACTOR
        for vertex in staff_mesh.data.vertices:vertex.co.x+=.61*FACTOR
        staff_mesh['gripPointMeters']=[0,.95*FACTOR,0]
        copies.append(staff_mesh)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT');export_root.select_set(True)
    for obj in copies:obj.select_set(True)
    path=OUTPUT/f'{id}.glb'
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_animations=False,export_skins=False,export_extras=True)
    vertices=[obj.matrix_world@vertex.co for obj in copies for vertex in obj.data.vertices]
    low=[min(v[i] for v in vertices) for i in range(3)];high=[max(v[i] for v in vertices) for i in range(3)]
    triangles=0
    for obj in copies:obj.data.calc_loop_triangles();triangles+=len(obj.data.loop_triangles)
    if prop:
        body.select_set(False);export_root.select_set(False);copies[1].select_set(True)
        # Export a standalone prop with its own ground-centred local origin.
        copies[1].parent=None;copies[1].location.x=0
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT/'bastao_mago.glb'),export_format='GLB',use_selection=True,export_animations=False,export_skins=False,export_extras=True)
    for obj in copies:bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.objects.remove(export_root,do_unlink=True)
    return {'id':id,'file':path.name,'bodyHeight':HEIGHTS[id],'overallHeight':round(high[2]-low[2],4),'bounds':{'min':low,'max':high},'triangles':triangles,'bytes':path.stat().st_size,'animations':0,'separateStaff':bool(prop)}


def setup_source_review(scene):
    """Leave an immediately usable, editable Blender scene with a scale camera."""
    ground_data=bpy.data.meshes.new('review.ground')
    ground_data.from_pydata([(-30,-30,-.012),(30,-30,-.012),(30,30,-.012),(-30,30,-.012)],[],[(0,1,2,3)])
    ground=bpy.data.objects.new('Review ground',ground_data);bpy.context.collection.objects.link(ground)
    ground_data.materials.append(material('#e3dbcf'))
    camera_data=bpy.data.cameras.new('Scale comparison');camera_data.type='ORTHO';camera_data.ortho_scale=10.7
    camera=bpy.data.objects.new('Scale comparison',camera_data);bpy.context.collection.objects.link(camera)
    camera.location=(0,-16,1.15);camera.rotation_euler=(Vector((0,0,1.15))-camera.location).to_track_quat('-Z','Y').to_euler();scene.camera=camera
    for name,location,energy,size in [('Key',(-4,-6,8),700,5),('Fill',(5,-2,5),400,5),('Rim',(0,4,6),500,4)]:
        data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size
        light=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(light);light.location=location
        light.rotation_euler=(Vector((0,0,1))-light.location).to_track_quat('-Z','Y').to_euler()
    scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=rgb('#eee6d8');scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
    scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=2400;scene.render.resolution_y=900;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='Standard'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.shading.color_type='MATERIAL'
                area.spaces.active.region_3d.view_perspective='CAMERA'


def main():
    global FACTOR,ROOT,PARTS
    args=argparse.ArgumentParser();args.add_argument('--only');args.add_argument('--render',action='store_true');options=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    OUTPUT.mkdir(parents=True,exist_ok=True);SOURCE.mkdir(parents=True,exist_ok=True)
    manifest=[];roots=[];coverage=[]
    for id,height in HEIGHTS.items():
        if options.only and id!=options.only:continue
        FACTOR=height/1.8;PARTS=[]
        ROOT=bpy.data.objects.new(id+'.source',None);bpy.context.collection.objects.link(ROOT);ROOT['bodyHeightMeters']=height
        legs(id);width,depth=head(id);hair(id,width,depth);clothes(id);arms(id)
        refine_silhouette(id)
        coverage.append(audit_hair_coverage(id))
        prop=staff() if id=='mago' else None
        manifest.append(export_character(id,ROOT,prop));roots.append(ROOT)
    if not options.only:(OUTPUT/'manifest.json').write_text(json.dumps({'units':'meters','upAxis':'Y in glTF, Z in Blender','frontAxis':'+Z in glTF, -Y in Blender','floor':0,'source':'art/concept/characters-v4','characters':manifest},indent=2)+'\n')
    review=PROJECT/'art/screens/characters-v4';review.mkdir(parents=True,exist_ok=True)
    (review/'hair-coverage.json').write_text(json.dumps({'checks':'Hair encloses the skull at the back and temples','characters':coverage},indent=2)+'\n')
    # The editable source scene doubles as a scale comparison.
    for i,root in enumerate(roots):root.location.x=(i-(len(roots)-1)/2)*1.4
    scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
    setup_source_review(scene)
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'personagens.blend'))
    if options.render:
        review=PROJECT/'art/screens/characters-v4';review.mkdir(parents=True,exist_ok=True)
        scene.render.filepath=str(review/'blender-lineup.png');bpy.ops.render.render(write_still=True)
    print('STATIC_CHARACTERS',json.dumps(manifest),flush=True)


if __name__=='__main__':main()
