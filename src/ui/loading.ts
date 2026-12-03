export interface Loader {
  setProgress(progress: number, label?: string): void;
  done(): Promise<void>;
  showError(message?: string): void;
}

export interface LoaderOptions {
  onPlayWithout3d?: () => void;
}

export interface PreloadTask {
  label: string;
  run: (reportProgress?: (fraction: number) => void) => Promise<void>;
}

const MIN_DISPLAY_MS = 400;
const FADE_OUT_MS = 250;
const DEFAULT_ERROR_MESSAGE = 'Não foi possível carregar. Recarregue a página.';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function createLoader(root: HTMLElement, options?: LoaderOptions): Loader {
  const startedAt = performance.now();

  const overlay = document.createElement('section');
  overlay.className = 'loading-screen';
  overlay.setAttribute('aria-label', 'Carregando jogo');

  const card = document.createElement('div');
  card.className = 'loading-card';

  const title = document.createElement('h1');
  title.className = 'loading-title';
  title.textContent = 'Eolica';

  const track = document.createElement('div');
  track.className = 'loading-bar-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', '0');

  const fill = document.createElement('div');
  fill.className = 'loading-bar-fill';
  fill.style.width = '0%';
  track.append(fill);

  const labelEl = document.createElement('p');
  labelEl.className = 'loading-label';
  labelEl.textContent = 'Preparando...';

  const errorBox = document.createElement('div');
  errorBox.className = 'loading-error';
  errorBox.hidden = true;

  const errorText = document.createElement('p');
  errorText.className = 'loading-error-text';

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 'loading-reload-btn';
  reloadBtn.textContent = 'Recarregar';
  reloadBtn.addEventListener('click', () => {
    window.location.reload();
  });

  errorBox.append(errorText, reloadBtn);
  if (options?.onPlayWithout3d) {
    const fallbackBtn = document.createElement('button');
    fallbackBtn.type = 'button';
    fallbackBtn.className = 'loading-reload-btn';
    fallbackBtn.dataset.action = 'play-without-3d';
    fallbackBtn.textContent = 'Jogar sem 3D';
    fallbackBtn.addEventListener('click', () => {
      options.onPlayWithout3d?.();
    });
    errorBox.append(fallbackBtn);
  }
  card.append(title, track, labelEl, errorBox);
  overlay.append(card);
  root.replaceChildren(overlay);

  function setProgress(progress: number, label?: string): void {
    const clamped = Math.max(0, Math.min(1, progress));
    const percent = Math.round(clamped * 100);
    fill.style.width = `${percent}%`;
    track.setAttribute('aria-valuenow', String(percent));
    if (label !== undefined) {
      labelEl.textContent = label;
    }
  }

  async function done(): Promise<void> {
    setProgress(1);
    const elapsed = performance.now() - startedAt;
    const remaining = MIN_DISPLAY_MS - elapsed;
    if (remaining > 0) {
      await sleep(remaining);
    }

    overlay.classList.add('is-fading');
    await sleep(FADE_OUT_MS);
    overlay.remove();
  }

  function showError(message = DEFAULT_ERROR_MESSAGE): void {
    labelEl.hidden = true;
    errorText.textContent = message;
    errorBox.hidden = false;
  }

  return { setProgress, done, showError };
}

export async function preload(
  tasks: readonly PreloadTask[],
  loader: Loader,
): Promise<boolean> {
  const total = tasks.length;

  try {
    if (total === 0) {
      loader.setProgress(1);
      await loader.done();
      return true;
    }

    for (let i = 0; i < total; i += 1) {
      const task = tasks[i]!;
      loader.setProgress(i / total, task.label);
      await task.run((fraction: number) => {
        const clamped = Math.max(0, Math.min(1, fraction));
        loader.setProgress((i + clamped) / total, task.label);
      });
      loader.setProgress((i + 1) / total, task.label);
    }

    await loader.done();
    return true;
  } catch {
    loader.showError(DEFAULT_ERROR_MESSAGE);
    return false;
  }
}
