import { describe, expect, it, vi } from 'vitest';
import { preload } from './loading';
import type { Loader, PreloadTask } from './loading';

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

describe('preload', () => {
  it('executa as tarefas em ordem, atualiza o progresso e chama done()', async () => {
    const order: string[] = [];
    const { loader, progressCalls } = createMockLoader();

    const tasks: PreloadTask[] = [
      {
        label: 'Carregando dados',
        run: async () => {
          order.push('dados');
        },
      },
      {
        label: 'Carregando fontes',
        run: async () => {
          order.push('fontes');
        },
      },
    ];

    const ok = await preload(tasks, loader);

    expect(ok).toBe(true);
    expect(order).toEqual(['dados', 'fontes']);
    expect(progressCalls).toEqual([
      { progress: 0, label: 'Carregando dados' },
      { progress: 0.5, label: 'Carregando dados' },
      { progress: 0.5, label: 'Carregando fontes' },
      { progress: 1, label: 'Carregando fontes' },
    ]);
    expect(loader.done).toHaveBeenCalledTimes(1);
    expect(loader.showError).not.toHaveBeenCalled();
  });

  it('mostra erro e retorna false quando uma tarefa falha', async () => {
    const { loader } = createMockLoader();
    const secondRun = vi.fn(async () => {});

    const tasks: PreloadTask[] = [
      {
        label: 'Carregando dados',
        run: async () => {
          throw new Error('falha de rede');
        },
      },
      {
        label: 'Carregando fontes',
        run: secondRun,
      },
    ];

    const ok = await preload(tasks, loader);

    expect(ok).toBe(false);
    expect(secondRun).not.toHaveBeenCalled();
    expect(loader.done).not.toHaveBeenCalled();
    expect(loader.showError).toHaveBeenCalledWith(
      'Não foi possível carregar. Recarregue a página.',
    );
  });
});
