import { AnimationMixer, Group, LoopRepeat, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const CHARACTER_IDS = ['mago', 'nobre', 'aventureiro', 'colecionador'] as const;
export type CharacterId = typeof CHARACTER_IDS[number];
const WALK_SPEED = 1; // 0.60 m stance travel / 0.60 s (Blender clip at 30 fps).

export interface CharacterActor {
  root: Group;
  update(delta: number, walking: boolean, speed: number): void;
  sample(clip: 'Idle' | 'Walk', time: number): void;
  setDistance(distance: number): void;
  dispose(): void;
}

export async function loadCharacter(id: CharacterId): Promise<GLTF> {
  return new GLTFLoader().loadAsync(`/models/characters-v3/npc_${id}.glb`);
}

export function createCharacter(asset: GLTF, id: CharacterId): CharacterActor {
  const root = clone(asset.scene) as Group;
  const near: Mesh[] = [], far: Mesh[] = [];
  root.name = `personagem-${id}`;
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node.name.startsWith('LOD_far')) { far.push(node); node.visible = false; }
    else if (node.name.startsWith('LOD_near')) near.push(node);
    // Geometry is shared, but each actor owns its materials and its skeleton.
    const source = Array.isArray(node.material) ? node.material : [node.material];
    const materials = source.map(material => {
      const copy = material.clone() as MeshStandardMaterial;
      copy.roughness = 0.86;
      copy.metalness = 0;
      copy.flatShading = false;
      return copy;
    });
    node.material = materials.length === 1 ? materials[0]! : materials;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = false; // Animated extremities move outside the rest-pose sphere.
  });
  const mixer = new AnimationMixer(root);
  const idleClip = asset.animations.find(clip => clip.name === 'Idle');
  const walkClip = asset.animations.find(clip => clip.name === 'Walk');
  if (!idleClip || !walkClip) throw new Error(`Personagem sem Idle/Walk: ${id}`);
  const idle = mixer.clipAction(idleClip).setLoop(LoopRepeat, Infinity).play();
  const walk = mixer.clipAction(walkClip).setLoop(LoopRepeat, Infinity).play();
  walk.setEffectiveWeight(0);
  let weight = 0;
  return {
    root,
    setDistance(distance): void {
      near.forEach(mesh => { mesh.visible = distance < 10; });
      far.forEach(mesh => { mesh.visible = distance >= 10; });
    },
    update(delta, walking, speed): void {
      const target = walking && speed > 0.035 ? Math.min(1, speed / 0.3) : 0;
      weight += (target - weight) * (1 - Math.exp(-delta * 10));
      idle.setEffectiveWeight(1 - weight);
      walk.setEffectiveWeight(weight);
      const referenceSpeed = id === 'mago' ? WALK_SPEED * 0.8 : WALK_SPEED;
      walk.setEffectiveTimeScale(Math.max(0.1, Math.min(2.5, speed / referenceSpeed)));
      mixer.update(delta);
    },
    sample(clip, time): void {
      weight = clip === 'Walk' ? 1 : 0;
      idle.setEffectiveWeight(1 - weight); walk.setEffectiveWeight(weight);
      idle.time = time % idleClip.duration; walk.time = time % walkClip.duration;
      mixer.update(0);
      root.updateMatrixWorld(true);
    },
    dispose(): void {
      mixer.stopAllAction(); mixer.uncacheRoot(root);
      root.traverse(node => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach(material => material.dispose());
        if ('skeleton' in node) (node as Mesh & { skeleton: { dispose(): void } }).skeleton.dispose();
      });
    },
  };
}

export function disposeCharacterAsset(asset: GLTF): void {
  const geometries = new Set<Mesh['geometry']>();
  const textures = new Set<MeshStandardMaterial['map']>();
  asset.scene.traverse((node: Object3D) => {
    if (!(node instanceof Mesh)) return;
    geometries.add(node.geometry);
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach(material => { textures.add((material as MeshStandardMaterial).map); material.dispose(); });
  });
  geometries.forEach(geometry => geometry.dispose());
  textures.forEach(texture => texture?.dispose());
}
