const root = document.documentElement;
const canvas = document.querySelector('.district-path');
const ink = canvas.getContext('2d');
const wordmarks = Array.from(document.querySelectorAll('.wordmark img'));
const header = document.querySelector('.topbar');
const hero = document.querySelector('.hero');
const heroScreen = document.querySelector('.hero-screen');
const process = document.querySelector('.journey');
const processFrame = document.querySelector('.journey-frame');
const controls = document.querySelector('.journey-controls');
const buttons = Array.from(controls.querySelectorAll('button'));
const panels = Array.from(document.querySelectorAll('.journey-panel'));
const work = document.querySelector('.work');
const project = document.querySelector('.project-trigger');
const projectMedia = project.querySelector('.project-media');
const studio = document.querySelector('.studio');
const services = document.querySelector('.services');
const contact = document.querySelector('.contact');
const brief = contact.querySelector('.button');
const toggle = document.querySelector('.motion-toggle');
const toggleLabel = toggle.lastChild;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const mobileScreen = matchMedia('(max-width: 650px)');
const pointerScreen = matchMedia('(hover: hover) and (pointer: fine)');
const indicator = document.querySelector('.case-open');
const layoutElements = [wordmarks[0], wordmarks[1], header, hero, heroScreen, process, work, project, projectMedia, studio, services, contact, brief, indicator];
let layout;
let frame = 0;
let scale = 1;
let width = 0;
let height = 0;
let motion = true;
let forced = false;
let activeChapter = -1;
let chapterPosition;
let pointerX = 0;
let pointerTarget = 0;

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const smooth = (value) => value * value * (3 - 2 * value);
const between = (start, end, value) => smooth(clamp((value - start) / (end - start)));

// Paired strokes move in the pinned screen's coordinates. The outer route
// joins those moving shapes to the actual logo and document landmarks.
const openingShapes = [
  { at: 0, rails: [
    [[.26,.08],[.83,.14],[.99,.39],[.57,.72],[.80,.84],[.96,1]],
    [[.28,.05],[.88,.11],[1.01,.42],[.61,.76],[.84,.90],[.95,1]],
  ] },
  { at: .23, rails: [
    [[.06,.08],[.58,.075],[.85,.21],[.29,.49],[.66,.68],[1.02,.96]],
    [[.12,.025],[.74,.14],[.97,.34],[.51,.66],[.82,.81],[1.03,1.04]],
  ] },
  { at: .52, rails: [
    [[-.04,.08],[.17,.23],[.43,.34],[.92,.17],[1.08,.56],[.46,.94]],
    [[.86,-.05],[1.05,.17],[.72,.34],[.13,.37],[-.12,.72],[.57,.99]],
  ] },
  { at: .77, rails: [
    [[-.08,.02],[.13,.08],[.75,.48],[1.08,.65],[.66,.84],[.34,1.08]],
    [[1.05,.03],[.94,.17],[.39,.46],[-.08,.65],[.20,.82],[.70,1.06]],
  ] },
  { at: 1, rails: [
    [[.88,.01],[.99,.15],[.96,.32],[.96,.56],[.95,.76],[.96,1]],
    [[.86,.02],[.97,.15],[.94,.34],[.94,.58],[.93,.77],[.94,1]],
  ] },
];

try { forced = localStorage.getItem('district-motion') === 'off'; } catch { /* Optional preference. */ }

function rect(element, scroll) {
  const box = element.getBoundingClientRect();
  return { left: box.left, right: box.right, top: box.top + scroll, bottom: box.bottom + scroll, width: box.width, height: box.height };
}

function measure() {
  const scroll = window.scrollY;
  width = root.clientWidth;
  height = window.innerHeight;
  scale = Math.min(window.devicePixelRatio || 1, 2);
  const canvasWidth = Math.round(width * scale);
  const canvasHeight = Math.round(height * scale);
  if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
  }
  layout = new Map(layoutElements.map((element) => [element, rect(element, scroll)]));
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}

function resize() {
  layout = undefined;
  schedule();
}

function setChapter(active) {
  if (activeChapter === active) return;
  activeChapter = active;
  for (const [index, panel] of panels.entries()) {
    if (active < 0) panel.removeAttribute('aria-hidden');
    else panel.setAttribute('aria-hidden', String(index !== active));
    panel.setAttribute('aria-current', String(index === active));
    if (index === active) buttons[index].setAttribute('aria-current', 'step');
    else buttons[index].removeAttribute('aria-current');
  }
}

