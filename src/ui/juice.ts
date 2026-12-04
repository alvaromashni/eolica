/** Presentation only: effects live outside redraws and never intercept input. */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined') {
    const override = document.documentElement?.dataset?.reducedMotion;
    if (override === 'true') return true;
    if (override === 'false') return false;
  }
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export type JuiceColor = 'hp' | 'block' | 'poison' | 'burn' | 'weak' | 'strength' | 'gold' | 'atk' | 'def' | 'skl' | 'steel';
type Point = { x: number; y: number };
const MAX_EFFECTS = 64;

export function centerOf(element: Element): Point {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function createJuice() {
  const cleanups = new Set<() => void>();
  const active = new Map<Element, () => void>();
  let layer: HTMLElement | null = null;
  let destroyed = false;

  function animate(node: Element, frames: Keyframe[], duration: number, remove = false, done?: () => void): void {
    if (destroyed) { if (remove) node.remove(); return; }
    if (typeof node.animate !== 'function') { if (remove) node.remove(); done?.(); return; }
    active.get(node)?.();
    if (cleanups.size >= MAX_EFFECTS) cleanups.values().next().value?.();
    const animation = node.animate(frames, { duration, easing: 'ease-out', fill: 'none' });
    let finished = false;
    const cleanup = (complete = false): void => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      animation.onfinish = null;
      animation.oncancel = null;
      animation.cancel();
      if (remove) node.remove();
      active.delete(node);
      cleanups.delete(cleanup);
      if (complete && !destroyed) done?.();
    };
    const timer = window.setTimeout(() => cleanup(true), duration + 80);
    cleanups.add(cleanup);
    active.set(node, cleanup);
    animation.onfinish = () => cleanup(true);
    animation.oncancel = () => cleanup();
  }

  function effect(className: string, point: Point, color: JuiceColor): HTMLElement {
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'juice-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
    }
    const node = document.createElement('span');
    node.className = `juice-effect ${className}`;
    node.style.left = `${point.x}px`;
    node.style.top = `${point.y}px`;
    node.style.setProperty('--juice-color', `var(--${color})`);
    layer.append(node);
    return node;
  }

  function spawnFloatingNumber(anchor: Element, text: string, color: JuiceColor, offset = 0): void {
    if (destroyed || typeof anchor.getBoundingClientRect !== 'function') return;
    const point = centerOf(anchor);
    point.y -= offset * 27;
    const node = effect('juice-number', point, color);
    node.textContent = text;
    const reduced = prefersReducedMotion();
    animate(node, reduced
      ? [{ opacity: 0.8 }, { opacity: 0 }]
      : [{ opacity: 1, transform: 'translate(-50%, -50%) scale(.9)' },
        { opacity: 1, offset: .25, transform: 'translate(-50%, -75%) scale(1.1)' },
        { opacity: 0, transform: 'translate(-50%, -160%) scale(1)' }], reduced ? 160 : 800, true);
  }

  function spawnCoinBurst(from: Element, to: Element): void {
    if (destroyed || typeof from.getBoundingClientRect !== 'function') return;
    if (prefersReducedMotion()) {
      animate(to, [{ opacity: .5 }, { opacity: 1 }], 160);
      return;
    }
    const start = centerOf(from);
    const end = centerOf(to);
    for (let i = 0; i < 6; i++) {
      const node = effect('juice-coin', start, 'gold');
      const spread = (i - 2.5) * 15;
      animate(node, [
        { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0 },
        { transform: `translate(${spread}px, ${-40 - i % 3 * 12}px) scale(1)`, opacity: 1, offset: .25 },
        { transform: `translate(${end.x - start.x}px, ${end.y - start.y}px) scale(.4)`, opacity: 0 },
      ], 600, true);
    }
  }

  function shakeElement(node: Element, distance = 6, duration = 300): void {
    animate(node, prefersReducedMotion()
      ? [{ opacity: .75 }, { opacity: 1 }]
      : [{ translate: '0px' }, { translate: `${-distance}px`, offset: .2 },
        { translate: `${distance}px`, offset: .4 }, { translate: `${-distance / 2}px`, offset: .65 },
        { translate: '0px' }], prefersReducedMotion() ? 120 : duration);
  }

  function flashVignette(): void {
    if (destroyed || prefersReducedMotion()) return;
    const node = effect('juice-vignette', { x: 0, y: 0 }, 'hp');
    animate(node, [{ opacity: 0 }, { opacity: .2, offset: .25 }, { opacity: 0 }], 250, true);
  }

  function flash(node: Element): void {
    animate(node, prefersReducedMotion()
      ? [{ opacity: .7 }, { opacity: 1 }]
      : [{ filter: 'brightness(1)' }, { filter: 'brightness(0) invert(1)', offset: .2 }, { filter: 'brightness(1)' }], prefersReducedMotion() ? 120 : 300);
  }

  function sparks(anchor: Element, color: JuiceColor): void {
    if (prefersReducedMotion() || destroyed) return;
    for (let i = 0; i < 6; i++) {
      const node = effect('juice-spark', centerOf(anchor), color);
      const angle = i * Math.PI / 3;
      animate(node, [{ opacity: 1, transform: 'scale(1)' }, {
        opacity: 0, transform: `translate(${Math.cos(angle) * 32}px, ${Math.sin(angle) * 32}px) scale(.2)`,
      }], 250, true);
    }
  }

  function flyCard(source: HTMLElement, from: Point, target: Element, color: JuiceColor): void {
    if (destroyed) return;
    if (prefersReducedMotion()) { flash(target); return; }
    const end = centerOf(target);
    const node = effect('juice-card-flight', from, color);
    source.removeAttribute('style');
    source.removeAttribute('id');
    source.removeAttribute('data-uid');
    source.classList.remove('hand-card');
    source.tabIndex = -1;
    source.setAttribute('aria-hidden', 'true');
    node.append(source);
    animate(node, [{ transform: 'translate(-50%, -50%) scale(.65)', opacity: .9 }, {
      transform: `translate(calc(-50% + ${end.x - from.x}px), calc(-50% + ${end.y - from.y}px)) scale(.12) rotate(-12deg)`, opacity: 0,
    }], 250, true, () => { if (!destroyed && target.isConnected) sparks(target, color); });
  }

  function pop(node: Element): void {
    animate(node, prefersReducedMotion() ? [{ opacity: .5 }, { opacity: 1 }]
      : [{ scale: '.88', opacity: 0 }, { scale: '1.04', opacity: 1, offset: .6 }, { scale: '1' }], prefersReducedMotion() ? 120 : 800);
  }

  function defeated(node: Element): void {
    animate(node, prefersReducedMotion() ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ opacity: 1, translate: '0px 0px' }, { opacity: 0, translate: '0px 18px' }], prefersReducedMotion() ? 140 : 300);
  }

  return {
    spawnFloatingNumber, spawnCoinBurst, shakeElement, flashVignette, flash, flyCard, pop, defeated,
    fadeIn(node: Element) { animate(node, [{ opacity: .25 }, { opacity: 1 }], prefersReducedMotion() ? 120 : 300); },
    transition(done: () => void, duration = 300) {
      if (destroyed) return;
      // Keep non-animating environments synchronous (SSR and controller tests).
      if (typeof document.body?.animate !== 'function') { done(); return; }
      const node = effect('juice-transition', { x: 0, y: 0 }, 'steel');
      animate(node, [{ opacity: 0 }, { opacity: 1 }], prefersReducedMotion() ? 120 : duration, true, done);
    },
    destroy() {
      destroyed = true;
      for (const cleanup of [...cleanups]) cleanup();
      layer?.remove();
      layer = null;
    },
  };
}
