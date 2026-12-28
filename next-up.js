const chapters = [
  ['approach', 'Restaurant websites'],
  ['method', 'Online shops'],
  ['sound', 'Feel the bass'],
  ['process', 'How we work'],
  ['work', 'Website concepts'],
  ['reel', 'Studio reel'],
  ['studio', 'The studio'],
  ['contact', 'Start a project'],
];

export function mountNextUp() {
  const bar = document.querySelector('.next-up');
  const link = bar?.querySelector('.next-up-link');
  const destination = bar?.querySelector('[data-next-up-destination]');
  const arrow = bar?.querySelector('[data-next-up-arrow]');
  const progress = bar?.querySelector('.next-up-progress');
  const page = document.scrollingElement;
  if (!link || !destination || !arrow || !progress || !page) return () => {};

  const stops = chapters.map(([id, label]) => ({
    id,
    label,
    section: document.getElementById(id),
    position: 0,
  })).filter((stop) => stop.section);
  const start = { id: 'top', label: 'Back to top' };
  const controller = new AbortController();
  const { signal } = controller;
  let frame = 0;
  let measure = true;
  let active;
  let lastPercent = -1;

  function update() {
    frame = 0;
    const scroll = Math.max(0, window.scrollY);
    if (measure) {
      for (const stop of stops) stop.section=document.getElementById(stop.id);
      for (const stop of stops) stop.position = stop.section.getClientRects().length ? stop.section.getBoundingClientRect().top + scroll : -1;
      measure = false;
    }

    const viewport = page.clientHeight;
    const distance = Math.max(1, page.scrollHeight - viewport);
    const fraction = Math.min(1, scroll / distance);
    const percent = Math.round(fraction * 100);
    bar.style.setProperty('--next-up-progress', fraction.toFixed(4));
    if (percent !== lastPercent) {
      progress.setAttribute('aria-valuenow', String(percent));
      lastPercent = percent;
    }

    const readingEdge = scroll + Math.min(104, viewport * .16);
    const upcoming = fraction < .999 ? stops.find((stop) => stop.position > readingEdge) : undefined;
    const next = upcoming ?? start;
    if (next === active) return;
    active = next;
    link.setAttribute('href', `#${next.id}`);
    destination.textContent = next.label;
    arrow.textContent = upcoming ? '↓' : '↑';
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function resize() {
    measure = true;
    schedule();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(document.body);
  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('resize', resize, { signal });
  window.addEventListener('pageshow', resize, { signal });
  update();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