function processPosition(scroll) {
  const section = layout.get(process);
  const frameBox = rect(processFrame, scroll);
  const stickyTop = Number.parseFloat(getComputedStyle(processFrame).top) || 0;
  const travel = Math.max(1, section.height - frameBox.height);
  return { frameBox, position: clamp((scroll + stickyTop - section.top) / travel) * 2, travel, stickyTop };
}

function paintOpening(scroll) {
  const section = layout.get(hero);
  const screen = rect(heroScreen, scroll);
  const track = Math.max(1, section.bottom - screen.height);
  const progress = motion ? clamp(scroll / track) : 0;
  const leave = between(.19, .79, progress);
  const mobile = mobileScreen.matches;
  const reducedDistance = mobile ? .54 : 1;

  hero.style.setProperty('--hero-x', `${-61 * leave * reducedDistance}px`);
  hero.style.setProperty('--hero-y', `${-92 * leave * reducedDistance}px`);
  hero.style.setProperty('--hero-first', `${-105 * between(.17, .69, progress) * reducedDistance}px`);
  hero.style.setProperty('--hero-second', `${84 * between(.29, .75, progress) * reducedDistance}px`);
  hero.style.setProperty('--hero-scale', String(1 + .21 * leave));
  hero.style.setProperty('--hero-opacity', String(1 - between(.23, .64, progress)));
  hero.style.setProperty('--light-x', `${mix(87, 24, between(.07, .8, progress))}%`);
  hero.style.setProperty('--light-y', `${mix(35, 75, leave)}%`);
  hero.style.setProperty('--grid-x', `${-160 * leave}px`);
  hero.style.setProperty('--grid-y', `${86 * leave}px`);
  hero.style.setProperty('--grid-scale', String(1 + .46 * leave));

  const to = Math.max(1, openingShapes.findIndex(({ at }) => at >= progress));
  const from = openingShapes[to - 1];
  const target = openingShapes[to];
  return { screen, progress, from, target, blend: between(from.at, target.at, progress), energy: Math.sin(progress * Math.PI) };
}

function paintWork(scroll) {
  const media = layout.get(projectMedia);
  const left = (media.top - scroll) / height;
  const reveal = motion ? 1 - between(.24, .93, left) : 1;
  work.style.setProperty('--work-crop', `${(1 - reveal) * 100}%`);
  work.style.setProperty('--work-pan', `${(1 - reveal) * -65}px`);
  work.style.setProperty('--work-scale', String(1 + .21 * (1 - reveal)));
  work.style.setProperty('--work-title-y', `${(1 - reveal) * 35}px`);
  return { media, reveal, energy: Math.sin(reveal * Math.PI) };
}

function paintChapters(scroll) {
  if (!motion) return undefined;
  const { position, frameBox } = processPosition(scroll);
  chapterPosition = chapterPosition === undefined ? position : mix(chapterPosition, position, .19);
  if (Math.abs(chapterPosition - position) < .001) chapterPosition = position;
  else schedule();

  const index = Math.min(1, Math.floor(chapterPosition));
  const blend = between(.14, .87, chapterPosition - index);
  const energy = Math.sin(blend * Math.PI);
  const active = blend < .5 ? index : index + 1;
  setChapter(active);

  for (const [i, panel] of panels.entries()) {
    const alpha = i === index ? 1 - smooth(clamp(blend / .7)) : i === index + 1 ? smooth(clamp((blend - .3) / .7)) : 0;
    const departing = i === index;
    const displacement = departing ? blend : 1 - blend;
    const direction = index === 0 ? 1 : -1;
    const scale = 1 + displacement * (departing ? .14 : -.19);
    const shift = (departing ? -128 : 146) * displacement * (mobileScreen.matches ? .63 : 1);
    panel.style.setProperty('--chapter-alpha', alpha.toFixed(3));
    panel.style.setProperty('--chapter-y', `${shift.toFixed(2)}px`);
    panel.style.setProperty('--chapter-x', `${(departing ? -105 : 125) * displacement * direction * (mobileScreen.matches ? .37 : 1)}px`);
    panel.style.setProperty('--chapter-scale', scale.toFixed(3));
    panel.style.setProperty('--chapter-copy-y', `${(departing ? -42 : 55) * displacement}px`);
    panel.style.setProperty('--chapter-copy-alpha', String(1 - between(0, .66, displacement)));
  }
  const first = rect(buttons[index], scroll);
  const next = rect(buttons[index + 1], scroll);
  return { top: frameBox.top, bottom: frameBox.bottom, controlsTop: rect(controls, scroll).top, left: first.left, right: first.right, y: mix(first.bottom, next.bottom, blend), active, blend, energy, direction: index === 0 ? 1 : -1 };
}

