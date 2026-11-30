// Ícones, filtro de traço tremido e gradientes compartilhados, num único <svg> de <defs>.
// Inserido uma vez no <body> por ensureArtDefs(). Ver docs/ARTE.md, seção "Cripta em nanquim".

import type { Intent, StatusKind } from '../../engine/types';

const INK = 'var(--ink)';

const DEFS = `
<filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<radialGradient id="torchglow"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx="50%" cy="45%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05030a" stop-opacity=".75"/></radialGradient>
<symbol id="i-sword" viewBox="0 0 32 32"><path d="M23 3l6 0 0 6-13 13-6-6z" fill="var(--steel)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M7 17l8 8-3 3-8-8z" fill="var(--wood)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M5 24l3 3-3 3-3-3z" fill="var(--gold)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></symbol>
<symbol id="i-shield" viewBox="0 0 32 32"><path d="M16 2l12 4.5v9c0 8-5.5 12.5-12 15.5C9.5 28 4 23.5 4 15.5v-9z" fill="var(--block)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 5.5v22c-4.5-2-8-5.5-8-12V9z" fill="var(--def-d)"/></symbol>
<symbol id="i-poison" viewBox="0 0 32 32"><path d="M16 3c5 8 10 12 10 18a10 10 0 01-20 0c0-6 5-10 10-18z" fill="var(--poison)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="21" r="2.5" fill="#d9f59a"/></symbol>
<symbol id="i-burn" viewBox="0 0 32 32"><path d="M16 2c2 6 9 8 9 17a9 9 0 01-18 0c0-5 3-6 4-10 1 3 3 4 3 4 0-5-1-8 2-11z" fill="var(--burn)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 14c2 3 4 4 4 7a4 4 0 01-8 0c0-3 3-4 4-7z" fill="var(--flame-core)"/></symbol>
<symbol id="i-weak" viewBox="0 0 32 32"><path d="M6 26l9-9M18 14l8-8" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M6 26l9-9M18 14l8-8" stroke="var(--weak)" stroke-width="3" stroke-linecap="round"/></symbol>
<symbol id="i-strength" viewBox="0 0 32 32"><path d="M16 3l10 12h-6v14h-8V15H6z" fill="var(--strength)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></symbol>
<symbol id="i-buff" viewBox="0 0 32 32"><path d="M16 3l10 12h-6v14h-8V15H6z" fill="var(--strength)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 4l1.5 3.5L29 9l-3.5 1.5L24 14l-1.5-3.5L19 9l3.5-1.5z" fill="var(--flame-core)" stroke="${INK}" stroke-width="1.5"/></symbol>
<symbol id="i-debuff" viewBox="0 0 32 32"><path d="M16 29L6 17h6V3h8v14h6z" fill="var(--weak)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></symbol>
<symbol id="i-heart" viewBox="0 0 32 32"><path d="M16 28C6 21 3 16 3 11a6.5 6.5 0 0113-2 6.5 6.5 0 0113 2c0 5-3 10-13 17z" fill="var(--hp)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 10a3 3 0 013-3" stroke="#ffb3a8" stroke-width="2.4" fill="none" stroke-linecap="round"/></symbol>
<symbol id="i-coin" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="var(--gold)" stroke="${INK}" stroke-width="2.6"/><circle cx="16" cy="16" r="7" fill="none" stroke="#b37a1a" stroke-width="2"/></symbol>
<symbol id="i-flamecost" viewBox="0 0 40 46"><path d="M20 2c3 8 16 12 16 26a16 16 0 01-32 0c0-8 5-11 7-17 2 5 5 6 5 6-1-7 1-11 4-15z" fill="var(--torch)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M20 20c3 4 8 6 8 12a8 8 0 01-16 0c0-4 4-7 8-12z" fill="var(--flame-core)"/></symbol>
<symbol id="n-combat" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"><path d="M24 3h5v5L13 24l-5-5z" fill="var(--steel)"/><path d="M8 3H3v5l16 16 5-5z" fill="var(--steel)"/><path d="M6 21l5 5-2.5 2.5-5-5zM26 21l-5 5 2.5 2.5 5-5z" fill="var(--wood)"/></g></symbol>
<symbol id="n-elite" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"><path d="M7 12C4 9 3 5 4 2c2 3 5 5 8 6M25 12c3-3 4-7 3-10-2 3-5 5-8 6" fill="var(--bone-d)"/><path d="M7 16c0-6 4-10 9-10s9 4 9 10c0 4-2 6-4 7v4H11v-4c-2-1-4-3-4-7z" fill="var(--bone)"/><circle cx="12.5" cy="16" r="2.8" fill="var(--atk)"/><circle cx="19.5" cy="16" r="2.8" fill="var(--atk)"/><path d="M14 27v-3M18 27v-3" stroke-width="1.6"/></g></symbol>
<symbol id="n-chest" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"><path d="M4 14c0-6 5-9 12-9s12 3 12 9z" fill="var(--wood)"/><path d="M4 14h24v13H4z" fill="var(--wood-d)"/><path d="M4 14h24" stroke-width="3"/><path d="M13 12h6v7h-6z" fill="var(--gold)"/><path d="M10 5.6V27M22 5.6V27" stroke="var(--gold)" stroke-width="2"/></g></symbol>
<symbol id="n-event" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"><path d="M7 5h18v22H7z" fill="var(--paper)"/><path d="M5 5h4v4H5zM23 23h4v4h-4z" fill="var(--paper-d)"/><path d="M12 12c0-3 2-4 4-4s4 1 4 3.5c0 3-4 3-4 6" fill="none" stroke="var(--skl-d)" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="22" r="1.6" fill="var(--skl-d)" stroke="none"/></g></symbol>
<symbol id="n-campfire" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 28l22-6M27 28L5 22" stroke-width="5"/><path d="M5 28l22-6M27 28L5 22" stroke="var(--wood)" stroke-width="2"/><path d="M16 3c2 5 8 8 8 14a8 8 0 01-16 0c0-4 3-6 4-9 1 3 3 3 3 3 0-4-1-6 1-8z" fill="var(--flame)"/><path d="M16 13c2 3 4 4 4 6.5a4 4 0 01-8 0c0-2.5 2-4 4-6.5z" fill="var(--flame-core)"/></g></symbol>
<symbol id="n-boss" viewBox="0 0 32 32"><g stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M7 18c0-6 4-9 9-9s9 3 9 9c0 4-2 6-4 7v4H11v-4c-2-1-4-3-4-7z" fill="var(--bone)"/><path d="M8 10l2-7 3 4 3-5 3 5 3-4 2 7c-5-2-11-2-16 0z" fill="var(--gold)"/><circle cx="12.5" cy="18" r="2.8" fill="var(--skl)"/><circle cx="19.5" cy="18" r="2.8" fill="var(--skl)"/><path d="M14 29v-3M18 29v-3" stroke-width="1.6"/></g></symbol>
<symbol id="i-skull" viewBox="0 0 32 32"><path d="M6 15C6 8 10 4 16 4s10 4 10 11c0 4-2 6-4 7v4H10v-4c-2-1-4-3-4-7z" fill="var(--bone)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="15" r="3" fill="${INK}"/><circle cx="20" cy="15" r="3" fill="${INK}"/></symbol>
`;

let inserted = false;

/** Insere o <svg> de definições no documento, uma vez só. */
export function ensureArtDefs(): void {
  if (inserted || document.getElementById('art-defs')) {
    inserted = true;
    return;
  }
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.id = 'art-defs';
  holder.setAttribute('width', '0');
  holder.setAttribute('height', '0');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${DEFS}</defs>`;
  document.body.prepend(holder);
  inserted = true;
}

export const STATUS_ICON: Record<StatusKind, string> = {
  poison: 'i-poison',
  burn: 'i-burn',
  weak: 'i-weak',
  strength: 'i-strength',
};

/** Ícone da intenção do inimigo. */
export function intentIcon(intent: Intent): string {
  switch (intent.kind) {
    case 'attack':
      return 'i-sword';
    case 'block':
      return 'i-shield';
    case 'buff':
      return 'i-buff';
    case 'debuff':
      return intent.status === 'poison' ? 'i-poison' : intent.status === 'burn' ? 'i-burn' : 'i-debuff';
  }
}
