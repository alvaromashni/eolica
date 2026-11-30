import { availableNodes } from '../../engine/map';
import type { DungeonMap, MapNode } from '../../engine/map';
import type { MapNodeType } from '../../engine/types';
import { ensureArtDefs } from '../art/icons';
import { useEl } from '../art/svg';

// Mapa no estilo "Cripta em nanquim": folha de pergaminho, trilhas a tinta, nós desenhados.
const NODE_ICONS: Record<MapNodeType, string> = {
  combat: 'n-combat',
  elite: 'n-elite',
  chest: 'n-chest',
  event: 'n-event',
  campfire: 'n-campfire',
  boss: 'n-boss',
};

const NODE_LABELS: Record<MapNodeType, string> = {
  combat: 'Combate',
  elite: 'Elite',
  chest: 'Baú',
  event: 'Evento',
  campfire: 'Fogueira',
  boss: 'Chefe',
};

const ROW_HEIGHT = 92;
const TOP_PAD = 48;
const BOTTOM_PAD = 48;

export interface MapRenderOptions {
  map: DungeonMap;
  completedNodeIds: readonly string[];
  dungeonName: string;
  onSelectNode: (nodeId: string) => void;
}

export function renderDungeonMap(options: MapRenderOptions): HTMLElement {
  const { map, completedNodeIds, dungeonName, onSelectNode } = options;
  ensureArtDefs();

  const wrapper = document.createElement('section');
  wrapper.className = 'map-screen';
  wrapper.setAttribute('aria-label', `Mapa da ${dungeonName}`);

  const header = document.createElement('div');
  header.className = 'map-header';

  const title = document.createElement('h1');
  title.className = 'map-title';
  title.textContent = dungeonName;

  const subtitle = document.createElement('p');
  subtitle.className = 'map-subtitle';
  subtitle.textContent = 'Escolha o próximo nó para avançar até o chefe.';

  header.append(title, subtitle);
  wrapper.append(header);

  const available = new Set(availableNodes(map, map.currentNodeId).map((n) => n.id));
  const completed = new Set(completedNodeIds);

  // Conta nós por andar para distribuir colunas em %.
  const countByFloor = new Map<number, number>();
  for (const node of map.nodes) {
    countByFloor.set(node.floor, (countByFloor.get(node.floor) ?? 0) + 1);
  }

  const totalFloors = map.floorCount + 1;
  const canvasHeight = TOP_PAD + BOTTOM_PAD + (totalFloors - 1) * ROW_HEIGHT;

  const posById = new Map<string, { xPct: number; yPx: number }>();
  for (const node of map.nodes) {
    const count = countByFloor.get(node.floor) ?? 1;
    const xPct = ((node.column + 1) / (count + 1)) * 100;
    const yPx = TOP_PAD + (map.floorCount - node.floor) * ROW_HEIGHT;
    posById.set(node.id, { xPct, yPx });
  }

  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'map-scroll';

  const canvas = document.createElement('div');
  canvas.className = 'map-canvas';
  canvas.style.height = `${canvasHeight}px`;

  // SVG de conexões entre nós.
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'map-lines');
  svg.setAttribute('viewBox', `0 0 100 ${canvasHeight}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  for (const node of map.nodes) {
    const from = posById.get(node.id)!;
    for (const targetId of node.nextIds) {
      const to = posById.get(targetId);
      if (!to) continue;

      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(from.xPct));
      line.setAttribute('y1', String(from.yPx));
      line.setAttribute('x2', String(to.xPct));
      line.setAttribute('y2', String(to.yPx));
      line.setAttribute('vector-effect', 'non-scaling-stroke');

      const isActiveEdge = node.id === map.currentNodeId && available.has(targetId);
      const isTraversed = completed.has(node.id) && (completed.has(targetId) || targetId === map.currentNodeId);
      line.setAttribute(
        'class',
        isActiveEdge
          ? 'map-edge is-active'
          : isTraversed
            ? 'map-edge is-traversed'
            : 'map-edge',
      );
      svg.append(line);
    }
  }
  canvas.append(svg);

  // Botões dos nós.
  const renderNode = (node: MapNode) => {
    const pos = posById.get(node.id)!;
    const isAvailable = available.has(node.id);
    const isCurrent = node.id === map.currentNodeId;
    const isCompleted = completed.has(node.id);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `map-node type-${node.type}`;
    btn.dataset.nodeId = node.id;
    btn.dataset.nodeType = node.type;
    btn.style.left = `${pos.xPct}%`;
    btn.style.top = `${pos.yPx}px`;

    if (isAvailable) {
      btn.classList.add('is-available');
    } else {
      btn.disabled = true;
    }
    if (isCurrent) {
      btn.classList.add('is-current');
    }
    if (isCompleted && !isCurrent) {
      btn.classList.add('is-completed');
    }

    btn.dataset.floor = String(node.floor);
    btn.dataset.state = isCurrent
      ? 'current'
      : isAvailable
        ? 'available'
        : isCompleted
          ? 'completed'
          : 'locked';

    const icon = document.createElement('span');
    icon.className = 'map-node-icon';
    icon.append(useEl(NODE_ICONS[node.type], ''));

    const label = document.createElement('span');
    label.className = 'map-node-label';
    label.textContent = NODE_LABELS[node.type];

    btn.append(icon, label);
    btn.setAttribute('aria-label', `${NODE_LABELS[node.type]} — andar ${node.floor + 1}`);

    if (isAvailable) {
      btn.addEventListener('click', () => onSelectNode(node.id));
    }

    canvas.append(btn);
  };

  for (const node of map.nodes) {
    renderNode(node);
  }

  scrollWrap.append(canvas);
  wrapper.append(scrollWrap);

  // Abre o mapa onde o jogador está (a trilha começa embaixo).
  requestAnimationFrame(() => {
    const target = canvas.querySelector<HTMLElement>('[data-state="available"]');
    if (target) {
      scrollWrap.scrollTop = target.offsetTop - scrollWrap.clientHeight / 2;
    }
  });
  return wrapper;
}
