"""Rig the approved v4 geometry; bake characterful, grounded v5 clips at 30 fps."""
import importlib.util
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('static',HERE/'build-static-characters.py')
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
OUT=s.PROJECT/'public/models/characters-v5'
SOURCE=s.PROJECT/'art/models/characters-v5'
# Cycle duration, stance travel (normalized metres), arm swing, torso lean, sway.
STYLE={
 'mago':(1.40,.27,.18,.035,.012),
 'nobre':(1.08,.38,.24,.018,.016),
 'aventureira':(.94,.39,.30,.065,.018),
 'colecionador':(1.24,.29,.24,.075,.026),
 'elfo':(1.18,.40,.19,.025,.010),
 'goblin':(.76,.36,.35,.09,.025),
 'orc':(1.30,.40,.23,.035,.032),
}

def morph(kind,p):
 x,y,z=p;profile=s.SILHOUETTES[kind]
 return Vector((x*s.interpolate(profile['x'],z),y*s.interpolate(profile.get('y',[(0,1)]),z),s.interpolate(profile['z'],z) if z<=1.8 else z))*s.FACTOR

def make_rig(kind):
 short=kind in ['goblin','colecionador'];orc=kind=='orc'
 hip=.71 if short else .77 if orc else .85
 spread=.16 if orc else .14 if short else .12
 shoulder=1.36 if orc else 1.28 if kind=='goblin' else 1.39
 width=.33 if orc else .28 if kind=='colecionador' else .24
 elbow=1.03 if orc else 1.02 if kind=='goblin' else 1.12
 wrist=.77 if orc or kind=='goblin' else .90
 specs={'hips':((0,0,hip),(0,0,1.02),None),
 'chest':((0,0,1.02),(0,0,1.36),'hips'),
 'head':((0,0,s.head_profile(kind)[0]-.015),(0,0,1.80),'chest'),
 'cape':((0,.20,1.40),(0,.30,.5),'chest'),
 'ponytail':((.04,.20,1.81),(0,.35,1.53),'head'),
 'prop.staff':((-.53,0,.88),(-.53,0,1.40),'hips')}
 for side,sign in [('L',-1),('R',1)]:
  specs[f'thigh.{side}']=((sign*spread,0,hip),(sign*spread,-.012,.46),'hips')
  specs[f'shin.{side}']=((sign*spread,-.012,.46),(sign*spread,.015,.12),f'thigh.{side}')
  specs[f'foot.{side}']=((sign*spread,.015,.12),(sign*spread,-.16,.06),f'shin.{side}')
  specs[f'upper_arm.{side}']=((sign*width,0,shoulder),(sign*(width+.105),0,elbow),'chest')
  specs[f'forearm.{side}']=((sign*(width+.105),0,elbow),(sign*(width+.19),0,wrist),f'upper_arm.{side}')
  specs[f'hand.{side}']=((sign*(width+.19),0,wrist),(sign*(width+.20),0,wrist-.12),f'forearm.{side}')
  specs[f'coat.{side}']=((sign*.12,0,.95),(sign*.18,.01,.30),'hips')
 data=bpy.data.armatures.new('Skeleton');rig=bpy.data.objects.new(kind+'.rig',data)
 bpy.context.collection.objects.link(rig);rig.select_set(True);bpy.context.view_layer.objects.active=rig
 bpy.ops.object.mode_set(mode='EDIT')
 for name,(a,b,parent) in specs.items():
  bone=data.edit_bones.new(name);bone.head=morph(kind,a);bone.tail=morph(kind,b)
 for name,(_,_,parent) in specs.items():
  if parent:data.edit_bones[name].parent=data.edit_bones[parent]
 bpy.ops.object.mode_set(mode='OBJECT')
 for bone in rig.pose.bones:bone.rotation_mode='QUATERNION'
 return rig

def smooth(a,b,z):
 t=max(0,min(1,(z-a)/(b-a)));return t*t*(3-2*t)

