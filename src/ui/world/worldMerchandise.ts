import { ExtrudeGeometry, Group, LatheGeometry, MeshStandardMaterial, Shape, TorusGeometry, Vector2 } from 'three';
import { TOWN as C } from '../palette';
import { LowPolyBatch } from './meshBatch';

type Point = readonly [number, number];
type Builder = (b: LowPolyBatch) => void;

function poly(b: LowPolyBatch, points: readonly Point[], color: number, depth = .06, z = 0): void {
  const shape = new Shape(points.map((p) => new Vector2(...p)));
  shape.closePath();
  b.add(new ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 }).translate(0, 0, -depth / 2), color, [0, 0, z]);
}
function lathe(b: LowPolyBatch, points: readonly Point[], color: number): void {
  b.add(new LatheGeometry(points.map((p) => new Vector2(...p)), 8), color, [0, 0, 0]);
}
function leaf(b: LowPolyBatch, x: number, y: number, z = .025): void {
  poly(b, [[x, y], [x - .015, y + .065], [x + .055, y + .09], [x + .065, y + .045]], C.musgo, .022, z);
}
function bottle(b: LowPolyBatch, liquid: number, open = false): void {
  // Opaque faceted glass keeps a single draw call and no transparency sorting.
  lathe(b, [[0, 0], [.075, .015], [.12, .09], [.11, .17], [0, .17]], liquid);
  lathe(b, [[.11, .17], [.11, .19], [.042, .26], [.042, .32], [0, .32]], C.agua);
  b.beam([-.066, .15, .092], [-.07, .22, .06], .014, C.cristal);
  if (!open) b.cylinder([0, .34, 0], .049, .041, .075, C.madeira, 8);
}
function sword(b: LowPolyBatch): void {
  poly(b, [[-.024, .13], [-.035, .43], [0, .54], [.035, .43], [.024, .13]], C.ferro_claro, .038);
  poly(b, [[0, .14], [0, .52], [.035, .43], [.024, .13]], C.agua, .008, .023);
  b.box([.19, .035, .06], [0, .135, .005], C.ouro);
  b.cylinder([0, .067, 0], .024, .026, .1, C.madeira_escura, 6);
  b.orb([0, .015, 0], [.035, .025, .025], C.ouro);
}
function flame(b: LowPolyBatch, x = 0, y = 0, size = 1): void {
  const points: Point[] = [[-.045, .02], [-.08, .09], [-.035, .14], [-.02, .09], [.025, .22], [.04, .14], [.08, .1], [.055, .025]];
  poly(b, points.map(([xx, yy]) => [x + xx * size, y + yy * size]), C.telha, .035, .032);
  poly(b, [[x - .025 * size, y + .04 * size], [x + .018 * size, y + .13 * size], [x + .035 * size, y + .05 * size]], C.lampiao, .01, .057);
}
function heart(b: LowPolyBatch, dragon = false): void {
  poly(b, [[0, .28], [-.07, .34], [-.14, .3], [-.15, .22], [-.1, .14], [0, .025], [.11, .14], [.15, .23], [.12, .31], [.05, .34]], dragon ? C.sangue : C.ouro, .13);
  poly(b, [[0, .28], [.05, .34], [.12, .31], [.15, .23], [.11, .14], [0, .025], [.045, .18]], dragon ? C.tecido_vinho : C.lampiao, .012, .072);
  if (dragon) {
    poly(b, [[-.07, .3], [-.1, .4], [-.025, .34]], C.sangue, .045);
    poly(b, [[.07, .3], [.1, .4], [.025, .34]], C.sangue, .045);
    b.beam([0, .29, .09], [.04, .21, .09], .025, C.lampiao);
    b.beam([.04, .21, .09], [-.02, .14, .09], .025, C.telha);
  } else {
    b.beam([-.1, .32, .09], [.09, .23, .1], .035, C.madeira);
    b.beam([.09, .23, .1], [-.05, .09, .095], .035, C.madeira);
    b.beam([-.05, .09, .095], [.03, .045, .09], .03, C.madeira);
    leaf(b, 0, .33, .015);
  }
}
const BUILDERS: Record<string, Builder> = {
  pocao_menor(b) { bottle(b, C.musgo); b.orb([-.04, .13, .113], [.018, .018, .012], C.cristal); },
  vela_de_sebo(b) {
    lathe(b, [[0, 0], [.12, .01], [.13, .03], [.08, .05], [0, .05]], C.ferro);
    b.cylinder([0, .17, 0], .055, .065, .27, C.osso, 8);
    b.beam([-.035, .29, .043], [-.035, .22, .055], .022, C.osso);
    b.beam([.035, .28, .041], [.035, .24, .05], .02, C.osso);
    flame(b, 0, .29, .55);
  },
  anel_de_cobre(b) {
    b.add(new TorusGeometry(.09, .025, 5, 12), C.telha, [0, .14, 0], [1, 1.15, 1], -.25);
    b.orb([-.065, .2, .016], [.028, .027, .017], C.musgo);
  },
  amuleto_de_osso(b) {
    b.add(new TorusGeometry(.11, .009, 3, 10, Math.PI * 1.65), C.madeira_escura, [0, .22, 0], [1, 1.1, 1], .55);
    b.orb([0, .16, .01], [.03, .03, .025], C.ouro);
    for (const x of [-.062, 0, .062]) poly(b, [[x - .02, .12], [x + .02, .12], [x + .015, .075], [x, x === 0 ? .015 : .05], [x - .018, .075]], C.osso, .028, .02);
  },
  escudo_rachado(b) {
    poly(b, [[-.16, .36], [0, .43], [.16, .36], [.14, .14], [0, .015], [-.14, .14]], C.ferro_claro, .085);
    poly(b, [[-.13, .34], [0, .39], [.13, .34], [.11, .15], [0, .05], [-.11, .15]], C.madeira, .018, .055);
    b.beam([.025, .38, .073], [-.01, .28, .073], .016, C.ferro);
    b.beam([-.01, .28, .073], [.03, .22, .073], .016, C.ferro);
    b.beam([.03, .22, .073], [-.02, .13, .073], .016, C.ferro);
  },
  adaga_de_osso(b) {
    poly(b, [[-.03, .13], [-.06, .21], [-.03, .3], [.05, .42], [.06, .3], [.04, .2], [.02, .13]], C.osso, .035);
    poly(b, [[0, .15], [.05, .42], [.06, .3], [.04, .2], [.02, .13]], C.pedra, .009, .025);
    b.box([.16, .03, .055], [0, .13, .005], C.osso);
    b.cylinder([0, .066, 0], .025, .026, .1, C.tecido_vinho, 6);
    b.orb([0, .015, 0], [.03, .025, .02], C.osso);
    b.orb([.08, .22, .02], [.016, .03, .016], C.musgo);
  },
  calice_da_cripta(b) {
    lathe(b, [[0, 0], [.11, .005], [.11, .025], [.025, .06], [.025, .16], [.09, .21], [.13, .33], [.105, .33], [.055, .22], [0, .2]], C.ferro_claro);
    b.cylinder([0, .316, 0], .105, .105, .012, C.magia, 8);
    b.beam([-.035, .235, .095], [.035, .235, .095], .022, C.osso);
    for (const x of [-.04, .04]) b.orb([x, .235, .095], [.022, .025, .012], C.osso);
  },
  elmo_do_cavaleiro(b) {
    b.orb([0, .18, 0], [.14, .17, .12], C.ferro_claro, 1);
    b.box([.22, .055, .03], [0, .19, .115], C.ferro);
    b.box([.026, .13, .03], [0, .105, .13], C.ferro);
    poly(b, [[-.035, .32], [-.06, .4], [0, .45], [.08, .42], [.12, .34], [.055, .37], [.015, .34]], C.sangue, .045);
  },
  espada_flamejante_item(b) { sword(b); flame(b, .04, .23, 1.2); },
  coroa_do_rei_ossudo(b) {
    lathe(b, [[.1, 0], [.15, .02], [.15, .1], [.12, .1], [.12, .025], [.1, 0]], C.ouro);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5, x = Math.sin(angle) * .13, z = Math.cos(angle) * .13;
      b.cylinder([x, .14, z], 0, .043, .17, C.ouro, 4);
      b.orb([x, .23, z], [.026, .025, .025], C.lampiao);
    }
    b.orb([0, .07, .152], [.035, .044, .02], C.magia);
  },
  seiva_pegajosa(b) {
    bottle(b, C.folha, true);
    b.beam([.035, .32, .037], [.068, .24, .065], .025, C.folha);
    b.orb([.068, .22, .065], [.025, .04, .02], C.folha);
  },
  semente_ancestral(b) {
    b.orb([0, .14, 0], [.11, .15, .085], C.madeira, 1);
    b.beam([0, .28, .025], [-.045, .16, .09], .012, C.madeira_escura);
    b.beam([-.045, .16, .09], [0, .025, .03], .012, C.madeira_escura);
    leaf(b, 0, .27); leaf(b, -.055, .28, -.005);
  },
  broquel_de_casca(b) {
    b.cylinder([0, .185, 0], .05, .07, .16, C.madeira_escura, 7);
    poly(b, [[-.15, .11], [-.17, .23], [-.1, .35], [.02, .38], [.14, .3], [.16, .15], [.07, .035], [-.05, .02]], C.madeira, .08);
    b.orb([0, .2, .06], [.055, .055, .025], C.madeira_escura);
    b.beam([-.07, .31, .045], [-.085, .12, .045], .01, C.madeira_escura);
    leaf(b, .08, .33);
  },
  espinho_real(b) {
    poly(b, [[-.07, .02], [-.04, .21], [.045, .39], [.16, .51], [.075, .32], [.035, .13], [.065, .18], [.04, .06]], C.magia, .065);
    poly(b, [[-.07, .02], [-.04, .21], [.045, .39], [.16, .51], [.02, .29], [-.025, .02]], C.tecido_vinho, .01, .038);
  },
  coracao_da_mae_raiz(b) { heart(b); },
  cinza_vulcanica(b) { bottle(b, C.ferro_claro); b.orb([.025, .11, .118], [.018, .022, .012], C.telha); },
  escama_rubra(b) {
    poly(b, [[0, .015], [-.13, .1], [-.14, .21], [-.07, .3], [.065, .4], [.12, .25], [.11, .1]], C.sangue, .065);
    poly(b, [[0, .015], [.11, .1], [.12, .25], [.065, .4], [.025, .18]], C.tecido_vinho, .012, .04);
  },
  brasa_eterna(b) {
    b.orb([0, .13, 0], [.145, .13, .11], C.ferro);
    b.beam([.025, .25, .04], [-.015, .16, .115], .026, C.telha);
    b.beam([-.015, .16, .115], [.03, .12, .12], .026, C.lampiao);
    b.beam([.03, .12, .12], [-.04, .035, .06], .026, C.telha);
  },
  lanca_incandescente(b) {
    b.beam([-.07, .01, 0], [.025, .41, 0], .023, C.madeira_escura);
    poly(b, [[0, .39], [.02, .49], [.085, .61], [.09, .43], [.045, .37]], C.telha, .04);
    poly(b, [[.03, .41], [.08, .56], [.067, .43]], C.lampiao, .009, .026);
  },
  coracao_do_dragao(b) { heart(b, true); },
};

/** One merged mesh per shelf object; no generic family matching for known IDs. */
export function createWorldMerchandise(id: string): Group {
  const b = new LowPolyBatch();
  const build = BUILDERS[id];
  if (build) build(b);
  else b.orb([0, .12, 0], [.1, .12, .08], C.tecido_vinho);
  const group = new Group();
  group.name = `mercadoria-${id}`;
  const mesh = b.mesh(`item-${id}`, false);
  if (['espada_flamejante_item', 'lanca_incandescente', 'brasa_eterna', 'coracao_da_mae_raiz', 'coracao_do_dragao', 'coroa_do_rei_ossudo'].includes(id)) {
    const material = mesh.material as MeshStandardMaterial;
    material.emissive.set(C.lampiao);
    material.emissiveIntensity = .12;
  }
  group.add(mesh);
  return group;
}
