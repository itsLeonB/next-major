// Callers keep their own motion, viewport, entry and empty-list rules.
export function animateListMove(
  element: HTMLElement,
  before: { x: number; y: number },
  after: { x: number; y: number },
) {
  const x = before.x - after.x,
    y = before.y - after.y;
  if (Math.abs(x) + Math.abs(y) <= 3 || Math.abs(y) >= innerHeight || !element.animate) return null;
  return element.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], {
    duration: 220,
    easing: 'cubic-bezier(.2,.75,.25,1)',
  });
}
