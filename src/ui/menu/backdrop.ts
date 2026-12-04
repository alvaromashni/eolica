import customers from '../../data/customers.json';
import { prefersReducedMotion } from '../juice';
import type { NpcHandle, WorldScene } from '../world/scene';

export interface MenuBackdropOptions {
  /** false quando o jogador escolheu o modo 2D: fica só o cenário pintado. */
  world3d: boolean;
  /** Permite trocar a criação da cena (testes). */
  sceneFactory?: (canvas: HTMLCanvasElement) => Promise<WorldScene>;
}

export interface MenuBackdropHandle {
  destroy(): void;
}

interface Walker {
  id: string;
  handle: NpcHandle | null;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  minX: number;
  maxX: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Cenário pintado: céu de fim de tarde, colinas e telhados em camadas. Cores vêm do CSS (palette.css). */
function createPaintedBackdrop(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'menu-painted';
  wrap.setAttribute('aria-hidden', 'true');

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.classList.add('menu-painted-svg');

  const add = (cls: string, d: string): void => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', cls);
    path.setAttribute('d', d);
    svg.append(path);
  };

  const sun = document.createElementNS(SVG_NS, 'circle');
  sun.setAttribute('class', 'paint-sun');
  sun.setAttribute('cx', '1120');
  sun.setAttribute('cy', '420');
  sun.setAttribute('r', '120');
  svg.append(sun);

  add('paint-hill-far', 'M0 560 L180 470 L340 540 L520 450 L720 540 L900 470 L1120 560 L1320 480 L1600 560 L1600 900 L0 900 Z');
  add('paint-hill-mid', 'M0 650 L220 570 L420 640 L640 560 L860 650 L1080 580 L1300 650 L1600 590 L1600 900 L0 900 Z');
  // Telhados da vila
  add('paint-roof-a', 'M760 640 L860 560 L960 640 Z M780 640 H940 V720 H780 Z');
  add('paint-roof-b', 'M980 650 L1090 560 L1200 650 Z M1000 650 H1180 V730 H1000 Z');
  add('paint-roof-c', 'M1240 660 L1330 590 L1420 660 Z M1256 660 H1404 V736 H1256 Z');
  add('paint-hill-near', 'M0 760 L260 700 L520 750 L820 710 L1120 760 L1400 710 L1600 750 L1600 900 L0 900 Z');
  add('paint-road', 'M0 820 L1600 790 L1600 900 L0 900 Z');
  wrap.append(svg);
  return wrap;
}

function pickCustomerIds(): string[] {
  const ids = (customers as Array<{ id: string }>).map((c) => c.id);
  return ids.length > 0 ? ids : ['aventureiro'];
}

