// Utilitários para montar SVG a partir de strings da biblioteca de arte.
// As strings são nossas (sem entrada do jogador), então innerHTML é seguro aqui.

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Cria um <svg> com viewBox e conteúdo interno. */
export function svgEl(viewBox: string, inner: string, className = ''): SVGSVGElement {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  if (className) {
    el.setAttribute('class', className);
  }
  el.innerHTML = inner;
  return el;
}

/** Cria um <svg> que usa um <symbol> do sprite de ícones. */
export function useEl(symbolId: string, className = 'ic'): SVGSVGElement {
  return svgEl('0 0 32 32', `<use href="#${symbolId}"/>`, className);
}
