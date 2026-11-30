// Arte das relíquias da Cripta em nanquim (viewBox 0 0 100 100).
// Os desenhos usam somente tokens da paleta e o mesmo contorno dos demais
// elementos de src/ui/art/. Um id novo ainda recebe uma silhueta legível.

const S = 'stroke="var(--ink)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"';

const ART: Record<string, string> = {
  pocao_menor: `<g ${S}>
    <path d="M40 22h20v12c0 5 10 8 10 24 0 13-9 22-25 22S20 71 20 58c0-16 10-19 10-24V22z" fill="var(--paper)"/>
    <path d="M21 53c9-4 18 4 29 0 10-4 15 1 20 0v9c0 11-9 18-25 18S21 73 21 62z" fill="var(--hp)"/>
    <path d="M39 13h22v13H39z" fill="var(--wood)"/>
    <path d="M36 13h28" stroke="var(--bone)" stroke-width="5"/>
    <path d="M29 57c8-3 13 2 20 1" fill="none" stroke="var(--paper-d)" stroke-width="2.5"/>
  </g>`,
  vela_de_sebo: `<g ${S}>
    <path d="M35 28c2 9-2 15-1 25l-4 27h39l-5-27c-1-10-5-16-3-25z" fill="var(--bone)"/>
    <path d="M32 51c8 5 13-2 21 2 5 3 9 0 14-2l2 10c-8 4-28 4-39 0z" fill="var(--bone-d)"/>
    <path d="M50 28c5-8 4-14 0-21-4 7-9 11-7 17 1 4 4 6 7 8 3-3 5-6 5-9" fill="var(--flame)"/>
    <path d="M50 25c2-4 2-7 0-11-2 4-4 6-3 9 1 2 2 3 3 4z" fill="var(--flame-core)"/>
    <path d="M36 64l-3 8M62 60l4 10" fill="none" stroke="var(--bone-d)" stroke-width="4"/>
  </g>`,
  anel_de_cobre: `<g ${S}>
    <ellipse cx="50" cy="58" rx="25" ry="29" fill="var(--rust)"/>
    <ellipse cx="50" cy="58" rx="12" ry="16" fill="var(--page)"/>
    <path d="M33 42c6-12 28-15 37-2l-8 14c-7-5-15-5-22 0z" fill="var(--gold)"/>
    <path d="M42 37l8-7 8 8-8 8z" fill="var(--skl)"/>
    <path d="M35 72c8 8 21 10 31 1" fill="none" stroke="var(--wood-d)" stroke-width="3"/>
  </g>`,
  amuleto_de_osso: `<g ${S}>
    <path d="M19 18c4-6 11-6 16-1l30 43c4 5 1 13-5 16-5 3-11 1-14-4L16 29c-3-4-1-8 3-11z" fill="none" stroke="var(--wood)" stroke-width="5"/>
    <path d="M28 21c4 1 7 4 8 8l22 31c2 3 6 5 10 4 4 4 2 10-2 12-5 3-10 0-13-4L21 29c-3-4-1-8 3-10z" fill="var(--bone)"/>
    <path d="M28 28l10 10M42 49l10 10M55 68l8 6" fill="none" stroke="var(--bone-d)" stroke-width="3"/>
    <path d="M13 10c14 13 28 13 43 0" fill="none" stroke="var(--wood)" stroke-width="4"/>
    <path d="M16 11c12 17 26 20 41 2" fill="none" stroke="var(--ink)" stroke-width="2"/>
  </g>`,
  escudo_rachado: `<g ${S}>
    <path d="M22 17h56v34c0 17-15 27-28 33-13-6-28-16-28-33z" fill="var(--wood)"/>
    <path d="M50 17h28v34c0 17-15 27-28 33z" fill="var(--wood-d)"/>
    <path d="M36 17v58M64 17v51M22 36h56M25 54h50" fill="none" stroke="var(--wood-l)" stroke-width="3"/>
    <path d="M51 22L43 38l9 7-10 19" fill="none" stroke="var(--ink)" stroke-width="5"/>
    <circle cx="50" cy="49" r="7" fill="var(--rust)"/>
  </g>`,
  adaga_de_osso: `<g ${S}>
    <path d="M75 12l11 11-36 39-12-11z" fill="var(--bone)"/>
    <path d="M75 12l11 11-20 21-10-10z" fill="var(--bone-d)"/>
    <path d="M46 51l13 13-7 7-13-13z" fill="var(--gold)"/>
    <path d="M40 58l9 9-13 15-8-8z" fill="var(--wood)"/>
    <path d="M30 77l7 7-5 5-7-7z" fill="var(--steel)"/>
    <path d="M77 60c4 5 7 8 7 13a7 7 0 01-14 0c0-5 3-8 7-13z" fill="var(--poison)"/>
    <circle cx="79" cy="73" r="2" fill="var(--flame-core)" stroke="none"/>
  </g>`,
  calice_da_cripta: `<g ${S}>
    <path d="M27 19h46l-4 25c-2 10-8 15-18 17v13h12v8H37v-8h12V61c-10-2-16-7-18-17z" fill="var(--skl-d)"/>
    <path d="M27 19h46v9H28z" fill="var(--ink)"/>
    <path d="M38 36c7 5 18 5 26 0l-2 12c-7 7-15 7-22 0z" fill="var(--skl)"/>
    <path d="M37 84h27" fill="none" stroke="var(--gold)" stroke-width="3"/>
    <path d="M36 23l-2 13M64 23l2 13" stroke="var(--paper-d)" stroke-width="2.5"/>
  </g>`,
  elmo_do_cavaleiro: `<g ${S}>
    <path d="M24 77V42c0-18 10-30 26-30s26 12 26 30v35z" fill="var(--helm)"/>
    <path d="M50 12c-16 0-26 12-26 30v10h52V42c0-18-10-30-26-30z" fill="var(--steel)" opacity=".55"/>
    <path d="M20 43h60v26H20z" fill="var(--helm)"/>
    <path d="M28 51h44M28 61h44" fill="none" stroke="var(--ink)" stroke-width="4"/>
    <path d="M50 14v42" fill="none" stroke="var(--rust)" stroke-width="3"/>
    <path d="M39 12c-4-8-1-13 3-9 4-8 8-8 8 1 6-7 10-3 6 7z" fill="var(--skl)"/>
  </g>`,
  espada_flamejante_item: `<g ${S}>
    <path d="M71 8l12 12-40 42-12-12z" fill="var(--steel)"/>
    <path d="M71 8l12 12-21 23-11-11z" fill="var(--flame-core)" opacity=".7"/>
    <path d="M31 51l17 17-7 7-17-17z" fill="var(--gold)"/>
    <path d="M22 64l12 12-8 8-12-12z" fill="var(--wood)"/>
    <path d="M78 48c7-7 12-14 10-24-6 5-10 5-13 1 1 7-4 11-8 14 1 7 5 10 11 9z" fill="var(--flame)"/>
    <path d="M78 43c3-3 5-6 5-11-3 2-5 2-6 1 0 4-2 6-4 8 1 2 3 3 5 2z" fill="var(--flame-core)"/>
  </g>`,
  coroa_do_rei_ossudo: `<g ${S}>
    <path d="M17 30l11 11 8-23 14 18 14-18 8 23 11-11-8 44H25z" fill="var(--gold)"/>
    <path d="M25 59h50l-3 15H28z" fill="var(--gold)"/>
    <path d="M36 34l-5 29M64 34l5 29" fill="none" stroke="var(--wood-d)" stroke-width="3"/>
    <path d="M36 50l7-8 7 8 7-8 7 8-7 11H43z" fill="var(--skl)"/>
    <path d="M38 68c2-5 6-7 12-7s10 2 12 7v8H38z" fill="var(--bone)"/>
    <circle cx="46" cy="69" r="2" fill="var(--ink)" stroke="none"/>
    <circle cx="54" cy="69" r="2" fill="var(--ink)" stroke="none"/>
    <path d="M47 76h6" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
  </g>`,
};

const FALLBACK = `<g ${S}>
  <path d="M21 34l9-15 40 6 9 15-7 35c-12 8-25 9-38 0z" fill="var(--wood)"/>
  <path d="M22 35c16 7 38 7 56 0M35 25l-3 49M64 28l4 43" fill="none" stroke="var(--wood-l)" stroke-width="3"/>
  <path d="M45 38c7-6 14-1 13 5-1 5-8 5-8 11M50 65h.1" fill="none" stroke="var(--paper)" stroke-width="6"/>
</g>`;

export function itemArt(itemId: string): string {
  return ART[itemId] ?? FALLBACK;
}
