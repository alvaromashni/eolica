"""Metre-scale humanoid skinning and grounded, continuous locomotion for Blender."""
import math
import bpy
from mathutils import Matrix, Quaternion, Vector


def create_rig(kind='aventureiro'):
    data=bpy.data.armatures.new('CharacterRig')
    rig=bpy.data.objects.new('CharacterRig',data);bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    specs={'hips':((0,0,.87),(0,0,1.03),None),'chest':((0,0,1.03),(0,0,1.33),'hips'),'neck':((0,0,1.33),(0,0,1.43),'chest'),'head':((0,0,1.43),(0,0,1.73),'neck'),'ponytail':((0,.14,1.68),(0,.28,1.48),'head'),'staff':((-.36,-.025,.88),(-.36,-.025,1.17),'hand.R')}
    for side,sign in [('L',1),('R',-1)]:
        specs[f'thigh.{side}']=((sign*.105,0,.87),(sign*.13,-.005,.49),'hips')
        specs[f'shin.{side}']=((sign*.13,-.005,.49),(sign*.15,-.005,.12),f'thigh.{side}')
        specs[f'foot.{side}']=((sign*.15,-.005,.12),(sign*.15,-.175,.055),f'shin.{side}')
        specs[f'upper_arm.{side}']=((sign*.21,0,1.32),(sign*.30,-.015,1.10),'chest')
        specs[f'forearm.{side}']=((sign*.30,-.015,1.10),(sign*.36,-.025,.88),f'upper_arm.{side}')
        specs[f'hand.{side}']=((sign*.36,-.025,.88),(sign*.38,-.05,.75),f'forearm.{side}')
    for name,(head,tail,parent) in specs.items():
        b=data.edit_bones.new(name);b.head=head;b.tail=tail
        if kind=='colecionador':
            b.head.x*=1.35;b.tail.x*=1.35
            b.head.z*=.93;b.tail.z*=.93
    for name,(_,_,parent) in specs.items():
        if parent:data.edit_bones[name].parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for p in rig.pose.bones:p.rotation_mode='QUATERNION'
    return rig


def segment_distance(point,bone):
    start,end=bone.head_local,bone.tail_local;direction=end-start
    t=max(0,min(1,(point-start).dot(direction)/direction.length_squared))
    return (point-start-direction*t).length_squared


def bind_skin(obj,rig,kind):
    for bone in rig.data.bones:obj.vertex_groups.new(name=bone.name)
    feet={'L':[],'R':[]}
    for vertex in obj.data.vertices:
        x,y,z=vertex.co;side='L' if x>=0 else 'R';ax=abs(x)
        if kind=='mago' and x<(-.48 if z<.85 else -.39):
            candidates=['staff']
        elif z>(1.31 if kind=='colecionador' else 1.41) and (ax<.30 or z>1.60):
            candidates=['head']
            if y>.16 and kind=='aventureiro':candidates+=['ponytail']
        elif z<.16:
            candidates=[f'foot.{side}']
            feet[side].append(vertex.co.copy()-rig.data.bones[f'foot.{side}'].head_local)
        elif kind=='mago' and .16<z<.85:
            candidates=['hips']
        elif .55<z<.67:
            hip_weight=(z-.55)/.39
            obj.vertex_groups['hips'].add([vertex.index],hip_weight,'REPLACE')
            obj.vertex_groups[f'thigh.{side}'].add([vertex.index],1-hip_weight,'REPLACE')
            continue
        elif z<.67:
            candidates=[f'thigh.{side}',f'shin.{side}',f'foot.{side}']
        elif y>.12 and .85<z<1.38 and ax<.28:
            candidates=['chest']
        elif ax>(.235+max(0,1.15-z)*.18)*(1.35 if kind=='colecionador' else 1) and .68<z<1.40:
            candidates=[f'upper_arm.{side}',f'forearm.{side}',f'hand.{side}']
            if z>1.23:candidates+=['chest']
        elif z>1.28:
            candidates=['chest','neck','head']
        elif z>.94:
            candidates=['hips','chest']
        else:
            hip_weight=max(0,min(1,(z-.55)/.39))
            obj.vertex_groups['hips'].add([vertex.index],hip_weight,'REPLACE')
            obj.vertex_groups[f'thigh.{side}'].add([vertex.index],1-hip_weight,'REPLACE')
            continue
        distances=sorted((segment_distance(vertex.co,rig.data.bones[name]),name) for name in candidates)[:4]
        weights=[(name,1/(distance+.0003)**2) for distance,name in distances]
        total=sum(w for _,w in weights)
        for name,w in weights:obj.vertex_groups[name].add([vertex.index],w/total,'REPLACE')
    modifier=obj.modifiers.new('Skin','ARMATURE');modifier.object=rig;obj.parent=rig
    return feet


