import './staticCharacterPreview.css';
import { AmbientLight, Box3, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFSoftShadowMap, PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createCharacter, type CharacterActor, type ModelId } from './characters';

interface ModelInfo { id: string; file: string; bodyHeight: number; overallHeight: number; triangles: number }
interface Manifest { units: string; characters: ModelInfo[] }
const NAMES: Record<string, string> = { mago: 'Mago', nobre: 'Nobre', aventureira: 'Aventureira', colecionador: 'Colecionador', elfo: 'Elfo', goblin: 'Goblin', orc: 'Orc' };
const CONCEPTS: Record<string, string> = {
  mago: new URL('../../../art/concept/characters-v4/mago.png', import.meta.url).href,
  nobre: new URL('../../../art/concept/characters-v4/nobre.png', import.meta.url).href,
  aventureira: new URL('../../../art/concept/characters-v4/aventureira.png', import.meta.url).href,
  colecionador: new URL('../../../art/concept/characters-v4/colecionador.png', import.meta.url).href,
  elfo: new URL('../../../art/concept/characters-v4/elfo.png', import.meta.url).href,
  goblin: new URL('../../../art/concept/characters-v4/goblin.png', import.meta.url).href,
  orc: new URL('../../../art/concept/characters-v4/orc.png', import.meta.url).href,
};

