import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Shape } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOWN } from '../palette';
import { ART as C, blockGeometry, paverGeometry, ring, tint, variation as n, WorldArt } from './worldArt';

function windowUnit(width = 1, height = 1.1): WorldArt {
  const a = new WorldArt();
  a.block([width + 0.2, height + 0.2, 0.16], [0, 0, 0], C.timber);
  for (let i = 0; i < 4; i++) a.light([width / 2 - 0.035, height / 2 - 0.035, 0.06], [(i % 2 ? 1 : -1) * width / 4, (i < 2 ? 1 : -1) * height / 4, 0.09], [0xe9b15c, 0xf1c979, 0xe9ae57, 0xedbf72][i]!);
  for (const x of [-width / 2, 0, width / 2]) a.block([0.06, height + 0.05, 0.1], [x, 0, 0.15], C.wood);
  a.block([width, 0.065, 0.1], [0, 0.08, 0.15], C.wood);
  a.block([width + 0.25, 0.075, 0.27], [0, -height / 2 - 0.09, 0.08], C.edge);
  a.flowers(0, -height / 2 - 0.2, 0.28, width + 0.12);
  return a;
}

function roof(a: WorldArt, width: number, depth: number, eaves: number, rise: number, color = 0xc77543, detailed = true): void {
  const peak = eaves + rise;
  const gable = new Shape(); gable.moveTo(0, 0); gable.lineTo(width, 0); gable.lineTo(width / 2, rise); gable.closePath();
  a.solid.add(new ExtrudeGeometry(gable, { depth: depth + 0.12, bevelEnabled: false }), C.plaster, [0, eaves, -depth - 0.05]);
  if (!detailed) {
    const angle = Math.atan2(rise, width / 2);
    for (const side of [-1, 1]) a.solid.add(new BoxGeometry(Math.hypot(width / 2 + 0.3, rise + 0.2), 0.12, depth + 0.65).rotateZ(-side * angle), tint(color, side < 0 ? 0.92 : 1.05), [width / 2 + side * width / 4, eaves + rise / 2, -depth / 2]);
    a.solid.box([0.15, 0.16, depth + 0.68], [width / 2, peak + 0.04, -depth / 2], tint(color, 0.85));
    return;
  }
  for (const z of [0.12, -depth - 0.13]) {
    a.solid.beam([-0.12, eaves - 0.05, z], [width / 2, peak + 0.06, z], 0.19, C.timber);
    a.solid.beam([width / 2, peak + 0.06, z], [width + 0.12, eaves - 0.05, z], 0.19, C.timber);
    a.solid.beam([width / 2, eaves, z], [width / 2, peak, z], 0.14, C.timber);
  }
  const slope = Math.atan2(rise, width / 2), length = Math.hypot(width / 2 + 0.35, rise + 0.25);
  const rows = detailed ? Math.ceil(length / 0.5) : 1, columns = detailed ? Math.ceil((depth + 0.9) / 0.58) : 1;
  for (const side of [-1, 1]) {
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const f = (row + 0.5) / rows, w = length / rows + 0.075, d = (depth + 0.85) / columns;
      // Thick individual tiles, slight offsets and raised ridges create readable overlapping courses.
      let tile;
      if (detailed && width >= 5.5) {
        // Barrel tile cross section: raised center, thicker lip, shaded underside.
        const t = new Shape(); t.moveTo(-d / 2, 0); t.lineTo(0, 0.065); t.lineTo(d / 2, 0); t.lineTo(d / 2, -0.035); t.lineTo(0, 0.015); t.lineTo(-d / 2, -0.035); t.closePath();
        tile = new ExtrudeGeometry(t, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
      } else tile = new BoxGeometry(w, 0.09, d + 0.025);
      tile.rotateZ(-side * slope);
      const xx = width / 2 + side * f * (width / 2 + 0.37);
      const yy = peak - f * (rise + 0.24) + n(row * 17 + col) * 0.025;
      a.solid.add(tile, tint(color, 0.82 + n(row * 23 + col + 8) * 0.34), [xx, yy, 0.4 - (col + 0.5) * d]);
    }
    a.solid.beam([width / 2, peak - 0.01, 0.47], [width / 2 + side * (width / 2 + 0.4), eaves - 0.3, 0.47], 0.17, tint(color, 0.82));
    a.block([0.18, 0.2, depth + 0.85], [side < 0 ? -0.35 : width + 0.35, eaves - 0.23, -depth / 2], C.timber);
  }
  for (let i = 0; i < columns; i++) a.solid.add(new CylinderGeometry(0.15, 0.15, (depth + 0.85) / columns + 0.02, 6).rotateX(Math.PI / 2), tint(color, 0.85), [width / 2, peak + 0.04, 0.4 - i * ((depth + 0.85) / columns)]);
}

function chimney(a: WorldArt, x: number, y: number, z: number): void {
  a.block([0.55, 1.65, 0.6], [x, y, z], 0xd7c69f);
  for (let i = 0; i < 4; i++) a.block([0.24, 0.12, 0.04], [x - 0.12 + i % 2 * 0.2, y - 0.55 + i * 0.35, z + 0.31], 0xab9273);
  a.block([0.72, 0.17, 0.76], [x, y + 0.85, z], 0xa66a42);
  a.block([0.39, 0.035, 0.42], [x, y + 0.95, z], 0x514d3f);
}

