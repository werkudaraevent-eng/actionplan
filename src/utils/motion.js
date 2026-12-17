// Scrolling from script ignores the CSS Reduce Motion rule in index.css, so each
// smooth scroll asks here first. With Reduce Motion on, the page jumps instead.
export function scrollBehavior() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'smooth';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