def bind(body,rig,kind):
 part_names={g.index:g.name for g in body.vertex_groups}
 source={v.index:part_names[v.groups[0].group] for v in body.data.vertices}
 body.vertex_groups.clear()
 for bone in rig.data.bones:body.vertex_groups.new(name=bone.name)
 feet={'L':[],'R':[]}
 def assign(v,weights):
  total=sum(weights.values())
  for name,w in weights.items():
   if w>1e-7:body.vertex_groups[name].add([v.index],w/total,'REPLACE')
 for v in body.data.vertices:
  x,y,z=v.co/s.FACTOR;part=source[v.index];side='L' if x<0 else 'R'
  # Every face, ear, hat and hair cap shares exactly the same rigid head bone.
  if part.startswith(('head.','eye','brow','nose','mouth','smile','ear','moustache','glasses','hair.','beard','hat.','beret','feather','topHat')):
   assign(v,{'ponytail':1} if part.startswith('hair.ponytail') else {'head':1})
  elif part.startswith('neck'):
   w=smooth(morph(kind,(0,0,s.head_profile(kind)[0]-.12)).z/s.FACTOR,morph(kind,(0,0,s.head_profile(kind)[0])).z/s.FACTOR,z)
   assign(v,{'head':w,'chest':1-w})
  elif part.startswith(('arm.','sleeve.','hand.')):
   if part.startswith('hand.'):weights={f'hand.{side}':1}
   else:
    wrist=rig.data.bones[f'hand.{side}'].head_local.z/s.FACTOR
    elbow=rig.data.bones[f'forearm.{side}'].head_local.z/s.FACTOR
    shoulder=rig.data.bones[f'upper_arm.{side}'].head_local.z/s.FACTOR
    lower=1-smooth(elbow-.05,elbow+.05,z)
    hand=1-smooth(wrist-.01,wrist+.045,z)
    chest=smooth(shoulder-.055,shoulder+.01,z)*.45
    weights={f'hand.{side}':hand,f'forearm.{side}':lower*(1-hand),f'upper_arm.{side}':(1-lower)*(1-hand)*(1-chest),'chest':(1-lower)*chest}
   assign(v,weights)
  elif part.startswith(('leg.','boot.')):
   ankle=rig.data.bones[f'foot.{side}'].head_local.z/s.FACTOR
   knee=rig.data.bones[f'shin.{side}'].head_local.z/s.FACTOR
   foot=1-smooth(ankle,ankle+.075,z)
   thigh=smooth(knee-.06,knee+.06,z)
   assign(v,{f'foot.{side}':foot,f'shin.{side}':(1-foot)*(1-thigh),f'thigh.{side}':(1-foot)*thigh})
   if z<.07:feet[side].append(v.co.copy()-rig.data.bones[f'foot.{side}'].head_local)
  elif part.startswith('cape.'):
   w=(1-smooth(.8,1.40,z))*.55
   assign(v,{'cape':w,'chest':1-w})
  elif part.startswith(('backpack.','scroll.','shield.','hood.','chest.','shirt.collar','tie','coat.lapel','vest.button')):
   assign(v,{'chest':1})
  elif part.startswith(('waist.','belt.','pouch.','sword.','sash.belt')):
   assign(v,{'hips':1})
  else:
   chest=smooth(.93,1.30,z)
   coat=(1-smooth(.40,.94,z))*.35 if kind in ['mago','colecionador','nobre','elfo','aventureira'] else 0
   assign(v,{'chest':chest,'hips':(1-chest)*(1-coat),f'coat.{side}':(1-chest)*coat})
 modifier=body.modifiers.new('Skin','ARMATURE');modifier.object=rig;body.parent=rig
 assert all(feet.values()),f'{kind}: missing foot contact vertices'
 return feet

def pose(rig,name,head,direction,twist=0):
 bone=rig.data.bones[name]
 direction=Vector(direction).normalized()
 rotation=(bone.tail_local-bone.head_local).normalized().rotation_difference(direction)
 matrix=rotation.to_matrix().to_4x4()@bone.matrix_local.to_3x3().to_4x4()
 if twist:matrix=Quaternion(direction,twist).to_matrix().to_4x4()@matrix
 matrix.translation=Vector(head);rig.pose.bones[name].matrix=matrix
 bpy.context.view_layer.update()

