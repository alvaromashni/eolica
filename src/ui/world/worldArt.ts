import { BoxGeometry, BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, Shape, TorusGeometry, Vector2 } from 'three';
import { LowPolyBatch } from './meshBatch';

export type P3 = readonly [number, number, number];
export const ART = {
  plaster: 0xe8d3aa, timber: 0x68432b, wood: 0x99643b, edge: 0xbb8851,
  stone: 0xb4a587, mortar: 0x817864, iron: 0x353b3a, gold: 0xdca84b,
  glass: 0xc9e3df, leaf: 0x6f893a, darkLeaf: 0x4f6d32, light: 0xffc35e,
} as const;
export const variation = (n: number): number => { const v = Math.sin(n * 127.1 + 17.7) * 43758.5453; return v - Math.floor(v); };
export function tint(color: number, amount: number): number { return new Color(color).multiplyScalar(amount).getHex(); }

/** Chamfered octagonal face with actual side thickness: 28 triangles, no texture. */
export function blockGeometry(w: number, h: number, d: number, bevel = 0.025): BufferGeometry {
  const x = w / 2, y = h / 2, r = Math.min(bevel, w * 0.22, h * 0.22);
  const s = new Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.lineTo(x, -y + r); s.lineTo(x, y - r);
  s.lineTo(x - r, y); s.lineTo(-x + r, y); s.lineTo(-x, y - r); s.lineTo(-x, -y + r); s.closePath();
  return new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, steps: 1 }).translate(0, 0, -d / 2);
}

/** Ten triangles per cobble: irregular top and bevelled sides, no invisible bottom. */
export function paverGeometry(w: number, d: number, seed: number): BufferGeometry {
  const v: number[][] = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    v.push([x! * (w / 2 - 0.025) + (variation(seed + v.length * 3) - 0.5) * 0.045, 0.025, z! * (d / 2 - 0.025) + (variation(seed + v.length * 7) - 0.5) * 0.025]);
  }
  for (let i = 0; i < 4; i++) v.push([v[i]![0]! * 1.08, -0.035, v[i]![2]! * 1.08]);
  const indices = [0, 2, 1, 0, 3, 2];
  for (let i = 0; i < 4; i++) { const next = (i + 1) % 4; indices.push(i, next, i + 4, next, next + 4, i + 4); }
  const positions: number[] = [], colors: number[] = [];
  indices.forEach((id, i) => { positions.push(...v[id]!); colors.push(...(i < 6 ? [1, 1, 1] : [0.82, 0.82, 0.82])); });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(positions, 3)); g.setAttribute('color', new Float32BufferAttribute(colors, 3)); g.computeVertexNormals(); return g;
}

