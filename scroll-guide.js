import { createDrawnOpening } from './drawn-opening.js?v=continuous-thread';
import { createPageThread } from './page-thread.js';
import { appendThreadLine, paintThread, threadIntersection } from './thread-path.js';

export function mountScrollGuide({ reducedMotion } = {}) {
  const root = document.documentElement;
  const canvas = document.querySelector('[data-guide-canvas]');
  const film = document.querySelector('.brand-film');
  const dot = film?.querySelector('.brand-film-ink .district-period');
  const topbar = document.querySelector('.topbar');
  const opener = document.querySelector('.opener');
  if (!canvas || !dot || !topbar || !opener || reducedMotion) return () => {};
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const opening = createDrawnOpening(opener, context);
  const page = createPageThread(opener, context);
  if (!opening || !page) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  let geometry;
  let frame = 0;
  let needsMeasure = true;
  let drawnPoints = [];
  let lastPointer;
  let pulse;
  root.classList.add('has-drawn-opening');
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

    // Let the thread pass the header in the outside margin and behind its controls.
    const header = topbar.getBoundingClientRect();
    const top = Math.max(0, header.top);
    const bottom = Math.max(top, Math.min(height, header.bottom));
    context.save();
    if (bottom > top && top < height) {
      context.beginPath();
      context.rect(0, 0, width, top);
      context.rect(0, bottom, width, height - bottom);
      context.rect(geometry.trackX - 6, top, width - geometry.trackX + 6, bottom - top);
      context.clip();
    }

    const scene = opening.read(topbar.offsetHeight);
    let tip = true;
    if (scene.frame.bottom > 0) {
      const { points, complete } = opening.paint({ ...geometry, scene, scroll, dot: dot.getBoundingClientRect() });
      drawnPoints = points;
      if (complete) {
        const start = page.start() - scroll;
        if (start > scene.frame.bottom) appendThreadLine(drawnPoints, [geometry.trackX, Math.min(start, height + 42)]);
        drawnPoints.push(...page.trace(scroll, height));
        tip = false;
      }
    } else {
      opening.hideControls();
      drawnPoints = page.trace(scroll, height);
      tip = false;
    }

    if (scene.frame.bottom <= height) page.decorate({ ...geometry, scroll });
    const age = pulse ? Math.max(0, (time - pulse.time) / 1000) : 0;
    if (age >= .6) pulse = null;
    paintThread(context, drawnPoints, { width, height, scroll, tip, pulse, age });
    context.restore();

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
    if (!topbar.contains(event.target) && lastPointer && (!pulse || now - pulse.time > 90)) {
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
  observer.observe(topbar);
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
    root.classList.remove('has-drawn-opening');
    opening.cleanup();
    page.cleanup();
    canvas.hidden = true;
  };
}
