export function mountStudioMenu() {
  const menu = document.querySelector('.studio-menu');
  const toggle = menu?.querySelector('.studio-menu-toggle');
  const list = menu?.querySelector('.studio-menu-links');
  if (!toggle || !list) return () => {};

  const chapters = [...list.querySelectorAll('a[href^="#"]')].map((link) => ({
    link,
    section: document.getElementById(link.hash.slice(1)),
  })).filter(({ section }) => section);
  const compact = matchMedia('(max-width: 780px)');
  const controller = new AbortController();
  const { signal } = controller;
  let active;
  let frame = 0;

  function isOpen() {
    return toggle.getAttribute('aria-expanded') === 'true';
  }

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    list.hidden = compact.matches && !open;
  }

  function syncLayout() {
    const focused = document.activeElement;
    menu.toggleAttribute('data-menu-compact', compact.matches);
    toggle.hidden = !compact.matches;
    setOpen(false);
    if (compact.matches && list.contains(focused)) toggle.focus({ preventScroll: true });
    if (!compact.matches && focused === toggle) (active?.link ?? chapters[0]?.link)?.focus({ preventScroll: true });
  }

  function updateActive() {
    frame = 0;
    const readingLine = Math.min(window.innerHeight * .35, 185);
    for (const chapter of chapters) chapter.section=document.getElementById(chapter.link.hash.slice(1));
    const next = chapters.findLast(({ section,link }) =>
      (compact.matches || !link.closest('.phone-link')) && section.getBoundingClientRect().top <= readingLine);
    if (next === active) return;
    active?.link.removeAttribute('aria-current');
    next?.link.setAttribute('aria-current', 'location');
    active = next;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(updateActive);
  }

  toggle.addEventListener('click', () => setOpen(!isOpen()), { signal });
  for (const { link } of chapters) {
    link.addEventListener('click', (event) => {
      if (!compact.matches || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      setOpen(false);
      toggle.focus({ preventScroll: true });
    }, { signal });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    event.preventDefault();
    setOpen(false);
    toggle.focus({ preventScroll: true });
  }, { signal });
  document.addEventListener('pointerdown', (event) => {
    if (isOpen() && !menu.contains(event.target)) setOpen(false);
  }, { signal, passive: true });
  menu.addEventListener('focusout', (event) => {
    if (isOpen() && event.relatedTarget && !menu.contains(event.relatedTarget)) setOpen(false);
  }, { signal });

  compact.addEventListener('change', syncLayout, { signal });
  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('resize', schedule, { signal });
  window.addEventListener('pageshow', schedule, { signal });
  const observer = new ResizeObserver(schedule);
  observer.observe(document.body);
  syncLayout();
  updateActive();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    active?.link.removeAttribute('aria-current');
    menu.removeAttribute('data-menu-compact');
    toggle.hidden = true;
    setOpen(false);
    list.hidden = false;
  };
}
