// Personagens da dungeon em SVG, estilo "Cripta em nanquim" (docs/ARTE.md).
// Regras: contorno var(--ink), cor chapada, uma sombra dura à direita, inimigos olham para a esquerda.
// Para um inimigo novo: adicione uma entrada em ENEMY_SPRITES com o mesmo id do enemies.json.

import { DUNGEON_SPRITES } from './dungeonSprites';

export interface Sprite {
  viewBox: string;
  /** Largura no palco, em em (1em = 1.25% da largura do palco). */
  width: number;
  body: string;
}

const G = 'stroke="var(--ink)" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
/** Osso: traço grosso de tinta com miolo de osso por cima. */
const bone = (d: string, w = 12, inner = 5, color = 'var(--bone)'): string =>
  `<path d="${d}" stroke-width="${w}" fill="none"/><path d="${d}" stroke="${color}" stroke-width="${inner}" fill="none"/>`;

export const PLAYER_SPRITE: Sprite = {
  viewBox: '0 0 260 300',
  width: 12.5,
  body: `
<ellipse cx="130" cy="290" rx="90" ry="12" fill="#000" opacity=".45"/>
<g class="breathe" ${G}>
  <path d="M40 120c0-30 20-40 50-40h20v140H50c-10 0-14-8-14-16z" fill="var(--wood)"/>
  <path d="M44 150h60M44 190h60" fill="none"/>
  <path d="M50 80c-8-20 4-34 30-34s30 18 26 34z" fill="var(--wood-d)"/>
  <rect x="54" y="20" width="36" height="34" rx="4" fill="var(--atk)"/>
  <path d="M100 230l-6 50h26l4-50zM140 230l6 50h26l-6-50z" fill="var(--wood-d)"/>
  <path d="M95 110c10-14 60-14 70 0l20 130H78z" fill="var(--cloak)"/>
  <path d="M130 104c20 2 32 6 35 6l20 130h-55z" fill="var(--cloak-d)"/>
  <path d="M90 200h90" fill="none"/>
  <circle cx="133" cy="200" r="7" fill="var(--gold)"/>
  <path d="M95 96c-6-50 18-74 46-74s48 22 40 74z" fill="var(--cloak)"/>
  <path d="M112 94c0-30 12-46 30-46s30 16 28 46z" fill="var(--skin)"/>
  <path d="M150 50c12 6 20 22 20 44h-22c4-18 4-32 2-44z" fill="var(--skin-d)" stroke="none"/>
  <circle cx="140" cy="76" r="5" fill="var(--ink)" stroke="none"/><circle cx="160" cy="76" r="5" fill="var(--ink)" stroke="none"/>
  <path d="M130 90c8 6 22 6 30 0" fill="none" stroke-width="4"/>
  <path d="M134 62l14-2M156 60l10 2" stroke-width="4"/>
  <path d="M168 130l40 22" stroke-width="16"/><path d="M168 130l40 22" stroke="var(--cloak)" stroke-width="7"/>
  <path d="M206 150l44-40" stroke-width="12"/><path d="M206 150l44-40" stroke="var(--steel)" stroke-width="5"/>
  <circle cx="208" cy="152" r="9" fill="var(--skin)"/>
  <path d="M92 196l-14 10" fill="none" stroke-width="4"/>
  <rect x="56" y="204" width="30" height="38" rx="4" fill="var(--lamp)"/>
  <path d="M56 214h30M71 204v38" stroke-width="3" fill="none"/>
</g>
<circle cx="71" cy="224" r="40" fill="var(--lamp)" opacity=".12" class="glow"/>`,
};