function shop(): Group {
  const a = new WorldArt();
  // Preserve the gameplay doorway and furniture coordinates.
  a.block([0.25, 2.85, 4], [0, 1.425, -2], C.plaster);
  a.block([0.25, 2.85, 4], [6, 1.425, -2], C.plaster);
  a.block([6, 2.85, 0.24], [3, 1.425, -4], C.plaster);
  for (const [x, w] of [[0.12, 0.24], [2.37, 0.26], [4.78, 2.56]]) a.block([w!, 2.85, 0.26], [x!, 1.425, 0], C.plaster);
  a.block([2.12, 0.5, 0.25], [1.29, 0.25, 0], C.plaster);
  a.block([6.05, 0.53, 0.35], [3, 2.59, 0], C.plaster);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
    const x = 0.27 + i * 0.55;
    if (x > 2.45 && x < 3.55) continue;
    a.block([0.53, 0.23, 0.33], [x + (row % 2) * 0.08, 0.12 + row * 0.24, 0.09], tint(C.stone, 0.85 + n(i + row * 20) * 0.25));
  }
  // Recessed window interior, full-height framing and deep shelves.
  a.block([2.1, 1.9, 0.08], [1.28, 1.42, -0.44], 0x5d3b25);
  a.block([2.0, 1.75, 0.035], [1.28, 1.4, -0.38], 0x6c472c);
  for (const x of [0.22, 0.92, 1.62, 2.34]) a.block([0.065, 1.86, 0.16], [x, 1.43, 0.16], C.wood);
  for (const y of [0.52, 1.15, 1.8, 2.35]) a.block([2.25, 0.09, 0.48], [1.28, y, -0.015], y === 0.52 || y === 2.35 ? C.timber : C.wood);
  a.block([2.38, 0.14, 0.55], [1.28, 0.5, 0.13], C.edge);
  a.bottle([0.52, 0.59, 0.01], 0x63a789, 0.85);
  a.bottle([0.88, 0.59, 0.01], 0x9c659e, 0.65, 1);
  a.book([1.18, 0.59, 0], 0x803746, 0.17, 0.31);
  a.crystal([1.65, 0.6, 0], [0.12, 0.2, 0.12]);
  a.solid.cylinder([1.65, 0.59, 0], 0.16, 0.17, 0.06, C.gold);
  a.bottle([0.55, 1.23, 0], 0x4e9fac, 0.88);
  a.bottle([0.98, 1.23, 0], 0xc25d8e, 0.7, 1);
  a.chalice([1.47, 1.23, 0], 0.9);
  a.sword([1.99, 0.6, 0.08], 1.8);
  a.light([0.09, 0.09, 0.08], [1.28, 2.19, -0.04]);
  a.book([0.5, 1.87, 0], 0x455775, 0.17, 0.32);
  a.bottle([0.99, 1.87, 0], 0xa95b91, 0.7);
  a.solid.cylinder([1.38, 1.94, 0.04], 0.055, 0.055, 0.15, 0xe4d1a2, 8);
  ring(a, [1.82, 2.03, 0.06], 0.09);
  for (const x of [0.06, 2.43, 3.58, 5.96]) a.block([0.17, 2.8, 0.3], [x, 1.4, 0.08], C.timber);
  a.merge(windowUnit(1.1, 1.1), [4.8, 1.55, 0.22]);
  for (const x of [0.06, 2.43, 3.58, 5.96]) for (let i = 0; i < 2; i++) a.solid.beam([x - 0.035 + i * 0.06, 0.6 + i * 0.8, 0.237], [x - 0.025 + i * 0.06, 1.2 + i * 0.8, 0.237], 0.009, 0x805b39);
  a.block([6.45, 1.92, 4.38], [3, 3.81, -1.86], C.plaster);
  for (const y of [2.84, 4.78]) a.block([6.55, 0.22, 4.55], [3, y, -1.85], C.timber);
  for (const x of [-0.13, 2, 4.1, 6.13]) {
    a.block([0.17, 1.85, 0.15], [x, 3.8, 0.42], C.timber);
    a.solid.beam([x, 2.34, 0.08], [x, 2.76, 0.46], 0.13, C.timber);
  }
  for (const [x1, x2] of [[0.03, 1.86], [2.14, 3.96], [4.24, 5.98]]) a.solid.beam([x1!, 2.97, 0.43], [x2!, 4.64, 0.43], 0.1, C.wood);
  for (const x of [1.05, 4.97]) a.merge(windowUnit(0.97, 1.03), [x, 3.92, 0.47]);
  for (const z of [-0.22, -2.1, -3.9]) a.block([0.16, 1.85, 0.16], [-0.29, 3.8, z], C.timber);
  a.solid.beam([-0.29, 2.97, -3.7], [-0.29, 4.64, -0.4], 0.1, C.wood);
  for (const y of [1.6, 3.95]) for (const z of [-1.1, -3]) a.merge(windowUnit(0.95, 1.02), [-0.34, y, z], -Math.PI / 2);
  roof(a, 6, 4.15, 4.88, 2.05);
  a.merge(windowUnit(0.62, 0.65), [3, 5.72, 0.2]);
  chimney(a, 1.1, 6.13, -2.9);
  for (const x of [0.02, 3.7, 5.9]) a.lantern(x, 2.04, 0.24);
  // A front-facing shield sign with a potion silhouette, readable from the street.
  a.solid.beam([5.8, 3.12, 0.3], [5.8, 3.12, 1.13], 0.08, C.timber);
  for (const x of [5.6, 6]) a.solid.beam([x, 3.12, 1.1], [x, 2.84, 1.1], 0.021, C.iron);
  const shield = new Shape(); shield.moveTo(-0.3, 0.35); shield.lineTo(0.3, 0.35); shield.lineTo(0.3, -0.2); shield.quadraticCurveTo(0, -0.58, -0.3, -0.2); shield.closePath();
  a.solid.add(new ExtrudeGeometry(shield, { depth: 0.1, bevelEnabled: false, curveSegments: 3 }), C.timber, [5.8, 2.48, 1.07]);
  a.solid.orb([5.8, 2.38, 1.2], [0.16, 0.17, 0.03], 0xb56fa3, 1);
  a.block([0.085, 0.18, 0.035], [5.8, 2.57, 1.21], 0xe9d3a7);
  a.block([0.13, 0.04, 0.045], [5.8, 2.67, 1.21], C.gold);
  a.flowers(1.18, 0.14, 0.62, 1.15); a.flowers(4.7, 0.15, 0.53, 0.8);
  a.barrel(-0.48, 0.02, 0.25); a.barrel(6.5, 0.02, 0.1);
  a.block([1.06, 0.1, 0.45], [3, 0.035, 0.22], C.stone);
  return a.finish('loja-artefatos');
}