function point(x, y, radius = 30) {
  return { x, y, radius };
}

function drawRoute(points, scroll) {
  ink.beginPath();
  ink.moveTo(points[0].x, points[0].y - scroll);
  for (let i = 1; i < points.length - 1; i += 1) {
    const before = points[i - 1];
    const bend = points[i];
    const after = points[i + 1];
    const beforeDistance = Math.hypot(before.x - bend.x, before.y - bend.y);
    const afterDistance = Math.hypot(after.x - bend.x, after.y - bend.y);
    if (Math.min(beforeDistance, afterDistance) < .01) continue;
    const radius = Math.min(bend.radius, beforeDistance * .47, afterDistance * .47);
    const enter = radius / beforeDistance;
    const exit = radius / afterDistance;
    ink.lineTo(mix(bend.x, before.x, enter), mix(bend.y, before.y, enter) - scroll);
    ink.quadraticCurveTo(bend.x, bend.y - scroll, mix(bend.x, after.x, exit), mix(bend.y, after.y, exit) - scroll);
  }
  const last = points.at(-1);
  ink.lineTo(last.x, last.y - scroll);
  ink.stroke();
}

function openingRoute(line, state, mobile, side) {
  const { screen, progress, from, target, blend } = state;
  const fadeIn = between(.22, .45, progress);
  const settle = between(.83, 1, progress);
  return from.rails[line].map(([x, y], index) => {
    const [targetX, targetY] = target.rails[line][index];
    // Keep the first view's art clear of the mobile headline, then let the
    // paired curves use the full screen once the copy starts to leave.
    const mobileY = mobile ? mix(.57, 1, fadeIn) : 1;
    const yPosition = index < 5 ? mix(y, targetY, blend) * mobileY : mix(y, targetY, blend);
    const drift = [0, .12, .5, 1, .7, 0][index] * pointerX * (1 - between(.18, .52, progress));
    const across = mix(x, targetX, blend) * width + drift;
    const down = screen.top + yPosition * screen.height;
    const landing = index >= 4 ? settle : 0;
    const margin = index === 4 ? screen.height * .24 : 38;
    return point(mix(across, side, landing), mix(down, screen.bottom - margin, landing), (mobile ? 62 : 146) * (index === 0 ? .55 : 1));
  });
}

