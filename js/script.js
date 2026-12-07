import { initRevenue } from './revenue.js';
import { initPrediction } from './prediction.js';
import { initFlow } from './flow.js';
import { initDeficit } from './deficit.js';
import { initDebt } from './debt.js';
import { initHistory } from './history.js';
import { initBudgetSimulator } from './budget-simulator.js';
import { initExplorer } from './explorer.js';

initRevenue();
initPrediction();
initFlow();
initDeficit();
initDebt();
initHistory();
initBudgetSimulator();
initExplorer();

// Reveal editorial content as it enters view; content remains visible without JS.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !motionPreference.matches) {
  const targets = document.querySelectorAll('.opening-copy, .opening-note, .contents-inner, .chapter-heading, .story-step, .prediction-grid > *, .deficit-intro, .deficit-grid > *, .challenge-grid > *, .explore-grid > *, .method-grid > *, .wide-stage, .history-step, .history .figure-note');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  targets.forEach(target => {
    // Do not hide content already in or above the viewport on load or refresh.
    if (target.getBoundingClientRect().top >= window.innerHeight) {
      target.classList.add('reveal-on-scroll');
      observer.observe(target);
    }
  });
  motionPreference.addEventListener('change', event => {
    if (event.matches) {
      observer.disconnect();
      targets.forEach(target => target.classList.add('is-visible'));
    }
  });
}
