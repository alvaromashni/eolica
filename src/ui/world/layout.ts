import { TOWN } from '../palette';

export type Vec3 = readonly [number, number, number];

export interface KitPlacement {
  model: string;
  position: Vec3;
  rotationY?: number;
  scale?: Vec3;
  tint?: number;
}

export interface WorldLayout {
  readonly store: {
    width: number;
    depth: number;
    height: number;
    kit: readonly KitPlacement[];
  };
  readonly neighbors: readonly KitPlacement[];
  readonly road: readonly KitPlacement[];
}

const halfTurn = Math.PI;
const quarterTurn = Math.PI / 2;

/**
 * Planta em metros. A fachada abre para +Z; a avenida corre em X, depois de
 * uma calçada de 1 m, e a loja ocupa x=0..6 / z=-4..0.
 */
export const WORLD_LAYOUT: WorldLayout = {
  store: {
    width: 6,
    depth: 4,
    height: 3,
    kit: [
      { model: 'kit_parede_janela.glb', position: [0, 0, 0] },
      { model: 'kit_parede_porta.glb', position: [2, 0, 0] },
      { model: 'kit_parede_janela.glb', position: [4, 0, 0] },
      // A lateral segue da fachada (+Z) para o fundo (-Z). A origem fica na
      // face frontal, então o sinal precisa ser o mesmo nos dois lados.
      { model: 'kit_parede_janela.glb', position: [0, 0, 0], rotationY: quarterTurn },
      { model: 'kit_parede.glb', position: [0, 0, -2], rotationY: quarterTurn },
      { model: 'kit_parede.glb', position: [6, 0, 0], rotationY: quarterTurn },
      { model: 'kit_parede_janela.glb', position: [6, 0, -2], rotationY: quarterTurn },
      { model: 'kit_parede.glb', position: [2, 0, -4], rotationY: halfTurn },
      { model: 'kit_parede_janela.glb', position: [4, 0, -4], rotationY: halfTurn },
      { model: 'kit_parede.glb', position: [6, 0, -4], rotationY: halfTurn },
      { model: 'kit_canto.glb', position: [0, 0, 0] },
      { model: 'kit_canto.glb', position: [6, 0, 0] },
      { model: 'kit_canto.glb', position: [0, 0, -4] },
      { model: 'kit_canto.glb', position: [6, 0, -4] },
      { model: 'kit_telhado_2m.glb', position: [0, 3, 0] },
      { model: 'kit_telhado_2m.glb', position: [2, 3, 0] },
      { model: 'kit_telhado_2m.glb', position: [4, 3, 0] },
      { model: 'kit_telhado_2m.glb', position: [2, 3, -4], rotationY: halfTurn },
      { model: 'kit_telhado_2m.glb', position: [4, 3, -4], rotationY: halfTurn },
      { model: 'kit_telhado_2m.glb', position: [6, 3, -4], rotationY: halfTurn },
      { model: 'kit_telhado_ponta.glb', position: [0, 3, -2], rotationY: quarterTurn },
      { model: 'kit_telhado_ponta.glb', position: [6, 3, -2], rotationY: quarterTurn },
      { model: 'kit_calcada.glb', position: [0, 0, 1] },
      { model: 'kit_calcada.glb', position: [2, 0, 1] },
      { model: 'kit_calcada.glb', position: [4, 0, 1] },
    ],
  },

  // Casa vizinha esquerda: 3 módulos, com porta fechada reaproveitada.
  neighbors: [
    { model: 'kit_parede_janela.glb', position: [-6, 0, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_parede_porta.glb', position: [-4, 0, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [-2, 0, 0], tint: TOWN.reboco_sombra },
    { model: 'loja_porta.glb', position: [-3.5, 0, 0.06], tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [-6, 0, 0], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [-6, 0, -2], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [0, 0, 0], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [0, 0, -2], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [-4, 0, -4], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [-2, 0, -4], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [0, 0, -4], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [-6, 0, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [0, 0, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [-6, 0, -4], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [0, 0, -4], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [-6, 3, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [-4, 3, 0], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [-4, 3, -4], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [-2, 3, -4], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_ponta.glb', position: [-6, 3, -2], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_ponta.glb', position: [0, 3, -2], rotationY: quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [-6, 0, 1], tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [-4, 0, 1], tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [-2, 0, 1], tint: TOWN.reboco_sombra },

    // Casa vizinha direita: 2 módulos, cor musgo e janela + porta.
    { model: 'kit_parede_janela.glb', position: [6, 0, 0], tint: TOWN.musgo },
    { model: 'kit_parede_porta.glb', position: [8, 0, 0], tint: TOWN.musgo },
    { model: 'loja_porta.glb', position: [8.5, 0, 0.06], tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [6, 0, 0], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [6, 0, -2], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [10, 0, 0], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [10, 0, -2], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [8, 0, -4], rotationY: halfTurn, tint: TOWN.musgo },
    { model: 'kit_parede.glb', position: [10, 0, -4], rotationY: halfTurn, tint: TOWN.musgo },
    { model: 'kit_canto.glb', position: [6, 0, 0], tint: TOWN.musgo },
    { model: 'kit_canto.glb', position: [10, 0, 0], tint: TOWN.musgo },
    { model: 'kit_canto.glb', position: [6, 0, -4], tint: TOWN.musgo },
    { model: 'kit_canto.glb', position: [10, 0, -4], tint: TOWN.musgo },
    { model: 'kit_telhado_2m.glb', position: [6, 3, 0], tint: TOWN.musgo },
    { model: 'kit_telhado_2m.glb', position: [8, 3, 0], tint: TOWN.musgo },
    { model: 'kit_telhado_2m.glb', position: [8, 3, -4], rotationY: halfTurn, tint: TOWN.musgo },
    { model: 'kit_telhado_2m.glb', position: [10, 3, -4], rotationY: halfTurn, tint: TOWN.musgo },
    { model: 'kit_telhado_ponta.glb', position: [6, 3, -2], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_telhado_ponta.glb', position: [10, 3, -2], rotationY: quarterTurn, tint: TOWN.musgo },
    { model: 'kit_calcada.glb', position: [6, 0, 1], tint: TOWN.musgo },
    { model: 'kit_calcada.glb', position: [8, 0, 1], tint: TOWN.musgo },

    // Casas do outro lado da avenida: fachadas voltadas para -Z.
    { model: 'kit_parede_janela.glb', position: [-8, 0, 10], rotationY: halfTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-6, 0, 10], rotationY: halfTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-10, 0, 10], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-10, 0, 12], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-6, 0, 10], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-6, 0, 12], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-10, 0, 14], tint: TOWN.reboco },
    { model: 'kit_parede.glb', position: [-8, 0, 14], tint: TOWN.reboco },
    { model: 'kit_canto.glb', position: [-10, 0, 10], tint: TOWN.reboco },
    { model: 'kit_canto.glb', position: [-6, 0, 10], tint: TOWN.reboco },
    { model: 'kit_canto.glb', position: [-10, 0, 14], tint: TOWN.reboco },
    { model: 'kit_canto.glb', position: [-6, 0, 14], tint: TOWN.reboco },
    { model: 'kit_telhado_2m.glb', position: [-8, 3, 10], rotationY: halfTurn, tint: TOWN.reboco },
    { model: 'kit_telhado_2m.glb', position: [-6, 3, 10], rotationY: halfTurn, tint: TOWN.reboco },
    { model: 'kit_telhado_2m.glb', position: [-10, 3, 14], tint: TOWN.reboco },
    { model: 'kit_telhado_2m.glb', position: [-8, 3, 14], tint: TOWN.reboco },
    { model: 'kit_telhado_ponta.glb', position: [-10, 3, 12], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_telhado_ponta.glb', position: [-6, 3, 12], rotationY: -quarterTurn, tint: TOWN.reboco },
    { model: 'kit_calcada.glb', position: [-10, 0, 9], tint: TOWN.reboco },
    { model: 'kit_calcada.glb', position: [-8, 0, 9], tint: TOWN.reboco },

    { model: 'kit_parede.glb', position: [10, 0, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede_janela.glb', position: [12, 0, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [14, 0, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [8, 0, 10], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [8, 0, 12], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [14, 0, 10], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [14, 0, 12], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [8, 0, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [10, 0, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_parede.glb', position: [12, 0, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [8, 0, 10], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [14, 0, 10], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [8, 0, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_canto.glb', position: [14, 0, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [10, 3, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [12, 3, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [14, 3, 10], rotationY: halfTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [8, 3, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [10, 3, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_2m.glb', position: [12, 3, 14], tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_ponta.glb', position: [8, 3, 12], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_telhado_ponta.glb', position: [14, 3, 12], rotationY: -quarterTurn, tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [8, 0, 9], tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [10, 0, 9], tint: TOWN.reboco_sombra },
    { model: 'kit_calcada.glb', position: [12, 0, 9], tint: TOWN.reboco_sombra },
  ],

  // 30 m de comprimento no eixo X e 6 m de largura no eixo Z.
  road: Array.from({ length: 15 * 3 }, (_, index) => {
    const column = index % 15;
    const row = Math.floor(index / 15);
    return {
      model: 'kit_chao_rua.glb',
      position: [-14 + column * 2, 0, 4 + row * 2] as Vec3,
    };
  }),
};
