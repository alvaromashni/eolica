// Painel de jogo no estilo do painel do menu principal: papel pregado em madeira,
// desliza da direita (bottom sheet no celular). Fecha com Esc, × ou clique fora.
import '../menu/menu.css';
import './panel.css';

export interface GamePanelOptions {
  title: string;
  /** Identificador estável para testes e estilos (data-panel). */
  id: string;
  ariaLabel?: string;
  onClose?: () => void;
  /** Esc fecha o painel do topo da pilha. Padrão: true. */
  closeOnEscape?: boolean;
  /** Anima a entrada. Padrão: true. */
  animate?: boolean;
  /** Fundo escurecido atrás do painel. Padrão: true. */
  scrim?: boolean;
  /** Painel mais largo para grades de cartas. */
  wide?: boolean;
}

export interface GamePanelHandle {
  element: HTMLElement;
  body: HTMLElement;
  setTitle(title: string): void;
  close(): void;
}

const stack: GamePanelHandle[] = [];

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createGamePanel(host: HTMLElement, options: GamePanelOptions): GamePanelHandle {
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let closed = false;

  const layer = el('div', 'game-panel-layer');
  layer.dataset.role = 'game-panel';
  layer.dataset.panel = options.id;
  layer.dataset.scrim = String(options.scrim !== false);
  const scrim = el('div', 'game-panel-scrim');
  scrim.addEventListener('click', () => handle.close());

  const board = el('aside', 'menu-panel game-panel');
  board.dataset.fresh = String(options.animate !== false);
  board.dataset.wide = String(options.wide === true);
  board.setAttribute('role', 'dialog');
  board.setAttribute('aria-modal', 'true');
  board.setAttribute('aria-label', options.ariaLabel ?? options.title);

  const sheet = el('div', 'menu-sheet');
  const head = el('header', 'menu-sheet-head');
  const title = el('h2', 'menu-sheet-title', options.title);
  const close = el('button', 'menu-panel-close', '×');
  close.type = 'button';
  close.dataset.action = 'close-panel';
  close.setAttribute('aria-label', 'Fechar painel');
  close.addEventListener('click', () => handle.close());
  head.append(title, close);
  const body = el('div', 'menu-sheet-body');
  sheet.append(head, body);
  board.append(sheet);
  layer.append(scrim, board);
  host.append(layer);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || options.closeOnEscape === false) return;
    if (stack[stack.length - 1] !== handle) return;
    event.preventDefault();
    handle.close();
  };
  window.addEventListener('keydown', onKeyDown);

  const handle: GamePanelHandle = {
    element: layer,
    body,
    setTitle(next: string): void {
      title.textContent = next;
    },
    close(): void {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKeyDown);
      const index = stack.indexOf(handle);
      if (index >= 0) stack.splice(index, 1);
      layer.remove();
      if (previousFocus && document.contains(previousFocus)) previousFocus.focus();
      options.onClose?.();
    },
  };
  stack.push(handle);
  close.focus({ preventScroll: true });
  return handle;
}

/** Há algum painel de jogo aberto? Usado para não abrir o menu de pausa por cima com Esc. */
export function hasOpenGamePanel(): boolean {
  return stack.length > 0;
}