const ESQUELETO: Sprite = {
  viewBox: '0 0 240 300',
  width: 11.5,
  body: `
<ellipse cx="120" cy="290" rx="80" ry="11" fill="#000" opacity=".45"/>
<g class="breathe" ${G}>
  <path d="M40 200L10 60l18-6 26 142z" fill="var(--rust)"/><path d="M28 54l-6-18" stroke-width="5"/>
  <path d="M30 196h40" stroke-width="10"/>
  ${bone('M100 220l-10 64M140 220l10 64', 14, 6)}
  <path d="M76 284h30M138 284h30" stroke-width="10"/>
  <path d="M92 206h56l-6 22H98z" fill="var(--bone)"/>
  ${bone('M120 140v66', 12, 5, 'var(--bone-d)')}
  ${bone('M84 150c10-14 62-14 72 0M88 168c10-12 54-12 64 0M92 186c10-10 46-10 56 0')}
  ${bone('M84 146L54 196M156 146l24 40')}
  <path d="M70 92c-4-50 24-70 52-70s54 22 48 70l-6 26c-10 12-24 16-42 16s-34-4-46-16z" fill="var(--bone)"/>
  <path d="M126 26c26 4 46 24 42 66l-6 26c-6 8-14 12-24 14 10-30 8-74-12-106z" fill="var(--bone-d)" stroke="none"/>
  <path d="M64 70c10-40 30-52 58-52s50 14 54 52c-20-8-40-10-56-10s-36 2-56 10z" fill="var(--helm)"/>
  <path d="M120 18v42" stroke-width="5"/>
  <path d="M80 82c4-10 26-10 30 2 2 12-6 20-16 20s-16-10-14-22z M128 84c4-12 26-12 30-2 2 12-4 22-14 22s-18-8-16-20z" fill="var(--ink)"/>
  <circle cx="96" cy="90" r="6" fill="var(--torch)" stroke="none"/><circle cx="142" cy="90" r="6" fill="var(--torch)" stroke="none"/>
  <path d="M98 120v10M110 121v11M122 121v11M134 120v10" stroke-width="4"/>
  <path d="M90 118c20 6 40 6 58 0" fill="none" stroke-width="5"/>
</g>`,
};

const RATO_GIGANTE: Sprite = {
  viewBox: '0 0 280 200',
  width: 13,
  body: `
<ellipse cx="140" cy="190" rx="110" ry="11" fill="#000" opacity=".45"/>
<g class="breathe" ${G}>
  ${bone('M230 150c40 0 50-30 30-50', 12, 5, 'var(--belly)')}
  <path d="M60 120c0-50 50-80 110-70s80 50 70 100c-4 20-20 34-50 34H90c-24 0-30-20-30-64z" fill="var(--fur)"/>
  <path d="M170 52c46 10 76 44 68 96-4 20-18 34-40 36 14-40 8-96-28-132z" fill="var(--fur-d)" stroke="none"/>
  <path d="M90 150c10 20 50 30 80 24" fill="none" stroke-width="4"/>
  <path d="M150 70l10-14M176 72l14-10M196 88l16-6" stroke-width="4"/>
  ${bone('M90 180h30M170 182h30', 12, 5, 'var(--belly)')}
  <path d="M70 70c-30 0-58 20-62 50 10 10 30 14 50 10 20-4 36-16 40-34z" fill="var(--fur)"/>
  <path d="M12 116c10 8 28 10 46 6" fill="none" stroke-width="4"/>
  <circle cx="10" cy="114" r="8" fill="var(--atk)"/>
  <path d="M28 128l4 12 6-11" fill="#fff" stroke-width="4"/>
  <path d="M66 54c-6-26 10-40 30-34 12 6 10 30-6 42z" fill="var(--fur)"/><path d="M72 50c-2-14 6-22 16-18 6 4 4 16-6 24z" fill="var(--belly)" stroke="none"/>
  <circle cx="52" cy="88" r="15" fill="var(--eye)"/><circle cx="48" cy="88" r="7" fill="var(--ink)" stroke="none"/><circle cx="45" cy="84" r="2.5" fill="#fff" stroke="none"/>
  <path d="M34 72l30 6" stroke-width="5"/>
  <path d="M0 108l-14-6M0 116l-16 2M2 124l-14 8" stroke-width="3"/>
</g>`,
};

