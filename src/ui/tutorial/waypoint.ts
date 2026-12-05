// Marcador de destino no mundo 3D: lampião sobre o destino ou seta na borda da tela.
import './tutorial.css';

export interface WaypointTarget {
  x: number;
  y: number;
  z: number;
  label: string;
}

export interface WaypointInput {
  player: { x: number; z: number; yaw: number };
  target: { x: number; z: number };
  /** Projeção do destino na tela (de scene.projectWorldPoint). */
  projected: { x: number; y: number; visible: boolean } | null;
  viewport: { width: number; height: number };
  /** Respiro das bordas e da HUD, em px. */
  inset?: { top: number; right: number; bottom: number; left: number };
}

export interface WaypointView {
  mode: 'marker' | 'arrow';
  x: number;
  y: number;
  /** Rotação da seta em graus (0 = para cima). */
  angle: number;
  distance: number;
}

const DEFAULT_INSET = { top: 140, right: 70, bottom: 110, left: 70 };

/** Ângulo (rad) do destino em relação à frente do jogador: 0 = à frente, + = direita. */
export function relativeBearing(
  player: { x: number; z: number; yaw: number },
  target: { x: number; z: number },
): number {
  const dx = target.x - player.x;
  const dz = target.z - player.z;
  const forward = dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw);
  const right = dx * Math.cos(player.yaw) + dz * -Math.sin(player.yaw);
  return Math.atan2(right, forward);
}

export function computeWaypointView(input: WaypointInput): WaypointView {
  const { player, target, projected, viewport } = input;
  const inset = input.inset ?? DEFAULT_INSET;
  const distance = Math.hypot(target.x - player.x, target.z - player.z);
  const bearing = relativeBearing(player, target);
  const inFront = Math.cos(bearing) > 0;

  const minX = inset.left;
  const maxX = Math.max(minX + 1, viewport.width - inset.right);
  const minY = inset.top;
  const maxY = Math.max(minY + 1, viewport.height - inset.bottom);

  if (projected && projected.visible && inFront) {
    return {
      mode: 'marker',
      x: Math.min(maxX, Math.max(minX, projected.x)),
      y: Math.min(maxY, Math.max(minY, projected.y)),
      angle: 0,
      distance,
    };
  }

  // Fora da tela: seta na borda, na direção do destino (como uma bússola).
  const vx = Math.sin(bearing);
  const vy = -Math.cos(bearing);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const halfW = (maxX - minX) / 2;
  const halfH = (maxY - minY) / 2;
  const tx = Math.abs(vx) > 1e-6 ? halfW / Math.abs(vx) : Infinity;
  const ty = Math.abs(vy) > 1e-6 ? halfH / Math.abs(vy) : Infinity;
  const t = Math.min(tx, ty);
  return {
    mode: 'arrow',
    x: cx + vx * t,
    y: cy + vy * t,
    angle: (bearing * 180) / Math.PI,
    distance,
  };
}

export function formatDistance(meters: number): string {
  return `${Math.max(0, Math.round(meters))} m`;
}

const LANTERN_SVG = `<svg viewBox="0 0 40 58" aria-hidden="true">
  <path class="wl-ring" d="M14 9 Q14 2 20 2 Q26 2 26 9" fill="none"/>
  <path class="wl-cap" d="M9 14 L13 8 H27 L31 14 Z"/>
  <path class="wl-glass" d="M10 14 H30 L33 42 H7 Z"/>
  <path class="wl-flame" d="M20 20 C25 26 25 33 20 37 C15 33 15 26 20 20 Z"/>
  <path class="wl-base" d="M6 42 H34 L31 50 H9 Z"/>
</svg>`;

export interface WaypointMarkerHandle {
  element: HTMLElement;
  update(view: WaypointView | null, label: string): void;
  destroy(): void;
}

/** DOM do marcador: monte uma vez e chame update() a cada quadro. */
export function createWaypointMarker(parent: HTMLElement): WaypointMarkerHandle {
  const root = document.createElement('div');
  root.className = 'waypoint';
  root.dataset.role = 'tutorial-waypoint';
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');

  const lantern = document.createElement('div');
  lantern.className = 'waypoint-lantern';
  lantern.innerHTML = LANTERN_SVG;
  const arrow = document.createElement('div');
  arrow.className = 'waypoint-arrow';
  const chip = document.createElement('div');
  chip.className = 'waypoint-chip';
  const name = document.createElement('span');
  name.className = 'waypoint-name';
  const dist = document.createElement('span');
  dist.className = 'waypoint-dist';
  chip.append(name, dist);
  root.append(lantern, arrow, chip);
  parent.append(root);

  let lastKey = '';
  return {
    element: root,
    update(view, label): void {
      if (!view) {
        if (!root.hidden) root.hidden = true;
        return;
      }
      root.hidden = false;
      root.dataset.mode = view.mode;
      root.style.transform = `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px)`;
      arrow.style.transform = `rotate(${Math.round(view.angle)}deg)`;
      const key = `${label}|${formatDistance(view.distance)}`;
      if (key !== lastKey) {
        lastKey = key;
        name.textContent = label;
        dist.textContent = formatDistance(view.distance);
      }
    },
    destroy(): void {
      root.remove?.();
    },
  };
}
