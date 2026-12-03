"""Retain the image-generated silhouette, reduce density, map albedo and skin it."""
import argparse
import json
import sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from character_rig import create_rig,bind_skin,animate

ROOT=Path(__file__).resolve().parents[1]


def linear(color):
    rgb=[int(color[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)+(1,)


def bake_material(obj,kind,low,high):
    """Bake a smooth front/back/side blend into a normal UV atlas.

    Reference detail is retained on frontal surfaces; grazing faces receive a
    coherent material colour instead of alternating between unrelated pixels.
    """
    mesh=obj.data
    mesh.uv_layers.new(name='FrontProjection');mesh.uv_layers.new(name='BackProjection');mesh.uv_layers.new(name='Painted')
    front=mesh.uv_layers['FrontProjection'];back=mesh.uv_layers['BackProjection']
    for polygon in mesh.polygons:
        for loop in polygon.loop_indices:
            v=mesh.vertices[mesh.loops[loop].vertex_index].co
            u=max(.0005,min(.9995,(v.x-low.x)/(high.x-low.x)));vv=max(.0005,min(.9995,(v.z-low.z)/(high.z-low.z)))
            front.data[loop].uv=(u*.5,vv);back.data[loop].uv=(.5+(1-u)*.5,vv)
    colors=mesh.color_attributes.new(name='SideMaterial',type='FLOAT_COLOR',domain='POINT')
    def region(v):
        x,y,z=v
        if kind=='mago' and z<.85:return 'body'
        arm_edge=(.235+max(0,1.15-z)*.18)*(1.35 if kind=='colecionador' else 1)
        return 'head' if z>1.40 else ('armL' if x>0 else 'armR') if abs(x)>arm_edge and z>.68 else ('legL' if x>0 else 'legR') if z<.67 else 'body'
    depths={}
    for vertex in mesh.vertices:
        key=(region(vertex.co),int(vertex.co.z/.06))
        depths.setdefault(key,[]).append(vertex.co.y)
    palette=json.loads((ROOT/f'tmp/characters-v3/{kind}-side-palette.json').read_text())
    strength=mesh.color_attributes.new(name='ProjectionStrength',type='FLOAT_COLOR',domain='POINT')
    colors=mesh.color_attributes['SideMaterial']
    for vertex in mesh.vertices:
        x,y,z=vertex.co;part=region(vertex.co)
        row=min(len(palette)-1,max(0,int((1-(z-low.z)/(high.z-low.z))*len(palette))))
        column=0 if (part.startswith('arm') or part.startswith('leg')) and x<0 else 2 if part.startswith('arm') or part.startswith('leg') else 1
        neighbors=palette[max(0,row-10):min(len(palette),row+11)]
        rgb=[round(sum(sample[column][channel] for sample in neighbors)/len(neighbors)) for channel in range(3)]
        colors.data[vertex.index].color=linear('#'+''.join(f'{c:02x}' for c in rgb))
        # Surface orientation gives a continuous blend around limbs, independent
        # of their depth in the reference A-pose.
        values=depths[(part,int(z/.06))]
        back=y>(min(values)+max(values))/2
        t=max(0,1-abs(vertex.normal.x))**2
        if part=='head':t=1-abs(vertex.normal.x)**4
        strength.data[vertex.index].color=(t,1 if back else 0,0,1)
    target=mesh.uv_layers['Painted'];mesh.uv_layers.active=target;target.active_render=True
    bpy.context.view_layer.objects.active=obj;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.006);bpy.ops.object.mode_set(mode='OBJECT')
    material=bpy.data.materials.new('Reconstructed_Albedo');material.use_nodes=True
    nodes=material.node_tree.nodes;links=material.node_tree.links;nodes.clear()
    atlas=bpy.data.images.load(str(ROOT/f'tmp/characters-v3/{kind}-albedo.png'))
    images=[]
    for name in ['FrontProjection','BackProjection']:
        uv=nodes.new('ShaderNodeUVMap');uv.uv_map=name
        tex=nodes.new('ShaderNodeTexImage');tex.image=atlas;tex.interpolation='Linear';tex.extension='EXTEND';links.new(uv.outputs['UV'],tex.inputs['Vector']);images.append(tex)
    radial=nodes.new('ShaderNodeVertexColor');radial.layer_name='ProjectionStrength'
    xyz=nodes.new('ShaderNodeSeparateXYZ');links.new(radial.outputs['Color'],xyz.inputs[0])
    choose=nodes.new('ShaderNodeMath');choose.operation='GREATER_THAN';choose.inputs[1].default_value=.5;links.new(xyz.outputs['Y'],choose.inputs[0])
    detail=nodes.new('ShaderNodeMixRGB');links.new(choose.outputs[0],detail.inputs[0]);links.new(images[0].outputs['Color'],detail.inputs[1]);links.new(images[1].outputs['Color'],detail.inputs[2])
    confidence=nodes.new('ShaderNodeMixRGB');links.new(choose.outputs[0],confidence.inputs[0]);links.new(images[0].outputs['Alpha'],confidence.inputs[1]);links.new(images[1].outputs['Alpha'],confidence.inputs[2])
    fade=nodes.new('ShaderNodeMath');fade.operation='MULTIPLY';links.new(xyz.outputs['X'],fade.inputs[0]);links.new(confidence.outputs[0],fade.inputs[1])
    base=nodes.new('ShaderNodeVertexColor');base.layer_name='SideMaterial'
    result=nodes.new('ShaderNodeMixRGB');links.new(fade.outputs[0],result.inputs[0]);links.new(base.outputs['Color'],result.inputs[1]);links.new(detail.outputs[0],result.inputs[2])
    emission=nodes.new('ShaderNodeEmission');links.new(result.outputs[0],emission.inputs['Color'])
    output=nodes.new('ShaderNodeOutputMaterial');links.new(emission.outputs[0],output.inputs['Surface'])
    painted=bpy.data.images.new(f'{kind}_Albedo',width=2048,height=2048,alpha=False)
    destination=nodes.new('ShaderNodeTexImage');destination.image=painted;nodes.active=destination
    mesh.materials.clear();mesh.materials.append(material)
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=1
    bpy.ops.object.bake(type='EMIT',margin=8,use_clear=True)
    painted.filepath_raw=str(ROOT/f'tmp/characters-v3/{kind}-baked.jpg');painted.file_format='JPEG';painted.save()
    nodes.clear();bsdf=nodes.new('ShaderNodeBsdfPrincipled');bsdf.inputs['Roughness'].default_value=.9
    tex=nodes.new('ShaderNodeTexImage');tex.image=painted;tex.interpolation='Linear'
    output=nodes.new('ShaderNodeOutputMaterial');links.new(tex.outputs['Color'],bsdf.inputs['Base Color']);links.new(bsdf.outputs[0],output.inputs['Surface'])
    mesh.uv_layers.remove(mesh.uv_layers['FrontProjection']);mesh.uv_layers.remove(mesh.uv_layers['BackProjection']);mesh.uv_layers.active=mesh.uv_layers['Painted']
    while len(mesh.color_attributes):mesh.color_attributes.remove(mesh.color_attributes[0])


def main():
    parser=argparse.ArgumentParser();parser.add_argument('id');parser.add_argument('--faces',type=int,default=16000);args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    raw=ROOT/f'tmp/characters-v3/{args.id}-shape.glb'
    bpy.ops.import_scene.gltf(filepath=str(raw))
    meshes=[obj for obj in bpy.context.scene.objects if obj.type=='MESH'];obj=max(meshes,key=lambda o:len(o.data.polygons))
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    mesh=obj.data
    low=Vector([min(v.co[i] for v in mesh.vertices) for i in range(3)]);high=Vector([max(v.co[i] for v in mesh.vertices) for i in range(3)])
    height={'aventureiro':1.74,'mago':2.12,'nobre':1.98,'colecionador':1.84}[args.id]
    scale=height/(high.z-low.z);center=(low+high)*.5
    for v in mesh.vertices:v.co=Vector(((v.co.x-center.x)*scale,(v.co.y-center.y)*scale,(v.co.z-low.z)*scale))
    reduce=obj.modifiers.new('Preserve silhouette','DECIMATE');reduce.ratio=min(1,args.faces/len(mesh.polygons));reduce.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=reduce.name)
    mesh=obj.data
    for p in mesh.polygons:p.use_smooth=True
    low=Vector([min(v.co[i] for v in mesh.vertices) for i in range(3)]);high=Vector([max(v.co[i] for v in mesh.vertices) for i in range(3)])
    mesh.update()
    bake_material(obj,args.id,low,high)
    rig=create_rig(args.id);feet=bind_skin(obj,rig,args.id);animate(rig,args.id,feet)
    obj.name='LOD_near'
    far=obj.copy();far.data=obj.data.copy();far.name='LOD_far';bpy.context.collection.objects.link(far)
    bpy.context.view_layer.objects.active=far
    lod=far.modifiers.new('Distant silhouette','DECIMATE');lod.ratio=.28;lod.use_collapse_triangulate=True
    # Collapse before deformation, retaining skin weights and the shared rig.
    bpy.ops.object.modifier_move_up(modifier=lod.name)
    bpy.ops.object.modifier_apply(modifier=lod.name)
    bpy.context.scene.render.fps=30;bpy.context.scene.frame_start=0;bpy.context.scene.frame_end=60
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);far.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
    out=ROOT/'public/models/characters-v3';out.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out/f'npc_{args.id}.glb'),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_optimize_animation_size=True)
    mesh.calc_loop_triangles()
    print('RECONSTRUCTED',json.dumps({'id':args.id,'triangles':len(mesh.loop_triangles),'bones':len(rig.data.bones),'bytes':(out/f'npc_{args.id}.glb').stat().st_size}),flush=True)


if __name__=='__main__':main()
