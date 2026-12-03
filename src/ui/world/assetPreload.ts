import { Cache } from 'three';
import type { ModelsManifest } from '../../engine/types';

export type ModelFetcher = (
  url: string,
  onProgress: (loaded: number, total: number | null) => void,
) => Promise<ArrayBuffer>;

export interface AssetCacheLike {
  enabled: boolean;
  get(key: string): unknown;
  add(key: string, file: unknown): void;
}

export interface PreloadWorld3dOptions {
  manifest: ModelsManifest;
  fetchModel?: ModelFetcher;
  importScene?: () => Promise<unknown>;
  cache?: AssetCacheLike;
  onProgress?: (progress: number) => void;
}

export interface PreloadWorld3dResult {
  loadedUrls: string[];
  skippedOptionalUrls: string[];
  totalBytes: number;
}

export async function defaultFetchModel(
  url: string,
  onProgress: (loaded: number, total: number | null) => void,
): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Falha ao baixar modelo ${url} (HTTP ${response.status}).`);
  }

  const headerLen = response.headers.get('content-length');
  const parsedTotal = headerLen ? Number(headerLen) : Number.NaN;
  const total = Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : null;

  if (!response.body || typeof response.body.getReader !== 'function') {
    const buffer = await response.arrayBuffer();
    onProgress(buffer.byteLength, total ?? buffer.byteLength);
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(loaded, total);
    }
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress(loaded, total ?? loaded);
  return merged.buffer;
}

export async function preloadWorld3d(
  options: PreloadWorld3dOptions,
): Promise<PreloadWorld3dResult> {
  const { manifest, onProgress } = options;
  const fetchModel = options.fetchModel ?? defaultFetchModel;
  const importScene = options.importScene ?? (() => import('./scene'));
  const cache: AssetCacheLike = options.cache ?? Cache;

  cache.enabled = true;

  const entries = manifest.models;
  const totalSteps = entries.length + 1; // 1 etapa para o código da cena + N modelos
  let maxReported = 0;

  const emitProgress = (value: number): void => {
    const clamped = Math.max(maxReported, Math.min(1, value));
    maxReported = clamped;
    onProgress?.(clamped);
  };

  if (entries.length === 0) {
    emitProgress(0);
    await importScene();
    emitProgress(1);
    return { loadedUrls: [], skippedOptionalUrls: [], totalBytes: 0 };
  }

  const sceneWeight = 1 / totalSteps;
  const modelsWeight = entries.length / totalSteps;
  let sceneDone = false;

  const slotState = entries.map(() => ({
    loaded: 0,
    total: null as number | null,
    done: false,
  }));

  const reportCombinedProgress = (): void => {
    const allHaveTotals = slotState.every((s) => s.total !== null && s.total > 0);
    let modelsFraction: number;
    if (allHaveTotals) {
      let sumLoaded = 0;
      let sumTotal = 0;
      for (const s of slotState) {
        sumLoaded += s.done ? (s.total ?? s.loaded) : Math.min(s.loaded, s.total ?? s.loaded);
        sumTotal += s.total ?? 0;
      }
      modelsFraction = sumTotal > 0 ? sumLoaded / sumTotal : 1;
    } else {
      let sumFrac = 0;
      for (const s of slotState) {
        if (s.done) {
          sumFrac += 1;
        } else if (s.total !== null && s.total > 0) {
          sumFrac += Math.min(1, s.loaded / s.total);
        }
      }
      modelsFraction = sumFrac / slotState.length;
    }

    const combined = (sceneDone ? sceneWeight : 0) + modelsWeight * modelsFraction;
    emitProgress(combined);
  };

  emitProgress(0);

  // Importa o código da cena em paralelo ao pool de modelos.
  const scenePromise = Promise.resolve()
    .then(() => importScene())
    .then(() => {
      sceneDone = true;
      reportCombinedProgress();
    });

  const loadedUrls: string[] = [];
  const skippedOptionalUrls: string[] = [];
  let totalBytes = 0;
  let nextIndex = 0;

  const concurrency = Math.max(1, Math.min(manifest.maxConcurrency, entries.length));

  const worker = async (): Promise<void> => {
    while (true) {
      const idx = nextIndex;
      if (idx >= entries.length) return;
      nextIndex += 1;

      const entry = entries[idx]!;
      const slot = slotState[idx]!;

      // Já em cache (segunda chamada): não baixa de novo.
      const existing = cache.get(entry.path);
      if (existing !== undefined) {
        const existingBytes = existing instanceof ArrayBuffer ? existing.byteLength : 1;
        slot.loaded = existingBytes;
        slot.total = existingBytes;
        slot.done = true;
        reportCombinedProgress();
        continue;
      }

      try {
        const buffer = await fetchModel(entry.path, (loaded, total) => {
          slot.loaded = loaded;
          if (total !== null && total > 0) {
            slot.total = total;
          }
          reportCombinedProgress();
        });
        cache.add(entry.path, buffer);
        loadedUrls.push(entry.path);
        totalBytes += buffer.byteLength;
        slot.loaded = buffer.byteLength;
        slot.total = slot.total ?? (buffer.byteLength > 0 ? buffer.byteLength : 1);
        slot.done = true;
        reportCombinedProgress();
      } catch (err) {
        if (entry.required) {
          throw err;
        }
        console.warn(`[preloadWorld3d] Modelo opcional falhou (${entry.path}):`, err);
        skippedOptionalUrls.push(entry.path);
        slot.done = true;
        reportCombinedProgress();
      }
    }
  };

  await Promise.all([
    scenePromise,
    ...Array.from({ length: concurrency }, () => worker()),
  ]);

  emitProgress(1);
  return { loadedUrls, skippedOptionalUrls, totalBytes };
}
