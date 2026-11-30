// Cenário da Cripta (viewBox 1600x900, preserveAspectRatio slice). Frio e azulado, só as tochas esquentam.
// Floresta Viva e Covil do Dragão ganham cenários próprios aqui, com a mesma estrutura.

const TORCH = (x: number): string => `
<circle cx="${x}" cy="300" r="180" fill="url(#torchglow)" class="glow"/>
<g class="ink" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round">
  <path d="M${x - 12} 300h24l-6 50h-12z" fill="var(--wood)"/>
  <g class="flick" style="transform-origin:${x}px 300px;transform-box:view-box"><path d="M${x} 240c8 18 22 26 22 44a22 22 0 01-44 0c0-10 8-14 10-24 4 8 8 8 8 8 0-10 0-18 4-28z" fill="var(--flame)"/></g>
</g>
<path d="M${x} 268c4 8 10 12 10 20a10 10 0 01-20 0c0-6 6-10 10-20z" fill="var(--flame-core)"/>`;

export const CRYPT_SCENE = `
<rect width="1600" height="900" fill="var(--stone-far)"/>
<g class="ink" stroke="var(--ink)" stroke-width="7" stroke-linejoin="round">
  <path d="M-20 620V60H1620V620H1420V330a170 170 0 00-340 0V620H900V300a200 200 0 00-400 0V620H320V330a170 170 0 00-340 0V620Z" fill="var(--stone-mid)"/>
  <path d="M-20 620V330a170 170 0 01340 0V620Z M500 620V300a200 200 0 01400 0V620Z M1080 620V330a170 170 0 01340 0V620Z" fill="var(--void)"/>
  <g stroke-width="4" fill="none" opacity=".55"><path d="M340 120h140M360 180h100M330 240h80M1100 110h160M940 160h120M1440 140h140M960 230h90M60 150h160M120 210h120M1460 230h100"/></g>
  <path d="M300 640V80h60V640Z M880 640V80h60V640Z M1400 640V80h60V640Z" fill="var(--stone-near)"/>
  <path d="M285 110h90v-30h-90z M865 110h90v-30h-90z M1385 110h90v-30h-90z" fill="var(--floor-l)"/>
  <path d="M700 60v120M1250 60v80" stroke-width="5" stroke-dasharray="14 8" fill="none"/>
</g>
${TORCH(330)}${TORCH(910)}${TORCH(1430)}
<g class="ink" stroke="var(--ink)" stroke-linejoin="round">
  <path d="M-20 548L1620 556V920H-20Z" fill="var(--floor)" stroke-width="7"/>
  <g fill="var(--floor-l)" stroke-width="4">
    <path d="M80 660l90-6 10 30-100 6z M260 700l120-4 6 34-130 4z M520 650l100 0 4 28-108 2z M760 690l130-6 8 36-140 6z M1080 660l110 2 2 30-116-2z M1300 700l140-4 4 36-148 4z M140 790l150-6 8 40-160 6z M620 780l160 0 6 42-170 0z M1150 790l170-6 6 40-180 6z M440 860l170-4 4 50-180 0z M920 850l140 0 6 50-150 0z"/>
  </g>
  <g stroke-width="5" fill="var(--bone)">
    <path d="M1490 820c0-30 50-30 50 0 0 12-6 16-6 22h-38c0-6-6-10-6-22z"/>
    <path d="M1400 850l70-20" stroke-width="12" stroke-linecap="round" fill="none"/>
  </g>
  <circle cx="1505" cy="818" r="6" fill="var(--ink)"/><circle cx="1525" cy="818" r="6" fill="var(--ink)"/>
  <path d="M-10 60c60 10 100 50 110 110M-10 60c40 40 60 80 60 130M-10 60l120 40M20 70c-4 30-16 50-30 60M60 90c-10 30-30 50-60 60" stroke-width="2.5" fill="none" opacity=".6"/>
</g>
<ellipse cx="380" cy="740" rx="300" ry="90" fill="var(--torch)" opacity=".12"/>
<rect width="1600" height="900" fill="url(#vig)"/>`;

export const LANTERN = `
<circle cx="50" cy="66" r="48" fill="var(--lamp)" opacity=".22" class="glow"/>
<g class="ink" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round">
  <path d="M38 14a12 12 0 0124 0" fill="none"/>
  <path d="M28 22h44l-4 10H32z" fill="var(--wood-d)"/>
  <path d="M30 32h40l6 62H24z" fill="var(--lamp)"/>
  <path d="M50 32v62" stroke-width="4"/>
  <path d="M22 94h56l-4 12H26z" fill="var(--wood-d)"/>
</g>`;