function cottage(width: number, height: number, color: number, detailed = false): Group {
  const a = new WorldArt(), depth = 3.6;
  a.block([width, height, depth], [width / 2, height / 2, -depth / 2], color);
  for (const y of [0.22, height * 0.55, height]) a.block([width + 0.12, 0.14, depth + 0.12], [width / 2, y, -depth / 2], C.timber);
  for (const x of [0, width / 2, width]) a.block([0.14, height, 0.17], [x, height / 2, 0.1], C.timber);
  a.block([0.85, 1.95, 0.12], [width / 2, 0.975, 0.15], C.wood);
  a.merge(windowUnit(0.65, 0.83), [width * 0.2, height * 0.7, 0.18]);
  if (height > 4) a.merge(windowUnit(0.65, 0.83), [width * 0.78, height * 0.7, 0.18]);
  a.solid.beam([0.1, height * 0.56, 0.14], [width / 2 - 0.08, height - 0.12, 0.14], 0.095, C.wood);
  roof(a, width, depth, height + 0.06, width * 0.36, 0xb46b43, detailed);
  return a.finish('casa-vila', detailed);
}

function forge(): Group {
  const a = new WorldArt();
  a.block([4.2, 3.15, 3.8], [0, 1.575, -2.4], 0xc9b99b);
  for (const x of [-2.1, 2.1]) a.block([0.18, 3.2, 0.25], [x, 1.6, -0.44], C.timber);
  a.block([4.4, 0.18, 0.3], [0, 3.1, -0.42], C.timber);
  // Dark recessed working alcove, instead of an interchangeable residential facade.
  a.block([2.1, 2.1, 0.06], [0.45, 1.07, -0.43], 0x4b4033);
  a.block([0.9, 1.96, 0.15], [-1.36, 0.98, -0.29], C.wood);
  a.block([0.65, 1.55, 0.62], [1.1, 0.78, -0.17], C.stone);
  a.light([0.45, 0.45, 0.04], [1.1, 0.75, 0.16], 0xf27f24);
  a.glow.add(new PlaneGeometry(0.56, 0.24), TOWN.telha, [1.1, 0.56, 0.205]);
  for (let i = 0; i < 5; i++) a.crystal([0.92 + i * 0.08, 0.53, 0.19], [0.04, 0.18 + n(i) * 0.15, 0.025], i % 2 ? 0xefb341 : 0xdc6e27);
  a.block([0.55, 0.7, 0.5], [0, 0.35, 0.16], C.wood);
  a.block([0.66, 0.1, 0.28], [0, 0.78, 0.16], 0x596362);
  a.block([0.34, 0.2, 0.23], [0, 0.65, 0.16], 0x424b49);
  a.solid.add(new CylinderGeometry(0, 0.1, 0.32, 5).rotateZ(Math.PI / 2), 0x6c7873, [-0.43, 0.78, 0.16]);
  for (const x of [-1.95, 0.3]) a.solid.beam([x, 2.15, -0.28], [x + 1.1, 3.02, -0.28], 0.12, C.timber);
  a.solid.beam([-0.25, 1.53, -0.31], [1.45, 1.53, -0.31], 0.035, C.iron);
  for (let i = 0; i < 5; i++) { a.solid.beam([-0.16 + i * 0.23, 1.48, -0.25], [-0.16 + i * 0.23, 1.14, -0.25], 0.025, C.iron); a.block([0.1, 0.07, 0.05], [-0.16 + i * 0.23, 1.4, -0.25], 0x838c82); }
  a.solid.beam([-1.5, 2.65, -0.3], [-1.5, 2.65, 0.55], 0.065, C.timber);
  a.block([0.65, 0.48, 0.09], [-1.5, 2.22, 0.54], C.wood);
  a.block([0.42, 0.09, 0.03], [-1.5, 2.26, 0.6], C.gold);
  a.block([0.18, 0.12, 0.03], [-1.5, 2.16, 0.6], C.gold);
  a.lantern(-1.95, 2.15, -0.2);
  // Roof origin shifted to match the forge's centered footprint.
  const r = new WorldArt(); roof(r, 4.2, 3.8, 3.18, 1.45, 0xa96543, true); chimney(r, 3.2, 4.15, -2.6); a.merge(r, [-2.1, 0, -0.45]);
  return a.finish('ferreiro-oficina');
}

