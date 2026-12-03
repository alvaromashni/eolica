import fs from 'node:fs';
import path from 'node:path';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const modelsDir = path.resolve('public/models');

function readGlb(filePath) {
  const buffer = fs.readFileSync(filePath);
  if (buffer.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`${filePath}: cabeçalho GLB inválido`);
  }
  const jsonLength = buffer.readUInt32LE(12);
  const jsonStart = 20;
  const json = JSON.parse(buffer.toString('utf8', jsonStart, jsonStart + jsonLength));
  return json;
}

function nodeMatrix(node) {
  if (node.matrix) {
    return new Matrix4().fromArray(node.matrix);
  }
  return new Matrix4().compose(
    new Vector3(...(node.translation ?? [0, 0, 0])),
    new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
    new Vector3(...(node.scale ?? [1, 1, 1])),
  );
}

function accessorBounds(json, accessorIndex) {
  const accessor = json.accessors[accessorIndex];
  if (!accessor?.min || !accessor.max) return null;
  const min = new Vector3(...accessor.min);
  const max = new Vector3(...accessor.max);
  return new Box3(min, max);
}

function formatVector(vector) {
  return `[${vector.toArray().map((value) => value.toFixed(3)).join(', ')}]`;
}

for (const fileName of fs.readdirSync(modelsDir).filter((name) => name.endsWith('.glb')).sort()) {
  const filePath = path.join(modelsDir, fileName);
  const json = readGlb(filePath);
  const worldBoxes = [];
  const meshes = [];
  const visited = new Set();

  function visit(nodeIndex, parentMatrix) {
    if (visited.has(nodeIndex)) return;
    visited.add(nodeIndex);
    const node = json.nodes[nodeIndex];
    const matrix = parentMatrix.clone().multiply(nodeMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = json.meshes[node.mesh];
      const box = new Box3();
      let triangles = 0;
      for (const primitive of mesh.primitives ?? []) {
        const positionAccessor = primitive.attributes?.POSITION;
        const primitiveBox = positionAccessor === undefined ? null : accessorBounds(json, positionAccessor);
        if (primitiveBox) {
          primitiveBox.applyMatrix4(matrix);
          box.union(primitiveBox);
        }
        const indexAccessor = primitive.indices === undefined ? null : json.accessors[primitive.indices];
        const vertexAccessor = positionAccessor === undefined ? null : json.accessors[positionAccessor];
        const count = indexAccessor?.count ?? vertexAccessor?.count ?? 0;
        triangles += (primitive.mode ?? 4) === 4 ? Math.floor(count / 3) : 0;
      }
      worldBoxes.push(box);
      meshes.push({ name: node.name ?? `mesh_${nodeIndex}`, primitives: mesh.primitives?.length ?? 0, triangles, box });
    }
    for (const child of node.children ?? []) visit(child, matrix);
  }

  for (const scene of json.scenes ?? []) {
    for (const nodeIndex of scene.nodes ?? []) visit(nodeIndex, new Matrix4());
  }

  const bounds = new Box3();
  for (const box of worldBoxes) bounds.union(box);
  const size = bounds.getSize(new Vector3());
  const materialNames = (json.materials ?? []).map((material) => material.name ?? '(sem nome)');
  const textures = (json.images ?? []).map((image) => `${image.name ?? '(sem nome)'}:${image.mimeType ?? 'bin'}:${image.bufferView ?? '-'}`);
  const triangleCount = meshes.reduce((sum, mesh) => sum + mesh.triangles, 0);

  console.log(`${fileName}`);
  console.log(`  bounds min=${formatVector(bounds.min)} max=${formatVector(bounds.max)} size=${formatVector(size)}`);
  console.log(`  meshes=${meshes.length} triangles=${triangleCount} materials=${materialNames.join(', ') || '(nenhum)'}`);
  console.log(`  images=${textures.join(', ') || '(nenhuma)'}`);
  for (const mesh of meshes) {
    const meshSize = mesh.box.getSize(new Vector3());
    console.log(`  ${mesh.name}: primitives=${mesh.primitives} triangles=${mesh.triangles} size=${formatVector(meshSize)}`);
  }
}
