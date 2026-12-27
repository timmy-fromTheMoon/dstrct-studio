import { cue } from './drawn-opening.js?v=fluid-thread';
import { appendThreadCurve, appendThreadLine, sampleThreadRoute, threadXAt, visibleThread } from './thread-path.js?v=quiet-thread';

const chapterHeadings = [
  ['#approach', '.orbit-copy .eyebrow', [.76, .86, .21, .29]],
  ['#method', '.method-content .eyebrow', [.71, .86, .69, .81]],
  ['#services-in-motion', '.insights-header .eyebrow', [.83, .67, .22, .29]],
  ['#work', '.selected-heading .eyebrow', [.19, .29, .83, .73]],
  ['#studio', '.studio-intro .eyebrow', [.72, .84, .64, .77]],
  ['#contact', '.contact-inner .eyebrow', [.83, .75, .52, .31]],
];
const chapterStops = [.09, .31, .68, .91];
const protectedCopy = [
  '.intro-statement h2', '.intro-statement-inner > p', '.orbit-copy h2',
  '[data-method-panel] h2', '.method-description', '.insights-header h2', '.insight-copy > *',
  '.selected-heading h2', '.studio-intro h2', '.studio-intro > p:last-child', '.services :is(dt,dd)',
  '.contact-inner h2', '.contact-action p',
].join(',');

export function createPageThread(opener, context) {
  const statement = document.querySelector('#introduce');
  const art = statement?.querySelector('[data-thread-feature]');
  const rule = statement?.querySelector('[data-thread-rule]');
  const field = document.querySelector('.glyph-pit-field');
  const terminal = document.querySelector('[data-thread-terminal]');
  if (!statement || !art || !rule || !field || !terminal) return null;

  const chapters = chapterHeadings.map(([selector, heading, sweep]) => {
    const section = document.querySelector(selector);
    return { section, heading: section?.querySelector(heading), sweep };
  }).filter(({ heading }) => heading);
  const copy = [...document.querySelectorAll(protectedCopy)].map((element) => ({
    element, panel: element.closest('[data-method-panel], [data-insight-panel]'),
  }));
  const copyRange = document.createRange();
  let route = [];
  let destination;
  let routeStart = 0;

  function measure({ width, trackX, scroll }) {
    routeStart = opener.getBoundingClientRect().bottom + scroll;
    const picture = art.getBoundingClientRect();
    const marker = rule.getBoundingClientRect();
    const statementBox = statement.getBoundingClientRect();
    const betweenColumns = picture.right + 8 < marker.left;
    const anchors = [[trackX, routeStart]];
    const gap = (picture.right + marker.left) * .5;
    const drift = Math.min((marker.left - picture.right) * .19, width * .022);
    const bend = (x, y) => {
      if (y > anchors.at(-1)[1] + 8) anchors.push([x, y]);
    };

    bend(width * .86, statementBox.top + scroll + statementBox.height * .10);
    bend(betweenColumns ? gap + drift : width * .88, picture.top + scroll - 22);
    bend(betweenColumns ? gap - drift : width * .66, picture.top + scroll + picture.height * .54);
    bend(betweenColumns ? width * .43 : width * .41, statementBox.bottom + scroll - statementBox.height * .11);

    for (const { section, sweep } of chapters) {
      const bounds = section.getBoundingClientRect();
      for (const [index, fraction] of chapterStops.entries()) {
        bend(width * sweep[index], bounds.top + scroll + bounds.height * fraction);
      }
    }

    const pit = field.getBoundingClientRect();
    const dot = terminal.getBoundingClientRect();
    const x = dot.left + dot.width * .5;
    const y = dot.top + dot.height * .5 + scroll;
    const pitTop = pit.top + scroll;
    const pitBottom = pit.bottom + scroll;
    bend(pit.left + pit.width * .13, pitTop + pit.height * .16);
    bend(pit.left + pit.width * .77, pitTop + pit.height * .57);
    bend(pit.left + pit.width * .63, pitBottom + (y - pitBottom) * .09);
    bend(Math.min(width * .93, x + Math.min(width * .17, (y - pitBottom) * .22)),
      pitBottom + (y - pitBottom) * .59);
    // The final control point approaches the real period from above, even when the card reflows.
    anchors.push([x, y]);
    route = sampleThreadRoute(anchors);
    destination = { x, y, radius: Math.min(dot.width, dot.height) * .5 };
  }

  function trace(scroll, frontier) {
    return visibleThread(route, scroll - 48, frontier, scroll);
  }

  function routeAt(y, scroll) {
    return threadXAt(route, y + scroll);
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
      const endX = Math.min(box.left + 72, width * .48);
      const travel = Math.abs(x - endX);
      if (travel > width * .34) continue;
      appendThreadCurve(branch, [x, y + 15], [box.left - 8, y], [endX, y]);
      measureStroke(branch, progress, .64);
    }
  }

  function softenUnderCopy(points, height) {
    if (points.length < 2) return;
    for (const { element, panel } of copy) {
      if (panel?.getAttribute('aria-hidden') === 'true') continue;
      copyRange.selectNodeContents(element);
      const { left, top, right, bottom, width, height: lineHeight } = copyRange.getBoundingClientRect();
      if (!width || !lineHeight || top > height || bottom < 0 ||
        !points.some(([x, y]) => x >= left - 12 && x <= right + 12 && y >= top - 12 && y <= bottom + 12)) continue;

      // Lower the highlight where it passes lettering, with a soft transition on each side.
      context.save();
      context.globalCompositeOperation = 'destination-out';
      context.translate(left + width / 2, top + lineHeight / 2);
      context.scale(width / 2 + 12, lineHeight / 2 + 11);
      const shade = context.createRadialGradient(0, 0, .35, 0, 0, 1.25);
      shade.addColorStop(0, '#000b');
      shade.addColorStop(.63, '#0009');
      shade.addColorStop(1, '#0000');
      context.fillStyle = shade;
      context.fillRect(-1.25, -1.25, 2.5, 2.5);
      context.restore();
    }
  }

  return {
    measure,
    trace,
    decorate,
    softenUnderCopy,
    start: () => routeStart,
    destination: () => destination,
    setLanded: (landed) => terminal.toggleAttribute('data-thread-landed', landed),
    cleanup() {
      statement.style.removeProperty('--thread-feature-progress');
      terminal.removeAttribute('data-thread-landed');
    },
  };
}