function wizardTower(): Group {
  const a = new WorldArt(), sides = 10, radius = 1.42;
  a.solid.cylinder([0, 3.45, 0], radius, radius + 0.1, 6.9, 0xc2bba3, sides);
  for (let row = 0; row < 12; row++) for (let i = 0; i < 10; i++) {
    const angle = (i + (row % 2) * 0.5) * Math.PI / 5;
    const r = radius + 0.035;
    const stone = blockGeometry(0.79, 0.49, 0.09, 0.025).rotateY(angle);
    a.solid.add(stone, tint(0xc5bda8, 0.89 + n(row * 11 + i) * 0.2), [Math.sin(angle) * r, 0.27 + row * 0.53, Math.cos(angle) * r]);
  }
  for (const y of [0.12, 3.1, 6.65]) a.solid.cylinder([0, y, 0], 1.55, 1.55, 0.16, 0xa89b81, sides);
  a.block([0.88, 2.1, 0.12], [0, 1.05, 1.46], 0x6d513b);
  a.merge(windowUnit(0.55, 0.96), [0, 4.6, 1.47]);
  for (let i = 0; i < 6; i++) a.solid.cylinder([0, 6.91 + i * 0.3, 0], 1.6 - i * 0.23, 1.83 - i * 0.23, 0.36, tint(0x4a647e, 0.85 + i * 0.035), sides);
  a.solid.cylinder([0, 8.95, 0], 0, 0.28, 0.6, 0x4a647e, sides);
  a.solid.orb([0, 9.28, 0], [0.09, 0.13, 0.09], C.gold);
  a.solid.beam([0.9, 4.1, 1.1], [0.9, 4.1, 2.1], 0.05, C.iron);
  a.block([0.66, 1.05, 0.04], [0.9, 3.46, 2.09], 0x4b517a);
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 4; a.solid.beam([0.9 - Math.sin(t) * 0.2, 3.5 - Math.cos(t) * 0.2, 2.12], [0.9 + Math.sin(t) * 0.2, 3.5 + Math.cos(t) * 0.2, 2.12], 0.026, C.gold); }
  a.lantern(-0.66, 2.3, 1.36);
  return a.finish('torre-do-mago');
}

function wall(a: WorldArt, length: number, height = 2.6): void {
  a.block([length, height, 0.65], [0, height / 2, 0], C.mortar);
  for (let row = 0; row < Math.ceil(height / 0.48); row++) for (let col = 0; col < Math.floor(length / 0.85); col++) {
    const x = -length / 2 + 0.45 + col * 0.85 + row % 2 * 0.16;
    a.solid.add(new PlaneGeometry(0.8, 0.43), tint(C.stone, 0.9 + n(col * 7 + row) * 0.19), [x, 0.24 + row * 0.46, 0.39]);
  }
  a.block([length + 0.12, 0.15, 0.85], [0, height + 0.03, 0], 0xbdb18f);
  for (let i = 0; i < Math.floor(length / 1.05); i++) a.solid.box([0.47, 0.43, 0.76], [-length / 2 + 0.5 + i * 1.05, height + 0.3, 0], C.stone);
}