export class WorldArt {
  readonly solid = new LowPolyBatch();
  readonly glow = new LowPolyBatch();
  readonly glass = new LowPolyBatch();
  private hasGlow = false;
  private hasGlass = false;
  block(size: P3, position: P3, color: number, rotation = 0, bevel = 0.025): void {
    const geometry = Math.min(...size) < 0.08 ? new BoxGeometry(...size) : blockGeometry(...size, bevel);
    this.solid.add(geometry, color, position, [1, 1, 1], rotation);
  }
  lathe(profile: readonly (readonly [number, number])[], position: P3, color: number, segments = 8, glass = false): void {
    const g = new LatheGeometry(profile.map(p => new Vector2(...p)), segments);
    if (glass) { this.hasGlass = true; this.glass.add(g, color, position); }
    else this.solid.add(g, color, position);
  }
  light(size: P3, position: P3, color: number = ART.light): void {
    this.hasGlow = true;
    this.glow.add(new BoxGeometry(...size), color, position);
  }
  crystal(position: P3, scale: P3, color = 0x9870ce): void {
    const profile: Array<[number, number]> = [[0, 0], [0.65, 0.15], [1, 0.55], [0.8, 1.1], [0, 1.65]];
    const g = new LatheGeometry(profile.map(p => new Vector2(p[0], p[1])), 5);
    this.solid.add(g, color, position, scale);
  }
  bottle(position: P3, color: number, scale = 1, shape = 0): void {
    const [x, y, z] = position;
    const round = shape % 2 === 0;
    const points: Array<[number, number]> = round
      ? [[0, 0], [0.09, 0.015], [0.135, 0.1], [0.12, 0.22], [0.047, 0.29], [0.047, 0.39], [0.06, 0.4]]
      : [[0, 0], [0.095, 0.015], [0.11, 0.18], [0.065, 0.26], [0.04, 0.32], [0.04, 0.41], [0.055, 0.42]];
    this.lathe(points.map(p => [p[0] * scale, p[1] * scale]), position, ART.glass, 8, true);
    this.lathe([[0, 0.02], [0.087, 0.02], [round ? 0.12 : 0.095, 0.13], [round ? 0.115 : 0.09, 0.2], [0, 0.2]].map(p => [p[0]! * scale, p[1]! * scale]), position, color, 8);
    this.solid.cylinder([x, y + 0.43 * scale, z], 0.045 * scale, 0.047 * scale, 0.065 * scale, ART.wood, 8);
    this.solid.cylinder([x, y + 0.37 * scale, z], 0.057 * scale, 0.057 * scale, 0.025 * scale, ART.gold, 8);
    // A restrained catchlight suggests glass without expensive transmission rendering.
    this.solid.beam([x - 0.05 * scale, y + 0.08 * scale, z + 0.095 * scale], [x - 0.065 * scale, y + 0.17 * scale, z + 0.095 * scale], 0.012 * scale, 0xe7f5e7);
  }
  book(position: P3, color: number, width = 0.13, height = 0.35): void {
    const [x, y, z] = position;
    this.block([width, height, 0.21], [x, y + height / 2, z], color, 0, 0.015);
    this.block([width * 0.7, height - 0.045, 0.215], [x, y + height / 2, z], 0xdccda4, 0, 0.005);
    this.block([width, height, 0.035], [x, y + height / 2, z + 0.12], color, 0, 0.009);
    for (const yy of [0.07, height - 0.07]) this.solid.box([width, 0.018, 0.025], [x, y + yy, z + 0.143], ART.gold);
  }
  sword(position: P3, scale = 1): void {
    const b = new LowPolyBatch();
    const s = new Shape(); s.moveTo(-0.035, 0.18); s.lineTo(-0.045, 0.6); s.lineTo(0, 0.75); s.lineTo(0.045, 0.6); s.lineTo(0.035, 0.18); s.closePath();
    b.add(new ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false }), 0xbac7c3, [0, 0, 0]);
    b.beam([0, 0.2, 0.023], [0, 0.65, 0.023], 0.012, 0xe0e2d2);
    b.box([0.22, 0.035, 0.055], [0, 0.18, 0.02], ART.gold, -0.12);
    b.cylinder([0, 0.1, 0.015], 0.027, 0.027, 0.14, ART.timber, 6);
    b.orb([0, 0.015, 0.02], [0.038, 0.04, 0.03], ART.gold);
    const mesh = b.mesh('espada');
    this.solid.add(mesh.geometry, 0xffffff, position, [scale, scale, scale], -0.12);
    (mesh.material as MeshStandardMaterial).dispose();
  }
  chalice(position: P3, scale = 1): void {
    this.lathe([[0, 0], [0.12, 0.01], [0.12, 0.04], [0.04, 0.07], [0.027, 0.18], [0.085, 0.23], [0.14, 0.36], [0.135, 0.39], [0.11, 0.35], [0.04, 0.23]].map(p => [p[0]! * scale, p[1]! * scale]), position, ART.gold, 8);
  }
  lantern(x: number, y: number, z: number): void {
    this.solid.beam([x, y + 0.45, z - 0.1], [x, y + 0.48, z + 0.26], 0.045, ART.iron);
    this.solid.beam([x, y + 0.48, z + 0.26], [x, y + 0.25, z + 0.26], 0.025, ART.iron);
    this.light([0.17, 0.3, 0.15], [x, y, z + 0.24]);
    this.solid.cylinder([x, y + 0.22, z + 0.24], 0.015, 0.2, 0.14, ART.iron, 4);
    this.solid.cylinder([x, y - 0.18, z + 0.24], 0.14, 0.1, 0.055, ART.iron, 4);
    for (const dx of [-0.09, 0.09]) for (const dz of [-0.08, 0.08]) this.solid.beam([x + dx, y - 0.17, z + 0.24 + dz], [x + dx, y + 0.16, z + 0.24 + dz], 0.018, ART.iron);
  }
  flowers(x: number, y: number, z: number, width = 0.95): void {
    this.block([width, 0.23, 0.33], [x, y, z], ART.wood);
    this.block([width + 0.06, 0.05, 0.37], [x, y + 0.12, z], ART.edge);
    for (let i = 0; i < 4; i++) {
      const xx = x - width * 0.35 + i * width * 0.24;
      this.solid.orb([xx, y + 0.19, z], [0.2, 0.13, 0.21], i % 2 ? ART.leaf : ART.darkLeaf);
      for (let petal = 0; petal < 4; petal++) this.solid.add(new OctahedronGeometry(1, 0), i % 2 ? 0xf6e8bd : 0xe5b34b, [xx + Math.cos(petal * Math.PI / 2) * 0.05, y + 0.38, z + Math.sin(petal * Math.PI / 2) * 0.05], [0.06, 0.045, 0.06]);
      this.solid.add(new OctahedronGeometry(1, 0), 0xd69a31, [xx, y + 0.4, z], [0.03, 0.025, 0.03]);
    }
  }
  barrel(x: number, y: number, z: number, size = 1): void {
    for (let i = 0; i < 10; i++) {
      const g = new LatheGeometry([new Vector2(0.28, 0), new Vector2(0.35, 0.16), new Vector2(0.37, 0.43), new Vector2(0.34, 0.7), new Vector2(0.29, 0.84)], 1, i * Math.PI / 5, Math.PI / 5 - 0.016);
      this.solid.add(g, tint(ART.wood, 0.86 + variation(i) * 0.3), [x, y, z], [size, size, size]);
    }
    this.solid.cylinder([x, y + 0.825 * size, z], 0.285 * size, 0.285 * size, 0.025 * size, ART.edge, 10);
    for (const yy of [0.14, 0.44, 0.72]) this.lathe([[0.35 * size, yy * size], [0.375 * size, (yy + 0.055) * size]], [x, y, z], 0x535950, 10);
  }
  merge(other: WorldArt, position: P3, yaw = 0): void {
    const group = other.finish('peca'); group.position.set(...position); group.rotation.y = yaw; group.updateMatrixWorld(true);
    group.traverse(node => {
      if (!(node instanceof Mesh)) return;
      const material = node.material as MeshStandardMaterial;
      const g = node.geometry.clone().applyMatrix4(node.matrixWorld);
      if (material.transparent) { this.hasGlass = true; this.glass.add(g, 0xffffff, [0, 0, 0]); }
      else if (material.emissiveIntensity === 0.7) { this.hasGlow = true; this.glow.add(g, 0xffffff, [0, 0, 0]); }
      else this.solid.add(g, 0xffffff, [0, 0, 0]);
      node.geometry.dispose(); material.dispose();
    });
  }
  finish(name: string, shadow = true): Group {
    const group = new Group(); group.name = name;
    group.add(this.solid.mesh(`${name}-madeira-pedra-metal`, shadow));
    if (this.hasGlow) {
      const m = this.glow.mesh(`${name}-luz`, false);
      (m.material as MeshStandardMaterial).emissive.set(0xffa642);
      (m.material as MeshStandardMaterial).emissiveIntensity = 0.7;
      group.add(m);
    }
    if (this.hasGlass) {
      const m = this.glass.mesh(`${name}-vidro`, false), material = m.material as MeshStandardMaterial;
      material.transparent = true; material.opacity = 0.24; material.depthWrite = false; material.roughness = 0.16;
      group.add(m);
    }
    return group;
  }
}

export function ring(art: WorldArt, position: P3, radius: number, color: number = ART.gold): void {
  art.solid.add(new TorusGeometry(radius, radius * 0.15, 4, 10), color, position);
}
