import { createDrawnOpening, cue } from './drawn-opening.js';

export function mountScrollGuide({ reducedMotion } = {}) {
  const root = document.documentElement;
  const canvas = document.querySelector('[data-guide-canvas]');
  const navigation = document.querySelector('.scroll-chapters');
  const film = document.querySelector('.brand-film');
  const dot = film?.querySelector('.brand-film-ink .district-period');
  const topbar = document.querySelector('.topbar');
  const headerLinks = topbar?.querySelector('.main-nav');
  const opener = document.querySelector('.opener');
  const playground = document.querySelector('#play');
  if (!canvas || !navigation || !dot || !headerLinks || !opener || !playground || reducedMotion) return () => {};
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const opening = createDrawnOpening(opener, context);
  if (!opening) return () => {};

  const chapters = [...navigation.querySelectorAll('a[href^="#"]')].map((link) => ({
    link,
    target: document.getElementById(link.hash.slice(1)),
  })).filter(({ target }) => target);
  const controller = new AbortController();
  const { signal } = controller;
  let geometry;
  let activeChapter;
  let frame = 0;
  let needsMeasure = true;
  root.classList.add('has-drawn-opening');
  canvas.hidden = false;
  navigation.hidden = false;

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const scroll = window.scrollY;
    geometry = {
      width,
      height,
      filmHeight: film.offsetHeight,
      filmEnd: film.getBoundingClientRect().bottom + scroll,
      endY: playground.getBoundingClientRect().top + scroll,
      chapterTops: chapters.map(({ target }) => target.getBoundingClientRect().top + scroll),
    };
    needsMeasure = false;
  }

  function setChapter(chapter) {
    if (chapter === activeChapter) return;
    chapters[activeChapter]?.link.removeAttribute('aria-current');
    chapters[chapter]?.link.setAttribute('aria-current', 'location');
    activeChapter = chapter;
  }

  function paintChapterLines(dock, { width, height }, scroll, opacity) {
    for (const side of [-1, 1]) {
      const start = side === -1 ? dock.left : dock.right;
      const y = dock.top + dock.height / 2;
      const lane = side === -1 ? Math.max(12, width * .017) : width - Math.max(12, width * .017);
      const tip = Math.min(height - 16, y + height * (.25 + .08 * Math.sin(scroll / 340 + side)));
      const bend = Math.min(42, (tip - y) * .27);
      if (bend <= 0) continue;

      context.beginPath();
      context.moveTo(start, y);
      context.bezierCurveTo(start, y + bend * .62, lane, y + bend, lane, y + bend * 2);
      context.quadraticCurveTo(lane, tip - 21, lane + side * 4, tip);
      const gradient = context.createLinearGradient(0, y, 0, tip);
      gradient.addColorStop(0, '#acebda');
      gradient.addColorStop(.42, '#a7b3ff');
      gradient.addColorStop(1, '#8a83de00');
      context.strokeStyle = gradient;
      context.globalAlpha = opacity * .74;
      context.lineWidth = 1.8;
      context.stroke();
      context.globalAlpha = 1;
    }
  }

  function paint() {
    frame = 0;
    if (needsMeasure) measure();
    const { width, height, filmEnd, endY, chapterTops } = geometry;
    const scroll = window.scrollY;
    context.clearRect(0, 0, width, height);
    if (!width || !height) return;

    const scene = opening.read(topbar.offsetHeight);
    const finish = cue(endY - scroll, height * .15, height * .53);
    const usingHeader = headerLinks.matches('.is-open, :focus-within');
    const guideHasFocus = navigation.contains(document.activeElement);
    const showNavigation = !usingHeader && (guideHasFocus || (scene.progress >= .94 && finish > .08));
    navigation.toggleAttribute('data-guide-visible', showNavigation);
    navigation.style.opacity = guideHasFocus ? '1' : finish;
    setChapter(chapterTops.findLastIndex((top) => top <= scroll + height * .36));

    const dock = navigation.getBoundingClientRect();
    const socket = usingHeader ? null : [dock.right, dock.top + dock.height / 2];
    if (scene.frame.bottom > 0) {
      opening.paint({ ...geometry, scene, scroll, dot: dot.getBoundingClientRect(), socket });
    } else {
      opening.hideControls();
    }
    if (showNavigation) paintChapterLines(dock, geometry, scroll, finish * cue(scene.progress + scene.exit, .94, 1.12));
    if (scroll > 8 && scroll < filmEnd && film.classList.contains('is-playing')) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function resize() {
    needsMeasure = true;
    schedule();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(document.body);
  observer.observe(film);
  observer.observe(topbar);
  window.addEventListener('resize', resize, { signal });
  window.addEventListener('scroll', schedule, { passive: true, signal });
  for (const event of ['focusin', 'focusout', 'pointerover', 'pointerout']) {
    opener.addEventListener(event, schedule, { signal });
  }
  for (const element of [navigation, topbar]) {
    element.addEventListener('focusin', schedule, { signal });
    element.addEventListener('focusout', schedule, { signal });
  }
  topbar.addEventListener('click', schedule, { signal });
  paint();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    root.classList.remove('has-drawn-opening');
    opening.cleanup();
    canvas.hidden = true;
    navigation.hidden = true;
    navigation.removeAttribute('data-guide-visible');
    navigation.style.removeProperty('opacity');
    setChapter(-1);
  };
}
