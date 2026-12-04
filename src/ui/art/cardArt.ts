// V2 combat illustrations, viewBox 100 × 70: one silhouette and one hard shadow.
// Item-derived identities follow art/concept/items-v2, without raster lettering.
import type { CardType } from '../../engine/types';

const INK = 'stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const group = (body: string): string => `<g ${INK}>${body}</g>`;
const path = (d: string, color: string): string => `<path d="${d}" fill="var(--${color})"/>`;
const shine = (d: string): string => `<path d="${d}" fill="none" stroke="var(--steel)" stroke-width="3"/>`;
const flame = path('M52 5C54 17 73 20 72 36A22 22 0 0128 36C28 26 37 20 38 13L47 24C43 17 48 10 52 5Z', 'flame')
  + path('M51 24C53 31 61 33 60 41A10 10 0 0140 41C40 34 47 30 51 24Z', 'flame-core');
const sword = path('M68 7L75 8 74 21 42 53 30 41Z', 'steel')
  + path('M74 10V21L42 53 36 47Z', 'rust')
  + path('M26 38L46 58 41 63 21 43Z', 'gold')
  + path('M25 49L35 59 24 67 17 60Z', 'wood');
const crown = path('M23 22L35 33 49 15 63 33 77 22 72 56H28Z', 'gold')
  + path('M66 33L77 22 72 56H60Z', 'torch')
  + '<circle cx="23" cy="20" r="5" fill="var(--gold)"/><circle cx="49" cy="12" r="5" fill="var(--gold)"/><circle cx="77" cy="20" r="5" fill="var(--gold)"/>'
  + path('M49 33L58 42 49 51 40 42Z', 'skl') + '<path d="M28 55H72" fill="none"/>';
const barkShield = '<circle cx="49" cy="37" r="27" fill="var(--wood)"/>'
  + path('M49 10A27 27 0 0149 64Z', 'wood-d')
  + '<path d="M39 12L36 24 40 45 36 59M61 14L58 29 63 49 59 61" fill="none" stroke-width="2.5"/>'
  + '<circle cx="49" cy="37" r="9" fill="var(--wood-l)"/>'
  + path('M66 23C62 9 73 5 82 6 82 17 74 22 66 23Z', 'cloak');
const rootHeart = path('M49 22C28 1 14 24 27 40L49 61 74 37C87 20 65 4 49 22Z', 'gold')
  + path('M49 61L74 37C85 23 72 11 62 14 72 31 54 43 49 61Z', 'torch')
  + path('M31 11C35 31 79 24 68 43L46 62 37 56 60 37C34 35 24 27 26 16Z', 'wood')
  + path('M49 21C41 9 49 3 59 4 60 14 55 20 49 21Z', 'cloak');
const scale = path('M60 8C53 20 24 31 26 48 29 67 49 67 63 56 79 43 71 23 60 8Z', 'atk')
  + path('M60 8L63 56C79 43 71 23 60 8Z', 'atk-d');
const ember = path('M31 14L59 9 77 28 70 54 43 63 23 44Z', 'ink')
  + path('M55 10L51 27 61 33 48 44 43 63 54 58 59 46 71 35 63 24 65 15Z', 'flame')
  + '<path d="M56 19L56 28 66 33 54 44 49 55" fill="none" stroke="var(--flame-core)" stroke-width="3"/>';
const spear = '<path d="M24 62L64 22" stroke-width="9"/><path d="M24 62L64 22" stroke="var(--wood)" stroke-width="4"/>'
  + path('M57 23L82 5 76 31 64 38Z', 'flame') + path('M64 27L77 11 69 31Z', 'flame-core');
const dragonHeart = path('M48 22C26 7 16 26 28 45L49 63 73 42C86 21 66 8 53 23L56 7 66 19 63 27 40 28 33 16 38 7Z', 'atk')
  + path('M55 26L62 37 49 48 52 60 42 54 41 43 52 34 48 25Z', 'flame')
  + '<path d="M52 32L56 37 46 46" fill="none" stroke="var(--gold)" stroke-width="3"/>';

