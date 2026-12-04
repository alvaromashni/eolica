import { describe, expect, it } from 'vitest';

async function readLocalCss(relativePath: string): Promise<string> {
  const fsName = 'node:fs';
  const fs = (await import(/* @vite-ignore */ fsName)) as {
    readFileSync(path: URL, encoding: 'utf8'): string;
  };
  return fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

describe('theme.css (A06 — tokens, controles e acessibilidade)', () => {
  it('seção A06 não introduz cores hex, rgb() nem rgba() fora dos tokens da paleta', async () => {
    const themeCss = await readLocalCss('./theme.css');
    const paletteCss = await readLocalCss('./palette.css');

    const marker = 'A06 — CONTROLES DE ÁUDIO';
    const idx = themeCss.indexOf(marker);
    expect(idx).toBeGreaterThan(-1);

    const a06Section = themeCss.slice(idx);
    expect(a06Section).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(a06Section).not.toMatch(/\brgba?\s*\(/i);

    const definedTokens = new Set(
      [...paletteCss.matchAll(/--([a-z0-9-]+)\s*:/gi)].map((m) => `--${m[1]}`),
    );
    const usedVars = [...a06Section.matchAll(/var\((--[a-z0-9-]+)\)/gi)].map((m) => m[1]!);
    expect(usedVars.length).toBeGreaterThan(0);
    for (const token of usedVars) {
      expect(definedTokens.has(token), `token indefinido em palette.css: ${token}`).toBe(true);
    }
  });

  it('cobre os seletores de áudio, toque 3D, cidade, funcionários, fogueira, loader e loja 2D', async () => {
    const themeCss = await readLocalCss('./theme.css');
    const requiredSelectors = [
      "[data-role='audio-controls']",
      "[data-action='toggle-mute']",
      "[data-muted='true']",
      "[data-phase='audio-preview']",
      "[data-controls='touch']",
      "[data-control='joystick']",
      "[data-control='look-pad']",
      "[data-action='interact']",
      "[data-role='crosshair']",
      "[data-role='interact-hint']",
      "[data-role='interact-hint'][data-locked='true']",
      "[data-role='world-loading']",
      "[data-role='city-3d-hud']",
      "[data-role='shop-3d-hud']",
      "[data-role='staff-list']",
      '[data-staff-id]',
      "[data-action='hire-staff']",
      "[data-role='staff-summary']",
      "[data-menu='blacksmith-upgrade']",
      "[data-role='unlocked-notice']",
      "[data-new='true']",
      "[data-locked='true']",
      '[data-disabled-reason]',
      "[data-role='campfire-upgrade-list']",
      "[data-action='play-without-3d']",
      "[data-action='accept-counteroffer']",
      "[data-action='refuse-counteroffer']",
      '@media (prefers-reduced-motion: reduce)',
    ];

    for (const selector of requiredSelectors) {
      expect(themeCss, `seletor ausente: ${selector}`).toContain(selector);
    }
  });
});
