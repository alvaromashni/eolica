import { availableNodes } from '../../engine/map';
import type { DungeonMap, MapNode } from '../../engine/map';
import type { MapNodeType } from '../../engine/types';
import { ensureArtDefs } from '../art/icons';
import { useEl } from '../art/svg';
import './map.css';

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

const NODE_HINTS: Record<MapNodeType, string> = {
  combat: 'Luta contra inimigos.',
  elite: 'Luta contra um inimigo mais forte.',
  chest: 'Ouro e, às vezes, um item. Sem luta.',
  event: 'Uma escolha com risco e recompensa.',
  campfire: 'Descansar ou melhorar uma carta.',
  boss: 'O chefe da masmorra, no topo.',
};

const LEGEND_ORDER: readonly MapNodeType[] = ['combat', 'elite', 'event', 'campfire', 'chest', 'boss'];

export interface MapRenderOptions {
  map: DungeonMap;
  completedNodeIds: readonly string[];
  dungeonName: string;
  onSelectNode: (nodeId: string) => void;
}

function createLegend(): HTMLElement {
  const legend = document.createElement('details');
  legend.className = 'map-legend';
  legend.dataset.role = 'map-legend';
  // Aberta em telas largas, recolhida no celular.
  legend.open = typeof window === 'undefined' || window.innerWidth >= 900;

  const summary = document.createElement('summary');
  summary.textContent = 'Legenda';
  legend.append(summary);

  const list = document.createElement('ul');
  for (const type of LEGEND_ORDER) {
    const li = document.createElement('li');
    li.dataset.nodeType = type;
    const icon = document.createElement('span');
    icon.className = 'map-legend-icon';
    icon.append(useEl(NODE_ICONS[type], ''));
    const text = document.createElement('span');
    text.className = 'map-legend-text';
    const name = document.createElement('strong');
    name.textContent = NODE_LABELS[type];
    text.append(name, document.createTextNode(` ${NODE_HINTS[type]}`));
    li.append(icon, text);
    list.append(li);
  }
  const states: Array<[string, string, string]> = [
    ['available', 'Brilhando', 'Dá para ir agora.'],
    ['completed', 'Riscado', 'Já visitado.'],
    ['trail', 'Traço cheio', 'Caminho já percorrido.'],
  ];
  for (const [kind, name, hint] of states) {
    const li = document.createElement('li');
    li.dataset.legendState = kind;
    const swatch = document.createElement('span');
    swatch.className = `map-legend-swatch is-${kind}`;
    const text = document.createElement('span');
    text.className = 'map-legend-text';
    const strong = document.createElement('strong');
    strong.textContent = name;
    text.append(strong, document.createTextNode(` ${hint}`));
    li.append(swatch, text);
    list.append(li);
  }
  legend.append(list);
  return legend;
}

export function renderDungeonMap(options: MapRenderOptions): HTMLElement {
  const { map, completedNodeIds, dungeonName, onSelectNode } = options;
  ensureArtDefs();

  const wrapper = document.createElement('section');
  wrapper.className = 'map-screen';
  wrapper.setAttribute('aria-label', `Mapa da ${dungeonName}`);

  const board = document.createElement('div');
  board.className = 'map-board';
  const sheet = document.createElement('div');
  sheet.className = 'map-sheet';
  board.append(sheet);

  const header = document.createElement('div');
  header.className = 'map-header';

  const title = document.createElement('h1');
  title.className = 'map-title';
  title.textContent = dungeonName;

  const subtitle = document.createElement('p');
  subtitle.className = 'map-subtitle';
  subtitle.textContent = 'Escolha um caminho. O chefe espera no topo.';

  header.append(title, subtitle);
  sheet.append(header);

  const available = new Set(availableNodes(map, map.currentNodeId).map((n) => n.id));
  const completed = new Set(completedNodeIds);

  // Conta nós por andar para distribuir colunas em %.
  const countByFloor = new Map<number, number>();
  for (const node of map.nodes) {
    countByFloor.set(node.floor, (countByFloor.get(node.floor) ?? 0) + 1);
  }

  // Posições em %: o mapa estica para caber na altura útil e só rola em telas muito baixas.
  const posById = new Map<string, { xPct: number; yPct: number }>();
  for (const node of map.nodes) {
    const count = countByFloor.get(node.floor) ?? 1;
    const xPct = ((node.column + 1) / (count + 1)) * 100;
    const yPct = map.floorCount === 0 ? 50 : ((map.floorCount - node.floor) / map.floorCount) * 100;
    posById.set(node.id, { xPct, yPct });
  }

  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'map-scroll';

  const canvas = document.createElement('div');
  canvas.className = 'map-canvas';
  canvas.style.setProperty('--floors', String(map.floorCount + 1));

  // SVG de conexões entre nós.
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'map-lines');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');

  for (const node of map.nodes) {
    const from = posById.get(node.id)!;
    for (const targetId of node.nextIds) {
      const to = posById.get(targetId);
      if (!to) continue;

      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(from.xPct));
      line.setAttribute('y1', String(from.yPct));
      line.setAttribute('x2', String(to.xPct));
      line.setAttribute('y2', String(to.yPct));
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
    btn.style.top = `${pos.yPct}%`;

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
    label.setAttribute('role', 'tooltip');

    btn.append(icon, label);
    const stateText = isCurrent ? 'você está aqui' : isAvailable ? 'disponível' : isCompleted ? 'visitado' : 'bloqueado';
    btn.setAttribute('aria-label', `${NODE_LABELS[node.type]}, andar ${node.floor + 1}, ${stateText}. ${NODE_HINTS[node.type]}`);

    if (isAvailable) {
      btn.addEventListener('click', () => onSelectNode(node.id));
    }

    canvas.append(btn);
  };

  for (const node of map.nodes) {
    renderNode(node);
  }

  scrollWrap.append(canvas);
  sheet.append(scrollWrap);

  wrapper.append(board, createLegend());

  // Se o mapa não couber, rola para mostrar os nós escolhíveis (a trilha começa embaixo).
  requestAnimationFrame(() => {
    const target = canvas.querySelector<HTMLElement>('[data-state="available"]');
    if (!target || scrollWrap.scrollHeight <= scrollWrap.clientHeight + 2) return;
    const top = target.offsetTop - scrollWrap.clientHeight * 0.65;
    scrollWrap.scrollTop = Math.max(0, top);
  });
  return wrapper;
}
