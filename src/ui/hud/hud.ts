// HUD única do jogo: a mesma barra em todas as fases (cidade 3D/2D, loja, mapa, combate).
import './hud.css';
import type { AudioController } from '../audio/audio';

export interface HudModel {
  /** Vida da run; null fora da dungeon. */
  hp: { current: number; max: number } | null;
  gold: number;
  /** Contexto da fase, ex.: "Cripta · andar 3/9". */
  context: string;
  backpack: { label: 'Mochila' | 'Estoque'; value: string };
  deckCount: number;
  /** Seed da run; só aparece com ?debug=1. */
  debugSeed?: number | null;
}

export interface HudHandlers {
  onBackpack: () => void;
  onDeck: () => void;
  onMenu: () => void;
}

export interface HudOptions {
  audio?: AudioController;
  debug?: boolean;
  /** Fase atual, usada por estilos e testes. */
  phase?: string;
}

export interface HudHandle {
  element: HTMLElement;
  update(model: HudModel): void;
  /** Marca o botão como ativo (painel aberto). */
  setActive(which: 'backpack' | 'deck' | 'menu' | null): void;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICONS: Record<string, string> = {
  heart: '<path d="M12 21s-7.5-4.6-9.4-9.2C1.2 8.4 3.2 4.5 6.9 4.5c2 0 3.9 1.2 5.1 3 1.2-1.8 3.1-3 5.1-3 3.7 0 5.7 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10c0-1 1-1.6 2.500-1.6s2.500.6 2.500 1.6c0 2.2-5 1-5 3.4 0 1 1 1.7 2.500 1.7s2.500-.7 2.500-1.7"/>',
  backpack: '<path d="M8 6V5a4 4 0 0 1 8 0v1"/><rect x="4.5" y="6" width="15" height="15" rx="4"/><path d="M8.5 13h7M9 21v-3.5h6V21"/>',
  deck: '<rect x="3.5" y="6" width="10.5" height="14.5" rx="2" transform="rotate(-9 8.75 13.25)"/><rect x="10" y="3.5" width="10.5" height="14.5" rx="2" transform="rotate(7 15.25 10.75)"/>',
  menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  lantern: '<path d="M9 3.5h6M12 3.5v2M8 8.5h8l1.500 9h-11z"/><path d="M7 20.5h10"/><path d="M12 11c1.500 1.500 1.500 3.5 0 5-1.500-1.500-1.500-3.5 0-5z"/>',
};

export function hudIcon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'hud-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = ICONS[name] ?? '';
  return svg;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function actionButton(
  key: string,
  icon: keyof typeof ICONS,
  label: string,
  title: string,
  extra?: HTMLElement,
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hud-btn';
  btn.dataset.hud = key;
  btn.title = title;
  btn.setAttribute('aria-label', title);
  const text = document.createElement('span');
  text.className = 'hud-btn-label';
  text.textContent = label;
  btn.append(hudIcon(icon), text);
  if (extra) btn.append(extra);
  return btn;
}

export function createHud(handlers: HudHandlers, options: HudOptions = {}): HudHandle {
  const bar = document.createElement('header');
  bar.className = 'hud';
  bar.dataset.role = 'hud';
  if (options.phase) bar.dataset.hudPhase = options.phase;

  const stats = document.createElement('div');
  stats.className = 'hud-stats';

  const hpChip = document.createElement('span');
  hpChip.className = 'hud-chip hud-chip-hp run-stat run-stat-hp';
  hpChip.dataset.hud = 'hp';
  const hpText = document.createElement('b');
  hpChip.append(hudIcon('heart'), hpText);

  const goldChip = document.createElement('span');
  goldChip.className = 'hud-chip hud-chip-gold run-stat run-stat-gold';
  goldChip.dataset.hud = 'gold';
  const goldText = document.createElement('b');
  goldChip.append(hudIcon('coin'), goldText);

  const contextChip = document.createElement('span');
  contextChip.className = 'hud-context';
  contextChip.dataset.hud = 'context';

  const seedChip = document.createElement('span');
  seedChip.className = 'seed-badge hud-seed';
  seedChip.hidden = true;

  stats.append(hpChip, goldChip, contextChip, seedChip);

  const actions = document.createElement('div');
  actions.className = 'hud-actions';

  const backpackCount = document.createElement('span');
  backpackCount.className = 'hud-count';
  const backpackBtn = actionButton('backpack', 'backpack', 'Mochila', 'Mochila (I)', backpackCount);
  const backpackLabel = backpackBtn.querySelector<HTMLElement>('.hud-btn-label')!;
  const deckCount = document.createElement('span');
  deckCount.className = 'hud-count';
  const deckBtn = actionButton('deck', 'deck', 'Baralho', 'Baralho (B)', deckCount);
  const menuBtn = actionButton('menu', 'menu', 'Menu', 'Menu (Esc)');
  menuBtn.dataset.action = 'open-menu';
  menuBtn.classList.add('run-menu-btn');

  backpackBtn.addEventListener('click', () => handlers.onBackpack());
  deckBtn.addEventListener('click', () => handlers.onDeck());
  menuBtn.addEventListener('click', () => handlers.onMenu());

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'hud-btn hud-btn-mute';
  muteBtn.dataset.action = 'toggle-mute';
  muteBtn.dataset.hud = 'mute';
  muteBtn.title = 'Som (M)';
  const soundIcon = hudIcon('sound');
  const muteIcon = hudIcon('mute');
  muteBtn.append(soundIcon, muteIcon);

  let unsubscribe: (() => void) | null = null;
  const audio = options.audio;
  const syncMute = (muted: boolean): void => {
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? 'Ativar som (M)' : 'Silenciar (M)');
    muteBtn.dataset.muted = String(muted);
    soundIcon.style.display = muted ? 'none' : '';
    muteIcon.style.display = muted ? '' : 'none';
  };
  if (audio) {
    syncMute(audio.getSettings().muted);
    unsubscribe = audio.subscribe((next) => syncMute(next.muted));
    muteBtn.addEventListener('click', () => {
      audio.unlock();
      audio.toggleMuted();
    });
  } else {
    muteBtn.hidden = true;
  }

