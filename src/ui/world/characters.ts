import { AnimationMixer, Group, LoopRepeat, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const CHARACTER_IDS = ['mago', 'nobre', 'aventureiro', 'colecionador'] as const;
export type CharacterId = typeof CHARACTER_IDS[number];
export const MODEL_IDS = ['mago', 'nobre', 'aventureira', 'colecionador', 'elfo', 'goblin', 'orc'] as const;
export type ModelId = typeof MODEL_IDS[number];

export interface CharacterActor {
  root: Group;
  update(delta: number, walking: boolean, speed: number): void;
  sample(clip: 'Idle' | 'Walk' | 'Greet', time: number): void;
  setDistance(distance: number): void;
  dispose(): void;
}

export async function loadCharacter(id: CharacterId | ModelId): Promise<GLTF> {
  return new GLTFLoader().loadAsync(`/models/characters-v5/${id === 'aventureiro' ? 'aventureira' : id}.glb`);
}

export function createCharacter(asset: GLTF, id: CharacterId | ModelId): CharacterActor {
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
      copy.flatShading = true;
      return copy;
    });
    node.material = materials.length === 1 ? materials[0]! : materials;
    node.castShadow = true;
    node.receiveShadow = false; // Keep small, overlapping cloth planes free of shadow acne.
    node.frustumCulled = false; // Animated extremities move outside the rest-pose sphere.
  });
  const mixer = new AnimationMixer(root);
  const idleClip = asset.animations.find(clip => clip.name === 'Idle');
  const walkClip = asset.animations.find(clip => clip.name === 'Walk');
  const greetClip = asset.animations.find(clip => clip.name === 'Greet');
  if (!idleClip || !walkClip) throw new Error(`Personagem sem Idle/Walk: ${id}`);
  const idle = mixer.clipAction(idleClip).setLoop(LoopRepeat, Infinity).play();
  const walk = mixer.clipAction(walkClip).setLoop(LoopRepeat, Infinity).play();
  walk.setEffectiveWeight(0);
  const greet = greetClip ? mixer.clipAction(greetClip).setLoop(LoopRepeat, Infinity).play() : undefined;
  greet?.setEffectiveWeight(0);
  let referenceSpeed = .65;
  root.traverse(node => { if (typeof node.userData.walkSpeed === 'number') referenceSpeed = node.userData.walkSpeed; });
  let weight = 0;
  return {
    root,
    setDistance(distance): void {
      near.forEach(mesh => { mesh.visible = distance < 10; });
      far.forEach(mesh => { mesh.visible = distance >= 10; });
    },
    update(delta, walking, speed): void {
      const target = walking && speed > 0.035 ? Math.min(1, speed / 0.3) : 0;
      // Crossfade suave (~0.2 s) entre idle e walk.
      weight += (target - weight) * (1 - Math.exp(-delta * 10));
      idle.setEffectiveWeight(1 - weight);
      walk.setEffectiveWeight(weight);
      greet?.setEffectiveWeight(0);
      walk.setEffectiveTimeScale(Math.max(0.1, Math.min(3.0, speed / referenceSpeed)));
      mixer.update(delta);
    },
    sample(clip, time): void {
      weight = clip === 'Walk' ? 1 : 0;
      idle.setEffectiveWeight(1 - weight); walk.setEffectiveWeight(weight);
      if (clip === 'Greet') { idle.setEffectiveWeight(greet ? 0 : 1); walk.setEffectiveWeight(0); }
      greet?.setEffectiveWeight(clip === 'Greet' ? 1 : 0);
      idle.time = time % idleClip.duration; walk.time = time % walkClip.duration;
      if (greet && greetClip) greet.time = time % greetClip.duration;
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
