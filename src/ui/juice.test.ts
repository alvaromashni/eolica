import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createJuice, prefersReducedMotion } from './juice';

class Node {
  children: Node[] = [];
  parent: Node | null = null;
  className = '';
  textContent = '';
  style = { left: '', top: '', setProperty: vi.fn() };
  setAttribute = vi.fn();
  animation = { cancel: vi.fn(), onfinish: null as (() => void) | null, oncancel: null as (() => void) | null };
  animate = vi.fn((_frames: Keyframe[], _options: unknown) => this.animation);
  append(node: Node) { node.parent = this; this.children.push(node); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this); }
  getBoundingClientRect() { return { left: 100, top: 100, width: 80, height: 80 }; }
}

describe('juice lifecycle and motion preferences', () => {
  let body: Node;
  beforeEach(() => {
    vi.useFakeTimers();
    body = new Node();
    vi.stubGlobal('document', { body, createElement: () => new Node() });
    vi.stubGlobal('window', { setTimeout, clearTimeout, matchMedia: () => ({ matches: false }) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('bounds rapid bursts and removes temporary nodes when animation events are missing', () => {
    const juice = createJuice();
    for (let i = 0; i < 20; i++) juice.spawnCoinBurst(body as unknown as Element, body as unknown as Element);
    expect(body.children[0]!.children.length).toBeLessThanOrEqual(64);
    vi.advanceTimersByTime(900);
    expect(body.children[0]!.children).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
    juice.destroy();
    expect(body.children).toHaveLength(0);
  });

  it('cleans on finish immediately and cancels the fallback timer', () => {
    const juice = createJuice();
    juice.spawnFloatingNumber(body as unknown as Element, '−6', 'hp');
    const number = body.children[0]!.children[0]!;
    number.animation.onfinish?.();
    expect(body.children[0]!.children).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
    juice.destroy();
  });

  it('does not navigate after a screen is destroyed mid-transition', () => {
    const juice = createJuice();
    const navigate = vi.fn();
    juice.transition(navigate, 900);
    juice.destroy();
    vi.runAllTimers();
    expect(navigate).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(body.children).toHaveLength(0);
  });

  it('navigates exactly once if both finish and fallback could fire', () => {
    const juice = createJuice();
    const navigate = vi.fn();
    juice.transition(navigate);
    body.children[0]!.children[0]!.animation.onfinish?.();
    vi.runAllTimers();
    expect(navigate).toHaveBeenCalledTimes(1);
    juice.destroy();
  });

  it('replaces repeated shakes rather than stacking animations on an actor', () => {
    const juice = createJuice();
    for (let i = 0; i < 10; i++) juice.shakeElement(body as unknown as Element);
    expect(vi.getTimerCount()).toBe(1);
    expect(body.animation.cancel).toHaveBeenCalledTimes(9);
    juice.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('uses opacity only for reduced motion, without coins, flashes or shaking', () => {
    vi.stubGlobal('window', { setTimeout, clearTimeout, matchMedia: () => ({ matches: true }) });
    const juice = createJuice();
    expect(prefersReducedMotion()).toBe(true);
    juice.spawnCoinBurst(body as unknown as Element, body as unknown as Element);
    juice.flashVignette();
    juice.shakeElement(body as unknown as Element);
    juice.flash(body as unknown as Element);
    expect(body.children).toHaveLength(0);
    for (const [frames] of body.animate.mock.calls) {
      expect(frames.every((frame) => Object.keys(frame).every((key) => key === 'opacity'))).toBe(true);
    }
    juice.destroy();
  });
});
