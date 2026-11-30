// Arte da janela das cartas (viewBox 0 0 100 70), estilo "Cripta em nanquim".
// Para uma carta nova: adicione uma entrada em CARD_ART com o id do cards.json.
// Sem entrada, a carta usa a arte padrão do tipo.

import type { CardType } from '../../engine/types';

const S = 'stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const SPEED = (ys: number[]): string =>
  `<g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7">${ys.map((y, i) => `<path d="M${6 + (i % 2) * 4} ${y}h${22 - (i % 2) * 4}"/>`).join('')}</g>`;
const SPARK = (x: number, y: number, r: number): string =>
  `<path d="M${x} ${y - r}l${r * 0.35} ${r * 0.65} ${r * 0.65} ${r * 0.35}-${r * 0.65} ${r * 0.35}-${r * 0.35} ${r * 0.65}-${r * 0.35}-${r * 0.65}-${r * 0.65}-${r * 0.35} ${r * 0.65}-${r * 0.35}z" fill="var(--flame-core)" stroke="var(--ink)" stroke-width="2"/>`;

const SWORD = `<g ${S}><path d="M70 6h14v14L44 54l-12-12z" fill="var(--steel)"/><path d="M74 10L40 46" stroke-width="2"/><path d="M28 40l18 18-6 6-18-18z" fill="var(--wood)"/><path d="M20 54l8 8-8 6-6-6z" fill="var(--gold)"/></g>`;

const ART: Record<string, string> = {
  golpe: `<path d="M14 62C30 30 60 12 92 8" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".8"/><path d="M24 64C40 40 62 26 88 20" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>${SWORD}`,
  defesa: `<g ${S}><circle cx="50" cy="36" r="28" fill="var(--wood)"/><path d="M50 8a28 28 0 010 56z" fill="var(--wood-d)"/><path d="M30 16v40M42 9v54M58 9v54M70 16v40" stroke-width="2.5" fill="none"/><circle cx="50" cy="36" r="28" fill="none" stroke="var(--rust)" stroke-width="5"/><circle cx="50" cy="36" r="28" fill="none"/><circle cx="50" cy="36" r="9" fill="var(--steel)"/></g>`,
  investida: `${SPEED([24, 36, 48])}<g ${S}><path d="M34 24h14v24H34z" fill="var(--def-d)"/><path d="M48 18c0-6 30-8 34 0 4 8 4 24 0 32-4 6-30 6-34 0z" fill="var(--skin)"/><path d="M58 18v34M68 17v35M77 18v32" stroke-width="2.5"/><path d="M48 40c6-2 10 2 10 6" fill="none" stroke-width="2.5"/></g>`,
  foco: `<g ${S}><path d="M12 36C26 14 74 14 88 36 74 58 26 58 12 36z" fill="var(--paper)"/><circle cx="50" cy="36" r="14" fill="var(--skl)"/><circle cx="50" cy="36" r="6" fill="var(--ink)"/></g><circle cx="45" cy="31" r="3" fill="#fff"/>${SPARK(86, 14, 8)}${SPARK(16, 56, 6)}`,
  espada_flamejante: `<g ${S}><path d="M60 4c4 10 18 14 18 30 0 14-10 22-22 22-14 0-20-10-20-20 0-8 6-12 8-18 2 6 6 6 6 6-2-8 4-14 10-20z" fill="var(--flame)"/><path d="M58 24c4 6 10 8 10 16a10 10 0 01-20 0c0-6 6-10 10-16z" fill="var(--flame-core)"/><path d="M66 22L30 58l-6-6 36-36z" fill="var(--steel)"/><path d="M22 48l12 12-5 5-12-12z" fill="var(--gold)"/><path d="M16 60l6 6-5 4-5-5z" fill="var(--wood)"/></g>`,
  varredura: `<path d="M10 50C24 14 76 14 90 50" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".8"/><path d="M20 56C32 30 68 30 80 56" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".55"/><g transform="translate(14 16) scale(.72) rotate(-30 50 40)">${SWORD}</g>`,
  escudo_de_tabuas: `<g ${S}><path d="M26 10h48v34c0 12-12 20-24 24-12-4-24-12-24-24z" fill="var(--wood)"/><path d="M50 10h24v34c0 12-12 20-24 24z" fill="var(--wood-d)"/><path d="M38 10v52M62 10v52" stroke-width="2.5"/><path d="M26 24h48M26 42h48" stroke="var(--rust)" stroke-width="5"/><path d="M26 24h48M26 42h48" stroke-width="1.5"/><circle cx="32" cy="24" r="2" fill="var(--ink)"/><circle cx="68" cy="42" r="2" fill="var(--ink)"/></g>`,
  adaga_envenenada: `<g ${S}><path d="M76 8l8 8-34 34-8-8z" fill="var(--steel)"/><path d="M76 8l8 8-20 20" fill="var(--poison)" opacity=".85"/><path d="M36 38l14 14-5 5-14-14z" fill="var(--gold)"/><path d="M32 50l6 6-12 12-6-6z" fill="var(--wood)"/><path d="M22 16c4 7 8 10 8 15a8 8 0 01-16 0c0-5 4-8 8-15z" fill="var(--poison)"/><path d="M88 46c3 5 6 7 6 11a6 6 0 01-12 0c0-4 3-6 6-11z" fill="var(--poison)"/></g>`,
  grito_de_guerra: `<g ${S}><path d="M18 22c10-10 28-12 36 0l2 28c-10 10-28 10-38-2z" fill="var(--skin)"/><path d="M28 34c6-4 14-4 20 2-4 8-14 10-20 4z" fill="var(--atk-d)"/><path d="M24 24c4-4 8-4 10 0M40 22c4-4 8-4 10 0" fill="none" stroke-width="3"/></g><g stroke="var(--strength)" stroke-width="5" stroke-linecap="round"><path d="M62 30h24M60 18l20-10M60 44l20 10"/></g><g stroke="var(--ink)" stroke-width="1.5" fill="none" stroke-linecap="round"><path d="M62 30h24M60 18l20-10M60 44l20 10"/></g>`,
  tocha: `<g ${S}><path d="M44 30h12l-4 36h-4z" fill="var(--wood)"/><path d="M42 30h16" stroke-width="6"/><path d="M50 2c5 10 16 14 16 24a16 16 0 01-32 0c0-6 4-9 6-14 2 5 5 5 5 5-1-6 2-10 5-15z" fill="var(--flame)"/><path d="M50 14c3 5 8 7 8 13a8 8 0 01-16 0c0-5 5-8 8-13z" fill="var(--flame-core)"/></g>`,
  martelo_de_osso: `<g ${S}><path d="M30 60L62 28" stroke-width="12"/><path d="M30 60L62 28" stroke="var(--bone)" stroke-width="5"/><circle cx="28" cy="62" r="5" fill="var(--bone)"/><path d="M52 12l14-6 24 24-6 14z" fill="var(--bone)"/><path d="M66 6l24 24-6 14-16-16z" fill="var(--bone-d)"/><path d="M52 12l14-6 24 24-6 14z" fill="none"/><path d="M62 18l14 14" stroke-width="2.5"/></g>`,
};

const BY_TYPE: Record<CardType, string> = {
  attack: ART.golpe!,
  defense: ART.defesa!,
  skill: ART.foco!,
};

export function cardArt(cardId: string, type: CardType): string {
  return ART[cardId] ?? BY_TYPE[type];
}