def ik(a,b,length1,length2,pole):
 delta=b-a;distance=min(delta.length,length1+length2-.00001)
 direction=delta.normalized();along=(length1**2-length2**2+distance**2)/(2*distance)
 height=math.sqrt(max(0,length1**2-along**2))
 perpendicular=Vector(pole)-direction*Vector(pole).dot(direction)
 return a+direction*along+perpendicular.normalized()*height

def pose_rotation(rig,name,head,rotation):
 """Preserve an authored rotation frame rather than deriving roll from direction."""
 matrix=rotation.to_4x4()@rig.data.bones[name].matrix_local.to_3x3().to_4x4()
 matrix.translation=Vector(head);rig.pose.bones[name].matrix=matrix
 bpy.context.view_layer.update()

def bake(rig,kind,feet):
 period,stride,arm,lean,sway=STYLE[kind];F=s.FACTOR
 rig.animation_data_create();scene=bpy.context.scene;scene.render.fps=30
 rest=rig.data.bones
 for clip,duration in [('Idle',4.0),('Walk',period),('Greet',3.0)]:
  frames=round(duration*30);duration=frames/30
  action=bpy.data.actions.new(clip);rig.animation_data.action=action
  previous_rotations={}
  for frame in range(frames+1):
   t=frame/frames;p=math.tau*t;walking=clip=='Walk';greet=math.sin(math.pi*t)**2 if clip=='Greet' else 0
   for bone in rig.pose.bones:bone.matrix_basis=Matrix.Identity(4)
   bob=(-.035+.012*(1-math.cos(2*p))) if walking else -.028+.003*math.sin(p)
   lateral=-sway*math.sin(p) if walking else .004*math.sin(p)
   yaw=.045*math.sin(p) if walking else .018*math.sin(p)
   hipOffset=Vector((lateral,0,bob))*F
   pose(rig,'hips',rest['hips'].head_local+hipOffset,(-.018*math.sin(p) if walking else .006*math.sin(p),0,1),yaw)
   # Chest counter-rotation and a small forward lean; head stabilizes the gaze.
   ch=rig.pose.bones['hips'].matrix@rest['hips'].matrix_local.inverted()@rest['chest'].head_local
   pose(rig,'chest',ch,(-lateral*.6,-lean if walking else -.008,1),-yaw*.8)
   hd=rig.pose.bones['chest'].matrix@rest['chest'].matrix_local.inverted()@rest['head'].head_local
   nod=.025*math.sin(2*p-.5) if walking else .022*math.sin(p-.4)+greet*.08
   pose(rig,'head',hd,(.012*math.sin(p-.3),nod,1),.012*math.sin(p+.6))
   for side,shift in [('L',0),('R',.5)]:
    u=(t+shift)%1;foot=rest[f'foot.{side}'];roll=0;yy=0;lift=0
    if walking:
     if u<.60:
      yy=-stride/2+stride*u/.60
      roll=.20*smooth(.43,.60,u)-.09*(1-smooth(0,.12,u))
     else:
      swing=(u-.60)/.40
      yy=stride/2-stride*(3*swing**2-2*swing**3)+stride*(.4/.6)*(2*swing**3-3*swing**2+swing)
      lift=(.065 if kind=='mago' else .10)*math.sin(math.pi*swing)**1.3
      roll=.20*(1-swing)-.09*swing-.17*math.sin(math.pi*swing)
    rotation=Matrix.Rotation(roll,3,'X')
    ground=.002*F-min((rotation@v).z for v in feet[side])
    ankle=Vector((foot.head_local.x,foot.head_local.y+yy*F,ground+lift*F))
    thigh=rest[f'thigh.{side}'];shin=rest[f'shin.{side}']
    hip=rig.pose.bones['hips'].matrix@rest['hips'].matrix_local.inverted()@thigh.head_local
    knee=ik(hip,ankle,thigh.length,shin.length,(0,-1,0))
    pose(rig,f'thigh.{side}',hip,knee-hip);pose(rig,f'shin.{side}',knee,ankle-knee)
    pose(rig,f'foot.{side}',ankle,rotation@(foot.tail_local-foot.head_local))
    upper=rest[f'upper_arm.{side}'];lower=rest[f'forearm.{side}'];hand=rest[f'hand.{side}']
    shoulder=rig.pose.bones['chest'].matrix@rest['chest'].matrix_local.inverted()@upper.head_local
    swing=arm*math.cos(p+shift*math.tau) if walking else .025*math.sin(p+.6+shift)
    bend=.14+(.08*(1+math.sin(p+shift*math.tau)) if walking else .03*math.sin(p))
    upperRotation=Matrix.Rotation(swing,3,'X')
    elbow=shoulder+upperRotation@(upper.tail_local-upper.head_local)
    wrist=elbow+Matrix.Rotation(swing-bend,3,'X')@(lower.tail_local-lower.head_local)
    if clip=='Greet' and side=='R':
     # A bounded FK arc avoids the antiparallel direction/IK roll singularities
     # that made the elbow and wrist spin while the hand crossed shoulder height.
     raised=smooth(.08,.30,t)*(1-smooth(.72,.94,t))
     waving=smooth(.30,.38,t)*(1-smooth(.64,.72,t))
     wave=.16*math.sin(math.tau*2*(t-.38)/.26)*waving
     chest_rotation=(rig.pose.bones['chest'].matrix@rest['chest'].matrix_local.inverted()).to_3x3()
     upper_rotation=chest_rotation@Matrix.Rotation(-math.radians(65)*raised,3,'Y')@upperRotation
     lower_rotation=chest_rotation@Matrix.Rotation(-math.radians(155)*raised,3,'Y')@Matrix.Rotation(swing-bend,3,'X')
     hand_rotation=chest_rotation@Matrix.Rotation(-math.radians(155)*raised+wave,3,'Y')@upperRotation
     elbow=shoulder+upper_rotation@(upper.tail_local-upper.head_local)
     wrist=elbow+lower_rotation@(lower.tail_local-lower.head_local)
     pose_rotation(rig,f'upper_arm.{side}',shoulder,upper_rotation)
     pose_rotation(rig,f'forearm.{side}',elbow,lower_rotation)
     pose_rotation(rig,f'hand.{side}',wrist,hand_rotation)
     continue
    if kind=='mago' and side=='L':
     grip=Vector((-.53*F,-.015*F,(.88+(lift*.45 if walking else .004*math.sin(p)))*F))
     wrist=grip+Vector((0,0,.10*F))
     elbow=ik(shoulder,wrist,upper.length,lower.length,(0,-1,0))
     pose(rig,'prop.staff',grip,(.008*math.sin(p),0,1))
    pose(rig,f'upper_arm.{side}',shoulder,elbow-shoulder)
    pose(rig,f'forearm.{side}',elbow,wrist-elbow)
    handDirection=upperRotation@(hand.tail_local-hand.head_local)
    if kind=='mago' and side=='L':handDirection=Vector((0,0,-1))
    pose(rig,f'hand.{side}',wrist,handDirection)
   # Delayed follow-through; rigid props stay on chest/hips, cloth alone flexes.
   for name in ['cape','ponytail','coat.L','coat.R']:
    bone=rig.pose.bones[name]
    amount=(.055 if name=='ponytail' else .025) if walking else .008
    bone.rotation_quaternion=Quaternion((1,0,0),amount*math.sin((p*2 if name=='cape' else p)-.8))
   if kind!='mago':rig.pose.bones['prop.staff'].matrix_basis=Matrix.Identity(4)
   for bone in rig.pose.bones:
    if clip=='Greet':
     q=bone.rotation_quaternion.copy()
     if bone.name in previous_rotations and q.dot(previous_rotations[bone.name])<0:
      q.negate();bone.rotation_quaternion=q
     previous_rotations[bone.name]=q
    for channel in ['location','rotation_quaternion']:bone.keyframe_insert(channel,frame=frame,group=bone.name)
  track=rig.animation_data.nla_tracks.new();track.name=clip
  track.strips.new(clip,0,action);track.mute=True;rig.animation_data.action=None
 for bone in rig.pose.bones:bone.matrix_basis=Matrix.Identity(4)
 scene.frame_set(0)

