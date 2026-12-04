import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { items } from '../../data';
import { createWorldMerchandise } from './worldMerchandise';

describe('v2 shelf merchandise', () => {
  it('models every item distinctly with one draw call and shelf-sized bounds', () => {
    const signatures = new Set<string>();
    for (const item of items) {
      const group = createWorldMerchandise(item.id);
      expect(group.children).toHaveLength(1);
      const mesh = group.children[0] as Mesh;
      expect(mesh.isMesh).toBe(true);
      const positions = mesh.geometry.getAttribute('position');
      const colors = mesh.geometry.getAttribute('color');
      const triangles = positions.count / 3;
      expect(triangles).toBeGreaterThan(12);
      expect(triangles).toBeLessThan(800);
      const size = new Box3().setFromObject(group).getSize(new Vector3());
      expect(size.x).toBeLessThan(.5);
      expect(size.y).toBeLessThan(.65);
      expect(size.z).toBeLessThan(.35);
      expect(new Box3().setFromObject(group).min.y).toBeGreaterThanOrEqual(-.01);
      signatures.add(JSON.stringify([Array.from(positions.array), Array.from(colors.array)]));
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => material.dispose());
    }
    expect(signatures.size).toBe(items.length);
  });
});
