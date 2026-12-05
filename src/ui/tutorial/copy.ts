// Textos do onboarding (pt-BR, curtos e no tom do jogo).
import type { TutorialHintId, TutorialState, TutorialStepId } from '../../engine/tutorial';

export interface TutorialContext {
  /** Cidade e loja em 3D (primeira pessoa). */
  mode3d: boolean;
  /** Aparelho de toque (joystick e botão de interagir). */
  touch: boolean;
  /** Fase atual da run (map, combat, reward, loot...). */
  phase?: string;
}

export interface StepCopy {
  title: string;
  text: string;
}

export function stepCopy(step: TutorialStepId, state: TutorialState, ctx: TutorialContext): StepCopy {
  switch (step) {
    case 'controles':
      return {
        title: 'Olhe ao redor',
        text: ctx.touch
          ? 'Arraste a metade esquerda da tela para andar e a direita para olhar.'
          : 'Ande com WASD e olhe com o mouse. Clique na tela para prender o mouse.',
      };
    case 'ir-ao-portao':
      if (!ctx.mode3d) {
        return {
          title: 'Entre no Portão',
          text: 'Clique em Portão da dungeon e depois em Iniciar run.',
        };
      }
      return state.gateOpened
        ? {
            title: 'Escolha a masmorra',
            text: `${ctx.touch ? 'Toque' : 'Clique'} em Iniciar run para atravessar o portão.`,
          }
        : {
            title: 'Vá até o Portão',
            text: ctx.touch
              ? 'Siga a avenida até o Portão da dungeon e toque em Interagir.'
              : 'Siga a avenida até o Portão da dungeon e aperte E.',
          };
    case 'mapa':
      return {
        title: 'Escolha um caminho',
        text: `${ctx.touch ? 'Toque' : 'Clique'} num nó brilhante. O chefe espera lá no topo.`,
      };
    case 'combate':
      return { title: 'Vença o combate', text: 'Jogue cartas gastando energia e termine o turno.' };
    case 'mochila':
      if (ctx.phase === 'reward') {
        return { title: 'Escolha uma carta', text: 'Adicione uma carta ao baralho ou pule. Depois siga pelo mapa.' };
      }
      if (ctx.phase !== 'loot') {
        return {
          title: 'Siga até o fim',
          text: 'Escolha os próximos nós do mapa. Ao sair da masmorra vivo, você decide o destino dos itens.',
        };
      }
      return {
        title: 'Vender ou equipar',
        text: 'Cada item vira ouro na loja ou carta no seu baralho. Decida e confirme.',
      };
    case 'loja':
      return ctx.mode3d
        ? {
            title: 'Abra a loja',
            text: ctx.touch
              ? 'Ponha itens nas prateleiras e atenda os clientes no balcão.'
              : 'Ponha itens nas prateleiras (E) e atenda os clientes no balcão.',
          }
        : { title: 'Abra a loja', text: 'Exponha itens nas prateleiras e atenda os clientes.' };
    case 'melhorias':
      return {
        title: 'Gaste seu ouro',
        text: 'Ferreiro, Torre do mago e Melhorias deixam você mais forte.',
      };
  }
}

export const HINT_COPY: Record<TutorialHintId, string> = {
  'no-do-mapa': 'Escolha um nó brilhante para avançar. Cada ícone é um tipo de sala; veja a legenda.',
  energia: 'Cada carta gasta energia. A lanterna mostra quanto você ainda tem neste turno.',
  intencao: 'Isto é o que o inimigo vai fazer no próximo turno. Passe o mouse para ver os detalhes.',
  'fim-do-turno': 'Sem energia ou sem boas cartas? Termine o turno aqui (tecla E).',
  'vender-equipar': 'Vender manda o item para a loja. Equipar o transforma em carta do baralho.',
  prateleira: 'Itens do estoque vão para as prateleiras. Escolha um e ponha à venda.',
};

/** Seletor CSS do elemento para onde cada dica aponta. */
export const HINT_ANCHORS: Record<TutorialHintId, string> = {
  'no-do-mapa': ".map-node[data-state='available']",
  energia: '.energy-badge',
  intencao: '.enemy-intent',
  'fim-do-turno': '.end-turn-btn',
  'vender-equipar': "[data-role='loot-actions']",
  prateleira: "[data-action='place-item']",
};

/** De que lado do alvo o balão aparece (padrão: acima ou abaixo, onde couber). */
export const HINT_PLACEMENT: Partial<Record<TutorialHintId, 'left' | 'right' | 'above' | 'below'>> = {
  'no-do-mapa': 'left',
  energia: 'above',
  intencao: 'left',
};
