import {
  ACESFilmicToneMapping,
  BackSide,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Euler,
  Fog,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  RedFormat,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import customers from '../../data/customers.json';
import { itemArt } from '../art/itemArt';
import { TOWN, SCENE } from '../palette';
import { KitPlacement, Vec3, WORLD_LAYOUT } from './layout';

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
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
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
  const texture = new DataTexture(new Uint8Array([58, 148, 255]), 3, 1, RedFormat);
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

function matrixForPlacement(placement: KitPlacement): Matrix4 {
  const position = new Vector3(...placement.position);
  const rotation = new Quaternion().setFromEuler(new Euler(0, placement.rotationY ?? 0, 0));
  const scale = new Vector3(...(placement.scale ?? [1, 1, 1]));
  return new Matrix4().compose(position, rotation, scale);
}

function getFirstMesh(root: Object3D): Mesh | null {
  let found: Mesh | null = null;
  root.traverse((child) => {
    if (!found && child instanceof Mesh) found = child;
  });
  return found;
}

function createItemSvg(itemId: string): string {
  const names = [
    'ink', 'paper', 'paper-d', 'hp', 'wood', 'wood-d', 'wood-l', 'bone', 'bone-d', 'rust',
    'steel', 'gold', 'flame', 'flame-core', 'poison', 'skl', 'skl-d', 'weak', 'strength',
  ];
  const styles = names
    .map((name) => `--${name}:${getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()};`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>:root{${styles}}</style>${itemArt(itemId)}</svg>`;
}

function createItemTexture(itemId: string): Promise<CanvasTexture> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Canvas 2D indisponível para a arte do item.'));
        return;
      }
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, 128, 128);
      const texture = new CanvasTexture(canvas);
      configureTexture(texture);
      resolve(texture);
    };
    image.onerror = () => reject(new Error(`Não foi possível rasterizar ${itemId}.`));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(createItemSvg(itemId))}`;
  });
}