function westGate(a: WorldArt): void {
  const r = 1.7, center = 2.15;
  for (const x of [-2.02, 2.02]) {
    a.solid.box([0.72, 4.1, 1.06], [x, 2.05, 0], C.mortar);
    for (let row = 0; row < 4; row++) {
      a.solid.box([0.78, 0.46, 1.12], [x + (row % 2 ? 0.03 : -0.03), 0.35 + row * 0.92, 0], tint(C.stone, 0.9 + n(row + x) * 0.16));
    }
  }
  // True wedge-shaped stone arch spanning the 3.4 m West Gate opening.
  for (let i = 0; i < 9; i++) {
    const t0 = i * Math.PI / 9, t1 = (i + 1) * Math.PI / 9 - 0.014;
    const shape = new Shape();
    shape.moveTo(Math.cos(t0) * r, center + Math.sin(t0) * r);
    shape.lineTo(Math.cos(t0) * (r + 0.42), center + Math.sin(t0) * (r + 0.42));
    shape.lineTo(Math.cos(t1) * (r + 0.42), center + Math.sin(t1) * (r + 0.42));
    shape.lineTo(Math.cos(t1) * r, center + Math.sin(t1) * r);
    shape.closePath();
    a.solid.add(new ExtrudeGeometry(shape, { depth: 1.06, bevelEnabled: false }), tint(C.stone, 0.9 + n(i + 5) * 0.18), [0, 0, -0.53]);
  }
  a.solid.box([4.76, 0.42, 1.08], [0, 4.02, 0], C.stone);
  for (let i = 0; i < 5; i++) a.solid.box([0.46, 0.48, 0.96], [-2.0 + i * 1.0, 4.46, 0], C.stone);
  // Open timber gate leaves tucked against the inner jambs + overhead timber tie-beam.
  a.solid.box([3.4, 0.16, 0.24], [0, 3.68, 0.46], C.timber);
  for (const side of [-1, 1]) {
    a.solid.box([0.14, 2.55, 0.82], [side * 1.62, 1.28, -0.45], C.wood);
    for (const y of [0.55, 1.95]) a.solid.box([0.18, 0.1, 0.86], [side * 1.62, y, -0.45], C.iron);
    // Low boundary bollards on the village threshold (outside NPC lane Z = 4.2..5.8).
    a.solid.box([0.24, 0.72, 0.24], [side * 1.62, 0.36, 0.62], C.timber);
  }
}

function gateway(): Group {
  const a = new WorldArt();
  const r = 1.7, center = 2.15;
  for (const x of [-2.02, 2.02]) a.block([0.7, 4.4, 1.1], [x, 2.2, 0], C.mortar);
  // True wedge-shaped arch stones with keystone: no horizontal slab pretending to be an arch.
  for (let i = 0; i < 11; i++) {
    const t0 = i * Math.PI / 11, t1 = (i + 1) * Math.PI / 11 - 0.014;
    const shape = new Shape();
    shape.moveTo(Math.cos(t0) * r, center + Math.sin(t0) * r);
    shape.lineTo(Math.cos(t0) * (r + 0.42), center + Math.sin(t0) * (r + 0.42));
    shape.lineTo(Math.cos(t1) * (r + 0.42), center + Math.sin(t1) * (r + 0.42));
    shape.lineTo(Math.cos(t1) * r, center + Math.sin(t1) * r); shape.closePath();
    a.solid.add(new ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: false }), tint(C.stone, 0.9 + n(i) * 0.2), [0, 0, -0.55]);
  }
  for (const x of [-2.02, 2.02]) for (let row = 0; row < 8; row++) a.block([0.76, 0.45, 1.14], [x + row % 2 * 0.035, 0.25 + row * 0.47, 0], tint(C.stone, 0.9 + n(row + x) * 0.2));
  a.block([4.7, 0.45, 1.1], [0, 4.22, 0], C.stone);
  for (let i = 0; i < 5; i++) a.block([0.48, 0.55, 1.0], [-2.1 + i * 1.05, 4.68, 0], C.stone);
  // A closed portcullis makes the interact-to-enter dungeon boundary visible.
  for (let i = 0; i < 10; i++) a.solid.beam([-1.45 + i * 0.32, 0.12, 0], [-1.45 + i * 0.32, 3.9, 0], 0.055, C.iron);
  for (const y of [0.4, 1.1, 1.8, 2.45, 3, 3.55]) a.solid.beam([-1.6, y, 0], [1.6, y, 0], 0.055, C.iron);
  for (const x of [-2.1, 2.1]) { a.lantern(x, 2.45, 0.64); a.block([0.42, 1.2, 0.035], [x, 3.6, 0.6], 0x525576); }
  const gateSeal = new PlaneGeometry(0.32, 0.32);
  gateSeal.rotateZ(Math.PI / 4);
  a.glow.add(gateSeal, TOWN.magia, [0, 3.72, 0.57]);
  return a.finish('portao-da-dungeon');
}

function tree(a: WorldArt, x: number, z: number, size = 1): void {
  a.solid.beam([x, 0, z], [x + 0.12, 3.8 * size, z], 0.19 * size, 0x715238);
  for (let i = 0; i < 3; i++) {
    a.solid.beam([x, 2 * size, z], [x + Math.sin(i * 2.1) * size, 3.5 * size, z + Math.cos(i * 2.1) * size], 0.12 * size, C.wood);
    a.solid.orb([x + Math.sin(i * 2.1) * 0.75 * size, (3.5 + i % 2 * 0.6) * size, z + Math.cos(i * 2.1) * 0.7 * size], [1.2 * size, 1.1 * size, 1.15 * size], [0x8caa42, 0x749340, 0xa2b84e][i]!, 1);
  }
}

function hexColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

interface BuildingSignSpec {
  readonly label: string;
  readonly icon: 'coin' | 'anvil' | 'arcane' | 'gate';
  readonly bg: number;
  readonly border: number;
  readonly accent: number;
  readonly text: number;
  readonly position: readonly [number, number, number];
  readonly rotationY: number;
  readonly size: readonly [number, number];
}

