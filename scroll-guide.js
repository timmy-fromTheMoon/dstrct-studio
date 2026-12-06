import { createStoryline } from './storyline.js';
import { createPageThread } from './page-thread.js?v=storyboard';
import { paintThread, threadIntersection } from './thread-path.js';

export function mountScrollGuide({ reducedMotion } = {}) {
  const root = document.documentElement;
  const canvas = document.querySelector('[data-guide-canvas]');
  const film = document.querySelector('.brand-film');
  const dot = film?.querySelector('.brand-film-ink .district-period');
  if (!canvas || !dot || reducedMotion) return () => {};
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const story = createStoryline(context);
  if (!story) return () => {};
  const page = createPageThread(story.exit, context);
  if (!page) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  let geometry;
  let frame = 0;
  let needsMeasure = true;
  let drawnPoints = [];
  let lastPointer;
  let pulse;
  root.classList.add('has-drawn-opening', 'has-storyline');
  canvas.hidden = false;

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const bufferWidth = Math.round(width * ratio);
    const bufferHeight = Math.round(height * ratio);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const scroll = window.scrollY;
    geometry = {
      width,
      height,
      filmHeight: film.offsetHeight,
      filmEnd: film.getBoundingClientRect().bottom + scroll,
      trackX: width - Math.max(8, Math.min(11, width * .01)),
    };
    page.measure({ ...geometry, scroll });
    needsMeasure = false;
  }

  function paint(time = performance.now()) {
    frame = 0;
    if (needsMeasure) measure();
    const { width, height, filmEnd } = geometry;
    const scroll = window.scrollY;
    context.clearRect(0, 0, width, height);
    drawnPoints = [];
    if (!width || !height) return;

    const { points, complete, end } = story.draw({ ...geometry, scroll, dot: dot.getBoundingClientRect() });
    drawnPoints = points;
    if (complete) {
      drawnPoints.push(...page.trace(scroll, height));
    }
    if (end <= height) page.decorate({ ...geometry, scroll });
    const age = pulse ? Math.max(0, (time - pulse.time) / 1000) : 0;
    if (age >= .6) pulse = null;
    paintThread(context, drawnPoints, { width, height, scroll, tip: !complete, pulse, age });

    if (pulse || (scroll > 8 && scroll < filmEnd && film.classList.contains('is-playing'))) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function resize() {
    needsMeasure = true;
    schedule();
  }

  function sensePointer(event) {
    if (event.pointerType === 'touch') return;
    const pointer = [event.clientX, event.clientY];
    const now = performance.now();
    if (lastPointer && (!pulse || now - pulse.time > 90)) {
      const crossing = threadIntersection(drawnPoints, lastPointer, pointer);
      if (crossing) {
        pulse = { x: crossing[0], y: crossing[1] + window.scrollY, time: now };
        schedule();
      }
    }
    lastPointer = pointer;
  }

  function releasePointer() {
    lastPointer = null;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(document.body);
  observer.observe(film);
  window.addEventListener('resize', resize, { signal });
  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('pointermove', sensePointer, { passive: true, signal });
  root.addEventListener('pointerleave', releasePointer, { signal });
  window.addEventListener('blur', releasePointer, { signal });
  paint();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    root.classList.remove('has-drawn-opening', 'has-storyline');
    story.cleanup();
    page.cleanup();
    canvas.hidden = true;
  };
}
