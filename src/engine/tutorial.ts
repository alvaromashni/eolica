// Onboarding do jogador novo: máquina de passos pura (sem DOM, sem storage).
// A apresentação vive em src/ui/tutorial/ e a persistência em src/ui/tutorial/storage.ts.

export const TUTORIAL_STEP_IDS = [
  'controles',
  'ir-ao-portao',
  'mapa',
  'combate',
  'mochila',
  'loja',
  'melhorias',
] as const;

export type TutorialStepId = (typeof TUTORIAL_STEP_IDS)[number];

export type TutorialHintId =
  | 'no-do-mapa'
  | 'energia'
  | 'intencao'
  | 'fim-do-turno'
  | 'vender-equipar'
  | 'prateleira';

export type TutorialEvent =
  | { type: 'moved'; distance: number }
  | { type: 'entered-gate' }
  | { type: 'run-started' }
  | { type: 'node-chosen' }
  | { type: 'combat-won' }
  | { type: 'item-decided' }
  | { type: 'shop-phase-ended' }
  | { type: 'building-opened'; building?: string }
  | { type: 'hint-dismissed' }
  | { type: 'skip' }
  | { type: 'restart' };

export type TutorialStatus = 'active' | 'completed' | 'skipped';

export interface TutorialState {
  version: 1;
  status: TutorialStatus;
  /** Passo atual; null quando o tutorial terminou ou foi pulado. */
  step: TutorialStepId | null;
  completed: TutorialStepId[];
  /** Metros andados no passo `controles`. */
  movedMeters: number;
  /** O jogador já abriu o menu do portão (muda o texto do passo `ir-ao-portao`). */
  gateOpened: boolean;
  /** Quantas dicas ancoradas do passo atual já foram dispensadas. */
  hintIndex: number;
  /** Último passo concluído, usado pela UI para a animação de carimbo. Muda a cada conclusão. */
  stamp: { step: TutorialStepId; seq: number } | null;
}

export interface TutorialStepDef {
  id: TutorialStepId;
  /** Evento que conclui o passo. */
  completesOn: TutorialEvent['type'];
  hints: readonly TutorialHintId[];
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  { id: 'controles', completesOn: 'moved', hints: [] },
  { id: 'ir-ao-portao', completesOn: 'run-started', hints: [] },
  { id: 'mapa', completesOn: 'node-chosen', hints: ['no-do-mapa'] },
  { id: 'combate', completesOn: 'combat-won', hints: ['energia', 'intencao', 'fim-do-turno'] },
  { id: 'mochila', completesOn: 'item-decided', hints: ['vender-equipar'] },
  { id: 'loja', completesOn: 'shop-phase-ended', hints: ['prateleira'] },
  { id: 'melhorias', completesOn: 'building-opened', hints: [] },
];

/** Distância mínima andada (m) para concluir `controles`. */
export const MOVE_GOAL_METERS = 2;

const STEP_BY_ID = new Map<TutorialStepId, TutorialStepDef>(TUTORIAL_STEPS.map((s) => [s.id, s]));

export function createTutorialState(): TutorialState {
  return {
    version: 1,
    status: 'active',
    step: TUTORIAL_STEP_IDS[0],
    completed: [],
    movedMeters: 0,
    gateOpened: false,
    hintIndex: 0,
    stamp: null,
  };
}

/** Estado de quem já tem progresso: tutorial concluído, sem carimbo. */
export function createCompletedTutorialState(): TutorialState {
  return {
    version: 1,
    status: 'completed',
    step: null,
    completed: [...TUTORIAL_STEP_IDS],
    movedMeters: 0,
    gateOpened: false,
    hintIndex: 0,
    stamp: null,
  };
}

export function isTutorialActive(state: TutorialState): boolean {
  return state.status === 'active' && state.step !== null;
}

export function currentTutorialStep(state: TutorialState): TutorialStepDef | null {
  if (!isTutorialActive(state) || state.step === null) return null;
  return STEP_BY_ID.get(state.step) ?? null;
}