const BUILDING_SIGNS: readonly BuildingSignSpec[] = [
  {
    label: 'LOJA',
    icon: 'coin',
    bg: TOWN.madeira_escura,
    border: TOWN.ouro,
    accent: TOWN.lampiao,
    text: TOWN.reboco,
    position: [3.0, 2.52, 0.26],
    rotationY: 0,
    size: [1.36, 0.44],
  },
  {
    label: 'FERREIRO',
    icon: 'anvil',
    bg: TOWN.ferro,
    border: TOWN.telha,
    accent: TOWN.lampiao,
    text: TOWN.reboco,
    position: [5.5, 2.68, 9.52],
    rotationY: Math.PI,
    size: [1.56, 0.48],
  },
  {
    label: 'TORRE',
    icon: 'arcane',
    bg: TOWN.tecido_azul,
    border: TOWN.magia,
    accent: TOWN.lampiao,
    text: TOWN.osso,
    position: [8.5, 2.58, 0.04],
    rotationY: 0,
    size: [1.36, 0.44],
  },
  {
    label: 'MASMORRA',
    icon: 'gate',
    bg: TOWN.pedra_sombra,
    border: TOWN.magia,
    accent: TOWN.cristal,
    text: TOWN.osso,
    position: [15.48, 4.22, 5.5],
    rotationY: -Math.PI / 2,
    size: [2.05, 0.56],
  },
];

