// Approved v2 item silhouettes, viewBox 100 × 100. One object, flat fills, no texture.
import { cardArt } from './cardArt';
import type { CardType } from '../../engine/types';

const S = 'stroke="var(--ink)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"';
const g = (body: string): string => `<g ${S}>${body}</g>`;
const p = (d: string, color: string): string => `<path d="${d}" fill="var(--${color})"/>`;
const shine = (d: string): string => `<path d="${d}" fill="none" stroke="var(--steel)" stroke-width="4"/>`;
// Combat and loot deliberately share the approved item's identity.
const fromCard = (id: string, type: CardType): string =>
  `<g transform="translate(0 15)">${cardArt(id, type)}</g>`;
const bottle = p('M38 20H62V34C87 44 86 80 64 87H36C14 80 13 44 38 34Z', 'town-agua');
const cork = p('M36 11H64L61 27H39Z', 'wood');
const ART: Record<string, string> = {
  pocao_menor: g(bottle
    + p('M24 56H76C83 70 74 84 63 87H37C26 84 17 70 24 56Z', 'cloak')
    + p('M50 56H76C83 70 74 84 63 87H50Z', 'cloak-d') + cork
    + '<g stroke="none" fill="var(--steel)"><circle cx="43" cy="66" r="5"/><circle cx="54" cy="77" r="3"/></g>'
    + shine('M31 44L27 51')),
  vela_de_sebo: g(p('M18 79Q50 96 81 78L73 88H27Z', 'helm')
    + p('M32 39Q41 33 50 39T67 38L70 80Q50 87 30 80Z', 'steel')
    + p('M55 41L67 38 70 80 57 83Z', 'rust')
    + '<path d="M33 39V53Q39 61 43 50V46M56 45V57Q62 64 65 54" fill="var(--steel)" stroke-width="3"/>'
    + '<path d="M49 40V30" fill="none" stroke-width="3"/>'
    + p('M51 9C52 19 65 21 62 30A12 12 0 0138 28C38 21 47 18 51 9Z', 'flame')
    + p('M50 21C52 26 56 27 54 31A5 5 0 0145 29Z', 'flame-core')),
  anel_de_cobre: g('<g transform="rotate(28 50 51)"><path d="M25 51A25 35 0 1075 51 25 35 0 1025 51Z M36 51A14 23 0 1064 51 14 23 0 1036 51Z" fill-rule="evenodd" fill="var(--town-telha)"/>'
    + p('M50 16A25 35 0 0175 51 25 35 0 0150 86L50 74A14 23 0 0064 51 14 23 0 0050 28Z', 'town-telha-sombra')
    + '<ellipse cx="50" cy="51" rx="14" ry="23" fill="none"/>'
    + p('M27 39Q32 33 37 40L37 50 29 57 26 48Z', 'cloak') + '</g>'),
  amuleto_de_osso: g('<path d="M20 13Q28 53 50 49 74 51 80 13" fill="none" stroke="var(--wood)" stroke-width="8"/>'
    + p('M39 51Q50 46 61 51L55 68 50 87 43 68Z', 'steel')
    + p('M29 42Q20 51 23 69L34 58 38 45Z M63 44Q78 48 77 66L65 58 59 48Z', 'steel')
    + '<circle cx="50" cy="42" r="9" fill="var(--gold)"/>'),
  escudo_rachado: g(p('M25 24L50 14 75 24 72 66Q62 81 50 88 36 81 28 66Z', 'helm')
    + p('M31 28L50 20 69 28 66 63Q58 76 50 81 39 75 34 63Z', 'wood')
    + p('M50 20L69 28 66 63Q58 76 50 81Z', 'wood-d')
    + '<path d="M55 22L48 40 56 49 45 64 50 80M41 25L39 69" fill="none" stroke-width="3.5"/>'),
  adaga_de_osso: fromCard('adaga_envenenada', 'attack'),
  calice_da_cripta: g(p('M26 21H74L69 44Q65 57 55 60V76L69 81V87H31V81L45 76V60Q33 57 30 44Z', 'helm')
    + p('M52 22H74L69 44Q65 57 55 60V76L69 81V87H50Z', 'stone-near')
    + '<ellipse cx="50" cy="22" rx="24" ry="7" fill="var(--skl)"/>'
    + p('M39 39Q34 33 33 39L37 43 33 48Q34 53 39 49H57Q62 53 65 48L61 43 65 39Q62 33 57 39Z', 'steel')),
  elmo_do_cavaleiro: fromCard('grito_de_guerra', 'skill'),
  espada_flamejante_item: fromCard('espada_flamejante', 'attack'),
  coroa_do_rei_ossudo: fromCard('decreto_real', 'skill'),
  seiva_pegajosa: g(bottle
    + p('M23 59H77C79 74 73 84 63 87H37C25 83 20 74 23 59Z', 'poison')
    + p('M50 59H77C79 74 73 84 63 87H50Z', 'cloak')
    + p('M37 21Q51 16 63 23L61 37Q51 40 56 48L61 61Q64 71 56 72C45 72 46 61 49 54L51 40 49 27 38 27Z', 'poison')
    + shine('M31 44L27 51')),
  semente_ancestral: g('<ellipse cx="49" cy="57" rx="24" ry="31" transform="rotate(20 49 57)" fill="var(--wood)"/>'
    + p('M59 27Q80 41 70 68 64 88 43 87 67 57 59 27Z', 'wood-d')
    + '<path d="M59 28Q38 45 43 58T43 85" fill="none" stroke-width="3"/>'
    + p('M51 28C33 25 34 12 36 10 48 9 51 18 51 28Z M51 28C51 10 64 7 70 11 69 23 60 28 51 28Z', 'cloak')),
  broquel_de_casca: fromCard('couraca_de_musgo', 'defense'),
  espinho_real: fromCard('nuvem_de_esporos', 'skill'),
  coracao_da_mae_raiz: fromCard('bencao_da_raiz', 'skill'),
  cinza_vulcanica: g(bottle
    + p('M24 62L36 58 44 62 55 59 66 61 76 57C84 74 73 84 63 87H37C25 83 19 72 24 62Z', 'helm')
    + p('M50 61L66 61 76 57C84 74 73 84 63 87H50Z', 'stone-near') + cork
    + p('M52 66L60 69 57 77 48 75 46 69Z', 'flame') + shine('M31 44L27 51')),
  escama_rubra: fromCard('escudo_ignifugo', 'defense'),
  brasa_eterna: fromCard('chama_interior', 'skill'),
  lanca_incandescente: fromCard('onda_de_chamas', 'attack'),
  coracao_do_dragao: fromCard('furia_do_dragao', 'attack'),
};

const FALLBACK = g(p('M27 31L39 20 62 24 75 39 69 79 32 79Z', 'wood')
  + '<path d="M43 44Q59 38 58 50L50 58M50 68V69" fill="none" stroke="var(--steel)"/>');
export function itemArt(itemId: string): string { return ART[itemId] ?? FALLBACK; }
