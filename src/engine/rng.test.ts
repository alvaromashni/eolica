import { describe, expect, it } from 'vitest';
import { createRng, restoreRng } from './rng';

describe('createRng', () => {
  it('gera a mesma sequência de números para a mesma seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);

    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());

    expect(seqA).toEqual(seqB);
  });

  it('gera sequências diferentes para seeds diferentes', () => {
    const a = createRng(1);
    const b = createRng(2);

    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());

    expect(seqA).not.toEqual(seqB);
  });

  it('next() retorna valores dentro de [0, 1)', () => {
    const rng = createRng(999);
    for (let i = 0; i < 100; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('int(min, max) retorna inteiros no intervalo inclusivo e é determinístico', () => {
    const a = createRng(42);
    const b = createRng(42);

    const valuesA = Array.from({ length: 50 }, () => a.int(3, 7));
    const valuesB = Array.from({ length: 50 }, () => b.int(3, 7));

    expect(valuesA).toEqual(valuesB);
    for (const v of valuesA) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
    expect(a.int(5, 5)).toBe(5);
  });

  it('int() lança erro para intervalo inválido ou não inteiro', () => {
    const rng = createRng(1);
    expect(() => rng.int(5, 3)).toThrow(RangeError);
    expect(() => rng.int(1.5, 3)).toThrow(RangeError);
  });

  it('pick() escolhe elementos de forma determinística e rejeita array vazio', () => {
    const items = ['a', 'b', 'c', 'd'] as const;
    const a = createRng(77);
    const b = createRng(77);

    const picksA = Array.from({ length: 10 }, () => a.pick(items));
    const picksB = Array.from({ length: 10 }, () => b.pick(items));

    expect(picksA).toEqual(picksB);
    for (const picked of picksA) {
      expect(items).toContain(picked);
    }
    expect(() => a.pick([])).toThrow(RangeError);
  });

  it('shuffle() embaralha de forma determinística sem mutar o array original', () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const snapshot = [...original];

    const a = createRng(2026);
    const b = createRng(2026);

    const shuffledA = a.shuffle(original);
    const shuffledB = b.shuffle(original);

    expect(original).toEqual(snapshot);
    expect(shuffledA).toEqual(shuffledB);
    expect([...shuffledA].sort((x, y) => x - y)).toEqual(original);
  });

  it('getState() e restoreRng() continuam exatamente a mesma sequência', () => {
    const original = createRng(987654);
    // Avança alguns passos
    original.next();
    original.int(1, 100);
    original.shuffle([1, 2, 3, 4]);

    const savedState = original.getState();
    const restored = restoreRng(savedState);

    const nextFromOriginal = [
      original.next(),
      original.int(0, 50),
      original.pick(['a', 'b', 'c', 'd']),
      original.shuffle([10, 20, 30, 40, 50]),
    ];
    const nextFromRestored = [
      restored.next(),
      restored.int(0, 50),
      restored.pick(['a', 'b', 'c', 'd']),
      restored.shuffle([10, 20, 30, 40, 50]),
    ];

    expect(nextFromRestored).toEqual(nextFromOriginal);
    expect(restored.getState()).toBe(original.getState());
  });
});