/** Review the approved models, animation and reference drawings at authored metre scale. */
export async function createStaticCharacterPreview(root: HTMLElement): Promise<void> {
  const params = new URLSearchParams(location.search);
  const animated = params.get('animacao') !== 'nenhuma';
  let clip: 'Idle' | 'Walk' | 'Greet' = params.get('animacao') === 'Walk' ? 'Walk' : params.get('animacao') === 'Greet' ? 'Greet' : 'Idle';
  let paused = params.get('paused') === '1', elapsed = Number(params.get('time') ?? 0), last = performance.now(), duration = 4;
  const actors: CharacterActor[] = [];
  const manifest = await fetch('/models/characters-v4/manifest.json').then(response => {
    if (!response.ok) throw new Error('Não foi possível carregar os modelos.');
    return response.json() as Promise<Manifest>;
  });
  const requested = params.get('personagem') ?? 'todos';
  const selected = requested === 'aventureiro' ? 'aventureira' : requested;
  const lineup = selected === 'todos';
  const entries = lineup ? [...manifest.characters].sort((a, b) => a.bodyHeight - b.bodyHeight) : manifest.characters.filter(entry => entry.id === selected);
  if (!entries.length) throw new Error('Personagem desconhecido.');
  document.body.style.margin = '0';
  root.innerHTML = `<main class="model-studio"><canvas aria-label="Modelos 3D estáticos em escala real"></canvas><header class="model-studio__toolbar"><div><strong>Personagens · novos modelos</strong><span>Sem animações · escala em metros</span></div><label>Personagem<select data-role="character">${['todos', ...manifest.characters.map(entry => entry.id)].map(id => `<option value="${id}">${id === 'todos' ? 'Todos · comparar escala' : NAMES[id]}</option>`).join('')}</select></label><nav aria-label="Ângulo da câmera">${[['front', 'Frente'], ['three', '¾'], ['side', 'Lado'], ['back', 'Costas'], ['rear', '¾ costas']].map(([id, title]) => `<button type="button" data-angle="${id}">${title}</button>`).join('')}</nav><button type="button" data-role="reset">Enquadrar</button><span data-role="metrics"></span></header><div class="model-studio__labels" aria-hidden="true"></div>${lineup ? '' : `<aside class="model-studio__reference"><strong>Conceito aprovado</strong><a href="/art/concept/characters-v4/${entries[0]!.id}.png" target="_blank" rel="noopener"><img alt="Conceito 2D de ${NAMES[entries[0]!.id]}" /></a><p>Corpo: ${entries[0]!.bodyHeight.toFixed(2)} m<br>Com cabelo/chapéu: ${entries[0]!.overallHeight.toFixed(2)} m</p></aside>`}<footer>Arraste para girar · roda do mouse para aproximar · botão direito para mover</footer></main>`;
  const canvas = root.querySelector('canvas')!;
  root.querySelector('.model-studio__toolbar div span')!.textContent = animated ? 'Animação · escala em metros' : 'Pose original · escala em metros';
  canvas.setAttribute('aria-label', 'Personagens 3D em escala real');
  const animationBar = document.createElement('div'); animationBar.className = 'model-studio__animation';
  animationBar.innerHTML = `<label>Animação <select data-role="animation"><option value="Idle">Em repouso</option><option value="Walk">Caminhar</option><option value="Greet">Cumprimentar</option><option value="nenhuma">Pose original</option></select></label>${animated ? `<button type="button" data-role="pause">${paused ? 'Reproduzir' : 'Pausar'}</button><label>Velocidade <select data-role="speed"><option value="0.25">0,25×</option><option value="0.5">0,5×</option><option value="1" selected>1×</option></select></label><label>Tempo <input aria-label="Tempo da animação" type="range" min="0" max="4" step="0.01" value="${elapsed}" /></label>` : ''}`;
  root.querySelector('main')!.append(animationBar);
  const animationSelect = animationBar.querySelector<HTMLSelectElement>('[data-role=animation]')!;
  animationSelect.value = animated ? clip : 'nenhuma';
  animationSelect.addEventListener('change', () => {
    params.set('animacao', animationSelect.value);
    if (!animated || animationSelect.value === 'nenhuma') { location.search = params.toString(); return; }
    clip = animationSelect.value as typeof clip; elapsed = 0;
    duration = Math.max(...assets.map(asset => asset.animations.find(action => action.name === clip)?.duration ?? 4));
    if (timeline) { timeline.max = String(duration); timeline.value = '0'; }
    history.replaceState(null, '', `?${params}`);
  });
  animationBar.querySelector('[data-role=pause]')?.addEventListener('click', event => { paused = !paused; (event.target as HTMLButtonElement).textContent = paused ? 'Reproduzir' : 'Pausar'; });
  const timeline = animationBar.querySelector<HTMLInputElement>('input');
  timeline?.addEventListener('input', () => { elapsed = Number(timeline.value); paused = true; animationBar.querySelector('[data-role=pause]')!.textContent = 'Reproduzir'; });
  const reference = root.querySelector<HTMLImageElement>('.model-studio__reference img');
  if (reference) {
    // Vite resolves the same approved source images in development and production.
    const source = CONCEPTS[entries[0]!.id];
    if (source) { reference.src = source; reference.parentElement!.setAttribute('href', source); }
  }
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = animated; renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(); scene.background = new Color(0xeee6d8);
  scene.add(new HemisphereLight(0xf3f5ff, 0x98806a, 2.0), new AmbientLight(0xffffff, .7));
  const key = new DirectionalLight(0xfff5e3, 2.1); key.position.set(-3, 6, 5); scene.add(key);
  key.castShadow = animated; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .003;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 5, bottom: -5, near: .1, far: 30 });
  const fill = new DirectionalLight(0xe8f0ff, .6); fill.position.set(3, 3, -4); scene.add(fill);
  const floor = new Mesh(new PlaneGeometry(50, 50), animated ? new MeshStandardMaterial({ color: 0xe3dbcf, roughness: 1 }) : new MeshBasicMaterial({ color: 0xe3dbcf }));
  floor.receiveShadow = animated;
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.005; scene.add(floor);
  const camera = new OrthographicCamera(-5, 5, 3, -3, .01, 60);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.minZoom = .35; controls.maxZoom = 8; controls.maxPolarAngle = Math.PI * .49;
  const models = new Group(); scene.add(models);
  const loader = new GLTFLoader();
  const assets = await Promise.all(entries.map(entry => loader.loadAsync(`/models/characters-${animated ? 'v5' : 'v4'}/${entry.file}`)));
  duration = Math.max(...assets.map(asset => asset.animations.find(action => action.name === clip)?.duration ?? 4));
  if (timeline) timeline.max = String(duration);
  let cursor = 0;
  const labels: { element: HTMLElement; point: Vector3 }[] = [];
  const labelLayer = root.querySelector<HTMLElement>('.model-studio__labels')!;
  assets.forEach((asset, index) => {
    const actor = animated ? createCharacter(asset, entries[index]!.id as ModelId) : undefined;
    if (actor) actors.push(actor);
    const object = actor?.root ?? asset.scene; const bounds = new Box3().setFromObject(object);
    const width = bounds.max.x - bounds.min.x;
    object.position.x = lineup ? cursor - bounds.min.x : 0;
    cursor += width + .32; models.add(object);
    if (lineup) {
      const label = document.createElement('span'); label.textContent = `${NAMES[entries[index]!.id]} · ${entries[index]!.bodyHeight.toFixed(2)} m`;
      labelLayer.append(label); labels.push({ element: label, point: new Vector3(object.position.x + (bounds.min.x + bounds.max.x) / 2, -.13, 0) });
    }
  });
  if (lineup) {
    const center = new Box3().setFromObject(models).getCenter(new Vector3()).x;
    models.position.x = -center; labels.forEach(label => { label.point.x -= center; });
  }
  const bounds = new Box3().setFromObject(models);
  const rulerX = bounds.max.x + .23;
  const rulerVertices = [rulerX, 0, 0, rulerX, 2.5, 0];
  for (let height = 0; height <= 2.5; height += .25) {
    rulerVertices.push(rulerX, height, 0, rulerX + (height % .5 === 0 ? .12 : .06), height, 0);
    if (height > 0 && height % .5 === 0) {
      const element = document.createElement('span'); element.className = 'model-studio__ruler-label'; element.textContent = `${height.toFixed(1)} m`; labelLayer.append(element);
      labels.push({ element, point: new Vector3(rulerX + .18, height, 0) });
    }
  }
  const rulerGeometry = new BufferGeometry().setFromPoints(Array.from({ length: rulerVertices.length / 3 }, (_, i) => new Vector3(...rulerVertices.slice(i * 3, i * 3 + 3) as [number, number, number])));
  scene.add(new LineSegments(rulerGeometry, new LineBasicMaterial({ color: 0x8b6b42 })));
  let angle = params.get('angle') ?? 'front';
  const resize = (): void => {
    const aspect = innerWidth / innerHeight;
    const height = Math.max(lineup ? 3.15 : entries[0]!.overallHeight + .6, (bounds.max.x - bounds.min.x + .95) / aspect);
    camera.left = -height * aspect / 2; camera.right = height * aspect / 2; camera.top = height / 2; camera.bottom = -height / 2;
    camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false);
  };
  const frame = (): void => {
    const target = new Vector3(lineup ? .15 : 0, lineup ? 1.1 : entries[0]!.overallHeight / 2 + .05, 0);
    const oblique = angle === 'three' || angle === 'rear';
    camera.position.set(target.x + (angle === 'side' ? 10 : oblique ? 4.5 : 0), target.y + (oblique ? .35 : 0), angle === 'side' ? .05 : angle === 'back' || angle === 'rear' ? -10 : 10);
    controls.target.copy(target); camera.zoom = 1; camera.lookAt(target); controls.update(); camera.updateProjectionMatrix();
    root.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(button => { button.setAttribute('aria-pressed', String(button.dataset.angle === angle)); });
  };
  root.querySelector<HTMLSelectElement>('[data-role="character"]')!.value = selected;
  root.querySelector('[data-role="character"]')!.addEventListener('change', event => { params.set('personagem', (event.target as HTMLSelectElement).value); location.search = params.toString(); });
  root.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(button => { button.addEventListener('click', () => { angle = button.dataset.angle!; frame(); }); });
  root.querySelector('[data-role="reset"]')!.addEventListener('click', frame);
  addEventListener('resize', resize); resize(); frame();
  const metrics = root.querySelector<HTMLElement>('[data-role="metrics"]')!;
  let request = 0, disposed = false;
  const draw = (): void => {
    if (disposed) return;
    const now = performance.now(), delta = Math.min(.05, (now - last) / 1000); last = now;
    if (!paused) elapsed += delta * Number(animationBar.querySelector<HTMLSelectElement>('[data-role=speed]')?.value ?? 1);
    actors.forEach(actor => actor.sample(clip, elapsed));
    if (timeline && !paused) timeline.value = String(elapsed % duration);
    controls.update(); renderer.render(scene, camera);
    labels.forEach(label => { const p = label.point.clone().project(camera); label.element.style.left = `${(p.x * .5 + .5) * innerWidth}px`; label.element.style.top = `${(-p.y * .5 + .5) * innerHeight}px`; label.element.hidden = p.z > 1; });
    metrics.textContent = `${renderer.info.render.triangles.toLocaleString('pt-BR')} triângulos`;
    root.dataset.ready = 'true'; request = requestAnimationFrame(draw);
  };
  addEventListener('pagehide', () => {
    disposed = true; cancelAnimationFrame(request); removeEventListener('resize', resize); controls.dispose();
    actors.forEach(actor => actor.dispose());
    scene.traverse(node => { if (node instanceof Mesh) { node.geometry.dispose(); const materials = Array.isArray(node.material) ? node.material : [node.material]; materials.forEach(m => m.dispose()); } });
    rulerGeometry.dispose(); renderer.dispose();
  }, { once: true });
  draw();
}
