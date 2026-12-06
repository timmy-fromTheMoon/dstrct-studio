import { cue } from './storyline.js';

export function mountIntroMotion({ reducedMotion } = {}) {
  const statement = document.querySelector('.intro-statement');
  const contact = document.querySelector('.contact');
  if (reducedMotion || !statement || !contact) return () => {};
  const words = [...statement.querySelectorAll('h2 span')];
  const artwork = [...statement.querySelectorAll('.statement-crop')];
  const controller = new AbortController();
  const { signal } = controller;
  let frame = 0;

  function paint() {
    frame = 0;
    const bounds = statement.getBoundingClientRect();
    if (bounds.bottom > -30 && bounds.top < innerHeight + 30) {
      const position = cue(innerHeight - bounds.top, 0, innerHeight + bounds.height);
      words.forEach((word, index) => {
        const enter = cue(position, .11 + .075 * index, .4 + .06 * index);
        word.style.setProperty('--statement-opacity', enter.toFixed(3));
        word.style.setProperty('--statement-dy', `${70 * (1 - enter)}px`);
        word.style.setProperty('--statement-turn', `${5 * (1 - enter)}deg`);
      });
      const body = cue(position, .32, .62);
      statement.style.setProperty('--statement-copy-y', `${42 * (1 - body)}px`);
      statement.style.setProperty('--statement-copy-opacity', body.toFixed(3));
      artwork.forEach((art, index) => {
        const enter = cue(position, .07 + index * .07, .49 + index * .07);
        art.style.setProperty('--statement-image-opacity', (.78 * enter).toFixed(3));
      });
    }

    const contactBox = contact.getBoundingClientRect();
    if (contactBox.bottom > 0 && contactBox.top < innerHeight) {
      const enter = cue(innerHeight - contactBox.top, 0, innerHeight);
      contact.style.setProperty('--contact-rise', `${-44 * Math.sin(enter * Math.PI)}px`);
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('resize', schedule, { passive: true, signal });
  schedule();

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    for (const element of [statement, ...words, ...artwork, contact]) element.removeAttribute('style');
  };
}