export async function createWorldScene(canvas: HTMLCanvasElement): Promise<WorldScene> {
  const gradientMap = createGradientMap();
  const ink = cssColor(INK_CSS_TOKEN, TOWN.madeira_escura);
  const scene = new Scene();
  scene.background = new Color(SCENE.ceu);
  // A névoa esconde as pontas da avenida sem lavar a leitura da fachada.
  scene.fog = new Fog(SCENE.neblina, 16, 36);

  const camera = new PerspectiveCamera(70, 16 / 9, 0.05, 70);
  camera.rotation.order = 'YXZ';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = SRGBColorSpace;

  const hemisphere = new HemisphereLight(SCENE.ceu, SCENE.sombra_ambiente, 1.15);
  scene.add(hemisphere);

  const sun = new DirectionalLight(SCENE.sol, 2.8);
  sun.position.set(-6, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -12;
  sun.target.position.set(3, 0, -1);
  scene.add(sun, sun.target);

  const warmPoint = new PointLight(TOWN.lampiao, 3.2, 8, 2);
  warmPoint.position.set(3, 2.35, -0.35);
  warmPoint.castShadow = false;
  scene.add(warmPoint);
  const lampPoint = new PointLight(TOWN.lampiao, 1.8, 6, 2);
  lampPoint.position.set(3, 2.6, -1.8);
  lampPoint.castShadow = false;
  scene.add(lampPoint);

  const world = new Group();
  world.name = 'loja-world';
  scene.add(world);

  // Base contínua sob a rua, as calçadas e as casas. A faixa de pedra fica
  // um pouco acima dela; assim não há recorte para o fundo bege aparecer.
  const terrain = new Mesh(
    new BoxGeometry(38, 0.12, 28),
    createToonMaterial(gradientMap, null, TOWN.terra),
  );
  terrain.position.set(1, -0.08, 4.5);
  terrain.name = 'terreno-continuo';
  terrain.receiveShadow = true;
  world.add(terrain);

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

  const placements = [...WORLD_LAYOUT.store.kit, ...WORLD_LAYOUT.neighbors, ...WORLD_LAYOUT.road];
  const requiredModels = new Set(placements.map((placement) => placement.model));
  requiredModels.add('loja_porta.glb');
  for (const customer of customers) requiredModels.add(customer.model);
  await Promise.all([...requiredModels].map((fileName) => loadAsset(fileName)));

  const staticGroups = new Map<number, { geometries: BufferGeometry[]; asset: ModelAsset }>();
  for (const placement of placements) {
    const tint = placement.tint ?? 0xffffff;
    const asset = assets.get(placement.model);
    if (!asset) continue;
    const group = staticGroups.get(tint) ?? { geometries: [], asset };
    const geometry = asset.geometry.clone();
    geometry.applyMatrix4(matrixForPlacement(placement));
    group.geometries.push(geometry);
    staticGroups.set(tint, group);
  }
  for (const [tint, group] of staticGroups) {
    const mergedGeometry = mergeGeometries(group.geometries, false);
    group.geometries.forEach((geometry) => geometry.dispose());
    if (!mergedGeometry) throw new Error('Não foi possível mesclar a geometria do kit modular.');
    const mesh = new Mesh(
      mergedGeometry,
      createToonMaterial(gradientMap, group.asset.map, tint, group.asset.side, group.asset.transparent, group.asset.opacity),
    );
    mesh.name = `kit-estatico:${tint}`;
    // O kit recebe a sombra do sol, mas não projeta uma sombra própria por peça:
    // isso mantém a avenida dentro do orçamento de draw calls.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    world.add(mesh);
  }

  const colliders: Array<{ min: [number, number, number]; max: [number, number, number] }> = [
    { min: [-0.15, 0, -4.2], max: [0.15, 3, -0.1] },
    { min: [5.85, 0, -4.2], max: [6.15, 3, -0.1] },
    { min: [-0.1, 0, -4.2], max: [6.1, 3, -3.8] },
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
    createOutline(mesh, ink);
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
  colliders.push({ min: [4.25, 0, -3.5], max: [5.2, 1.1, -1.2] });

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
      const geometry = new BoxGeometry(0.58, 0.38, 0.1);
      geometry.translate(0, levelHeight + 0.22, 0.08);
      return geometry;
    });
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
      const itemMesh = new Mesh(
        new PlaneGeometry(0.48, 0.48),
        new MeshBasicMaterial({ transparent: true, opacity: 0, side: DoubleSide }),
      );
      itemMesh.position.set(0, levelHeight + 0.42, 0.22);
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
  colliders.push({ min: [4.55, 0, -1.5], max: [5.65, 0.75, -0.6] });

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
    createOutline(barrel, ink);
    world.add(barrel);
  }

  const lamp = new Group();
  lamp.name = 'lampiao-pendurado';
  const chain = new Mesh(
    new CylinderGeometry(0.025, 0.025, 0.36, 6),
    createToonMaterial(gradientMap, null, TOWN.madeira_escura),
  );
  chain.position.y = 2.79;
  lamp.add(chain);
  const lampBody = new Mesh(
    new ConeGeometry(0.15, 0.26, 6),
    createToonMaterial(gradientMap, null, TOWN.lampiao),
  );
  lampBody.position.y = 2.57;
  lampBody.castShadow = false;
  createOutline(lampBody, ink);
  lamp.add(lampBody);
  lamp.position.set(3, 0, -1.75);
  world.add(lamp);

  const windowMaterial = createToonMaterial(gradientMap, null, TOWN.lampiao, DoubleSide, true, 0.85);
  windowMaterial.emissive.set(TOWN.lampiao);
  windowMaterial.emissiveIntensity = 0.18;
  // As seis vidraças usam o mesmo material; uma geometria mesclada evita seis
  // chamadas separadas sem perder o brilho quente das janelas.
  const glowPlacements: ReadonlyArray<{ position: Vec3; rotationY?: number; size?: Vec3 }> = [
    { position: [1, 1.82, 0.034] },
    { position: [5, 1.82, 0.034] },
    { position: [0.034, 1.82, -1.0], rotationY: -Math.PI / 2 },
    { position: [5.966, 1.82, -3.0], rotationY: Math.PI / 2 },
    { position: [1, 1.82, -3.774], rotationY: Math.PI },
    { position: [5, 1.82, -3.774], rotationY: Math.PI },
  ];
  const glowGeometries = glowPlacements.map(({ position, rotationY = 0, size = [0.8, 1.0, 1] }) => {
    const geometry = new PlaneGeometry(size[0], size[1]);
    const transform = new Matrix4().makeRotationY(rotationY);
    transform.setPosition(new Vector3(...position));
    geometry.applyMatrix4(transform);
    return geometry;
  });
  const glowGeometry = mergeGeometries(glowGeometries, false);
  glowGeometries.forEach((geometry) => geometry.dispose());
  if (!glowGeometry) throw new Error('Não foi possível mesclar os vidros emissivos.');
  const glowWindows = new Mesh(glowGeometry, windowMaterial);
  glowWindows.name = 'vidros-lampiao';
  glowWindows.renderOrder = 1;
  world.add(glowWindows);

  const doorAsset = assets.get('loja_porta.glb');
  if (!doorAsset) throw new Error('Modelo da porta não carregado.');
  const doorPivot = new Group();
  doorPivot.name = 'loja-porta-pivot-dobradica';
  doorPivot.position.set(DOOR_HINGE_X, 0, 0.06);
  doorPivot.userData = { kind: 'door', id: 'loja_porta' };
  const doorMesh = new Mesh(
    doorAsset.geometry,
    createToonMaterial(gradientMap, doorAsset.map, 0xffffff, doorAsset.side, doorAsset.transparent, doorAsset.opacity),
  );
  doorMesh.castShadow = false;
  doorMesh.userData = { kind: 'door', id: 'loja_porta' };
  doorPivot.add(doorMesh);
  world.add(doorPivot);
  let doorTarget = 0;

  const npcs = new Map<string, NpcInternal>();
  const npcAssets = new Map<string, ModelAsset>();
  for (const customer of customers) {
    const asset = assets.get(customer.model);
    if (asset) npcAssets.set(customer.id, asset);
  }
  const spawnNpc = (customerId: string): NpcHandle => {
    const customer = customers.find((entry) => entry.id === customerId);
    const asset = npcAssets.get(customerId);
    if (!customer || !asset) throw new Error(`Cliente sem modelo: ${customerId}`);
    const root = new Group();
    root.name = `npc-${customerId}`;
    root.userData = { kind: 'npc', id: customerId };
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
    const handle: NpcInternal = { id: customerId, root, walking: false, walkTime: 0, baseY: 0 };
    npcs.set(customerId, handle);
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
    npcs.delete(handle.id);
  };
  const setShelfItem = (slot: number, itemId: string | null): void => {
    const item = shelfSlots.get(slot);
    if (!item) return;
    item.itemId = itemId;
    item.mesh.visible = Boolean(itemId);
    item.mesh.userData.id = itemId ?? `slot-${slot}`;
    if (!itemId) return;
    void createItemTexture(itemId).then((texture) => {
      if (item.itemId !== itemId) {
        texture.dispose();
        return;
      }
      item.mesh.material.map = texture;
      item.mesh.material.opacity = 1;
      item.mesh.material.needsUpdate = true;
    });
  };
  const setDoorOpen = (open: boolean): void => {
    doorTarget = open ? -Math.PI / 2 : 0;
  };
  const pick = (): { kind: 'shelf' | 'counter' | 'door' | 'npc' | 'chest'; id: string } | null => {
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
