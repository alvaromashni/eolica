import { createRng } from './rng';
import type { Rng } from './rng';
import type { Dungeon, MapNodeType, RegularMapNodeType } from './types';

export interface MapNode {
  id: string;
  floor: number;
  column: number;
  type: MapNodeType;
  nextIds: string[];
  visited: boolean;
}

export interface DungeonMap {
  dungeonId: string;
  floorCount: number;
  nodes: MapNode[];
  currentNodeId: string | null;
}

export type MoveResult =
  | { ok: true; map: DungeonMap; node: MapNode }
  | { ok: false; map: DungeonMap; reason: 'node_not_available' };

const REGULAR_TYPES: readonly RegularMapNodeType[] = [
  'combat',
  'elite',
  'chest',
  'event',
  'campfire',
];

function pickWeightedNodeType(
  weights: Record<RegularMapNodeType, number>,
  excluded: ReadonlySet<RegularMapNodeType>,
  rng: Rng,
): RegularMapNodeType {
  const candidates: Array<{ type: RegularMapNodeType; weight: number }> = [];
  let total = 0;
  for (const type of REGULAR_TYPES) {
    if (excluded.has(type)) {
      continue;
    }
    const weight = weights[type];
    if (weight > 0) {
      candidates.push({ type, weight });
      total += weight;
    }
  }

  if (candidates.length === 0 || total <= 0) {
    return 'combat';
  }

  let roll = rng.next() * total;
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll < 0) {
      return candidate.type;
    }
  }

  return candidates[candidates.length - 1]!.type;
}

function connectFloors(currentCount: number, nextCount: number, rng: Rng): number[][] {
  const edges: number[][] = Array.from({ length: currentCount }, () => []);

  if (nextCount === 1) {
    for (let i = 0; i < currentCount; i += 1) {
      edges[i]!.push(0);
    }
    return edges;
  }

  // Passo 1: caminhada monótona de (0, 0) até (currentCount - 1, nextCount - 1).
  // Garante cobertura total de entradas/saídas, |i - j| <= 1 e zero cruzamentos.
  let i = 0;
  let j = 0;
  edges[0]!.push(0);

  while (i < currentCount - 1 || j < nextCount - 1) {
    const options: Array<[number, number]> = [];
    const remainingColsAfterDown = currentCount - 1 - (i + 1);
    const remainingTargetsAtJ = nextCount - 1 - j;
    const canCoverAfterDown = remainingTargetsAtJ <= remainingColsAfterDown + 1;

    const canDiag = i + 1 < currentCount && j + 1 < nextCount && Math.abs(i + 1 - (j + 1)) <= 1;
    const canDown =
      i + 1 < currentCount && Math.abs(i + 1 - j) <= 1 && canCoverAfterDown;
    const canRight =
      j + 1 < nextCount && Math.abs(i - (j + 1)) <= 1 && edges[i]!.length < 2;

    if (canDiag) options.push([i + 1, j + 1]);
    if (canDown) options.push([i + 1, j]);
    if (canRight) options.push([i, j + 1]);

    // Fallback seguro caso o limite de 2 arestas bloqueie o último avanço em j.
    if (options.length === 0) {
      if (i + 1 < currentCount) {
        options.push([i + 1, j]);
      } else if (j + 1 < nextCount) {
        options.push([i, j + 1]);
      }
    }

    const [nextI, nextJ] = rng.pick(options);
    i = nextI;
    j = nextJ;
    if (!edges[i]!.includes(j)) {
      edges[i]!.push(j);
    }
  }

  // Passo 2: opcionalmente adiciona uma 2ª conexão vizinha sem cruzar arestas.
  for (let col = 0; col < currentCount; col += 1) {
    const list = edges[col]!;
    if (list.length >= 2) {
      continue;
    }

    const currentTarget = list[0]!;
    const minAllowed = col > 0 ? Math.max(...edges[col - 1]!) : 0;
    const maxAllowed = col + 1 < currentCount ? Math.min(...edges[col + 1]!) : nextCount - 1;

    const extras: number[] = [];
    for (const candidate of [currentTarget - 1, currentTarget + 1]) {
      if (
        candidate >= minAllowed &&
        candidate <= maxAllowed &&
        candidate >= 0 &&
        candidate < nextCount &&
        Math.abs(col - candidate) <= 1 &&
        !list.includes(candidate)
      ) {
        extras.push(candidate);
      }
    }

    if (extras.length > 0 && rng.next() < 0.5) {
      list.push(rng.pick(extras));
      list.sort((a, b) => a - b);
    }
  }

  return edges;
}