function route(line, openingShot, chapter, workShot) {
  const start = layout.get(wordmarks[0]);
  const finish = layout.get(wordmarks[1]);
  const opening = layout.get(hero);
  const processBox = layout.get(process);
  const workBox = layout.get(work);
  const caseBox = layout.get(project);
  const caseButton = layout.get(indicator);
  const studioBox = layout.get(studio);
  const servicesBox = layout.get(services);
  const contactBox = layout.get(contact);
  const action = layout.get(brief);
  const mobile = mobileScreen.matches;
  const separation = line * (mobile ? 8 : 15);
  const side = width - (mobile ? 11 : clamp(width * .036, 24, 62)) - separation;
  const points = [
    point(start.left + ([.185, .673][line]) * start.width, start.top + start.height * .95, 1),
    ...openingRoute(line, openingShot, mobile, side),
    point(side, opening.bottom - 18, 60),
    point(side, processBox.top + (mobile ? 24 : 38), 49),
  ];

  if (chapter) {
    const edge = Math.min(side - 2, chapter.right + (mobile ? 15 : 55) - separation);
    const x = chapter.left - (mobile ? 10 : 24) + separation * .43;
    const y = chapter.y - 1 + separation * .35;
    const corner = chapter.right + (mobile ? 2 : 13) - separation * .45;
    const controlsTop = chapter.controlsTop - (mobile ? 22 : 36) + separation * .43;
    const floor = Math.min(chapter.bottom - 25, y + (mobile ? 85 : 107));
    const rise = chapter.energy * (mobile ? .14 : .24) * height;
    const reach = chapter.energy * (mobile ? .67 : .77) * width;
    const movesAbove = line === (chapter.direction > 0 ? 0 : 1);
    const activeDistance = chapter.active === 1 ? .35 : chapter.active === 2 ? .18 : 0;
    const framingX = mobile ? x : x - Math.min(width * activeDistance, width * .19) * (1 - chapter.energy);
    points.push(
      point(edge, Math.max(processBox.top + 72, chapter.top + 77) - rise * .28, 54),
      point(edge - (movesAbove ? reach * .19 : reach * .04), controlsTop - (movesAbove ? rise : rise * .38), 55),
      point(framingX - (movesAbove ? reach * .68 : reach * .91), controlsTop - (movesAbove ? rise * .8 : -rise * .35), mobile ? 44 : 85),
      point(x, y, 15),
      point(corner, y, 20),
      point(edge - (movesAbove ? reach * .10 : reach * .61), floor + (movesAbove ? rise * .16 : rise * .51), 54),
    );
  }

  const { media, reveal, energy } = workShot;
  const mediaEdge = mix(media.left, media.right, reveal) + (line === 0 ? 5 : -8);
  const mediaTop = media.top + separation * .52 - 6;
  const mediaBottom = media.bottom + separation * .38 + 4;
  const caseSide = Math.min(side, caseBox.right + (mobile ? 9 : 39) - separation);

  points.push(
    point(side, processBox.bottom - 33, 54),
    point(side, workBox.top + (mobile ? 56 : 90) + separation, 62),
    point(caseSide, mediaTop - (mobile ? 29 : 53), 39),
    point(mediaEdge, mediaTop - 15 - energy * 28, 44),
    point(mediaEdge, mediaBottom, 29),
    point(caseSide, caseButton.top + caseButton.height / 2 + separation * .4, 33),
    point(caseButton.right + (mobile ? 3 : 6), caseButton.top + caseButton.height / 2 + separation * .4, 15),
    point(side, caseBox.bottom + 58 + separation, 59),
    point(side, studioBox.top + 54, 59),
    point(Math.min(side, servicesBox.right + (mobile ? 10 : 41) - separation), servicesBox.top + (mobile ? 21 : 18), 47),
    point(Math.min(side, servicesBox.right + (mobile ? 10 : 41) - separation), servicesBox.bottom + 8, 44),
    point(side, contactBox.top + (mobile ? 58 : 78), 61),
    point(side, action.top - (mobile ? 29 : 40) - separation, 52),
    point(action.right + (mobile ? 9 : 21) + separation, action.top - 7 - separation / 2, 20),
    point(action.right + (mobile ? 9 : 21) + separation, action.bottom + 8 + separation / 2, 20),
    point(action.left - (mobile ? 2 : 13) - separation / 2, action.bottom + 8 + separation / 2, 26),
    point(finish.left + finish.width * .78 + separation, finish.top - 36 - separation, 66),
    point(finish.left + ([.270, .754][line]) * finish.width, finish.top + finish.height * .05, 0),
  );
  return points;
}

