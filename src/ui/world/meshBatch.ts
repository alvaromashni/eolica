import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Triple = readonly [number, number, number];
/** Bake solid colors and transforms into a single flat-shaded mesh per batch. */
export class LowPolyBatch {
  private parts: BufferGeometry[] = [];
  add(geometry: BufferGeometry, color: number, position: Triple, scale: Triple = [1, 1, 1], rotation = 0): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    flat.deleteAttribute('uv');
    const rgb = new Color(color);
    const colors: number[] = [];
    const existing = flat.getAttribute('color');
    for (let i = 0; i < flat.getAttribute('position').count; i++) {
      colors.push(rgb.r * (existing ? existing.getX(i) : 1), rgb.g * (existing ? existing.getY(i) : 1), rgb.b * (existing ? existing.getZ(i) : 1));
    }
    flat.setAttribute('color', new Float32BufferAttribute(colors, 3));
    flat.applyMatrix4(new Matrix4().compose(new Vector3(...position), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rotation), new Vector3(...scale)));
    this.parts.push(flat);
  }
  box(size: Triple, position: Triple, color: number, rotation = 0): void {
    this.add(new BoxGeometry(...size), color, position, [1, 1, 1], rotation);
  }
  orb(position: Triple, scale: Triple, color: number, detail = 0): void {
    this.add(new IcosahedronGeometry(1, detail), color, position, scale);
  }
  cylinder(position: Triple, top: number, bottom: number, height: number, color: number, sides = 8): void {
    this.add(new CylinderGeometry(top, bottom, height, sides), color, position);
  }
  beam(a: Triple, b: Triple, width: number, color: number): void {
    const start = new Vector3(...a), end = new Vector3(...b);
    const delta = end.clone().sub(start);
    const g = new BoxGeometry(width, delta.length(), width);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()));
    this.add(g, color, start.add(end).multiplyScalar(0.5).toArray() as [number, number, number]);
  }
  mesh(name: string, shadow = true): Mesh {
    const geometry = mergeGeometries(this.parts, false);
    this.parts.forEach(g => g.dispose());
    this.parts = [];
    if (!geometry) throw new Error(`Empty geometry batch: ${name}`);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