const CAVALEIRO_OSSUDO: Sprite = {
  viewBox: '0 -20 260 340',
  width: 13.5,
  body: `
<ellipse cx="130" cy="310" rx="95" ry="12" fill="#000" opacity=".45"/>
<g class="breathe" ${G}>
  <path d="M196 30l10-4 6 270-10 2z" fill="var(--wood)"/><path d="M190 34l11-30 12 30z" fill="var(--steel)"/>
  ${bone('M110 236l-10 66M150 236l10 66', 14, 6)}
  <path d="M84 302h32M144 302h34" stroke-width="12"/>
  <path d="M92 150h80l-8 92H100z" fill="var(--helm)"/>
  <path d="M132 150h40l-8 92h-32z" fill="#565b74" stroke="none"/>
  ${bone('M106 176h52M108 196h48', 10, 4)}
  <path d="M92 150c0-14 80-14 80 0" fill="var(--helm)"/>
  ${bone('M172 160l24 30', 12, 5)}
  <path d="M66 32c-2-20 18-30 64-30s66 10 64 30l-4 76c-4 22-26 34-60 34s-58-12-62-34z" fill="var(--helm)"/>
  <path d="M132 2c36 2 60 12 58 30l-4 76c-2 18-20 30-52 34z" fill="#565b74" stroke="none"/>
  <path d="M66 32c-2-20 18-30 64-30s66 10 64 30l-4 76c-4 22-26 34-60 34s-58-12-62-34z" fill="none"/>
  <path d="M76 62h108l-6 22H82z" fill="var(--ink)"/>
  <circle cx="104" cy="73" r="6" fill="var(--torch)" stroke="none"/><circle cx="154" cy="73" r="6" fill="var(--torch)" stroke="none"/>
  <path d="M130 2v-10M118 0l-6-14M142 0l6-14" stroke="var(--atk)" stroke-width="8"/>
  <path d="M110 100v26M130 100v30M150 100v26" stroke-width="4"/>
  <path d="M18 128c0-14 10-22 26-22h40c16 0 26 8 26 22v80c0 30-24 46-46 56-22-10-46-26-46-56z" fill="var(--def)"/>
  <path d="M64 106h20c16 0 26 8 26 22v80c0 30-24 46-46 56z" fill="var(--def-d)" stroke="none"/>
  <path d="M18 128c0-14 10-22 26-22h40c16 0 26 8 26 22v80c0 30-24 46-46 56-22-10-46-26-46-56z" fill="none"/>
  <path d="M64 120v130M28 168h72" stroke-width="5"/>
  <circle cx="64" cy="168" r="14" fill="var(--bone)"/>
</g>`,
};

