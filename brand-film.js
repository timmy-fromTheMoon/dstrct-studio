export function mountBrandFilm({ reducedMotion } = {}) {
  const film = document.querySelector('.brand-film');
  if (!film || reducedMotion || window.scrollY > 24 || location.hash) return () => {};

  const mark = film.querySelector('img');
  const skip = film.querySelector('button');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let stopped = false;
  let timer;

  function finish() {
    stopped = true;
    if (!running) return;
    running = false;
    clearTimeout(timer);
    const restoreFocus = film.contains(document.activeElement);
    film.hidden = true;
    film.classList.remove('is-playing');
    film.removeEventListener('animationend', complete);
    skip.removeEventListener('click', finish);
    window.removeEventListener('scroll', checkPosition);
    window.removeEventListener('keydown', onKey);
    if (restoreFocus) document.querySelector('#hero-title').focus({ preventScroll: true });
  }

  function complete(event) {
    if (event.target === film && event.animationName === 'brand-film-close') finish();
  }

  function checkPosition() {
    if (window.scrollY > 24) finish();
  }

  function onKey(event) {
    if (event.key === 'Escape' || event.key === 'Tab' && !film.contains(document.activeElement)) finish();
  }

  function start() {
    if (stopped || preference.matches || window.scrollY > 24 || location.hash || !mark.naturalWidth) return;
    running = true;
    film.hidden = false;
    film.classList.add('is-playing');
    film.addEventListener('animationend', complete);
    skip.addEventListener('click', finish);
    window.addEventListener('scroll', checkPosition, { passive: true });
    window.addEventListener('keydown', onKey);
    timer = setTimeout(finish, 3800);
  }

  if (mark.complete && mark.naturalWidth) start();
  else mark.decode().then(start, () => {});

  return finish;
}