function drawSignIcon(
  ctx: CanvasRenderingContext2D,
  icon: BuildingSignSpec['icon'],
  cx: number,
  cy: number,
  accent: string,
  border: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 5;
  ctx.strokeStyle = hexColor(TOWN.ferro);
  ctx.fillStyle = accent;

  if (icon === 'coin') {
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hexColor(TOWN.madeira_escura);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'anvil') {
    ctx.fillStyle = hexColor(TOWN.ferro_claro);
    ctx.beginPath();
    ctx.moveTo(-30, -8);
    ctx.lineTo(24, -8);
    ctx.lineTo(30, -18);
    ctx.lineTo(-18, -18);
    ctx.lineTo(-30, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-14, -8, 28, 16);
    ctx.strokeRect(-14, -8, 28, 16);
    ctx.fillRect(-24, 8, 48, 12);
    ctx.strokeRect(-24, 8, 48, 12);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -24, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'arcane') {
    ctx.fillStyle = border;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 30 : 12;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = hexColor(TOWN.ferro);
    ctx.beginPath();
    ctx.arc(0, -4, 24, Math.PI, 0);
    ctx.lineTo(24, 24);
    ctx.lineTo(-24, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 4);
    ctx.lineTo(0, 18);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function createBuildingSigns(): Mesh | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const stripH = 128;
  const geometries: PlaneGeometry[] = [];

  BUILDING_SIGNS.forEach((spec, index) => {
    const y0 = index * stripH;
    const bg = hexColor(spec.bg);
    const border = hexColor(spec.border);
    const accent = hexColor(spec.accent);
    const text = hexColor(spec.text);
    const ink = hexColor(TOWN.ferro);

    ctx.fillStyle = bg;
    ctx.fillRect(0, y0, 512, stripH);

    // Moldura dupla estilo placa artesanal
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, y0 + 5, 502, stripH - 10);
    ctx.strokeStyle = border;
    ctx.lineWidth = 5;
    ctx.strokeRect(14, y0 + 14, 484, stripH - 28);

    // Pinos metálicos nos cantos
    ctx.fillStyle = accent;
    for (const [px, py] of [
      [26, y0 + 26],
      [486, y0 + 26],
      [26, y0 + stripH - 26],
      [486, y0 + stripH - 26],
    ]) {
      ctx.beginPath();
      ctx.arc(px!, py!, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawSignIcon(ctx, spec.icon, 74, y0 + stripH / 2, accent, border);

    ctx.font = '800 54px "Alegreya Sans", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = ink;
    ctx.strokeText(spec.label, 294, y0 + stripH / 2 + 3);
    ctx.fillStyle = text;
    ctx.fillText(spec.label, 294, y0 + stripH / 2 + 3);

    const plane = new PlaneGeometry(spec.size[0], spec.size[1]);
    const uv = plane.attributes.uv;
    if (uv) {
      const pad = 0.004;
      const vTop = 1 - index * 0.25 - pad;
      const vBottom = 1 - (index + 1) * 0.25 + pad;
      for (let i = 0; i < uv.count; i += 1) {
        const oldV = uv.getY(i);
        uv.setY(i, oldV > 0.5 ? vTop : vBottom);
      }
      uv.needsUpdate = true;
    }
    plane.rotateY(spec.rotationY);
    plane.translate(spec.position[0], spec.position[1], spec.position[2]);
    geometries.push(plane);
  });

  const merged = mergeGeometries(geometries, false);
  geometries.forEach((g) => g.dispose());
  if (!merged) return null;

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new MeshStandardMaterial({
    map: texture,
    roughness: 0.78,
    metalness: 0.05,
    side: DoubleSide,
  });
  const mesh = new Mesh(merged, material);
  mesh.name = 'placas-predios-vila';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function createVillage(): Group {
  const village = new Group(); village.name = 'bairro-dos-artifices';
  village.add(shop());
  const smith = forge(); smith.position.set(5.5, 0, 9.4); smith.rotation.y = Math.PI; village.add(smith);
  const tower = wizardTower(); tower.position.set(8.5, 0, -1.55); village.add(tower);
  // The lane is enclosed by distinct residential volumes, not infinite repeated fronts.
  for (const [x, z, w, h, rot, color] of [[-11.5, -0.25, 4.5, 4.6, 0, 0xc5b89a], [-8.3, 10.15, 4, 3.3, Math.PI, 0xd5c29e], [-1.4, 10.45, 4.4, 4.65, Math.PI, 0xcebea3], [-5.7, -0.2, 4.1, 3.4, 0, 0xc8c8ab], [12.6, 9.9, 3.2, 4.5, Math.PI, 0xe0c9aa], [11.1, -0.55, 3.6, 3.5, 0, 0xd3bd98]]) {
    const house = cottage(w!, h!, color!, true); house.position.set(x!, 0, z!); house.rotation.y = rot!; village.add(house);
  }
  const masonry = new WorldArt();
  for (const [x, z, length, yaw, height] of [
    [0.5, -7.2, 31, 0, 2.6],
    [0.5, 14.6, 31, Math.PI, 2.6],
    [-14.38, -1.95, 10.5, Math.PI / 2, 2.8],
    [-14.38, 10.65, 7.9, Math.PI / 2, 2.8],
    [16.1, -2.3, 9.8, -Math.PI / 2, 2.8],
    [16.1, 11.25, 6.6, -Math.PI / 2, 2.8],
  ]) {
    const part = new WorldArt(); wall(part, length!, height); masonry.merge(part, [x!, 0, z!], yaw!);
  }
  const westGatePart = new WorldArt();
  westGate(westGatePart);
  masonry.merge(westGatePart, [-14.38, 0, 5.0], Math.PI / 2);
  const gate = gateway(); gate.rotation.y = -Math.PI / 2; gate.position.set(16.08, 0, 5.5); village.add(gate);
  village.add(masonry.finish('muralhas-continuas'));
  const garden = new WorldArt();
  garden.block([160, 0.12, 160], [0, -0.16, 0], 0x82945a);
  garden.block([30.5, 0.08, 9.4], [0.6, -0.06, 4.6], 0x827865);
  // Chamfered, slightly irregular stones with narrow grout. Street is fully navigable.
  for (let row = 0; row < 16; row++) for (let col = 0; col < 50; col++) {
    const id = row * 50 + col, x = -14.3 + col * 0.61 + row % 2 * 0.305;
    garden.solid.add(paverGeometry(0.585 + n(id) * 0.02, 0.54 + n(id + 4) * 0.01, id), tint(0xb5a78b, 0.85 + n(id + 7) * 0.3), [x, -0.018 + n(id + 8) * 0.015, 0.45 + row * 0.557]);
  }
  for (const z of [0.08, 9.5]) for (let i = 0; i < 55; i++) garden.solid.box([0.53, 0.12, 0.22], [-14.3 + i * 0.55, 0.015, z], tint(C.stone, 0.85 + n(i) * 0.2));
  for (const [x, z, size] of [[-0.9, -4.5, 1], [6.85, -3, 0.95], [-12.3, -4.8, 1.2], [-10, 14, 1.1], [6, 15, 1.25], [12.5, -5.5, 1.3]]) tree(garden, x!, z!, size);
  // Garden strips hide wall bases and connect architecture to the terrain.
  for (const [x, z] of [[-13, 0], [-0.85, -0.1], [6.65, -0.4], [10.3, -0.3], [-6, 10], [3.5, 10], [14.1, 10]]) {
    for (let j = 0; j < 3; j++) garden.solid.orb([x! + j * 0.3, 0.32, z!], [0.48, 0.43, 0.45], j % 2 ? C.leaf : C.darkLeaf, 0);
  }
  garden.barrel(-7, 0.02, -0.12); garden.flowers(7, 0.14, 9.63);
  // These rails close the gaps between buildings at the navigation boundary.
  for (const [left, right] of [[-14.1, -12.35], [-8.25, -5.85], [-1.35, 3.35], [7.65, 9.35], [12.65, 15.5]]) {
    const width = right! - left!, center = (left! + right!) / 2;
    for (const y of [0.36, 0.7]) garden.solid.box([width, 0.09, 0.09], [center, y, 9.12], C.wood);
    for (let i = 0; i <= Math.ceil(width / 1.3); i++) garden.solid.box([0.11, 0.91, 0.13], [left! + i * width / Math.ceil(width / 1.3), 0.45, 9.12], C.timber);
  }
  village.add(garden.finish('calcamento-jardins', false));
  // A shallow non-walkable roof belt fills every view beyond the playable enclosure.
  const backdrop = new WorldArt();
  // Stone passage into the dungeon: the gate no longer opens onto an empty field.
  backdrop.block([7, 0.1, 3.4], [19.7, -0.015, 5.5], 0x8f8b7d);
  for (const z of [3.72, 7.28]) backdrop.block([7.3, 2.8, 0.5], [19.8, 1.4, z], 0x6f766c);
  backdrop.block([5.6, 0.55, 4], [20.7, 2.9, 5.5], 0x687065);
  backdrop.block([0.25, 3.5, 3.5], [23.5, 1.6, 5.5], 0x252f2a);
  for (let i = 0; i < 5; i++) backdrop.solid.orb([19 + n(i) * 7, 2 + n(i + 1) * 1.2, 2 + i * 1.8], [2.7, 3, 2.4], 0x8d9878, 0);

  // Shaded west tunnel behind the West Gate (mirrors the east passage for hidden NPC spawns/despawns).
  backdrop.solid.box([5.6, 0.1, 3.6], [-17.1, -0.015, 5.0], 0x8f8b7d);
  for (const z of [3.15, 6.85]) backdrop.solid.box([5.6, 3.2, 0.5], [-17.1, 1.6, z], 0x6f766c);
  backdrop.solid.box([5.6, 0.55, 4.2], [-17.1, 3.35, 5.0], 0x687065);
  backdrop.solid.box([0.25, 3.6, 3.8], [-19.8, 1.75, 5.0], 0x252f2a);

  // West horizon closure: simple village roofs and trees behind the West Gate.
  for (const [idx, [x, z, w, h]] of [
    [-22.5, -2.5, 3.8, 4.4],
    [-23.5, 11.2, 3.6, 4.2],
    [-25.5, 4.8, 4.0, 5.2],
    [-21.8, -8.5, 3.6, 3.8],
  ].entries()) {
    backdrop.solid.box([w!, h!, 3.2], [x!, h! / 2, z!], tint(C.plaster, 0.86 + n(idx + 31) * 0.1));
    const r = new WorldArt(); roof(r, w! + 0.2, 3.4, h!, 1.4, 0xb6744f, false); backdrop.merge(r, [x! - (w! + 0.2) / 2, 0, z! + 1.7]);
  }
  tree(backdrop, -21.5, 0.8, 1.2);
  tree(backdrop, -21.2, 8.8, 1.15);

  for (let i = 0; i < 26; i++) {
    const x = -25 + Math.floor(i / 2) * 4.2, z = i % 2 ? -13 - n(i) * 2 : 22 + n(i) * 2;
    const h = 3 + n(i + 4) * 2;
    backdrop.block([3.6, h, 3.2], [x, h / 2, z], tint(C.plaster, 0.85 + n(i) * 0.12));
    const r = new WorldArt(); roof(r, 3.8, 3.4, h, 1.4, 0xb6744f, false); backdrop.merge(r, [x - 1.9, 0, z + 1.7]);
    for (const xx of [-0.8, 0.8]) backdrop.solid.add(new PlaneGeometry(0.46, 0.7), 0x746d58, [x + xx, h * 0.67, z + 1.61]);
    if (i % 5 === 0) tree(backdrop, x + 2.5, z - 1, 1.3);
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, radius = 50 + n(i) * 10;
    backdrop.solid.orb([Math.cos(angle) * radius, -2, Math.sin(angle) * radius], [14, 8 + n(i + 2) * 9, 13], i % 2 ? 0x9caf86 : 0x8ea783, i % 2);
  }
  // Castle foundations touch the hilltop; no isolated floating towers.
  backdrop.solid.orb([31, 1.2, -24], [12, 8.5, 12], 0x93a982, 1);
  backdrop.block([9, 2.5, 5], [31, 9.8, -24], 0xadb3b8);
  for (let i = 0; i < 4; i++) {
    const x = 27 + i * 2.7, h = 3.2 + i % 2 * 1.8;
    backdrop.block([1.4, h, 1.4], [x, 10 + h / 2, -24 + i % 2 * 2], 0xaeb3b9);
    backdrop.solid.cylinder([x, 10 + h + 1, -24 + i % 2 * 2], 0, 1.05, 2.2, 0x697f95, 5);
  }
  village.add(backdrop.finish('horizonte-vila-colinas-castelo', false));
  const clouds = new WorldArt();
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) clouds.solid.orb([-37 + i * 10 + j * 1.8, 16 + i % 3 * 1.8 + j % 2 * 0.5, -29 - i % 2 * 15], [2.6, 1.05, 1.6], 0xf0f1e8, 0);
  const cloudGroup = clouds.finish('nuvens', false);
  cloudGroup.traverse(node => { if ('material' in node) { const m = node.material as MeshStandardMaterial; m.emissive.set(0xaaaaaa); m.emissiveIntensity = 0.3; } });
  village.add(cloudGroup);
  // All static emissive windows/lanterns share one draw call, leaving room for a full inventory.
  village.updateMatrixWorld(true);
  const lights: Mesh[] = [];
  village.traverse(node => { if (node instanceof Mesh && (node.material as MeshStandardMaterial).emissiveIntensity === 0.7) lights.push(node); });
  const lightGeometry = mergeGeometries(lights.map(mesh => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)), false);
  if (lightGeometry && lights.length) {
    const mergedLight = new Mesh(lightGeometry, (lights[0]!.material as MeshStandardMaterial).clone()); mergedLight.name = 'janelas-lampioes-vila';
    for (const mesh of lights) { mesh.removeFromParent(); mesh.geometry.dispose(); (mesh.material as MeshStandardMaterial).dispose(); }
    village.add(mergedLight);
  }
  const buildingSigns = createBuildingSigns();
  if (buildingSigns) village.add(buildingSigns);
  return village;
}
