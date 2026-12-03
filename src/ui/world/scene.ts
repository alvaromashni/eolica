import {
  ACESFilmicToneMapping,
  AmbientLight,
  BackSide,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  RedFormat,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import customers from '../../data/customers.json';
import { TOWN } from '../palette';
import { Vec3, WORLD_LAYOUT } from './layout';
import worldConfig from '../../data/world.json';
import { createVillage } from './village';
import { ART, ring, WorldArt } from './worldArt';
import { createWorldMerchandise } from './worldMerchandise';

export interface NpcHandle {
  readonly id: string;
}

export interface WorldStats {
  fps: number;
  calls: number;
  triangles: number;
}

export interface WorldScene {
  setCamera(pos: { x: number; y: number; z: number }, yaw: number, pitch: number): void;
  spawnNpc(customerId: string): NpcHandle;
  moveNpc(handle: NpcHandle, pos: { x: number; z: number }, heading: number, walking: boolean): void;
  removeNpc(handle: NpcHandle): void;
  setShelfItem(slot: number, itemId: string | null): void;
  setDoorOpen(open: boolean): void;
  pick(): { kind: 'shelf' | 'counter' | 'door' | 'npc' | 'chest'; id: string } | null;
  readonly colliders: Array<{ min: [number, number, number]; max: [number, number, number] }>;
  resize(w: number, h: number): void;
  getStats(): WorldStats;
  dispose(): void;
}

interface ModelAsset {
  geometry: BufferGeometry;
  map: Texture | null;
  side: 0 | 1 | 2;
  transparent: boolean;
  opacity: number;
  bounds: Box3;
}

interface NpcInternal extends NpcHandle {
  root: Group;
  walking: boolean;
  walkTime: number;
  baseY: number;
}

interface ItemSlot {
  mesh: Group;
  itemId: string | null;
}

const MODEL_ROOT = '/models/';
const NPC_HEIGHT = 1.58;
const DOOR_HINGE_X = 2.5;
const INK_CSS_TOKEN = '--ink';

function cssColor(token: string, fallback: number): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!raw) return fallback;
  const color = new Color();
  color.setStyle(raw);
  return color.getHex();
}

