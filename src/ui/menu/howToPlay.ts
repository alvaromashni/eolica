// Página "Como jogar": o loop do jogo e a lista de controles.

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

export const GAME_LOOP_STEPS: ReadonlyArray<{ title: string; text: string }> = [
  { title: 'Dungeon', text: 'Escolha um caminho no mapa e lute com cartas.' },
  { title: 'Mochila', text: 'Tudo o que você acha na dungeon vai para a mochila.' },
  { title: 'Vender ou equipar', text: 'De volta à cidade, cada item é vendido ou vira carta do seu baralho.' },
  { title: 'Loja', text: 'Ponha os itens à venda nas prateleiras e atenda os clientes.' },
  { title: 'Melhorias', text: 'Gaste o ouro no Ferreiro, na Torre do mago e nas Melhorias.' },
];

export const CONTROLS_KEYBOARD: ReadonlyArray<[string, string]> = [
  ['W A S D', 'Andar'],
  ['Mouse', 'Olhar (clique na tela para prender o mouse)'],
  ['Shift', 'Correr'],
  ['E', 'Interagir; no combate, fim do turno'],
  ['1 – 9', 'Jogar a carta da mão'],
  ['I / B', 'Mochila / Baralho'],
  ['M', 'Silenciar o som'],
  ['Esc', 'Menu (solta o mouse)'],
];

export const CONTROLS_TOUCH: ReadonlyArray<[string, string]> = [
  ['Joystick', 'Arraste a metade esquerda da tela para andar'],
  ['Arrastar', 'Metade direita da tela para olhar'],
  ['Interagir', 'Botão no canto da tela'],
  ['Toque', 'Escolher cartas, inimigos e nós do mapa'],
];

function controlList(label: string, rows: ReadonlyArray<[string, string]>, kind: string): HTMLElement {
  const wrap = el('section', 'howto-controls');
  wrap.dataset.controls = kind;
  wrap.append(el('h4', undefined, label));
  const list = el('dl', 'howto-keys');
  for (const [key, what] of rows) {
    const row = el('div', 'howto-key-row');
    row.append(el('dt', undefined, key), el('dd', undefined, what));
    list.append(row);
  }
  wrap.append(list);
  return wrap;
}

export interface HowToPlayOptions {
  /** Mostra o botão "Rever o tutorial". */
  onRestartTutorial?: () => void;
  /** Se definido, o botão fica desligado e mostra o motivo. */
  restartDisabledReason?: string;
}

export function createHowToPlay(options: HowToPlayOptions = {}): HTMLElement {
  const root = el('section', 'howto');
  root.dataset.role = 'how-to-play';
  root.setAttribute('aria-label', 'Como jogar');

  root.append(el('h3', undefined, 'O ciclo do jogo'));
  const loop = el('ol', 'howto-loop');
  GAME_LOOP_STEPS.forEach((step, index) => {
    const li = el('li');
    const num = el('span', 'howto-num', String(index + 1));
    num.setAttribute('aria-hidden', 'true');
    const text = el('div');
    text.append(el('strong', undefined, step.title), el('span', undefined, step.text));
    li.append(num, text);
    loop.append(li);
  });
  root.append(loop);

  if (options.onRestartTutorial) {
    const again = el('button', 'primary-action howto-restart', 'Rever o tutorial');
    again.type = 'button';
    again.dataset.action = 'restart-tutorial';
    again.addEventListener('click', () => options.onRestartTutorial?.());
    root.append(again);
    if (options.restartDisabledReason) {
      again.disabled = true;
      again.dataset.disabledReason = options.restartDisabledReason;
      root.append(el('p', 'game-panel-lead', options.restartDisabledReason));
    }
  }
  root.append(el('h3', undefined, 'Controles'));
  root.append(
    controlList('Teclado e mouse', CONTROLS_KEYBOARD, 'keyboard'),
    controlList('Toque', CONTROLS_TOUCH, 'touch'),
  );

  return root;
}
