import { Group, TorusGeometry } from 'three';
import { ART, ring, WorldArt } from './worldArt';

/** Game inventory objects, modelled at shelf scale rather than printed on planes. */
export function createWorldMerchandise(id: string): Group {
  const a = new WorldArt();
  if (/pocao|seiva/.test(id)) {
    a.bottle([0, 0, 0], id.includes('seiva') ? 0x789b49 : 0xb66391, 0.85, id.includes('seiva') ? 1 : 0);
  } else if (/espada|adaga|espinho/.test(id)) {
    a.sword([0.03, 0, 0], id.includes('espada') ? 0.63 : 0.49);
    a.block([0.31, 0.045, 0.22], [0, 0.02, 0], ART.wood);
    if (id.includes('flamejante')) a.crystal([0, 0.07, 0.04], [0.028, 0.09, 0.025], 0xe49a46);
  } else if (/calice/.test(id)) {
    a.chalice([0, 0, 0], 1);
    for (const x of [-0.095, 0.095]) a.solid.orb([x, 0.29, 0.075], [0.025, 0.035, 0.02], 0x9366ad);
  } else if (/coroa/.test(id)) {
    a.lathe([[0.12, 0], [0.15, 0.025], [0.15, 0.11], [0.13, 0.12], [0.12, 0]], [0, 0, 0], ART.gold, 10);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 0.4, x = Math.sin(angle) * 0.135, z = Math.cos(angle) * 0.135;
      a.crystal([x, 0.085, z], [0.04, 0.1, 0.035], ART.gold);
      a.solid.orb([x * 1.06, 0.075, z * 1.06], [0.023, 0.029, 0.023], 0x9961b4);
    }
  } else if (/vela/.test(id)) {
    a.lathe([[0.13, 0], [0.13, 0.035], [0.05, 0.06]], [0, 0, 0], ART.gold);
    a.solid.cylinder([0, 0.2, 0], 0.05, 0.055, 0.28, 0xe8d7b0, 8);
    a.crystal([0, 0.35, 0], [0.023, 0.055, 0.023], ART.light);
  } else if (/escudo|broquel/.test(id)) {
    a.solid.add(new TorusGeometry(0.18, 0.022, 4, 10), 0x7d8b88, [0, 0.21, 0]);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.065, h = Math.sqrt(0.17 ** 2 - x ** 2) * 2;
      a.block([0.06, h, 0.045], [x, 0.21, 0], i % 2 ? 0x916541 : 0x7c5636);
    }
    a.solid.orb([0, 0.21, 0.045], [0.065, 0.065, 0.035], 0x8a9892);
  } else if (/elmo/.test(id)) {
    a.solid.orb([0, 0.2, 0], [0.16, 0.18, 0.15], 0x8b9996, 1);
    a.block([0.21, 0.09, 0.03], [0, 0.22, 0.145], ART.iron);
    a.block([0.035, 0.21, 0.04], [0, 0.16, 0.17], 0xb7bfaf);
  } else if (/anel/.test(id)) {
    a.block([0.25, 0.05, 0.21], [0, 0.025, 0], 0x69513f);
    ring(a, [0, 0.15, 0], 0.08, 0xb9804e);
    a.solid.orb([0, 0.24, 0], [0.04, 0.032, 0.03], 0x92b7a6);
  } else if (/amuleto/.test(id)) {
    a.block([0.23, 0.24, 0.06], [0, 0.15, -0.03], ART.timber);
    ring(a, [0, 0.22, 0.02], 0.09, 0xc4c6b0);
    a.solid.orb([0, 0.13, 0.04], [0.065, 0.08, 0.025], 0xe6d4a9, 1);
    a.solid.orb([0, 0.14, 0.067], [0.022, 0.028, 0.012], 0x8d7151);
  } else {
    a.block([0.25, 0.055, 0.23], [0, 0.028, 0], ART.timber);
    a.crystal([0, 0.06, 0], [0.12, 0.18, 0.1], id.includes('raiz') ? 0x729c6a : 0xa679b5);
    ring(a, [0, 0.16, 0.085], 0.06);
  }
  return a.finish(`mercadoria-${id}`, false);
}
