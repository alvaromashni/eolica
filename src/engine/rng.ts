export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(array: readonly T[]): T;
  shuffle<T>(array: readonly T[]): T[];
  getState(): number;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
      throw new RangeError('int(min, max) requer números inteiros.');
    }
    if (min > max) {
      throw new RangeError(`min (${min}) não pode ser maior que max (${max}).`);
    }
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick<T>(array: readonly T[]): T {
    if (array.length === 0) {
      throw new RangeError('pick(array) requer um array não vazio.');
    }
    const index = int(0, array.length - 1);
    return array[index] as T;
  }

  function shuffle<T>(array: readonly T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      const temp = result[i] as T;
      result[i] = result[j] as T;
      result[j] = temp;
    }
    return result;
  }

  function getState(): number {
    return state;
  }

  return { next, int, pick, shuffle, getState };
}

export function restoreRng(state: number): Rng {
  return createRng(state);
}