function createGradientMap(): DataTexture {
  const texture = new DataTexture(new Uint8Array([92, 140, 185, 225, 255]), 5, 1, RedFormat);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function configureTexture(texture: Texture): Texture {
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createToonMaterial(
  gradientMap: DataTexture,
  map: Texture | null,
  color: number,
  side: 0 | 1 | 2 = DoubleSide,
  transparent = false,
  opacity = 1,
): MeshToonMaterial {
  const material = new MeshToonMaterial({
    color,
    map: map ? configureTexture(map) : null,
    gradientMap,
    side,
    transparent,
    opacity,
  });
  (material as MeshToonMaterial & { flatShading: boolean }).flatShading = true;
  material.needsUpdate = true;
  return material;
}

function createOutline(mesh: Mesh, ink: number): void {
  const outline = new Mesh(
    mesh.geometry,
    new MeshBasicMaterial({ color: ink, side: BackSide, depthWrite: false }),
  );
  outline.scale.setScalar(1.018);
  outline.renderOrder = -1;
  outline.userData.isOutline = true;
  mesh.add(outline);
}

function getFirstMesh(root: Object3D): Mesh | null {
  let found: Mesh | null = null;
  root.traverse((child) => {
    if (!found && child instanceof Mesh) found = child;
  });
  return found;
}

export async function createWorldScene(canvas: HTMLCanvasElement, options: { fieldOfView?: number } = {}): Promise<WorldScene> {
  const gradientMap = createGradientMap();
  const ink = cssColor(INK_CSS_TOKEN, TOWN.madeira_escura);
  const scene = new Scene();
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 16; skyCanvas.height = 256;
  const skyContext = skyCanvas.getContext('2d');
  if (skyContext) {
    const sky = skyContext.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#69afe5'); sky.addColorStop(0.65, '#b8d7e5'); sky.addColorStop(1, '#dce3ce');
    skyContext.fillStyle = sky; skyContext.fillRect(0, 0, 16, 256);
  }
  const skyTexture = new CanvasTexture(skyCanvas); skyTexture.colorSpace = SRGBColorSpace;
  scene.background = skyContext ? skyTexture : new Color(0x8fc6ec);
  // A névoa esconde as pontas da avenida sem lavar a leitura da fachada.
  scene.fog = new Fog(0xc6d6ce, 35, 95);

  const camera = new PerspectiveCamera(options.fieldOfView ?? 70, 16 / 9, 0.05, 130);
  camera.rotation.order = 'YXZ';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = SRGBColorSpace;

  const hemisphere = new HemisphereLight(0xb8d9ee, 0x776447, 1.6);
  scene.add(hemisphere, new AmbientLight(0xffe3b8, 0.6));

  const sun = new DirectionalLight(0xffe5b9, 2.7);
  sun.position.set(-8, 14, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0001;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 55;
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -12;
  sun.target.position.set(3, 0, -1);
  scene.add(sun, sun.target);

  const warmPoint = new PointLight(0xffb655, 6, 8, 2);
  warmPoint.position.set(1.2, 1.6, -0.1);
  warmPoint.castShadow = false;
  scene.add(warmPoint);
  const lampPoint = new PointLight(0xffcf87, 9, 7, 2);
  lampPoint.position.set(3, 2.6, -1.8);
  lampPoint.castShadow = false;
  scene.add(lampPoint);

  const world = new Group();
  world.name = 'loja-world';
  scene.add(world);

  world.add(createVillage());
  const forgeLight = new PointLight(0xffa033, 3, 4, 2);
  forgeLight.position.set(4.4, 1.1, 9.1); scene.add(forgeLight);

  const loader = new GLTFLoader();
  const assets = new Map<string, ModelAsset>();
  const loadAsset = async (fileName: string): Promise<ModelAsset> => {
    const cached = assets.get(fileName);
    if (cached) return cached;
    const gltf = await loader.loadAsync(`${MODEL_ROOT}${fileName}`);
    const sourceMesh = getFirstMesh(gltf.scene);
    if (!sourceMesh) throw new Error(`Modelo sem malha: ${fileName}`);
    const sourceMaterial = Array.isArray(sourceMesh.material) ? sourceMesh.material[0] : sourceMesh.material;
    const map = sourceMaterial && 'map' in sourceMaterial && sourceMaterial.map instanceof Texture
      ? sourceMaterial.map
      : null;
    const geometry = sourceMesh.geometry;
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox?.clone() ?? new Box3();
    const asset: ModelAsset = {
      geometry,
      map,
      side: (sourceMaterial?.side ?? DoubleSide) as 0 | 1 | 2,
      transparent: sourceMaterial?.transparent ?? false,
      opacity: sourceMaterial?.opacity ?? 1,
      bounds,
    };
    assets.set(fileName, asset);
    return asset;
  };

  await Promise.all(customers.map(customer => loadAsset(customer.model)));

  const colliders: Array<{ min: [number, number, number]; max: [number, number, number] }> = [
    { min: [-0.15, 0, -4.2], max: [0.15, 3, -0.1] },
    { min: [5.85, 0, -4.2], max: [6.15, 3, -0.1] },
    { min: [-0.1, 0, -4.2], max: [6.1, 3, -3.8] },
    ...worldConfig.blockers.map(b => ({ min: [b.minX, 0, b.minZ] as [number, number, number], max: [b.maxX, 1.2, b.maxZ] as [number, number, number] })),
  ];

  const floor = new Mesh(
    new BoxGeometry(WORLD_LAYOUT.store.width, 0.12, WORLD_LAYOUT.store.depth),
    createToonMaterial(gradientMap, null, TOWN.madeira),
  );
  floor.position.set(3, -0.06, -2);
  floor.receiveShadow = true;
  floor.name = 'piso-de-tabuas';
  world.add(floor);

  // Forro de madeira sob o telhado: fecha o volume interno e impede que
  // telhas vermelhas apareçam através das frestas dos beirais.
  const ceiling = new Mesh(
    new BoxGeometry(WORLD_LAYOUT.store.width, 0.08, WORLD_LAYOUT.store.depth),
    createToonMaterial(gradientMap, null, TOWN.madeira),
  );
  ceiling.position.set(3, 2.88, -2);
  ceiling.receiveShadow = true;
  ceiling.name = 'forro-da-loja';
  world.add(ceiling);

  const addBox = (
    parent: Object3D,
    name: string,
    size: Vec3,
    position: Vec3,
    color: number,
    interactive?: { kind: string; id: string },
  ): Mesh => {
    const mesh = new Mesh(new BoxGeometry(...size), createToonMaterial(gradientMap, null, color));
    mesh.position.set(...position);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (interactive) mesh.userData = interactive;
    parent.add(mesh);
    return mesh;
  };

  // Viga frontal larga: a porta continua aberta, mas o alto do vão não
  // deixa enxergar o telhado exterior quando a câmera está no interior.
  addBox(world, 'viga-frontal-interior', [6.2, 0.24, 0.24], [3, 2.78, 0.02], TOWN.madeira_escura);

  const counter = new Group();
  counter.name = 'balcao';
  counter.userData = { kind: 'counter', id: 'balcao' };
  addBox(counter, 'balcao-corpo', [0.72, 0.92, 2.0], [0, 0.46, 0], TOWN.madeira, { kind: 'counter', id: 'balcao' });
  addBox(counter, 'balcao-tampo', [0.84, 0.13, 2.18], [0, 0.985, 0], TOWN.madeira_escura, { kind: 'counter', id: 'balcao' });
  counter.position.set(4.72, 0, -2.35);
  counter.traverse((object) => { if (object instanceof Mesh) object.castShadow = false; });
  world.add(counter);


  const shelfSlots = new Map<number, ItemSlot>();
  const shelfGroups: Group[] = [];
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const shelfGroup = new Group();
    const x = 0.95 + shelf * 2.05;
    const z = -3.35;
    shelfGroup.position.set(x, 0, z);
    shelfGroup.name = `vitrine-${shelf + 1}`;
    shelfGroup.userData = { kind: 'shelf', id: String(shelf + 1) };
    const levels = [0.68, 1.38, 2.08];
    const boardGeometries = levels.map((levelHeight) => {
      const geometry = new BoxGeometry(1.65, 0.1, 0.42);
      geometry.translate(0, levelHeight, 0);
      return geometry;
    });
    const supportGeometries = levels.map((levelHeight) => {
      const geometry = new BoxGeometry(0.3, 0.05, 0.28);
      geometry.translate(0, levelHeight + 0.08, 0.06);
      return geometry;
    });
    const back = new BoxGeometry(1.65, 2.45, 0.075); back.translate(0, 1.22, -0.24);
    boardGeometries.push(back);
    for (const xx of [-0.81, 0.81]) { const side = new BoxGeometry(0.09, 2.5, 0.48); side.translate(xx, 1.25, 0); boardGeometries.push(side); }
    const shelfGeometry = mergeGeometries([...boardGeometries, ...supportGeometries], false);
    [...boardGeometries, ...supportGeometries].forEach((geometry) => geometry.dispose());
    if (!shelfGeometry) throw new Error('Não foi possível mesclar a geometria da vitrine.');
    const shelfMesh = new Mesh(shelfGeometry, createToonMaterial(gradientMap, null, TOWN.madeira_escura));
    shelfMesh.name = `prateleiras-${shelf}`;
    shelfMesh.userData = { kind: 'shelf', id: String(shelf + 1) };
    shelfMesh.castShadow = false;
    shelfMesh.receiveShadow = true;
    shelfGroup.add(shelfMesh);
    for (let level = 0; level < levels.length; level += 1) {
      const levelHeight = levels[level] ?? 0;
      const itemMesh = new Group();
      itemMesh.position.set(0, levelHeight + 0.12, 0.06);
      itemMesh.visible = false;
      itemMesh.userData = { kind: 'shelf', id: String(shelf * 3 + level) };
      shelfGroup.add(itemMesh);
      shelfSlots.set(shelf * 3 + level, { mesh: itemMesh, itemId: null });
    }
    world.add(shelfGroup);
    shelfGroups.push(shelfGroup);
  }

  const chest = new Group();
  chest.name = 'bau-estoque';
  chest.userData = { kind: 'chest', id: 'estoque' };
  addBox(chest, 'bau-corpo', [0.95, 0.52, 0.72], [0, 0.28, 0], TOWN.madeira, { kind: 'chest', id: 'estoque' });
  addBox(chest, 'bau-tampa', [1.02, 0.16, 0.78], [0, 0.62, 0], TOWN.madeira_escura, { kind: 'chest', id: 'estoque' });
  chest.position.set(5.1, 0, -1.05);
  chest.traverse((object) => { if (object instanceof Mesh) object.castShadow = false; });
  world.add(chest);


  const barrelPositions: ReadonlyArray<readonly [number, number, number]> = [[1.05, 0.37, -1.15], [5.0, 0.37, -1.95]];
  for (const [index, position] of barrelPositions.entries()) {
    const barrel = new Mesh(
      new CylinderGeometry(0.34, 0.38, 0.74, 8),
      createToonMaterial(gradientMap, null, TOWN.madeira),
    );
    barrel.position.set(position[0], position[1], position[2]);
    barrel.name = `barril-${index}`;
    barrel.castShadow = false;
    barrel.receiveShadow = true;
    world.add(barrel);
  }

  const fittings = new WorldArt();
  for (let i = 0; i < 24; i++) fittings.solid.box([0.24, 0.02, 3.8], [0.13 + i * 0.25, 0.01, -2], i % 3 ? 0x93673f : 0xa2774a);
  for (const x of [0.17, 5.83]) {
    for (let i = 0; i < 16; i++) fittings.solid.box([0.04, 1.02, 0.23], [x, 0.51, -0.15 - i * 0.24], i % 2 ? 0x926747 : 0x825b3a);
    fittings.solid.box([0.08, 0.09, 3.9], [x, 1.05, -2], ART.timber);
  }
  for (const z of [-0.4, -1.9, -3.7]) fittings.block([5.7, 0.17, 0.16], [3, 2.71, z], ART.timber);
  fittings.solid.box([1.45, 0.02, 1.7], [3, 0.04, -1.9], 0x734c4d);
  for (const x of [2.32, 3.68]) fittings.solid.box([0.04, 0.025, 1.6], [x, 0.052, -1.9], ART.gold);
  for (let i = 0; i < 10; i++) fittings.block([0.04, 0.78, 0.18], [4.34, 0.44, -3.25 + i * 0.19], i % 2 ? 0x966a42 : 0xa87a4c);
  fittings.block([0.82, 0.06, 2.17], [4.72, 1.08, -2.35], ART.edge);
  for (const z of [-2.8, -2.5]) { fittings.solid.cylinder([4.72, 1.2, z], 0.04, 0.04, 0.2, 0xead4a4); fittings.crystal([4.72, 1.3, z], [0.018, 0.05, 0.018], ART.light); }
  for (let i = 0; i < 6; i++) fittings.book([0.42 + i * 0.15, 0.74, -3.35], [0x76424b, 0x526880, 0x5f6f43][i % 3]!);
  fittings.lantern(3, 2.45, -1.75);
  fittings.solid.beam([3, 2.9, -1.75], [3, 2.65, -1.5], 0.03, ART.iron);
  world.add(fittings.finish('interior-tabuas-vigas-decoracao', false));

  const doorPivot = new Group(); doorPivot.position.set(DOOR_HINGE_X, 0, 0.06);
  doorPivot.name = 'loja-porta-pivot-dobradica'; doorPivot.userData = { kind: 'door', id: 'loja_porta' };
  const doorArt = new WorldArt();
  for (let i = 0; i < 6; i++) doorArt.block([0.158, 2.18, 0.13], [0.081 + i * 0.164, 1.09, 0], i % 2 ? 0x9c6c3c : 0xa77643);
  for (const y of [0.39, 1.65]) { doorArt.block([0.84, 0.09, 0.04], [0.48, y, 0.087], ART.iron); for (const x of [0.12, 0.78]) doorArt.solid.orb([x, y, 0.115], [0.02, 0.02, 0.01], 0x7b7f70); }
  ring(doorArt, [0.79, 1.03, 0.125], 0.07, ART.iron);
  doorArt.block([0.08, 0.15, 0.03], [0.79, 1.07, 0.1], ART.iron);
  doorPivot.add(doorArt.finish('porta-madeira-ferragens')); world.add(doorPivot);
  let doorTarget = 0;

  const npcs = new Map<string, NpcInternal>();
  const npcAssets = new Map<string, ModelAsset>();
  for (const customer of customers) {
    const asset = assets.get(customer.model);
    if (asset) npcAssets.set(customer.id, asset);
  }
  let nextNpcId = 0;
  const spawnNpc = (customerId: string): NpcHandle => {
    const customer = customers.find((entry) => entry.id === customerId);
    const asset = npcAssets.get(customerId);
    if (!customer || !asset) throw new Error(`Cliente sem modelo: ${customerId}`);
    const root = new Group();
    const id = `${customerId}-${nextNpcId++}`;
    root.name = `npc-${id}`;
    root.userData = { kind: 'npc', id };
    const height = asset.bounds.max.y - asset.bounds.min.y;
    const scale = NPC_HEIGHT / height;
    const mesh = new Mesh(
      asset.geometry,
      createToonMaterial(gradientMap, asset.map, 0xffffff, asset.side, asset.transparent, asset.opacity),
    );
    // Os mapas dos NPCs já são sRGB; uma emissão muito suave mantém as cores
    // da concept legíveis mesmo quando o personagem está sob a aba do telhado.
    const npcMaterial = mesh.material as MeshToonMaterial;
    npcMaterial.emissive.set(0x21160f);
    npcMaterial.emissiveIntensity = 0.22;
    mesh.scale.setScalar(scale);
    mesh.position.y = -asset.bounds.min.y * scale;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    createOutline(mesh, ink);
    root.add(mesh);
    world.add(root);
    const handle: NpcInternal = { id, root, walking: false, walkTime: 0, baseY: 0 };
    npcs.set(id, handle);
    return handle;
  };

  const raycaster = new Raycaster();
  const screenCenter = new Vector2(0, 0);
  const interactiveRoots: Object3D[] = [counter, chest, doorPivot, ...shelfGroups, ...shelfSlots.values()].map((entry) =>
    'mesh' in entry ? entry.mesh : entry,
  );

  let disposed = false;
  let frameRequest = 0;
  let previousTime = performance.now();
  let fps = 60;
  const stats: WorldStats = { fps: 60, calls: 0, triangles: 0 };

  const update = (delta: number): void => {
    doorPivot.rotation.y += (doorTarget - doorPivot.rotation.y) * Math.min(1, delta * 8);
    for (const npc of npcs.values()) {
      if (!npc.walking) {
        npc.root.rotation.z *= Math.max(0, 1 - delta * 8);
        npc.root.position.y += (npc.baseY - npc.root.position.y) * Math.min(1, delta * 8);
        continue;
      }
      npc.walkTime += delta * 5.5;
      const step = Math.sin(npc.walkTime);
      npc.root.rotation.z = step * (Math.PI / 180) * 4;
      npc.root.rotation.x = -Math.abs(step) * (Math.PI / 180) * 2;
      npc.root.position.y = npc.baseY + Math.abs(step) * 0.05;
    }
  };

  const render = (time: number): void => {
    if (disposed || document.hidden) {
      frameRequest = 0;
      return;
    }
    const delta = Math.min(0.05, Math.max(0.001, (time - previousTime) / 1000));
    previousTime = time;
    fps += (1 / delta - fps) * 0.08;
    update(delta);
    renderer.render(scene, camera);
    stats.fps = Math.round(fps);
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    frameRequest = requestAnimationFrame(render);
  };
  const handleVisibility = (): void => {
    if (disposed) return;
    if (document.hidden) {
      if (frameRequest) cancelAnimationFrame(frameRequest);
      frameRequest = 0;
    } else if (!frameRequest) {
      previousTime = performance.now();
      frameRequest = requestAnimationFrame(render);
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);
  frameRequest = requestAnimationFrame(render);

  const setCamera = (pos: { x: number; y: number; z: number }, yaw: number, pitch: number): void => {
    camera.position.set(pos.x, pos.y, pos.z);
    camera.rotation.set(pitch, yaw, 0);
    ceiling.visible = pos.z < 0.2;
  };
  const moveNpc = (handle: NpcHandle, pos: { x: number; z: number }, heading: number, walking: boolean): void => {
    const npc = npcs.get(handle.id);
    if (!npc) return;
    npc.root.position.x = pos.x;
    npc.root.position.z = pos.z;
    npc.root.rotation.y = heading;
    npc.walking = walking;
    if (!walking) {
      npc.walkTime = 0;
      npc.root.position.y = npc.baseY;
    }
  };
  const removeNpc = (handle: NpcHandle): void => {
    const npc = npcs.get(handle.id);
    if (!npc) return;
    world.remove(npc.root);
    npc.root.traverse(node => {
      if (!(node instanceof Mesh)) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => material.dispose());
    });
    npcs.delete(handle.id);
  };
  const setShelfItem = (slot: number, itemId: string | null): void => {
    const item = shelfSlots.get(slot);
    if (!item) return;
    if (item.itemId === itemId) return;
    for (const child of [...item.mesh.children]) {
      child.traverse(node => { if (node instanceof Mesh) { node.geometry.dispose(); const materials = Array.isArray(node.material) ? node.material : [node.material]; materials.forEach(m => m.dispose()); } });
      item.mesh.remove(child);
    }
    item.itemId = itemId; item.mesh.visible = Boolean(itemId);
    if (itemId) item.mesh.add(createWorldMerchandise(itemId));
  };
  const setDoorOpen = (open: boolean): void => {
    doorTarget = open ? -Math.PI / 2 : 0;
  };
  const pick = (): { kind: 'shelf' | 'counter' | 'door' | 'npc' | 'chest'; id: string } | null => {
    camera.updateMatrixWorld(); world.updateMatrixWorld(true);
    raycaster.setFromCamera(screenCenter, camera);
    const roots = [...interactiveRoots, ...Array.from(npcs.values(), (npc) => npc.root)];
    const hit = raycaster.intersectObjects(roots, true)[0];
    if (!hit) return null;
    let node: Object3D | null = hit.object;
    while (node) {
      const data = node.userData as { kind?: string; id?: string };
      if (data.kind && data.id && ['shelf', 'counter', 'door', 'npc', 'chest'].includes(data.kind)) {
        return { kind: data.kind as 'shelf' | 'counter' | 'door' | 'npc' | 'chest', id: data.id };
      }
      node = node.parent;
    }
    return null;
  };
  const resize = (width: number, height: number): void => {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    camera.aspect = safeWidth / safeHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(safeWidth, safeHeight, false);
  };
  const getStats = (): WorldStats => ({ ...stats });
  const dispose = (): void => {
    disposed = true;
    if (frameRequest) cancelAnimationFrame(frameRequest);
    document.removeEventListener('visibilitychange', handleVisibility);
    gradientMap.dispose();
    skyTexture.dispose();
    for (const asset of assets.values()) { asset.geometry.dispose(); asset.map?.dispose(); }
    renderer.dispose();
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material.dispose();
    });
  };

  resize(window.innerWidth, window.innerHeight);
  return { setCamera, spawnNpc, moveNpc, removeNpc, setShelfItem, setDoorOpen, pick, colliders, resize, getStats, dispose };
}