function render() {
  frame = 0;
  if (!layout) measure();
  const scroll = window.scrollY;
  const openingShot = paintOpening(scroll);
  const chapter = paintChapters(scroll);
  const workShot = paintWork(scroll);

  if (Math.abs(pointerX - pointerTarget) > .05) {
    pointerX = mix(pointerX, pointerTarget, .13);
    schedule();
  } else pointerX = pointerTarget;

  if (!ink) return;
  ink.setTransform(scale, 0, 0, scale, 0, 0);
  ink.clearRect(0, 0, width, height);
  const pageProgress = clamp(scroll / Math.max(1, root.scrollHeight - height));
  const mobile = mobileScreen.matches;
  const chapterVisible = scroll + height >= layout.get(process).top && scroll < layout.get(process).bottom;
  const workVisible = scroll + height >= layout.get(work).top && scroll < layout.get(work).bottom;
  const energy = Math.max(openingShot.energy, chapterVisible ? chapter?.energy ?? 0 : 0, workVisible ? workShot.energy * .7 : 0);
  const heroVisible = scroll < layout.get(hero).bottom;
  const openingHue = openingShot.progress;
  const headerBottom = clamp(layout.get(header).bottom - scroll, 0, height);

  ink.lineJoin = 'round';
  ink.lineCap = 'round';
  for (let line = 0; line < 2; line += 1) {
    const wave = Math.sin(openingHue * Math.PI * 1.7 + line * .54 + pageProgress * Math.PI);
    const gradient = ink.createLinearGradient(width * (.06 + wave * .2), height * (.05 + Math.max(0, wave) * .3), width * (.92 + wave * .11), height * .77);
    gradient.addColorStop(0, line === 0 ? '#9692ff' : '#8175f5');
    gradient.addColorStop(clamp(.44 + wave * .18 - line * .07), line === 0 ? '#87c8fc' : '#84a4ff');
    gradient.addColorStop(1, line === 0 ? '#b5ffe1' : '#80efc8');
    ink.strokeStyle = gradient;
    const points = route(line, openingShot, chapter, workShot);
    const restingWidth = heroVisible ? (mobile ? 4.5 : 6.9) : (mobile ? 3.2 : 5);
    const stroke = (restingWidth + energy * (mobile ? 6.5 : 11.5)) * (line === 0 ? 1 : .73);
    ink.save();
    ink.beginPath();
    ink.rect(0, headerBottom, width, height - headerBottom);
    ink.clip();
    if (energy > .08) {
      ink.lineWidth = stroke * (1.55 + energy * .38);
      ink.globalAlpha = energy * .13;
      drawRoute(points, scroll);
    }
    ink.lineWidth = stroke;
    ink.globalAlpha = line === 0 ? 1 : .92;
    drawRoute(points, scroll);
    ink.restore();
    if (headerBottom > 0) {
      ink.save();
      ink.beginPath();
      ink.rect(0, 0, width, headerBottom);
      ink.clip();
      ink.lineWidth = (mobile ? 2.4 : 3.2) * (line === 0 ? 1 : .75);
      ink.globalAlpha = .93;
      drawRoute(points, scroll);
      ink.restore();
    }
  }
  if (motion && scroll < root.scrollHeight - height - 90) {
    const reveal = mix(.94, 1, between(0, .3, openingHue));
    const fade = ink.createLinearGradient(0, 0, 0, height);
    fade.addColorStop(0, '#000');
    fade.addColorStop(reveal - .095, '#000');
    fade.addColorStop(reveal, '#0000');
    fade.addColorStop(1, '#0000');
    ink.globalAlpha = 1;
    ink.globalCompositeOperation = 'destination-in';
    ink.fillStyle = fade;
    ink.fillRect(0, 0, width, height);
    ink.globalCompositeOperation = 'source-over';
  }
}

function syncPreference() {
  motion = !preference.matches && !forced && !!ink;
  root.classList.toggle('motion-off', !motion);
  controls.hidden = !motion;
  toggle.hidden = preference.matches || !ink;
  toggle.setAttribute('aria-pressed', String(forced));
  toggleLabel.textContent = motion ? ' Pause motion' : ' Resume motion';
  if (!motion) {
    setChapter(-1);
    pointerTarget = 0;
    pointerX = 0;
  }
  chapterPosition = undefined;
  resize();
}

root.classList.add('journey-enabled');
syncPreference();
for (const [index, button] of buttons.entries()) {
  button.addEventListener('click', () => {
    if (!motion) return;
    const { travel, stickyTop } = processPosition(window.scrollY);
    window.scrollTo({ top: layout.get(process).top - stickyTop + travel * index / 2, behavior: 'smooth' });
  });
}

toggle.addEventListener('click', () => {
  const isInProcess = process.contains(document.activeElement);
  forced = !forced;
  try { localStorage.setItem('district-motion', forced ? 'off' : 'on'); } catch { /* Optional preference. */ }
  syncPreference();
  if (isInProcess) toggle.focus();
});

hero.addEventListener('pointermove', (event) => {
  if (!motion || !pointerScreen.matches || event.pointerType === 'touch') return;
  pointerTarget = clamp((event.clientX - width * .7) * -.05, -20, 20);
  schedule();
});
hero.addEventListener('pointerleave', () => { pointerTarget = 0; schedule(); });
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', resize, { passive: true });
preference.addEventListener('change', syncPreference);
const observer = new ResizeObserver(resize);
for (const element of layoutElements) observer.observe(element);
document.fonts.ready.then(resize);
