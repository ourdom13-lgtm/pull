import { useLayoutEffect } from 'react';

// Makes the parts of the page rise into place when they are scrolled to.
// Elements marked with data-reveal are watched, and so are the standard parts of this page.
// A number in data-reveal sets the order of the element among its neighbours; without one, neighbours come in one after another.
// Nothing is hidden until this has run, so the page still shows everything if the script fails.
const SELECTOR = '[data-reveal], .back, .tool-head > *, .pull-card, .pull-rule, .trust-row > *, .pull-section > h2, .step-card, .privacy-strip, .platform-item, .platform-note';
const STAGGER_MS = 70;
const MAX_STEPS = 7;

export function useReveal() {
  // A layout effect runs before the browser paints, so the parts are hidden from the very first frame.
  useLayoutEffect(() => {
    const root = document.querySelector('.main');
    if (!root) return undefined;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still || !('IntersectionObserver' in window)) return undefined;

    document.documentElement.classList.add('js-reveal');
    const watched = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

    const watch = (el) => {
      if (watched.has(el)) return;
      watched.add(el);
      const own = el.getAttribute('data-reveal');
      const siblings = [...el.parentElement.children].filter((child) => child.matches(SELECTOR));
      const step = own ? Number(own) : siblings.indexOf(el);
      el.style.setProperty('--delay', `${Math.min(Math.max(step, 0) || 0, MAX_STEPS) * STAGGER_MS}ms`);
      io.observe(el);
    };
    root.querySelectorAll(SELECTOR).forEach(watch);

    return () => {
      io.disconnect();
      watched.forEach((el) => {
        el.classList.remove('is-in');
        el.style.removeProperty('--delay');
      });
      document.documentElement.classList.remove('js-reveal');
    };
  }, []);
}
