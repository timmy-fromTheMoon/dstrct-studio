// Lower centres of the two slashes in the 750 × 151 wordmark artwork.
const slashCentres = [140 / 750, 506 / 750];
const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const ease = (value) => value * value * (3 - 2 * value);

function traceOpening(context, start, edge, endY, firstControl, progress) {
  const control = [
    start,
    firstControl,
    [edge, lerp(start[1], endY, .62)],
    [edge, endY],
  ];
  // Split the curve at the moving tip, keeping its tangent attached to the slash.
  const interpolate = ([x, y], [nextX, nextY]) => [lerp(x, nextX, progress), lerp(y, nextY, progress)];
  const first = interpolate(control[0], control[1]);
  const middle = interpolate(control[1], control[2]);
  const last = interpolate(control[2], control[3]);
  const second = interpolate(first, middle);
  context.moveTo(...start);
  context.bezierCurveTo(...first, ...second, ...interpolate(second, interpolate(middle, last)));
}

function stroke(context, gradient, weight, opacity) {
  context.lineWidth = weight * 3;
  context.strokeStyle = gradient;
  context.globalAlpha = opacity * .12;
  context.stroke();
  context.lineWidth = weight;
  context.globalAlpha = opacity;
  context.stroke();
  context.globalAlpha = 1;
}

export function mountScrollGuide({ reducedMotion } = {}) {
  const canvas = document.querySelector('[data-guide-canvas]');
  const navigation = document.querySelector('.scroll-chapters');
  const film = document.querySelector('.brand-film');
  const mark = film?.querySelector('.brand-film-ink img');
  const topbar = document.querySelector('.topbar');
  const headerLinks = topbar?.querySelector('.main-nav');
  const playground = document.querySelector('#play');
  if (!canvas || !navigation || !mark || !headerLinks || !playground || reducedMotion) return () => {};
  const context = canvas.getContext('2d');
  if (!context) return () => {};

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
  canvas.hidden = false;
  navigation.hidden = false;
  context.lineCap = 'round';

  function measure() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = 'round';
    }

    const scroll = window.scrollY;
    geometry = {
      width,
      height,
      filmHeight: film.offsetHeight,
      joinY: film.getBoundingClientRect().bottom + scroll - 32,
      dockStart: film.getBoundingClientRect().bottom + scroll + topbar.offsetHeight + 12,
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

  function paint() {
    frame = 0;
    if (needsMeasure) measure();
    const { width, height, filmHeight, joinY, dockStart, endY, chapterTops } = geometry;
    const scroll = window.scrollY;
    context.clearRect(0, 0, width, height);

    const finish = ease(clamp((endY - scroll - height * .15) / (height * .38)));
    const docking = ease(clamp((scroll - dockStart) / (height * .24)));
    const guideHasFocus = navigation.contains(document.activeElement);
    const usingHeader = headerLinks.matches('.is-open, :focus-within');
    const showNavigation = !usingHeader && (guideHasFocus || (docking >= .8 && finish > .08));
    navigation.toggleAttribute('data-guide-visible', showNavigation);
    navigation.style.opacity = guideHasFocus ? '1' : finish;
    const chapter = chapterTops.findLastIndex((top) => top <= scroll + height * .36);
    setChapter(chapter);
    if (scroll <= 10 || finish === 0 || !width || !height) return;

    const markBounds = joinY - scroll > 0 ? mark.getBoundingClientRect() : null;
    const join = joinY - scroll;
    const draw = clamp((scroll - 10) / (filmHeight * .42));
    const dock = navigation.getBoundingClientRect();
    const attachment = usingHeader ? 0 : ease(clamp(docking / .8));
    const weight = Math.max(4.5, Math.min(8, width * .006));
    const breathingRoom = Math.max(8, Math.min(28, width * .021));
    const edge = (index, distance) => index === 0 ? distance : width - distance;

    slashCentres.forEach((slash, index) => {
      const direction = index === 0 ? 1 : -1;
      const lane = edge(index, index === 0 ? breathingRoom : Math.min(14, breathingRoom));
      const offset = Math.sin(scroll / 210 + index * 1.6) * breathingRoom * .62;
      const start = markBounds && [markBounds.left + markBounds.width * slash, markBounds.top + markBounds.height * .95];

      if (start && start[1] > -height * .6 && draw > 0) {
        const mobileRight = index === 1 && width <= 650;
        const firstControl = [
          mobileRight ? lerp(start[0], lane, .86) : start[0] - Math.min(32, width * .02),
          lerp(start[1], join, mobileRight ? .075 : .16),
        ];
        context.beginPath();
        traceOpening(context, start, lane, join, firstControl, draw);
        const opening = context.createLinearGradient(0, start[1], 0, join);
        opening.addColorStop(0, '#797dc7');
        opening.addColorStop(.46, index === 0 ? '#aaa4ff' : '#80c8ee');
        opening.addColorStop(1, index === 0 ? '#a2f5db' : '#b4fbe0');
        stroke(context, opening, weight, Math.min(1, draw * 11) * finish);
      }

      // Once the scene reaches the opener, the same paths curve into the chapter controls.
      if (draw < .99 || join >= height) return;
      const dockY = dock.top + dock.height / 2;
      const dockX = index === 0 ? dock.left : dock.right;
      const y = lerp(Math.max(-32, join), dockY, attachment);
      const x = lerp(lane, dockX, attachment);
      const sweep = Math.max(y + 45, lerp(height + 22, height * .92, docking));
      const bend = Math.min(105, (sweep - y) * .28);
      const farEdge = edge(index, breathingRoom * .48);
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(lerp(x, lane, .12), y + bend * .29, lane, y + bend * .62, lane, y + bend);
      context.bezierCurveTo(lane + offset, lerp(y, sweep, .49),
        farEdge + offset * .55, lerp(y, sweep, .68), farEdge + direction * offset * .18, sweep);

      const flowing = context.createLinearGradient(0, y, 0, sweep);
      const highlight = .22 + (1 + Math.sin(scroll / 390 + index * 1.5)) * .24;
      flowing.addColorStop(0, '#acebda');
      flowing.addColorStop(highlight, index === 0 ? '#ada8ff' : '#99e3f3');
      flowing.addColorStop(Math.min(.97, highlight + .24), index === 0 ? '#75bea9' : '#827bdf');
      flowing.addColorStop(1, '#7771c700');
      stroke(context, flowing, lerp(weight, weight * .68, docking), finish * lerp(.92, .74, docking));
    });

    if (markBounds && film.classList.contains('is-playing')) schedule();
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
  navigation.addEventListener('focusin', schedule, { signal });
  navigation.addEventListener('focusout', schedule, { signal });
  topbar.addEventListener('focusin', schedule, { signal });
  topbar.addEventListener('focusout', schedule, { signal });
  topbar.addEventListener('click', schedule, { signal });
  paint();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    navigation.hidden = true;
    navigation.removeAttribute('data-guide-visible');
    navigation.style.removeProperty('opacity');
    setChapter(-1);
  };
}
