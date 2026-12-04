// Dungeon backdrops (1600 × 900, preserveAspectRatio slice).
// Crypt: cold stone; forest: closed canopy; lair: basalt and incandescent cracks.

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

// Wide, quiet central staging area; detail stays in the silhouette of the edges.
export const FOREST_SCENE = `
<rect width="1600" height="900" fill="var(--town-musgo-escuro)"/>
<g stroke="var(--ink)" stroke-width="7" stroke-linejoin="round">
  <path d="M0 0H1600V350L1450 280 1320 350 1180 240 1030 320 870 200 690 310 520 210 360 330 180 250 0 370Z" fill="var(--cloak-d)"/>
  <path d="M220 0C100 200 250 330 180 560L90 640 270 640C320 460 210 280 330 0Z M1240 0C1390 200 1240 420 1320 620L1480 620C1340 420 1530 200 1450 0Z" fill="var(--wood-d)"/>
  <path d="M570 0C520 160 600 290 540 530H620C670 280 590 140 680 0Z M1040 0C920 160 1060 290 990 530H1070C1150 280 1030 140 1160 0Z" fill="var(--cloak-d)"/>
  <path d="M170 300L70 210 0 240M260 170L400 120 460 50M1340 260L1510 160 1600 190" fill="none" stroke-width="40"/>
  <path d="M-20 0H1620V120L1480 155 1340 100 1190 170 1050 95 870 150 740 70 580 155 440 100 280 170 130 100-20 140Z" fill="var(--town-musgo-escuro)"/>
  <path d="M-20 575C280 520 400 600 700 555S1200 550 1620 580V920H-20Z" fill="var(--cloak-d)"/>
  <path d="M120 580C200 640 260 700 420 715L460 760C220 745 170 680 70 650M1340 580C1250 650 1220 720 1090 740L1060 790C1260 760 1350 690 1480 650" fill="none" stroke="var(--wood-d)" stroke-width="28" stroke-linecap="round"/>
  <path d="M0 650C160 590 220 650 280 680M1420 730C1510 660 1540 690 1600 670" fill="none" stroke="var(--town-musgo-escuro)" stroke-width="45"/>
</g>
<g fill="var(--lamp)" opacity=".08">
  <path d="M560 90L650 100 400 630 270 620Z"/><path d="M1040 110L1110 100 1230 630 1110 620Z"/>
</g>
<path d="M0 520Q380 465 800 530T1600 500V590Q1200 550 800 590T0 600Z" fill="var(--poison)" opacity=".05"/>
<g class="glow" fill="var(--poison)">
  <circle cx="410" cy="345" r="4"/><circle cx="735" cy="405" r="3"/><circle cx="1100" cy="340" r="4"/><circle cx="1430" cy="430" r="3"/>
</g>
<g fill="var(--lamp)" opacity=".7"><circle cx="355" cy="460" r="3"/><circle cx="840" cy="260" r="3"/><circle cx="1210" cy="490" r="3"/></g>
<rect width="1600" height="900" fill="url(#vig)"/>`;

export const LAIR_SCENE = `
<rect width="1600" height="900" fill="var(--void)"/>
<g stroke="var(--ink)" stroke-width="8" stroke-linejoin="round">
  <path d="M-20 0H1620V570H1420L1390 260 1260 180 1110 240 1070 570H920L880 190 730 90 550 190 510 570H340L300 250 150 180 0 260Z" fill="var(--stone-far)"/>
  <path d="M70 40L210 0 280 170 230 245 100 190Z M410 0H490L530 200 450 300 360 220Z M1140 0H1230L1200 170 1100 230 1050 150Z M1450 0H1570L1620 240 1510 200Z" fill="var(--stone-mid)"/>
  <path d="M0 290L140 240 170 580H20Z M1290 260L1390 300 1420 580H1310Z M340 350L410 320 430 580H310Z" fill="var(--stone-near)"/>
  <path d="M-20 565L270 550 530 580 850 550 1150 575 1620 550V920H-20Z" fill="var(--stone-mid)"/>
  <path d="M-20 795L210 760 320 810 490 790 630 835 900 780 1070 820 1340 775 1620 800V920H-20Z" fill="var(--stone-far)"/>
  <path d="M0 600L140 620 180 685 350 710 410 790M1600 610L1480 630 1450 700 1270 725 1190 800" fill="none" stroke="var(--flame)" stroke-width="16"/>
  <path d="M0 600L140 620 180 685 350 710 410 790M1600 610L1480 630 1450 700 1270 725 1190 800" fill="none" stroke="var(--flame-core)" stroke-width="5"/>
  <path d="M700 920L765 825 730 775 805 700" fill="none" stroke="var(--flame)" stroke-width="14"/>
  <path d="M700 920L765 825 730 775 805 700" fill="none" stroke="var(--flame-core)" stroke-width="4"/>
  <path d="M110 195L155 330 120 415 165 540M1400 210L1450 350 1420 440 1460 540" fill="none" stroke="var(--flame)" stroke-width="12"/>
  <path d="M220 900L400 840 540 875M1020 900L1140 850 1320 880" fill="none" stroke="var(--ink)" stroke-width="6"/>
</g>
<g class="glow" fill="var(--flame)" opacity=".1"><ellipse cx="190" cy="670" rx="240" ry="90"/><ellipse cx="1420" cy="670" rx="240" ry="90"/></g>
<g fill="var(--soft)" opacity=".08"><path d="M50 570C180 490 30 430 170 340 90 450 250 500 190 570Z"/><path d="M1400 570C1320 470 1490 390 1390 300 1580 400 1400 490 1530 570Z"/></g>
<g class="flick" fill="var(--flame-core)"><circle cx="245" cy="470" r="3"/><circle cx="1330" cy="420" r="3"/><circle cx="1500" cy="520" r="4"/></g>
<rect width="1600" height="900" fill="url(#vig)"/>`;

export function getDungeonScene(dungeonId: string): string {
  if (dungeonId === 'floresta_viva') return FOREST_SCENE;
  if (dungeonId === 'covil_do_dragao') return LAIR_SCENE;
  return CRYPT_SCENE;
}

export const LANTERN = `
<circle cx="50" cy="66" r="48" fill="var(--lamp)" opacity=".22" class="glow"/>
<g class="ink" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round">
  <path d="M38 14a12 12 0 0124 0" fill="none"/>
  <path d="M28 22h44l-4 10H32z" fill="var(--wood-d)"/>
  <path d="M30 32h40l6 62H24z" fill="var(--lamp)"/>
  <path d="M50 32v62" stroke-width="4"/>
  <path d="M22 94h56l-4 12H26z" fill="var(--wood-d)"/>
</g>`;