export function generateDungeonMap(seed: number, dungeon: Dungeon): DungeonMap {
  const rng = createRng(seed);
  const floorCount = rng.int(dungeon.floors.min, dungeon.floors.max);
  const floors: MapNode[][] = [];

  for (let floor = 0; floor < floorCount; floor += 1) {
    const count = rng.int(dungeon.nodesPerFloor.min, dungeon.nodesPerFloor.max);
    const row: MapNode[] = [];
    let hasChest = false;

    for (let col = 0; col < count; col += 1) {
      let type: MapNodeType;
      if (floor === 0) {
        type = 'combat';
      } else if (floor === floorCount - 1) {
        type = 'campfire';
      } else {
        const excluded = new Set<RegularMapNodeType>();
        if (floor <= 1) {
          excluded.add('elite');
        }
        if (hasChest) {
          excluded.add('chest');
        }
        type = pickWeightedNodeType(dungeon.nodeWeights, excluded, rng);
        if (type === 'chest') {
          hasChest = true;
        }
      }

      row.push({
        id: `f${floor}_c${col}`,
        floor,
        column: col,
        type,
        nextIds: [],
        visited: false,
      });
    }

    floors.push(row);
  }

  // Andar final: somente o chefe.
  const bossNode: MapNode = {
    id: `f${floorCount}_c0`,
    floor: floorCount,
    column: 0,
    type: 'boss',
    nextIds: [],
    visited: false,
  };
  floors.push([bossNode]);

  // Conecta cada andar ao seguinte.
  for (let floor = 0; floor < floorCount; floor += 1) {
    const currentRow = floors[floor]!;
    const nextRow = floors[floor + 1]!;
    const edges = connectFloors(currentRow.length, nextRow.length, rng);

    for (let col = 0; col < currentRow.length; col += 1) {
      currentRow[col]!.nextIds = edges[col]!.map((targetCol) => nextRow[targetCol]!.id);
    }
  }

  return {
    dungeonId: dungeon.id,
    floorCount,
    nodes: floors.flat(),
    currentNodeId: null,
  };
}

export function availableNodes(map: DungeonMap, currentNodeId: string | null): MapNode[] {
  if (currentNodeId === null) {
    return map.nodes.filter((node) => node.floor === 0);
  }
  const current = map.nodes.find((node) => node.id === currentNodeId);
  if (!current) {
    return [];
  }
  const nextSet = new Set(current.nextIds);
  return map.nodes.filter((node) => nextSet.has(node.id));
}

export function moveTo(map: DungeonMap, nodeId: string): MoveResult {
  const reachable = availableNodes(map, map.currentNodeId);
  const target = reachable.find((node) => node.id === nodeId);
  if (!target) {
    return { ok: false, map, reason: 'node_not_available' };
  }

  const nextNodes = map.nodes.map((node) =>
    node.id === nodeId
      ? { ...node, nextIds: [...node.nextIds], visited: true }
      : { ...node, nextIds: [...node.nextIds] },
  );

  const nextMap: DungeonMap = {
    dungeonId: map.dungeonId,
    floorCount: map.floorCount,
    nodes: nextNodes,
    currentNodeId: nodeId,
  };

  const movedNode = nextNodes.find((n) => n.id === nodeId)!;
  return { ok: true, map: nextMap, node: movedNode };
}