/** Dica ancorada a mostrar agora (a próxima ainda não dispensada) ou null. */
export function currentTutorialHint(state: TutorialState): TutorialHintId | null {
  const step = currentTutorialStep(state);
  if (!step) return null;
  return step.hints[state.hintIndex] ?? null;
}

export function tutorialProgress(state: TutorialState): { done: number; total: number } {
  return { done: state.completed.length, total: TUTORIAL_STEP_IDS.length };
}

function finishStep(state: TutorialState, id: TutorialStepId): TutorialState {
  const completed = state.completed.includes(id) ? state.completed : [...state.completed, id];
  const index = TUTORIAL_STEP_IDS.indexOf(id);
  const next = TUTORIAL_STEP_IDS[index + 1] ?? null;
  return {
    ...state,
    completed,
    step: next,
    status: next === null ? 'completed' : 'active',
    movedMeters: 0,
    hintIndex: 0,
    stamp: { step: id, seq: (state.stamp?.seq ?? 0) + 1 },
  };
}

export function advanceTutorial(state: TutorialState, event: TutorialEvent): TutorialState {
  if (event.type === 'restart') return createTutorialState();
  if (!isTutorialActive(state) || state.step === null) return state;

  if (event.type === 'skip') {
    return { ...state, status: 'skipped', step: null, hintIndex: 0 };
  }
  if (event.type === 'hint-dismissed') {
    const step = currentTutorialStep(state);
    if (!step || state.hintIndex >= step.hints.length) return state;
    return { ...state, hintIndex: state.hintIndex + 1 };
  }

  const current = state.step;

  if (event.type === 'moved') {
    if (current !== 'controles' || !(event.distance > 0)) return state;
    const movedMeters = state.movedMeters + event.distance;
    if (movedMeters >= MOVE_GOAL_METERS) return finishStep({ ...state, movedMeters }, 'controles');
    return { ...state, movedMeters };
  }

  if (event.type === 'entered-gate') {
    if (current === 'ir-ao-portao') return state.gateOpened ? state : { ...state, gateOpened: true };
    // Na volta seguinte ao portão, o passo de melhorias também fecha.
    if (current === 'melhorias') return finishStep(state, 'melhorias');
    return state;
  }

  if (event.type === 'run-started') {
    // Quem corre para o portão sem esperar o primeiro passo fecha os dois.
    if (current === 'controles') return finishStep(finishStep(state, 'controles'), 'ir-ao-portao');
    if (current === 'ir-ao-portao') return finishStep(state, 'ir-ao-portao');
    return state;
  }

  if (event.type === 'building-opened') {
    if (current === 'melhorias' && event.building !== 'gate') return finishStep(state, 'melhorias');
    return state;
  }

  const def = STEP_BY_ID.get(current);
  if (def && def.completesOn === event.type) return finishStep(state, current);
  return state;
}

/** Valida e normaliza um estado lido do armazenamento. Devolve null se for inválido. */
export function parseTutorialState(raw: unknown): TutorialState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (value.version !== 1) return null;
  const status = value.status;
  if (status !== 'active' && status !== 'completed' && status !== 'skipped') return null;
  const ids = TUTORIAL_STEP_IDS as readonly string[];
  const step = value.step;
  if (step !== null && (typeof step !== 'string' || !ids.includes(step))) return null;
  if (status === 'active' && step === null) return null;
  if (!Array.isArray(value.completed)) return null;
  const completed = value.completed.filter(
    (id): id is TutorialStepId => typeof id === 'string' && ids.includes(id),
  );
  const num = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0);
  return {
    version: 1,
    status,
    step: status === 'active' ? (step as TutorialStepId) : null,
    completed,
    movedMeters: num(value.movedMeters),
    gateOpened: value.gateOpened === true,
    hintIndex: Math.floor(num(value.hintIndex)),
    stamp: null,
  };
}
