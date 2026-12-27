export function mountBrandFilm({ reducedMotion } = {}) {
  const root = document.documentElement;
  const film = document.querySelector('.brand-film');
  const replay = document.querySelector('[data-replay]');
  const field = film.querySelector('.brand-field');
  const controller = new AbortController();
  const signal = controller.signal;
  let timer;
  function finish() {
    clearTimeout(timer);
    delete root.dataset.intro;
    film.classList.remove('is-playing');
  }
  function start() {
    if (signal.aborted || reducedMotion || window.scrollY > 10) return finish();
    root.dataset.intro = 'playing';
    film.classList.add('is-playing');
    timer = setTimeout(finish, 2300);
  }
  replay.hidden = reducedMotion;
  replay.addEventListener('click', () => {
    if (root.dataset.intro) return;
    window.scrollTo({top:0, behavior:'instant'});
    start();
  }, {signal});
  field.addEventListener('animationend', e => {
    if (e.animationName === 'brand-field-sweep') finish();
  }, {signal});
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'Tab') finish();
  }, {signal});
  window.addEventListener('scroll', () => {
    if (root.dataset.intro && window.scrollY > 10) finish();
  }, {signal, passive:true});
  if (reducedMotion) finish();
  else if (root.dataset.intro === 'pending') {
    const ready = [...film.querySelectorAll('img')].map(image => image.decode());
    ready.push(document.fonts.load("400 16px 'IBM Plex Mono'"));
    Promise.allSettled(ready).then(() => {
      if (root.dataset.intro === 'pending' && !signal.aborted) start();
    });
  }
  return () => {controller.abort(); finish();};
}