const ART: Record<string, string> = {
  golpe: group(sword),
  defesa: group('<circle cx="50" cy="36" r="27" fill="var(--wood)"/>'
    + path('M50 9A27 27 0 0150 63Z', 'wood-d')
    + '<path d="M38 13V59M62 13V59" fill="none" stroke-width="2.5"/>'
    + '<circle cx="50" cy="36" r="27" fill="none" stroke="var(--rust)" stroke-width="5"/><circle cx="50" cy="36" r="27" fill="none"/><circle cx="50" cy="36" r="9" fill="var(--steel)"/>'),
  investida: group(path('M18 26H33V51H18Z', 'def')
    + path('M33 24C37 15 68 13 76 23L79 44C76 55 47 59 35 49Z', 'skin')
    + path('M62 17C77 17 80 30 79 44 74 50 65 53 57 53L63 42Z', 'skin-d')
    + '<path d="M44 19V31M55 18V29M66 19V29" fill="none" stroke-width="2.5"/>'),
  foco: group(path('M13 35C33 12 66 12 87 35 66 58 33 58 13 35Z', 'steel')
    + '<circle cx="50" cy="35" r="15" fill="var(--skl)"/><circle cx="48" cy="35" r="7" fill="var(--ink)"/><circle cx="45" cy="30" r="3" fill="var(--steel)" stroke="none"/>'),
  espada_flamejante: group(`<g transform="translate(20 -2) scale(.8)">${flame}</g>${sword}`),
  varredura: group('<path d="M13 36C30 8 78 12 86 43" fill="none" stroke="var(--steel)" stroke-width="7"/>'
    + `<g transform="translate(12 -2) rotate(24 50 35) scale(.86)">${sword}</g>`),
  escudo_de_tabuas: group(path('M28 10H72V42C72 52 61 60 50 65 39 60 28 52 28 42Z', 'wood')
    + path('M50 10H72V42C72 52 61 60 50 65Z', 'wood-d')
    + '<path d="M39 11V57M61 11V57" fill="none" stroke-width="2.5"/><path d="M29 23H71" stroke="var(--rust)" stroke-width="6"/>'),
  adaga_envenenada: group(path('M62 7L70 17C68 34 54 43 40 50L31 40Z', 'steel')
    + path('M66 15L70 17C68 34 54 43 40 50L35 45Z', 'rust')
    + path('M29 36L44 51 39 56 24 41Z', 'steel') + path('M26 47L35 56 23 65 17 59Z', 'skl-d')
    + path('M76 39C77 46 83 48 83 54A7 7 0 0169 54C69 49 74 44 76 39Z', 'poison')),
  grito_de_guerra: group(path('M31 25C31 2 64 2 68 25L70 55H28Z', 'helm')
    + path('M52 9C62 10 68 15 68 25L70 55H53Z', 'stone-near')
    + path('M28 28L68 29 65 40H33Z', 'ink') + path('M45 10C39 3 49 1 61 5L70 15 59 17 51 11Z', 'atk')
    + '<path d="M15 30L8 27M15 41L7 45" stroke="var(--strength)" fill="none"/>'),
  tocha: group(path('M44 34H57L53 64H47Z', 'wood') + `<g transform="scale(1 .85)">${flame}</g>`),
  martelo_de_osso: group('<path d="M32 60L61 27" stroke-width="11"/><path d="M32 60L61 27" stroke="var(--steel)" stroke-width="4"/>'
    + path('M48 16L59 7 83 30 72 42Z', 'steel') + path('M59 7L83 30 72 42 66 34 73 29 54 12Z', 'rust')),
  decreto_real: group(crown),
  frasco_toxico: group(path('M40 8H60V22C83 31 79 60 59 63H41C21 60 17 31 40 22Z', 'town-agua')
    + path('M26 39H74C77 54 66 62 58 63H42C34 61 24 54 26 39Z', 'poison')
    + path('M50 39H74C76 54 65 62 58 63H50Z', 'cloak') + path('M38 6H62V17H38Z', 'wood') + shine('M32 33L29 40')),
  muralha_viva: group(path('M26 62V25H32V12H43V24H56V12H68V25H74V62Z', 'helm')
    + path('M53 25H74V62H53Z', 'stone-near') + '<path d="M26 45H74M49 25V45" fill="none" stroke-width="2.5"/>'
    + path('M29 51C13 42 17 27 21 26 33 27 36 39 29 51Z', 'cloak')),
  couraca_de_musgo: group(barkShield),
  nuvem_de_esporos: group('<g fill="var(--poison)" stroke="none"><circle cx="24" cy="20" r="5"/><circle cx="36" cy="10" r="4"/><circle cx="79" cy="45" r="5"/></g>'
    + path('M32 61C36 35 51 17 75 8 62 23 57 38 54 61L46 47 41 62Z', 'skl-d')
    + path('M75 8C62 23 57 38 54 61L48 54C51 31 60 18 75 8Z', 'skl')),
  bencao_da_raiz: group(rootHeart + shine('M31 24L35 20')),
  manto_de_cinzas: group(path('M36 10L62 10 77 61C65 55 58 67 50 59 40 66 30 56 22 62Z', 'helm')
    + path('M50 11H62L77 61C64 55 59 66 50 59Z', 'stone-near')
    + '<path d="M37 11C40 25 57 25 62 11" fill="var(--ink)"/><circle cx="47" cy="25" r="4" fill="var(--steel)"/>'),
  bastiao_de_ferro: group(path('M25 15L50 6 75 15V39C75 50 62 59 50 65 38 59 25 50 25 39Z', 'helm')
    + path('M50 6L75 15V39C75 50 62 59 50 65Z', 'ink') + shine('M35 22L48 17')
    + path('M43 30H57V42H64L50 55 36 42H43Z', 'gold')),
  chuva_de_brasas: group('<path d="M20 18L29 7M45 29L54 18M70 42L79 31" stroke="var(--flame)" stroke-width="5"/>'
    + path('M26 20L39 24 32 41 17 37Z', 'flame') + path('M51 31L64 35 57 52 42 48Z', 'flame-core')
    + path('M76 44L86 48 80 62 67 58Z', 'flame')),
  alento_arcano: group(path('M24 45C9 32 23 14 38 21 45 5 72 11 73 28 91 32 82 52 66 50H33Z', 'skl')
    + path('M73 28C91 32 82 52 66 50H33L33 43C63 47 74 38 73 28Z', 'skl-d')
    + path('M48 30L52 37 60 40 52 43 48 51 45 43 37 40 45 37Z', 'steel')),
  escudo_ignifugo: group(scale + shine('M51 26L43 33')),
  chama_interior: group(ember),
  onda_de_chamas: group(spear),
  furia_do_dragao: group(dragonHeart),
};

const BY_TYPE: Record<CardType, string> = { attack: ART.golpe!, defense: ART.defesa!, skill: ART.foco! };
export function cardArt(cardId: string, type: CardType): string {
  return ART[cardId.replace(/\+$/, '')] ?? BY_TYPE[type];
}