def build(kind):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for action in list(bpy.data.actions):bpy.data.actions.remove(action)
 s.FACTOR=s.HEIGHTS[kind]/1.8;s.PARTS=[];s.MATERIALS={}
 s.ROOT=bpy.data.objects.new(kind+'.source',None);bpy.context.collection.objects.link(s.ROOT)
 s.legs(kind);width,depth=s.head(kind);s.hair(kind,width,depth);s.clothes(kind);s.arms(kind);s.refine_silhouette(kind)
 s.audit_hair_coverage(kind)
 if kind=='orc':
  for obj in s.PARTS:
   if obj.name.startswith('boot.cuff'):
    center=sum(v.co.x for v in obj.data.vertices)/len(obj.data.vertices)
    for vertex in obj.data.vertices:vertex.co.x=center+(vertex.co.x-center)*.70
 if kind=='mago':
  # Hidden trousers need not render through the closed, ankle-length robe.
  for obj in list(s.PARTS):
   if obj.name.startswith(('leg.','arm.','sleeve.cuff')):
    s.PARTS.remove(obj);bpy.data.objects.remove(obj,do_unlink=True)
   elif obj.name.startswith('beard.moustache'):
    for vertex in obj.data.vertices:
     if vertex.co.y>-.22*s.FACTOR:vertex.co.y=-.13*s.FACTOR
 prop=s.staff() if kind=='mago' else None
 bpy.context.view_layer.update()
 rig=make_rig(kind)
 white=s.material('vertexColors');white.use_nodes=True
 bsdf=white.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(1,1,1,1)
 color=white.node_tree.nodes.new('ShaderNodeVertexColor');color.layer_name='Color'
 white.node_tree.links.new(color.outputs['Color'],bsdf.inputs['Base Color'])
 body=s.export_group([o for o in s.PARTS if o.parent==s.ROOT],kind+'.body',rig)
 feet=bind(body,rig,kind);exported=[rig,body]
 if prop:
  staff=s.export_group([o for o in s.PARTS if o.parent==prop],'staff',rig)
  for vertex in staff.data.vertices:vertex.co.x+=.08*s.FACTOR
  staff.vertex_groups.clear();staff.vertex_groups.new(name='prop.staff').add(list(range(len(staff.data.vertices))),1,'REPLACE')
  mod=staff.modifiers.new('Rigid staff','ARMATURE');mod.object=rig
  exported.append(staff)
 # Only the authored, weighted copies remain in the editable rig file.
 for obj in [*s.PARTS,s.ROOT]+([prop] if prop else []):bpy.data.objects.remove(obj,do_unlink=True)
 rig['bodyHeightMeters']=s.HEIGHTS[kind];rig['walkSpeed']=STYLE[kind][1]*s.FACTOR/(round(STYLE[kind][0]*30)/30*.60)
 rig['sourceConcept']=f'art/concept/characters-v4/{kind}.png'
 bake(rig,kind,feet)
 bpy.context.view_layer.update()
 bpy.ops.object.select_all(action='DESELECT')
 for obj in exported:obj.select_set(True)
 bpy.context.view_layer.objects.active=rig
 path=OUT/f'{kind}.glb'
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_animations=True,export_skins=True,export_extras=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_frame_range=False)
 bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/f'{kind}.blend'),compress=True)
 return {'id':kind,'file':path.name,'bodyHeight':s.HEIGHTS[kind],'walkSpeed':rig['walkSpeed'],'bytes':path.stat().st_size,'clips':['Idle','Walk','Greet']}

if __name__=='__main__':
 OUT.mkdir(parents=True,exist_ok=True);SOURCE.mkdir(parents=True,exist_ok=True)
 only=sys.argv[sys.argv.index('--only')+1] if '--only' in sys.argv else None
 rows=[build(kind) for kind in s.HEIGHTS if not only or kind==only]
 if not only:(OUT/'manifest.json').write_text(json.dumps({'units':'meters','source':'characters-v4','characters':rows},indent=2)+'\n')
 print('ANIMATED_CHARACTERS',json.dumps(rows),flush=True)
