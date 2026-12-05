import { describe, expect, it } from 'vitest';
import {
  MOVE_GOAL_METERS,
  TUTORIAL_STEP_IDS,
  advanceTutorial,
  createCompletedTutorialState,
  createTutorialState,
  currentTutorialHint,
  currentTutorialStep,
  isTutorialActive,
  parseTutorialState,
} from './tutorial';
import type { TutorialEvent, TutorialState } from './tutorial';

function run(state: TutorialState, ...events: TutorialEvent[]): TutorialState {
  return events.reduce(advanceTutorial, state);
}

describe('tutorial', () => {
  it('começa em controles e segue a ordem dos passos', () => {
    let state = createTutorialState();
    expect(currentTutorialStep(state)?.id).toBe('controles');
    state = run(state, { type: 'moved', distance: MOVE_GOAL_METERS });
    expect(state.step).toBe('ir-ao-portao');
    state = run(state, { type: 'entered-gate' });
    expect(state.step).toBe('ir-ao-portao');
    expect(state.gateOpened).toBe(true);
    state = run(state, { type: 'run-started' });
    expect(state.step).toBe('mapa');
    state = run(state, { type: 'node-chosen' });
    expect(state.step).toBe('combate');
    state = run(state, { type: 'combat-won' });
    expect(state.step).toBe('mochila');
    state = run(state, { type: 'item-decided' });
    expect(state.step).toBe('loja');
    state = run(state, { type: 'shop-phase-ended' });
    expect(state.step).toBe('melhorias');
    state = run(state, { type: 'building-opened', building: 'blacksmith' });
    expect(state.status).toBe('completed');
    expect(state.step).toBeNull();
    expect(state.completed).toEqual([...TUTORIAL_STEP_IDS]);
    expect(isTutorialActive(state)).toBe(false);
  });

  it('acumula a distância andada antes de concluir controles', () => {
    let state = createTutorialState();
    state = run(state, { type: 'moved', distance: 0.8 }, { type: 'moved', distance: 0.8 });
    expect(state.step).toBe('controles');
    state = run(state, { type: 'moved', distance: 0.8 });
    expect(state.step).toBe('ir-ao-portao');
  });

  it('ignora eventos de outros passos', () => {
    const state = run(createTutorialState(), { type: 'combat-won' }, { type: 'node-chosen' });
    expect(state.step).toBe('controles');
    expect(state.stamp).toBeNull();
  });

  it('quem inicia a run sem andar fecha controles e ir-ao-portao', () => {
    const state = run(createTutorialState(), { type: 'run-started' });
    expect(state.step).toBe('mapa');
    expect(state.completed).toEqual(['controles', 'ir-ao-portao']);
  });

  it('melhorias fecha ao abrir um prédio, mas não pelo portão; fecha na volta ao portão', () => {
    const atUpgrades: TutorialState = { ...createTutorialState(), step: 'melhorias' };
    expect(run(atUpgrades, { type: 'building-opened', building: 'gate' }).step).toBe('melhorias');
    expect(run(atUpgrades, { type: 'building-opened', building: 'mage_tower' }).status).toBe('completed');
    expect(run(atUpgrades, { type: 'entered-gate' }).status).toBe('completed');
  });

  it('dicas ancoradas saem uma de cada vez e só no passo de combate há três', () => {
    let state: TutorialState = { ...createTutorialState(), step: 'combate' };
    expect(currentTutorialHint(state)).toBe('energia');
    state = run(state, { type: 'hint-dismissed' });
    expect(currentTutorialHint(state)).toBe('intencao');
    state = run(state, { type: 'hint-dismissed' });
    expect(currentTutorialHint(state)).toBe('fim-do-turno');
    state = run(state, { type: 'hint-dismissed' });
    expect(currentTutorialHint(state)).toBeNull();
    state = run(state, { type: 'hint-dismissed' });
    expect(state.hintIndex).toBe(3);
    expect(state.step).toBe('combate');
  });

  it('trocar de passo zera as dicas e renova o carimbo', () => {
    let state: TutorialState = { ...createTutorialState(), step: 'combate' };
    state = run(state, { type: 'hint-dismissed' }, { type: 'combat-won' });
    expect(state.hintIndex).toBe(0);
    expect(state.stamp).toEqual({ step: 'combate', seq: 1 });
    state = run(state, { type: 'item-decided' });
    expect(state.stamp).toEqual({ step: 'mochila', seq: 2 });
  });

  it('pular encerra o tutorial a qualquer momento e restart recomeça', () => {
    let state = run(createTutorialState(), { type: 'run-started' }, { type: 'skip' });
    expect(state.status).toBe('skipped');
    expect(state.step).toBeNull();
    expect(run(state, { type: 'node-chosen' })).toBe(state);
    state = run(state, { type: 'restart' });
    expect(state).toEqual(createTutorialState());
  });

  it('o estado concluído de quem já tem progresso não reage a nada', () => {
    const done = createCompletedTutorialState();
    expect(isTutorialActive(done)).toBe(false);
    expect(run(done, { type: 'moved', distance: 10 })).toBe(done);
  });

  it('parseTutorialState valida o formato guardado', () => {
    const state = run(createTutorialState(), { type: 'moved', distance: 5 });
    const parsed = parseTutorialState(JSON.parse(JSON.stringify(state)));
    expect(parsed?.step).toBe('ir-ao-portao');
    expect(parseTutorialState(null)).toBeNull();
    expect(parseTutorialState({ version: 2 })).toBeNull();
    expect(parseTutorialState({ ...state, step: 'inexistente' })).toBeNull();
    expect(parseTutorialState({ ...state, status: 'active', step: null })).toBeNull();
    expect(parseTutorialState({ ...state, completed: 'x' })).toBeNull();
  });
});
