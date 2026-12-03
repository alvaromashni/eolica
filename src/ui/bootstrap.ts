import type { PreloadTask } from './loading';
import { isWorld3dEnabled } from './world/hub';

export interface BuildPreloadTasksOptions {
  config: { world3d?: { enabled: boolean } };
  search: string;
  checkData: () => Promise<void>;
  waitForFonts: () => Promise<void>;
  loadWorld3d: (onProgress: (fraction: number) => void) => Promise<void>;
}

export function buildFallbackUrlWithout3d(href: string): string {
  const url = new URL(href);
  url.searchParams.set('mundo', '0');
  return url.toString();
}

export function buildPreloadTasks(options: BuildPreloadTasksOptions): PreloadTask[] {
  const tasks: PreloadTask[] = [
    {
      label: 'Carregando dados',
      run: async () => {
        await options.checkData();
      },
    },
    {
      label: 'Carregando fontes',
      run: async () => {
        await options.waitForFonts();
      },
    },
  ];

  if (isWorld3dEnabled(options.config, options.search)) {
    tasks.push({
      label: 'Carregando o mundo',
      run: async (reportProgress) => {
        await options.loadWorld3d(reportProgress ?? (() => {}));
      },
    });
  }

  return tasks;
}
