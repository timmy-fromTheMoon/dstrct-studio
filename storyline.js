import { appendThreadCurve, appendThreadLine } from './thread-path.js';

const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a + (b - a) * t;
const spiralAngle = -.02;

export function cue(value, start, end) {
  const amount = clamp((value - start) / (end - start));
  return amount * amount * (3 - 2 * amount);
}

const centre = ({ left, top, width, height }) => [left + width / 2, top + height / 2];

function pinProgress(section, stage, tallScreen) {
  return clamp(-section.top / Math.max(tallScreen * .3, section.height - stage.height));
}

function gatherCurve(points, centrePoint, radius, amount) {
  const [x, y] = centrePoint;
  const limit = Math.ceil(210 * amount);
  for (let index = 1; index <= limit; index++) {
    const progress = Math.min(amount, index / 210);
    const angle = spiralAngle + progress * Math.PI * 4.65;
    const distance = radius * Math.pow(1 - progress, 1.13);
    points.push([x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * .77]);
  }
}

export function createStoryline(context) {
  const deck = document.querySelector('#story-deck');
  const deckStage = deck?.querySelector('.opener-stage');
  const deckPin = deckStage?.querySelector('[data-story-deck-pin]');
  const gather = document.querySelector('#gather');
  const gatherStage = gather?.querySelector('.story-gather-stage');
  const gatherPin = gatherStage?.querySelector('[data-story-gather-pin]');
  const lab = document.querySelector('#tools');
  const labPin = lab?.querySelector('[data-story-lab-pin]');
  const labMap = lab?.querySelector('.story-lab-map');
  const labStage = lab?.querySelector('.story-lab-stage');
  if (!deckStage || !deckPin || !gatherStage || !gatherPin || !labPin || !labMap || !labStage) return null;

  function drawSheetConnection(pin, progress) {
    const activeStep = deck.querySelector('[data-story-step][aria-current]');
    const sheet = document.getElementById(activeStep?.getAttribute('aria-controls'))?.querySelector('.story-sheet--front');
    if (!sheet || progress <= 0) return;
    const { top, right, bottom, width } = sheet.getBoundingClientRect();
    const cornerX = right - width * .12;
    const cornerY = top + Math.min(bottom - top, width) * .16;
    const line = [pin];
    appendThreadCurve(line, [pin[0] - 14, pin[1] + 7], [right + 12, cornerY], [right, cornerY],
      cue(progress, 0, .66));
    if (progress >= .66) {
      appendThreadLine(line, [lerp(right, cornerX, cue(progress, .66, 1)), lerp(cornerY, top, cue(progress, .66, 1))]);
    }
    context.globalAlpha = .52;
    context.lineWidth = 1.2;
    context.strokeStyle = '#b7eee2';
    context.beginPath();
    context.moveTo(...line[0]);
    for (const point of line.slice(1)) context.lineTo(...point);
    context.stroke();
    context.globalAlpha = 1;
  }

  function draw({ width, height, filmEnd, filmHeight, scroll, dot, trackX }) {
    const stage = deckStage.getBoundingClientRect();
    const spiral = gatherStage.getBoundingClientRect();
    const labBounds = lab.getBoundingClientRect();
    const [hubX, hubY] = centre(labPin.getBoundingClientRect());
    const [spiralX, spiralY] = centre(gatherPin.getBoundingClientRect());
    const [deckX, deckY] = centre(deckPin.getBoundingClientRect());
    const deckProgress = pinProgress(deck.getBoundingClientRect(), stage, height);
    const spiralProgress = pinProgress(gather.getBoundingClientRect(), spiral, height);
    const originProgress = cue(scroll, 8, filmHeight * .42);
    const spiralProgressDrawn = cue(spiralProgress, .025, .67);
    const labArrival = cue(height - labBounds.top, height * .13, Math.max(height * .70, hubY - labBounds.top + height * .08));
    const bloom = cue(labArrival, .82, 1);
    const points = [];

    gatherStage.style.setProperty('--gather-pull', cue(spiralProgress, .025, .67).toFixed(3));
    gatherStage.style.setProperty('--gather-pin', cue(spiralProgressDrawn, .83, 1).toFixed(3));
    lab.style.setProperty('--lab-bloom', bloom.toFixed(3));

    // Choose the earliest visible handoff. Above the viewport the rail can start offscreen.
    if (labBounds.bottom <= 0) return { points, complete: true, end: labBounds.bottom };
    if (spiral.bottom <= -32) {
      points.push([trackX, Math.max(-35, labBounds.top)]);
    } else {
      const launch = filmEnd - scroll;
      if (stage.bottom <= -32) {
        points.push([trackX, Math.max(-35, spiral.top)]);
      } else {
        if (launch > -28) {
          const [x, y] = centre(dot);
          const drop = Math.max(20, launch - y);
          points.push([x, y]);
          appendThreadCurve(points, [x + drop * .06, y + drop * .61],
            [trackX, launch - drop * .54], [trackX, launch], originProgress);
          if (originProgress < .999 || stage.top > height + 10) return { points };
        } else {
          points.push([trackX, Math.min(-28, stage.top)]);
        }

        const deckArrival = cue(height - stage.top, height * .04, height * .54);
        const startY = stage.top + (deckY - stage.top) * .22;
        const angleX = Math.max(deckX, trackX - width * .09);
        appendThreadLine(points, [trackX, stage.top]);
        appendThreadCurve(points, [trackX, startY], [angleX, deckY], [deckX, deckY], deckArrival);
        if (deckArrival < .999) return { points };
        if (deckY > 0) drawSheetConnection([deckX, deckY], cue(deckProgress, -.15, .20));

        const deckExit = cue(deckProgress, .50, .92);
        appendThreadCurve(points, [deckX, lerp(deckY, stage.bottom, .50)],
          [trackX, stage.bottom - stage.height * .15], [trackX, stage.bottom], deckExit);
        if (deckExit < .999 || spiral.top > height + 10) return { points };
        appendThreadLine(points, [trackX, spiral.top]);
      }

      const radius = Math.max(52, Math.min(width * .32, spiral.height * .44, 335));
      const verge = [spiralX + radius * Math.cos(spiralAngle), spiralY + radius * Math.sin(spiralAngle) * .77];
      const spiralArrival = cue(height - spiral.top, height * .05, height * .56);
      appendThreadCurve(points, [trackX, spiral.top + spiral.height * .17],
        [verge[0] + radius * .04, verge[1] - radius * .40], verge, spiralArrival);
      if (spiralArrival < .999) return { points };
      gatherCurve(points, [spiralX, spiralY], radius, spiralProgressDrawn);
      if (spiralProgressDrawn < .999) return { points };

      const spiralExit = cue(spiralProgress, .72, .99);
      appendThreadCurve(points, [spiralX + radius * .57, spiralY + radius * .63],
        [trackX, spiral.bottom - spiral.height * .14], [trackX, spiral.bottom], spiralExit);
      if (spiralExit < .999 || labBounds.top > height + 10) return { points };
      appendThreadLine(points, [trackX, labBounds.top]);
    }

    // Keep the trunk out of the tools' text and aligned to the field's real centre.
    const map = labMap.getBoundingClientRect();
    const demo = labStage.getBoundingClientRect();
    const stacked = demo.top >= map.bottom - 12;
    const gateX = stacked ? trackX - 10 : (map.right + demo.left) / 2;
    const gateY = stacked ? hubY + 10 : Math.max(labBounds.top + 75, demo.top - 18);
    appendThreadCurve(points, [trackX, lerp(labBounds.top, gateY, .70)],
      [gateX + (stacked ? 7 : 50), gateY - 39], [gateX, gateY], cue(labArrival, 0, .62));
    if (labArrival < .62) return { points };
    const turnY = hubY + 20;
    const turnX = gateX - (stacked ? 32 : 30);
    appendThreadCurve(points, [gateX - 7, gateY + (stacked ? 18 : (turnY - gateY) * .65)],
      [turnX + 16, turnY + 2], [turnX, turnY], cue(labArrival, .62, .79));
    if (labArrival < .79) return { points };
    appendThreadCurve(points, [lerp(turnX, hubX, .46), turnY], [hubX + 44, hubY + 11],
      [hubX, hubY], cue(labArrival, .79, 1));
    if (labArrival < .999) return { points };
    const labExit = cue(-labBounds.top, height * .25, Math.max(height * .54, labBounds.height - height * .54));
    const leftRail = Math.max(8, Math.min(20, width * .016));
    const floor = labBounds.bottom - Math.min(52, height * .078);
    appendThreadCurve(points, [hubX - 34, hubY + 26], [leftRail, hubY + 46],
      [leftRail, floor], cue(labExit, 0, .66));
    if (labExit >= .66) {
      appendThreadCurve(points, [leftRail, floor + 47], [trackX, floor + 9],
        [trackX, labBounds.bottom], cue(labExit, .66, 1));
    }
    return { points, complete: labExit >= .999, end: labBounds.bottom };
  }

  return {
    draw,
    exit: lab,
    cleanup() {
      gatherStage.style.removeProperty('--gather-pull');
      gatherStage.style.removeProperty('--gather-pin');
      lab.style.removeProperty('--lab-bloom');
    },
  };
}