def set_bone(rig,name,head,tail,twist=0):
    bone=rig.data.bones[name];direction=(Vector(tail)-Vector(head)).normalized()
    rotation=(bone.tail_local-bone.head_local).normalized().rotation_difference(direction)
    matrix=rotation.to_matrix().to_4x4()@bone.matrix_local.to_3x3().to_4x4()
    if twist:matrix=Quaternion(direction,twist).to_matrix().to_4x4()@matrix
    matrix.translation=Vector(head);rig.pose.bones[name].matrix=matrix
    bpy.context.view_layer.update()


def animate(rig,kind,feet):
    rig.animation_data_create()
    for clip,frames,step in [('Idle',60,2),('Walk',30,1)]:
        rig.animation_data.action=None
        for frame in range(0,frames+1,step):
            phase=math.tau*frame/frames;moving=clip=='Walk'
            bob=-.065+.006*(1-math.cos(phase*2)) if moving else -.008+.003*math.sin(phase)
            sway=.006*math.sin(phase) if moving else .001*math.sin(phase)
            for name in ['hips','chest','neck','head']:
                b=rig.data.bones[name];offset=Vector((sway if name=='hips' else -sway,-.008 if moving and name!='hips' else 0,bob))
                set_bone(rig,name,b.head_local+offset,b.tail_local+offset, (.035 if name=='hips' else -.035 if name=='chest' else .008)*math.sin(phase) if moving else 0)
            for side,sign,shift in [('L',1,0),('R',-1,.5)]:
                u=(frame/frames+shift)%1;stride=.48 if kind=='mago' else .60
                if moving and u<.60:
                    yy=-stride/2+stride*u/.60;lift=0
                    roll=.16*max(0,(u-.43)/.17)**2-(.07*math.sin(math.pi*u/.12) if u<.12 else 0)
                elif moving:
                    t=(u-.6)/.4;yy=stride/2-stride*t*t*(3-2*t)
                    lift=.095*math.sin(math.pi*t)**1.3;roll=.16*(1-t)-.24*math.sin(math.pi*t)
                else:yy=0;lift=0;roll=0
                rest=rig.data.bones[f'foot.{side}'];rotation=Matrix.Rotation(roll,3,'X')
                ankle=Vector((rest.head_local.x,rest.head_local.y+yy,.003-min((rotation@v).z for v in feet[side])+lift))
                thigh=rig.data.bones[f'thigh.{side}'];shin=rig.data.bones[f'shin.{side}']
                hip=thigh.head_local+Vector((sway,0,bob));delta=ankle-hip;distance=min(delta.length,thigh.length+shin.length-.0001);direction=delta.normalized()
                along=(thigh.length**2-shin.length**2+distance**2)/(2*distance)
                height=math.sqrt(max(.000001,thigh.length**2-along**2));perp=Vector((0,-direction.z,direction.y))
                if perp.y>0:perp=-perp
                knee=hip+direction*along+perp*height
                set_bone(rig,f'thigh.{side}',hip,knee);set_bone(rig,f'shin.{side}',knee,ankle)
                set_bone(rig,f'foot.{side}',ankle,ankle+rotation@(rest.tail_local-rest.head_local))
                angle=.30*math.sin(phase+shift*math.tau) if moving else .008*math.sin(phase)
                if kind=='mago' and side=='R':angle*=.15
                upper=rig.data.bones[f'upper_arm.{side}'];lower=rig.data.bones[f'forearm.{side}'];hand=rig.data.bones[f'hand.{side}']
                shoulder=upper.head_local+Vector((-sway,0,bob))
                swing=Matrix.Rotation(angle,3,'X')
                elbow=shoulder+swing@(upper.tail_local-upper.head_local)
                wrist=elbow+Matrix.Rotation(angle+.07 if moving else angle,3,'X')@(lower.tail_local-lower.head_local)
                set_bone(rig,f'upper_arm.{side}',shoulder,elbow);set_bone(rig,f'forearm.{side}',elbow,wrist)
                set_bone(rig,f'hand.{side}',wrist,wrist+swing@(hand.tail_local-hand.head_local))
                if side=='R':set_bone(rig,'staff',wrist,wrist+Vector((0,0,.29)))
            b=rig.data.bones['ponytail'];offset=Vector((-sway,0,bob))
            set_bone(rig,'ponytail',b.head_local+offset,b.tail_local+offset+Vector((.009*math.sin(phase+.8),.012*math.sin(phase-.5),0)))
            for p in rig.pose.bones:
                for channel in ['location','rotation_quaternion','scale']:p.keyframe_insert(channel,frame=frame,group=p.name)
        action=rig.animation_data.action;action.name=clip
        for fc in getattr(action,'fcurves',[]):
            for key in fc.keyframe_points:key.interpolation='LINEAR'
        track=rig.animation_data.nla_tracks.new();track.name=clip;track.strips.new(clip,0,action);rig.animation_data.action=None
    for track in rig.animation_data.nla_tracks:track.mute=True
    bpy.context.scene.frame_set(0)
    for p in rig.pose.bones:p.matrix_basis=Matrix.Identity(4)
