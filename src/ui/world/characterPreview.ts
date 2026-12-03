import { ACESFilmicToneMapping, AmbientLight, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { createCharacter, loadCharacter, CHARACTER_IDS, type CharacterId } from './characters';

/** Small studio for reviewing the actual exported meshes and clips, not a concept render. */
export async function createCharacterPreview(root: HTMLElement): Promise<void> {
  const params = new URLSearchParams(location.search);
  const selected = params.get('personagem') ?? 'aventureiro';
  const ids: CharacterId[] = selected === 'todos' ? [...CHARACTER_IDS] : [CHARACTER_IDS.find(id => id === selected) ?? 'aventureiro'];
  document.body.style.margin = '0';
  root.innerHTML = `<main style="height:100dvh;background:#e9dfd0"><canvas aria-label="Personagens 3D com animação" style="width:100%;height:100%;display:block"></canvas><div style="position:fixed;left:16px;top:16px;display:flex;gap:12px;flex-wrap:wrap;padding:12px 16px;background:#f7efdfeb;border:1px solid #bca784;border-radius:8px;color:#453324;font:16px system-ui"><label>Personagem <select aria-label="Personagem"><option value="todos">Todos</option>${CHARACTER_IDS.map(id => `<option value="${id}">${id}</option>`).join('')}</select></label><button type="button">Pausar</button><span data-role="metrics"></span></div></main>`;
  const canvas = root.querySelector('canvas')!;
  const scene = new Scene(); scene.background = new Color(0xe9dfd0);
  const camera = new PerspectiveCamera(34, innerWidth / innerHeight, 0.05, 40);
  const lineup = ids.length > 1;
  const angle = params.get('angle') ?? 'front';
  camera.position.set(angle === 'side' ? 3.8 : angle === 'three' ? 1.4 : 0, 1.2, angle === 'side' ? 0.3 : angle === 'back' ? -4.5 : lineup ? 8.1 : 4.4);
  camera.lookAt(0, 1.08, 0);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  scene.add(new HemisphereLight(0xe1eff6, 0xa18d70, 1.7), new AmbientLight(0xffead1, 0.5));
  const light = new DirectionalLight(0xffe8cb, 2.5); light.position.set(-3, 5, 4); light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048); light.shadow.normalBias = 0.015;
  Object.assign(light.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, far: 15 });
  scene.add(light);
  const fill = new DirectionalLight(0xbed9ee, 0.8); fill.position.set(3, 2, -2); scene.add(fill);
  const floor = new Mesh(new PlaneGeometry(30, 30), new MeshStandardMaterial({ color: 0xe9dfd0, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const assets = await Promise.all(ids.map(loadCharacter));
  const actors = assets.map((asset, i) => {
    const actor = createCharacter(asset, ids[i]!);
    actor.root.position.x = lineup ? (i - (ids.length - 1) / 2) * 1.02 : 0;
    scene.add(actor.root); return actor;
  });
  let paused = params.get('paused') === '1';
  const clip = params.get('pose') === 'idle' ? 'Idle' : 'Walk';
  let elapsed = Number(params.get('time') ?? 0), last = performance.now();
  root.querySelector('select')!.value = selected;
  root.querySelector('select')!.addEventListener('change', event => { params.set('personagem', (event.target as HTMLSelectElement).value); location.search = params.toString(); });
  const button = root.querySelector('button')!;
  button.textContent = paused ? 'Reproduzir' : 'Pausar';
  button.addEventListener('click', () => { paused = !paused; button.textContent = paused ? 'Reproduzir' : 'Pausar'; });
  let dragging = false, previousX = 0;
  canvas.addEventListener('pointerdown', event => { dragging = true; previousX = event.clientX; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointermove', event => { if (dragging) { actors.forEach(actor => { actor.root.rotation.y += (event.clientX - previousX) * .01; }); previousX = event.clientX; } });
  const metrics = root.querySelector<HTMLElement>('[data-role="metrics"]')!;
  const render = (now: number): void => {
    const delta = Math.min(.05, (now - last) / 1000); last = now;
    if (!paused) elapsed += delta;
    actors.forEach(actor => actor.sample(clip, elapsed));
    renderer.render(scene, camera);
    metrics.textContent = `${renderer.info.render.calls} draw · ${renderer.info.render.triangles} tris`;
    root.dataset.ready = 'true'; requestAnimationFrame(render);
  };
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); });
  requestAnimationFrame(render);
  // Keep world units evident when inspecting the feet; no camera tracking hides foot sliding.
  camera.up.copy(new Vector3(0, 1, 0));
}
