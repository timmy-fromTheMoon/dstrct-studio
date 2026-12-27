import { createDrawnOpening, cue } from './drawn-opening.js?v=quiet-thread';
import { createPageThread } from './page-thread.js?v=quiet-thread';
import { appendThreadLine, paintThread, threadIntersection } from './thread-path.js?v=quiet-thread';

export function mountScrollGuide({ reducedMotion } = {}) {
  const root = document.documentElement;
  const canvas = document.querySelector('[data-guide-canvas]');
  const film = document.querySelector('.brand-film');
  const dot = film?.querySelector('.brand-film-ink .district-period');
  const opener = document.querySelector('.opener');
  if (!canvas || !dot || !opener || reducedMotion) return () => {};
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
  let lastPulseTime = 0;
  let frontier;
  let previousTime;
  let landed = false;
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
      trackX: width * (width <= 720 ? .73 : .77),
    };
    page.measure({ ...geometry, scroll });
    needsMeasure = false;
  }

  function paint(time = performance.now()) {
    frame = 0;
    if (needsMeasure) measure();
    const { width, height, filmEnd } = geometry;
    const scroll = window.scrollY;
    const mark = page.destination();
    const scroller = document.scrollingElement;
    const end = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
    const landing = cue(scroll, Math.max(0, end - height * .60), end);
    const target = Math.min(mark.y, scroll + height * (.87 + landing * .17));
    const elapsed = Math.min(50, time - (previousTime ?? time - 16));
    previousTime = time;
    if (frontier === undefined || Math.abs(target - frontier) > height * .60) frontier = target;
    const drawing = Math.abs(target - frontier) > .6;
    frontier = drawing ? frontier + (target - frontier) * (1 - Math.exp(-elapsed / 82)) : target;
    context.clearRect(0, 0, width, height);
    drawnPoints = [];
    if (!width || !height) return;

    const scene = opening.read(0);
    let tip = 1;
    if (scene.frame.bottom > 0) {
      const { points, complete } = opening.paint({ ...geometry, scene, scroll, dot: dot.getBoundingClientRect() });
      drawnPoints = points;
      if (complete) {
        const start = page.start() - scroll;
        if (start > scene.frame.bottom) appendThreadLine(drawnPoints, [geometry.trackX, Math.min(start, height + 42)]);
        drawnPoints.push(...page.trace(scroll, frontier));
        tip = 0;
      }
    } else {
      opening.hideControls();
      drawnPoints = page.trace(scroll, frontier);
      const distance = mark.y - frontier;
      tip = .83 * cue(distance, mark.radius, mark.radius + 40);
    }

    if (scene.frame.bottom <= height) page.decorate({ ...geometry, scroll });
    const age = pulse ? Math.max(0, (time - pulse.time) / 1000) : 0;
    if (age >= .42) pulse = null;
    paintThread(context, drawnPoints, { width, height, scroll, tip, pulse, age });
    if (scene.frame.bottom <= 0) page.softenUnderCopy(drawnPoints, height);

    const atMark = frontier >= mark.y - .6 && drawnPoints.length > 1;
    if (atMark && mark.radius > 0) {
      context.save();
      context.globalCompositeOperation = 'destination-out';
      context.beginPath();
      context.arc(mark.x, mark.y - scroll, mark.radius * .92, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    if (atMark !== landed) {
      landed = atMark;
      page.setLanded(landed);
    }

    if (drawing || pulse || (scroll > 8 && scroll < filmEnd && film.classList.contains('is-playing'))) schedule();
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
    const pointerTravel = lastPointer ? Math.hypot(pointer[0] - lastPointer[0], pointer[1] - lastPointer[1]) : 0;
    if (lastPointer && pointerTravel > 14 && now - lastPulseTime > 240) {
      const crossing = threadIntersection(drawnPoints, lastPointer, pointer);
      if (crossing) {
        pulse = { x: crossing[0], y: crossing[1] + window.scrollY, time: now };
        lastPulseTime = now;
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
    root.classList.remove('has-drawn-opening');
    opening.cleanup();
    page.cleanup();
    canvas.hidden = true;
  };
}