const REI_OSSUDO: Sprite = {
  viewBox: '0 -20 320 380',
  width: 17,
  body: `
<ellipse cx="160" cy="350" rx="130" ry="13" fill="#000" opacity=".5"/>
<g class="breathe" ${G}>
  <path d="M80 130c-30 60-50 140-56 214h272c-6-74-26-154-56-214z" fill="var(--skl-d)"/>
  <path d="M160 130h80c30 60 50 140 56 214H180c4-80-4-150-20-214z" fill="#4e2a7d" stroke="none"/>
  <path d="M80 130c-30 60-50 140-56 214h272c-6-74-26-154-56-214z" fill="none"/>
  <path d="M108 136h104l-10 150H118z" fill="var(--bone)"/>
  <path d="M160 136h52l-10 150h-42z" fill="var(--bone-d)" stroke="none"/>
  <path d="M108 136h104l-10 150H118z" fill="none"/>
  ${bone('M128 170c16-8 48-8 64 0M126 196c16-8 52-8 68 0M128 222c16-8 48-8 64 0', 10, 4, 'var(--bone)')}
  <path d="M160 150v120" stroke-width="5"/>
  <path d="M30 70l6 260" stroke-width="14"/><path d="M30 70l6 260" stroke="var(--gold)" stroke-width="6"/>
  <circle cx="30" cy="62" r="18" fill="var(--skl)"/><circle cx="25" cy="56" r="5" fill="#fff" stroke="none"/>
  ${bone('M100 150L44 190', 14, 6)}
  ${bone('M220 150l26 70', 14, 6)}
  <path d="M100 76c-6-50 26-74 60-74s68 24 62 74l-8 30c-12 16-30 22-54 22s-42-6-54-22z" fill="var(--bone)"/>
  <path d="M168 4c34 4 58 28 54 72l-8 30c-8 12-20 18-36 20 14-36 10-90-10-122z" fill="var(--bone-d)" stroke="none"/>
  <path d="M100 76c-6-50 26-74 60-74s68 24 62 74l-8 30c-12 16-30 22-54 22s-42-6-54-22z" fill="none"/>
  <path d="M106 28l14-34 20 24 20-30 20 30 20-24 14 34c-30-12-78-12-108 0z" fill="var(--gold)"/>
  <circle cx="160" cy="-2" r="6" fill="var(--atk)"/>
  <path d="M114 64c4-12 30-12 34 2 2 14-8 22-18 22s-18-10-16-24z M172 66c4-14 30-14 34-2 2 14-6 24-16 24s-20-8-18-22z" fill="var(--ink)"/>
  <circle cx="132" cy="74" r="7" fill="var(--skl)" stroke="none"/><circle cx="188" cy="74" r="7" fill="var(--skl)" stroke="none"/>
  <path d="M132 108v12M146 110v13M160 110v13M174 110v13M188 108v12" stroke-width="4"/>
  <path d="M124 106c24 8 48 8 72 0" fill="none" stroke-width="5"/>
</g>
<circle cx="30" cy="62" r="40" fill="var(--skl)" opacity=".18" class="glow"/>`,
};

/** Sombra genérica para inimigos ainda sem arte. */
const FALLBACK: Sprite = {
  viewBox: '0 0 220 260',
  width: 11,
  body: `
<ellipse cx="110" cy="250" rx="80" ry="11" fill="#000" opacity=".45"/>
<g class="breathe" ${G}>
  <path d="M40 240c0-120 20-210 70-210s70 90 70 210c-12-10-22-10-34 0-12-10-24-10-36 0-12-10-24-10-36 0-12-10-22-10-34 0z" fill="var(--stone-near)"/>
  <path d="M110 30c50 0 70 90 70 210-12-10-22-10-34 0-6-90-14-160-36-210z" fill="var(--stone-mid)" stroke="none"/>
  <path d="M40 240c0-120 20-210 70-210s70 90 70 210c-12-10-22-10-34 0-12-10-24-10-36 0-12-10-24-10-36 0-12-10-22-10-34 0z" fill="none"/>
  <circle cx="86" cy="100" r="14" fill="var(--eye)"/><circle cx="130" cy="100" r="14" fill="var(--eye)"/>
  <circle cx="82" cy="102" r="6" fill="var(--ink)" stroke="none"/><circle cx="126" cy="102" r="6" fill="var(--ink)" stroke="none"/>
  <path d="M88 140c10 8 26 8 36 0" fill="none" stroke-width="5"/>
</g>`,
};

const ENEMY_SPRITES: Record<string, Sprite> = {
  ...DUNGEON_SPRITES,
  esqueleto: ESQUELETO,
  rato_gigante: RATO_GIGANTE,
  cavaleiro_ossudo: CAVALEIRO_OSSUDO,
  rei_ossudo: REI_OSSUDO,
};

export function enemySprite(enemyId: string): Sprite {
  return ENEMY_SPRITES[enemyId] ?? FALLBACK;
}
