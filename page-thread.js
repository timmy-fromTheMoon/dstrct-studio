import { cue } from './drawn-opening.js?v=continuous-thread';
import { appendThreadCurve, appendThreadLine, visibleThread } from './thread-path.js';

const chapterHeadings = [
  ['#approach', '.orbit-copy .eyebrow'],
  ['#method', '.method-content .eyebrow'],
  ['#services-in-motion', '.insights-header .eyebrow'],
  ['#work', '.selected-heading .eyebrow'],
  ['#studio', '.studio-intro .eyebrow'],
  ['#contact', '.contact-inner .eyebrow'],
];

export function createPageThread(opener, context) {
  const statement = document.querySelector('#introduce');
  const art = statement?.querySelector('[data-thread-feature]');
  const rule = statement?.querySelector('[data-thread-rule]');
  const field = document.querySelector('.glyph-pit-field');
  const terminal = document.querySelector('[data-thread-terminal]');
  if (!statement || !art || !rule || !field || !terminal) return null;

  const chapters = chapterHeadings.map(([selector, heading]) => {
    const section = document.querySelector(selector);
    return { section, heading: section?.querySelector(heading) };
  }).filter(({ heading }) => heading);
  let route = [];
  let finalY = 0;
  let rail = 0;
  let routeStart = 0;

  function measure({ width, height, trackX, scroll }) {
    rail = Math.max(10, Math.min(24, width * .021));
    routeStart = opener.getBoundingClientRect().bottom + scroll;
    const picture = art.getBoundingClientRect();
    const firstRule = rule.getBoundingClientRect();
    const approachY = Math.max(routeStart + 36, Math.min(picture.top, firstRule.top) + scroll - 28);
    const turnX = Math.max(rail, picture.left - 10);
    route = [[trackX, routeStart]];
    const drop = Math.max(30, approachY - routeStart);
    appendThreadCurve(route, [trackX, routeStart + drop * .68],
      [turnX + (trackX - turnX) * .38, approachY], [turnX, approachY]);
    const waist = Math.max(approachY + 36, picture.top + scroll + picture.height * .38);
    appendThreadCurve(route, [turnX - 18, approachY + 34], [rail, waist - 25], [rail, waist]);

    for (const [index, { section }] of chapters.entries()) {
      const bounds = section.getBoundingClientRect();
      const start = Math.max(route.at(-1)[1] + 30, bounds.top + scroll + Math.min(bounds.height * .14, height * .32));
      const span = Math.min(bounds.height * .40, height * .60);
      const depth = Math.max(6, Math.min(36, width * .025));
      appendThreadLine(route, [rail, start]);
      appendThreadCurve(route, [rail, start + span * .11], [rail + depth, start + span * .14],
        [rail + depth, start + span * .38]);
      appendThreadCurve(route, [rail + depth, start + span * .66], [rail, start + span * .74],
        [rail, start + span]);
      if (index < chapters.length - 1) {
        const hold = Math.max(route.at(-1)[1], bounds.bottom + scroll - height * .22);
        appendThreadLine(route, [rail, hold]);
      }
    }

    const pit = field.getBoundingClientRect();
    const circle = terminal.getBoundingClientRect();
    const x = circle.left + circle.width / 2;
    const y = circle.top + circle.height / 2 + scroll;
    const cutY = pit.top + scroll + pit.height * .26;
    const crest = [pit.left + pit.width * .74, pit.top + scroll + pit.height * .54];
    appendThreadLine(route, [rail, Math.max(route.at(-1)[1], cutY - Math.min(105, pit.height * .3))]);
    appendThreadCurve(route, [rail, cutY - 38], [pit.left + pit.width * .23, cutY], crest);
    appendThreadCurve(route, [pit.right - pit.width * .12, pit.bottom + scroll - pit.height * .12],
      [x, y - 45], [x, y]);
    finalY = y;
  }

  function trace(scroll, height) {
    return visibleThread(route, scroll - 58, Math.min(finalY, scroll + height * 1.03), scroll);
  }

  function routeAt(y, scroll) {
    const absolute = y + scroll;
    const index = route.findIndex((point) => point[1] >= absolute);
    if (index < 1) return route[0]?.[0] ?? rail;
    const [x, top] = route[index - 1];
    const [nextX, bottom] = route[index];
    return x + (nextX - x) * ((absolute - top) / Math.max(1, bottom - top));
  }

  function measureStroke(points, progress, alpha = .78) {
    if (progress <= 0) return;
    const end = points.at(-1);
    const begin = points[0];
    const gradient = context.createLinearGradient(...begin, ...end);
    gradient.addColorStop(0, '#9a91e8');
    gradient.addColorStop(1, '#aaffdf');
    context.globalAlpha = alpha;
    context.lineWidth = 1.5;
    context.strokeStyle = gradient;
    context.beginPath();
    context.moveTo(...begin);
    const last = Math.max(1, Math.floor((points.length - 1) * progress));
    for (const point of points.slice(1, last + 1)) context.lineTo(...point);
    context.stroke();
    if (progress < .999) {
      context.fillStyle = '#b7f5de';
      context.beginPath();
      context.arc(...points[last], 2.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function decorate({ width, height, scroll }) {
    if (route.length < 2) return;
    const scene = statement.getBoundingClientRect();
    if (scene.top < height && scene.bottom > 0) {
      const picture = art.getBoundingClientRect();
      const marker = rule.getBoundingClientRect();
      const progress = cue(height - scene.top, height * .20, Math.min(scene.height, height) * 1.02);
      statement.style.setProperty('--thread-feature-progress', cue(progress, .17, .86).toFixed(3));
      const { left, top, right, bottom } = picture;
      const anchorY = top - 20;
      const stroke = [[routeAt(anchorY, scroll), anchorY]];
      appendThreadLine(stroke, [left, top]);
      for (const corner of [[right, top], [right, top + .82 * picture.height],
        [left + .8 * picture.width, bottom], [left, bottom], [left, top]]) {
        appendThreadLine(stroke, corner);
      }
      measureStroke(stroke, progress, .89);
      const headline = [[routeAt(marker.top, scroll), marker.top]];
      appendThreadLine(headline, [marker.left, marker.top]);
      appendThreadLine(headline, [marker.right, marker.top]);
      measureStroke(headline, cue(progress, .08, .68));
    }

    for (const { section, heading } of chapters) {
      const bounds = section.getBoundingClientRect();
      if (bounds.top > height || bounds.bottom < 0) continue;
      const box = heading.getBoundingClientRect();
      const y = box.top - 13;
      // The short rules point beside the section’s copy and stay outside its text.
      if (y < height * .12 || y > height * .85 || box.left > width * .46) continue;
      const progress = cue(height - y, height * .14, height * .49);
      const startY = y + Math.min(52, box.left * .29);
      const x = routeAt(startY, scroll);
      const branch = [[x, startY]];
      appendThreadCurve(branch, [x, y + 15], [box.left - 8, y],
        [Math.min(box.left + 72, width * .48), y]);
      measureStroke(branch, progress, .64);
    }
  }

  return {
    measure,
    trace,
    decorate,
    start: () => routeStart,
    cleanup: () => statement.style.removeProperty('--thread-feature-progress'),
  };
}