  actions.append(backpackBtn, deckBtn, muteBtn, menuBtn);
  bar.append(stats, actions);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (isEditableTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === 'm' && audio) {
      event.preventDefault();
      audio.unlock();
      audio.toggleMuted();
    } else if (key === 'b') {
      event.preventDefault();
      handlers.onDeck();
    } else if (key === 'i') {
      event.preventDefault();
      handlers.onBackpack();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    element: bar,
    update(model: HudModel): void {
      hpChip.hidden = model.hp === null;
      if (model.hp) hpText.textContent = `${model.hp.current}/${model.hp.max}`;
      hpChip.setAttribute('aria-label', model.hp ? `Vida ${model.hp.current} de ${model.hp.max}` : '');
      goldText.textContent = `${model.gold}`;
      goldChip.setAttribute('aria-label', `Ouro ${model.gold}`);
      goldChip.title = 'Ouro';
      hpChip.title = 'Vida';
      contextChip.textContent = model.context;
      backpackLabel.textContent = model.backpack.label;
      backpackBtn.title = `${model.backpack.label} (I)`;
      backpackBtn.setAttribute('aria-label', `${model.backpack.label}: ${model.backpack.value}`);
      backpackCount.textContent = model.backpack.value;
      deckCount.textContent = String(model.deckCount);
      deckBtn.setAttribute('aria-label', `Baralho: ${model.deckCount} cartas`);
      const showSeed = options.debug === true && model.debugSeed != null;
      seedChip.hidden = !showSeed;
      if (showSeed) seedChip.textContent = `seed: ${model.debugSeed}`;
    },
    setActive(which): void {
      backpackBtn.setAttribute('aria-expanded', String(which === 'backpack'));
      deckBtn.setAttribute('aria-expanded', String(which === 'deck'));
      menuBtn.setAttribute('aria-expanded', String(which === 'menu'));
    },
    destroy(): void {
      unsubscribe?.();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
