// Controlador do onboarding: guarda o estado, recebe eventos do jogo e desenha
// cartão de objetivo, cartão de controles e dicas ancoradas por cima da tela.
import './tutorial.css';
import {
  advanceTutorial,
  createTutorialState,
  currentTutorialHint,
  isTutorialActive,
  TUTORIAL_STEP_IDS,
} from '../../engine/tutorial';
import type { TutorialEvent, TutorialState } from '../../engine/tutorial';
import { prefersReducedMotion } from '../juice';
import { HINT_ANCHORS, HINT_COPY, HINT_PLACEMENT, stepCopy } from './copy';
import type { TutorialContext } from './copy';

export interface TutorialControllerOptions {
  initial?: TutorialState;
  save?: (state: TutorialState) => void;
  /** Chamado a cada mudança de estado (depois de salvar). */
  onChange?: (state: TutorialState, event: TutorialEvent) => void;
}

export interface TutorialMountOptions extends TutorialContext {
  /** Fase atual, para esconder partes que não cabem (ex.: cartão de controles só na cidade). */
  phase: string;
}

export interface TutorialController {
  getState(): TutorialState;
  dispatch(event: TutorialEvent): void;
  restart(): void;
  /** Desenha a camada do tutorial dentro de `host`. Devolve a função de desmontar. */
  mount(host: HTMLElement, options: TutorialMountOptions): () => void;
  destroy(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function keycap(label: string): HTMLElement {
  return el('kbd', 'tutorial-key', label);
}

function createControlsCard(touch: boolean): HTMLElement {
  const card = el('aside', 'tutorial-controls');
  card.dataset.role = 'tutorial-controls';
  card.setAttribute('aria-label', 'Controles');
  const title = el('h3', 'tutorial-controls-title', 'Controles');
  const list = el('ul', 'tutorial-controls-list');
  const rows: Array<[HTMLElement[], string]> = touch
    ? [
        [[el('span', 'tutorial-key tutorial-key-wide', 'Joystick')], 'Andar (esquerda)'],
        [[el('span', 'tutorial-key tutorial-key-wide', 'Arrastar')], 'Olhar (direita)'],
        [[el('span', 'tutorial-key tutorial-key-wide', 'Interagir')], 'Botão na tela'],
        [[el('span', 'tutorial-key tutorial-key-wide', 'Menu')], 'Pausa e ajuda'],
      ]
    : [
        [[keycap('W'), keycap('A'), keycap('S'), keycap('D')], 'Andar'],
        [[el('span', 'tutorial-key tutorial-key-wide', 'Mouse')], 'Olhar'],
        [[keycap('E')], 'Interagir'],
        [[keycap('Esc')], 'Menu'],
      ];
  for (const [keys, label] of rows) {
    const li = el('li');
    const group = el('span', 'tutorial-keys');
    group.append(...keys);
    li.append(group, el('span', 'tutorial-key-label', label));
    list.append(li);
  }
  card.append(title, list);
  return card;
}

export function createTutorial(options: TutorialControllerOptions = {}): TutorialController {
  let state: TutorialState = options.initial ?? createTutorialState();
  let seenStampSeq = state.stamp?.seq ?? 0;
  let active: {
    layer: HTMLElement;
    opts: TutorialMountOptions;
    render: () => void;
    destroy: () => void;
  } | null = null;
  let destroyed = false;
  let skipToastPending = false;

  function setState(next: TutorialState, event: TutorialEvent): void {
    if (next === state) return;
    state = next;
    options.save?.(state);
    options.onChange?.(state, event);
    active?.render();
  }

  const controller: TutorialController = {
    getState: () => state,
    dispatch(event): void {
      if (destroyed) return;
      const next = advanceTutorial(state, event);
      if (event.type === 'skip' && next !== state) skipToastPending = true;
      setState(next, event);
    },
    restart(): void {
      if (destroyed) return;
      seenStampSeq = 0;
      // restart sempre muda o estado (cria um objeto novo), mesmo se já estiver no início.
      const event: TutorialEvent = { type: 'restart' };
      state = advanceTutorial(state, event);
      options.save?.(state);
      options.onChange?.(state, event);
      active?.render();
    },
    mount(host, mountOptions): () => void {
      active?.destroy();

      const layer = el('div', 'tutorial-layer');
      layer.dataset.role = 'tutorial-layer';
      const live = el('p', 'tutorial-sr');
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('role', 'status');
      live.dataset.role = 'tutorial-live';
      layer.append(live);
      host.append(layer);

      let card: HTMLElement | null = null;
      let controlsCard: HTMLElement | null = null;
      let coach: HTMLElement | null = null;
      let ring: HTMLElement | null = null;
      let coachKey = '';
      let raf = 0;
      let liveText = '';
      let lastRenderKey = '';
      let toastTimer = 0;
      let stampTimer = 0;

      function placeCoach(): void {
        if (!coach || !ring) return;
        const hint = currentTutorialHint(state);
        const anchor = hint ? document.querySelector<HTMLElement>(HINT_ANCHORS[hint]) : null;
        if (!anchor || !hint) {
          coach.hidden = true;
          ring.hidden = true;
          return;
        }
        const rect = anchor.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          coach.hidden = true;
          ring.hidden = true;
          return;
        }
        coach.hidden = false;
        ring.hidden = false;
        ring.style.left = `${rect.left - 6}px`;
        ring.style.top = `${rect.top - 6}px`;
        ring.style.width = `${rect.width + 12}px`;
        ring.style.height = `${rect.height + 12}px`;

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const bw = coach.offsetWidth || 260;
        const bh = coach.offsetHeight || 120;
        const gap = 16;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const wanted = HINT_PLACEMENT[hint] ?? 'auto';
        const fitsRight = rect.right + gap + bw <= vw - 8;
        const fitsLeft = rect.left - gap - bw >= 8;
        const sideways =
          (wanted === 'right' && fitsRight) || (wanted === 'left' && fitsLeft)
            ? wanted
            : wanted === 'right' && fitsLeft
              ? 'left'
              : wanted === 'left' && fitsRight
                ? 'right'
                : null;
        if (sideways) {
          const left = sideways === 'right' ? rect.right + gap : rect.left - gap - bw;
          const top = Math.min(Math.max(8, cy - bh / 2), vh - bh - 8);
          coach.dataset.side = sideways;
          coach.style.left = `${Math.round(left)}px`;
          coach.style.top = `${Math.round(top)}px`;
          coach.style.setProperty('--arrow-y', `${Math.round(Math.min(Math.max(22, cy - top), bh - 22))}px`);
          return;
        }
        const spaceBelow = vh - rect.bottom;
        const spaceAbove = rect.top;
        const placeBelow =
          wanted === 'below' || (wanted !== 'above' && (spaceBelow >= bh + gap + 8 || spaceBelow >= spaceAbove));
        const left = Math.min(Math.max(8, cx - bw / 2), vw - bw - 8);
        let top = placeBelow ? rect.bottom + gap : rect.top - bh - gap;
        top = Math.min(Math.max(8, top), vh - bh - 8);
        coach.dataset.side = placeBelow ? 'below' : 'above';
        coach.style.left = `${Math.round(left)}px`;
        coach.style.top = `${Math.round(top)}px`;
        const arrowX = Math.min(Math.max(20, cx - left), bw - 20);
        coach.style.setProperty('--arrow-x', `${Math.round(arrowX)}px`);
      }

      function loop(): void {
        placeCoach();
        raf = window.requestAnimationFrame(loop);
      }

      function showToast(message: string): void {
        const toast = el('p', 'tutorial-toast', message);
        toast.dataset.role = 'tutorial-toast';
        layer.append(toast);
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toast.remove(), 5200);
      }

      function render(): void {
        if (destroyed) return;
        const running = isTutorialActive(state) && state.step !== null;

        // Cartão de objetivo
        if (!running) {
          card?.remove();
          card = null;
          controlsCard?.remove();
          controlsCard = null;
          coach?.remove();
          coach = null;
          ring?.remove();
          ring = null;
          coachKey = '';
          lastRenderKey = '';
          window.cancelAnimationFrame(raf);
          raf = 0;
          liveText = '';
          if (state.status === 'skipped' && skipToastPending) {
            skipToastPending = false;
            showToast('Tutorial pulado. Para rever, abra Menu > Como jogar.');
          }
          return;
        }

        const renderKey = `${state.step}|${state.gateOpened}|${state.hintIndex}|${state.stamp?.seq ?? 0}`;
        if (renderKey === lastRenderKey && card) return;
        lastRenderKey = renderKey;

        const copy = stepCopy(state.step!, state, mountOptions);
        const stepNumber = TUTORIAL_STEP_IDS.indexOf(state.step!) + 1;

        if (!card) {
          card = el('aside', 'tutorial-card');
          card.dataset.role = 'tutorial-card';
          layer.append(card);
        }
        card.dataset.step = state.step!;
        card.setAttribute('aria-label', 'Objetivo atual');

        const head = el('div', 'tutorial-card-head');
        head.append(
          el('span', 'tutorial-card-kicker', `Objetivo ${stepNumber}/${TUTORIAL_STEP_IDS.length}`),
        );
        const title = el('h2', 'tutorial-card-title', copy.title);
        title.dataset.role = 'tutorial-title';
        const text = el('p', 'tutorial-card-text', copy.text);
        text.dataset.role = 'tutorial-text';

        const dots = el('div', 'tutorial-dots');
        dots.setAttribute('aria-hidden', 'true');
        TUTORIAL_STEP_IDS.forEach((id, index) => {
          const dot = el('span', 'tutorial-dot');
          if (state.completed.includes(id)) dot.dataset.done = 'true';
          if (index + 1 === stepNumber) dot.dataset.current = 'true';
          dots.append(dot);
        });

        const skip = el('button', 'tutorial-skip', 'Pular tutorial');
        skip.type = 'button';
        skip.dataset.action = 'skip-tutorial';
        skip.addEventListener('click', () => controller.dispatch({ type: 'skip' }));

        const foot = el('div', 'tutorial-card-foot');
        foot.append(dots, skip);
        // No celular o bilhete fica recolhido (só o título) para não cobrir o jogo; tocar abre e fecha.
        const toggle = el('button', 'tutorial-card-toggle');
        toggle.type = 'button';
        toggle.dataset.action = 'toggle-tutorial-card';
        toggle.setAttribute('aria-expanded', String(card.dataset.expanded === 'true'));
        toggle.setAttribute('aria-label', 'Mostrar ou esconder o objetivo');
        toggle.addEventListener('click', () => {
          if (!card) return;
          const open = card.dataset.expanded !== 'true';
          card.dataset.expanded = String(open);
          toggle.setAttribute('aria-expanded', String(open));
        });
        card.replaceChildren(el('i', 'tutorial-pin'), head, title, text, foot, toggle);

        // Carimbo ao concluir um passo
        if (state.stamp && state.stamp.seq > seenStampSeq) {
          seenStampSeq = state.stamp.seq;
          const stamp = el('span', 'tutorial-stamp', 'Feito!');
          stamp.setAttribute('aria-hidden', 'true');
          card.append(stamp);
          card.dataset.stamped = 'true';
          window.clearTimeout(stampTimer);
          stampTimer = window.setTimeout(() => {
            stamp.remove();
            if (card) delete card.dataset.stamped;
          }, prefersReducedMotion() ? 900 : 1700);
        }

        // Região aria-live
        const announcement = `Objetivo: ${copy.title}. ${copy.text}`;
        if (announcement !== liveText) {
          liveText = announcement;
          window.requestAnimationFrame(() => {
            live.textContent = announcement;
          });
        }

        // Cartão de controles (3D, primeiro passo; some quando o jogador anda)
        const wantControls = state.step === 'controles' && mountOptions.mode3d && mountOptions.phase === 'city';
        if (wantControls && !controlsCard) {
          controlsCard = createControlsCard(mountOptions.touch);
          layer.append(controlsCard);
        } else if (!wantControls && controlsCard) {
          const leaving = controlsCard;
          controlsCard = null;
          leaving.dataset.leaving = 'true';
          window.setTimeout(() => leaving.remove(), prefersReducedMotion() ? 0 : 400);
        }

        // Dica ancorada (uma por vez)
        const hint = currentTutorialHint(state);
        const key = hint ? `${state.step}:${hint}` : '';
        if (key !== coachKey) {
          coach?.remove();
          ring?.remove();
          coach = null;
          ring = null;
          coachKey = key;
          if (hint) {
            ring = el('div', 'coach-ring');
            ring.hidden = true;
            coach = el('div', 'coach-mark');
            coach.dataset.role = 'coach-mark';
            coach.dataset.hint = hint;
            coach.hidden = true;
            coach.append(
              el('p', 'coach-text', HINT_COPY[hint]),
            );
            const ok = el('button', 'coach-ok', 'Entendi');
            ok.type = 'button';
            ok.dataset.action = 'dismiss-hint';
            ok.addEventListener('click', () => controller.dispatch({ type: 'hint-dismissed' }));
            coach.append(ok);
            layer.append(ring, coach);
          }
        }
        if (coach && !raf) raf = window.requestAnimationFrame(loop);
        if (!coach && raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      }

      const destroyMount = (): void => {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(toastTimer);
        window.clearTimeout(stampTimer);
        layer.remove();
        if (active && active.layer === layer) active = null;
      };
      active = { layer, opts: mountOptions, render, destroy: destroyMount };
      render();
      return destroyMount;
    },
    destroy(): void {
      destroyed = true;
      active?.destroy();
      active = null;
    },
  };
  return controller;
}
