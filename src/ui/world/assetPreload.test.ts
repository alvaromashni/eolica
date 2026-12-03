import { describe, expect, it, vi } from 'vitest';
import { customers, modelsManifest } from '../../data';
import type { ModelsManifest } from '../../engine/types';
import { preloadWorld3d } from './assetPreload';
import type { AssetCacheLike } from './assetPreload';

function createFakeCache(): AssetCacheLike & { entries: Map<string, unknown> } {
  const entries = new Map<string, unknown>();
  return {
    enabled: false,
    entries,
    get(key: string) {
      return entries.get(key);
    },
    add(key: string, file: unknown) {
      entries.set(key, file);
    },
  };
}

describe('pré-carregamento do mundo 3D (assetPreload)', () => {
  it('avança progresso crescente até 1 por bytes (com Content-Length) e por arquivo (sem Content-Length)', async () => {
    const manifest: ModelsManifest = {
      maxConcurrency: 2,
      models: [
        { id: 'a', path: '/models/a.glb', group: 'npc', required: true },
        { id: 'b', path: '/models/b.glb', group: 'npc', required: true },
      ],
    };

    // Caso 1: por bytes.
    const bytesProgress: number[] = [];
    const cache1 = createFakeCache();
    await preloadWorld3d({
      manifest,
      cache: cache1,
      importScene: async () => {},
      fetchModel: async (_url, onProgress) => {
        onProgress(50, 100);
        onProgress(100, 100);
        return new ArrayBuffer(100);
      },
      onProgress: (p) => bytesProgress.push(p),
    });

    expect(bytesProgress[0]).toBe(0);
    expect(bytesProgress[bytesProgress.length - 1]).toBe(1);
    for (let i = 1; i < bytesProgress.length; i += 1) {
      expect(bytesProgress[i]!).toBeGreaterThanOrEqual(bytesProgress[i - 1]!);
    }
    expect(cache1.enabled).toBe(true);
    expect(cache1.entries.has('/models/a.glb')).toBe(true);
    expect(cache1.entries.has('/models/b.glb')).toBe(true);

    // Caso 2: por arquivo (total = null).
    const fileProgress: number[] = [];
    const cache2 = createFakeCache();
    await preloadWorld3d({
      manifest,
      cache: cache2,
      importScene: async () => {},
      fetchModel: async (_url, onProgress) => {
        onProgress(10, null);
        return new ArrayBuffer(10);
      },
      onProgress: (p) => fileProgress.push(p),
    });

    expect(fileProgress[fileProgress.length - 1]).toBe(1);
    for (let i = 1; i < fileProgress.length; i += 1) {
      expect(fileProgress[i]!).toBeGreaterThanOrEqual(fileProgress[i - 1]!);
    }
  });

  it('respeita concorrência máxima e segunda chamada não baixa de novo', async () => {
    const manifest: ModelsManifest = {
      maxConcurrency: 2,
      models: [
        { id: 'm1', path: '/models/m1.glb', group: 'npc', required: true },
        { id: 'm2', path: '/models/m2.glb', group: 'npc', required: true },
        { id: 'm3', path: '/models/m3.glb', group: 'npc', required: true },
        { id: 'm4', path: '/models/m4.glb', group: 'npc', required: true },
      ],
    };

    let active = 0;
    let peak = 0;
    let fetchCalls = 0;
    const cache = createFakeCache();

    const fetchModel = async (): Promise<ArrayBuffer> => {
      fetchCalls += 1;
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 10));
      active -= 1;
      return new ArrayBuffer(16);
    };

    const first = await preloadWorld3d({
      manifest,
      cache,
      importScene: async () => {},
      fetchModel,
    });
    expect(peak).toBeLessThanOrEqual(2);
    expect(fetchCalls).toBe(4);
    expect(first.loadedUrls).toHaveLength(4);
    expect(first.totalBytes).toBe(64);

    // Segunda chamada com o mesmo cache não baixa nada de novo.
    const second = await preloadWorld3d({
      manifest,
      cache,
      importScene: async () => {},
      fetchModel,
    });
    expect(fetchCalls).toBe(4);
    expect(second.loadedUrls).toEqual([]);
  });

  it('falha em modelo obrigatório rejeita; falha em opcional avisa com console.warn e segue', async () => {
    const requiredManifest: ModelsManifest = {
      maxConcurrency: 2,
      models: [{ id: 'req', path: '/models/req.glb', group: 'npc', required: true }],
    };

    await expect(
      preloadWorld3d({
        manifest: requiredManifest,
        cache: createFakeCache(),
        importScene: async () => {},
        fetchModel: async () => {
          throw new Error('rede fora');
        },
      }),
    ).rejects.toThrow(/rede fora/);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const optionalManifest: ModelsManifest = {
      maxConcurrency: 2,
      models: [
        { id: 'opt', path: '/models/opt.glb', group: 'prop', required: false },
        { id: 'ok', path: '/models/ok.glb', group: 'npc', required: true },
      ],
    };

    const res = await preloadWorld3d({
      manifest: optionalManifest,
      cache: createFakeCache(),
      importScene: async () => {},
      fetchModel: async (url) => {
        if (url.includes('opt')) throw new Error('404');
        return new ArrayBuffer(8);
      },
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(res.skippedOptionalUrls).toEqual(['/models/opt.glb']);
    expect(res.loadedUrls).toEqual(['/models/ok.glb']);
    warnSpy.mockRestore();
  });

  it('manifesto vazio resolve na hora com progresso 1', async () => {
    const progress: number[] = [];
    const importScene = vi.fn(async () => {});
    const res = await preloadWorld3d({
      manifest: { maxConcurrency: 2, models: [] },
      cache: createFakeCache(),
      importScene,
      onProgress: (p) => progress.push(p),
    });
    expect(importScene).toHaveBeenCalledTimes(1);
    expect(progress[progress.length - 1]).toBe(1);
    expect(res.loadedUrls).toEqual([]);
  });

  it('usa a mesma URL exata que scene.ts (/models/ + customer.model) no THREE.Cache', async () => {
    const fsName = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsName)) as {
      readFileSync(path: URL, encoding: 'utf8'): string;
    };
    const sceneSource = fs.readFileSync(new URL('./scene.ts', import.meta.url), 'utf8');
    expect(sceneSource).toContain("const MODEL_ROOT = '/models/';");
    expect(sceneSource).toContain('loader.loadAsync(`${MODEL_ROOT}${fileName}`)');

    const cache = createFakeCache();
    await preloadWorld3d({
      manifest: modelsManifest,
      cache,
      importScene: async () => {},
      fetchModel: async () => new ArrayBuffer(32),
    });

    for (const customer of customers) {
      const exactUrl = `/models/${customer.model}`;
      expect(cache.entries.get(exactUrl)).toBeInstanceOf(ArrayBuffer);
    }
  });
});
