import { describe, expect, it, vi } from 'vitest';
import { buildFallbackUrlWithout3d, buildPreloadTasks } from './bootstrap';
import { preload } from './loading';
import type { Loader } from './loading';

function createMockLoader() {
  const progressCalls: Array<{ progress: number; label: string | undefined }> = [];
  const loader: Loader = {
    setProgress: vi.fn((progress: number, label?: string) => {
      progressCalls.push({ progress, label });
    }),
    done: vi.fn(async () => {}),
    showError: vi.fn(),
  };
  return { loader, progressCalls };
}

describe('bootstrap e tarefas de preload (bootstrap.ts)', () => {
  it('sem a flag 3D, nenhuma etapa 3D é adicionada e loadWorld3d não é chamado', async () => {
    const loadWorld3d = vi.fn(async () => {});
    const tasks = buildPreloadTasks({
      config: { world3d: { enabled: false } },
      search: '',
      checkData: async () => {},
      waitForFonts: async () => {},
      loadWorld3d,
    });

    expect(tasks.map((t) => t.label)).toEqual(['Carregando dados', 'Carregando fontes']);
    const { loader } = createMockLoader();
    const ok = await preload(tasks, loader);
    expect(ok).toBe(true);
    expect(loadWorld3d).not.toHaveBeenCalled();
  });

  it('com ?mundo=3d ou world3d.enabled=true, adiciona "Carregando o mundo" ligado ao progresso', async () => {
    const loadWorld3d = vi.fn(async (onProgress: (f: number) => void) => {
      onProgress(0.5);
      onProgress(1);
    });
    const tasks = buildPreloadTasks({
      config: { world3d: { enabled: false } },
      search: '?mundo=3d',
      checkData: async () => {},
      waitForFonts: async () => {},
      loadWorld3d,
    });

    expect(tasks.map((t) => t.label)).toEqual([
      'Carregando dados',
      'Carregando fontes',
      'Carregando o mundo',
    ]);
    const { loader, progressCalls } = createMockLoader();
    const ok = await preload(tasks, loader);
    expect(ok).toBe(true);
    expect(loadWorld3d).toHaveBeenCalledTimes(1);
    // Etapa 3 (índice 2 de 3): 0.5 -> (2 + 0.5) / 3 = 0.8333...
    expect(progressCalls.some((c) => c.label === 'Carregando o mundo' && c.progress > 0.7 && c.progress < 0.95)).toBe(true);
  });

  it('?mundo=0 desliga o 3D mesmo com world3d.enabled=true e fallback preserva parâmetros da URL', () => {
    const loadWorld3d = vi.fn(async () => {});
    const tasks = buildPreloadTasks({
      config: { world3d: { enabled: true } },
      search: '?mundo=0&seed=42',
      checkData: async () => {},
      waitForFonts: async () => {},
      loadWorld3d,
    });
    expect(tasks.map((t) => t.label)).toEqual(['Carregando dados', 'Carregando fontes']);

    const fallback = buildFallbackUrlWithout3d('http://localhost:5173/?mundo=3d&seed=42');
    expect(fallback).toBe('http://localhost:5173/?mundo=0&seed=42');
  });

  it('falha em loadWorld3d dispara showError e impede o boot normal', async () => {
    const tasks = buildPreloadTasks({
      config: { world3d: { enabled: true } },
      search: '',
      checkData: async () => {},
      waitForFonts: async () => {},
      loadWorld3d: async () => {
        throw new Error('falha no glb obrigatório');
      },
    });
    const { loader } = createMockLoader();
    const ok = await preload(tasks, loader);
    expect(ok).toBe(false);
    expect(loader.showError).toHaveBeenCalledTimes(1);
    expect(loader.done).not.toHaveBeenCalled();
  });
});
