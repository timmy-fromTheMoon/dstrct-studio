export function mountBrandFilm({ reducedMotion } = {}) {
  const film = document.querySelector('.brand-film');
  if (!film || reducedMotion || window.scrollY > 24 || location.hash) return () => {};

  const images = Array.from(film.querySelectorAll('.brand-film-mark img'));
  const [mark] = images;
  const field = film.querySelector('.brand-field');
  const next = document.querySelector('.next-up-link');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let stopped = false;
  let timer;

  function finish() {
    stopped = true;
    clearTimeout(timer);
    film.classList.remove('is-playing');
    field.removeEventListener('animationend', complete);
    next?.removeEventListener('click', finish);
    window.removeEventListener('keydown', onKey);
  }

  function complete(event) {
    if (event.target === field && event.animationName === 'brand-field-sweep') finish();
  }

  function onKey(event) {
    if (event.key === 'Escape') finish();
  }

  function start() {
    if (stopped || preference.matches || window.scrollY > 24 || location.hash || !mark.naturalWidth) return;
    film.classList.add('is-playing');
    field.addEventListener('animationend', complete);
    next?.addEventListener('click', finish);
    window.addEventListener('keydown', onKey);
    timer = setTimeout(finish, 2300);
  }

  if (images.every((image) => image.complete && image.naturalWidth)) start();
  else Promise.allSettled(images.map((image) => image.decode())).then(start);

  return finish;
}