export function createMenuBackdrop(
  host: HTMLElement,
  options: MenuBackdropOptions,
): MenuBackdropHandle {
  const layer = document.createElement('div');
  layer.className = 'menu-backdrop';
  layer.dataset.ready = 'false';
  layer.setAttribute('aria-hidden', 'true');

  const painted = createPaintedBackdrop();
  const canvas = document.createElement('canvas');
  canvas.className = 'menu-backdrop-canvas';
  const veil = document.createElement('div');
  veil.className = 'menu-backdrop-veil';
  layer.append(painted, canvas, veil);
  host.prepend(layer);

  let destroyed = false;
  let scene: WorldScene | null = null;
  let raf = 0;
  let startedAt = 0;
  let lastTime = 0;
  let mouseX = 0;
  let mouseY = 0;
  let smoothX = 0;
  let smoothY = 0;
  const walkers: Walker[] = [];

  const onMouseMove = (event: MouseEvent): void => {
    mouseX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    mouseY = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  };
  const onResize = (): void => {
    scene?.resize(window.innerWidth, window.innerHeight);
  };

  function aim(
    pos: { x: number; y: number; z: number },
    target: { x: number; y: number; z: number },
  ): { yaw: number; pitch: number } {
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  function updateCamera(time: number, reduced: boolean): void {
    if (!scene) return;
    const t = reduced ? 0 : (time - startedAt) / 1000;
    // Plano aberto da praça: a loja e a torre à direita do menu, os clientes passando na frente.
    // O vai e vem fica entre x -1.6 e 0.6: mais à esquerda o beiral da casa vizinha entra no quadro.
    const sway = Math.sin(t * 0.07);
    const pos = {
      x: -0.5 + sway * 1.1,
      y: 2.2 + Math.sin(t * 0.11) * 0.12,
      z: 10 - Math.cos(t * 0.05) * 0.25,
    };
    const target = { x: 3.0 + sway * 0.4, y: 1.9, z: -1 };
    const base = aim(pos, target);
    let yaw = base.yaw;
    let pitch = base.pitch;
    if (!reduced) {
      const maxAngle = (3.5 * Math.PI) / 180;
      yaw -= smoothX * maxAngle;
      pitch -= smoothY * maxAngle * 0.6;
    }
    scene.setCamera(pos, yaw, pitch);
  }

  function updateWalkers(dt: number): void {
    if (!scene) return;
    for (const w of walkers) {
      w.x += w.dir * w.speed * dt;
      if (w.x > w.maxX) {
        w.x = w.maxX;
        w.dir = -1;
      } else if (w.x < w.minX) {
        w.x = w.minX;
        w.dir = 1;
      }
      const heading = w.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      if (!w.handle) w.handle = scene.spawnNpc(w.id);
      scene.moveNpc(w.handle, { x: w.x, z: w.z }, heading, true, w.speed);
    }
  }

  function tick(time: number): void {
    if (destroyed) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden || !scene) return;
    const reduced = prefersReducedMotion();
    const dt = Math.min(0.1, Math.max(0, (time - lastTime) / 1000));
    lastTime = time;
    smoothX += (mouseX - smoothX) * Math.min(1, dt * 2.5);
    smoothY += (mouseY - smoothY) * Math.min(1, dt * 2.5);
    updateCamera(time, reduced);
    if (!reduced) updateWalkers(dt);
  }

  function initWalkers(): void {
    const ids = pickCustomerIds();
    const lanes = [
      { z: 3.9, x: -9, min: -13, max: 12, speed: 1.1 },
      { z: 5.8, x: 8, min: -12, max: 13, speed: 0.9 },
      { z: 4.6, x: -2, min: -10, max: 10, speed: 1.25 },
    ];
    lanes.forEach((lane, i) => {
      walkers.push({
        id: ids[i % ids.length]!,
        handle: null,
        x: lane.x,
        z: lane.z,
        dir: i % 2 === 0 ? 1 : -1,
        speed: lane.speed,
        minX: lane.min,
        maxX: lane.max,
      });
    });
  }

  if (options.world3d) {
    const factory =
      options.sceneFactory ??
      (async (target: HTMLCanvasElement): Promise<WorldScene> => {
        const mod = await import('../world/scene');
        return mod.createWorldScene(target, { fieldOfView: 60 });
      });
    void factory(canvas)
      .then((created) => {
        if (destroyed) {
          created.dispose();
          return;
        }
        scene = created;
        scene.resize(window.innerWidth, window.innerHeight);
        initWalkers();
        startedAt = performance.now();
        lastTime = startedAt;
        updateCamera(startedAt, prefersReducedMotion());
        updateWalkers(0);
        window.addEventListener('mousemove', onMouseMove, { passive: true });
        window.addEventListener('resize', onResize);
        raf = requestAnimationFrame(tick);
        // Dá um quadro para a cena desenhar antes do fade-in.
        requestAnimationFrame(() => {
          if (!destroyed) layer.dataset.ready = 'true';
        });
      })
      .catch(() => {
        // Sem WebGL ou falha ao carregar: o cenário pintado fica como definitivo.
        layer.dataset.ready = 'false';
        canvas.hidden = true;
      });
  } else {
    canvas.hidden = true;
  }

  return {
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      if (scene) {
        for (const w of walkers) {
          if (w.handle) scene.removeNpc(w.handle);
        }
        scene.dispose();
        scene = null;
      }
      layer.remove();
    },
  };
}
