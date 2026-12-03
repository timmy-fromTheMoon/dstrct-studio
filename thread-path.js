const mix = (from, to, phase) => from + (to - from) * phase;

export function appendThreadCurve(points, a, b, end, amount = 1) {
  if (amount <= 0) return;
  const start = points.at(-1);
  const pixels = Math.hypot(a[0] - start[0], a[1] - start[1]) +
    Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(end[0] - b[0], end[1] - b[1]);
  const steps = Math.max(2, Math.ceil(pixels * amount / 10));
  for (let index = 1; index <= steps; index++) {
    const t = amount * index / steps;
    const s = 1 - t;
    points.push([
      s ** 3 * start[0] + 3 * s ** 2 * t * a[0] + 3 * s * t ** 2 * b[0] + t ** 3 * end[0],
      s ** 3 * start[1] + 3 * s ** 2 * t * a[1] + 3 * s * t ** 2 * b[1] + t ** 3 * end[1],
    ]);
  }
}

export function appendThreadLine(points, end) {
  const [x, y] = points.at(-1);
  const steps = Math.max(1, Math.ceil(Math.hypot(end[0] - x, end[1] - y) / 10));
  for (let index = 1; index <= steps; index++) {
    points.push([mix(x, end[0], index / steps), mix(y, end[1], index / steps)]);
  }
}

export function visibleThread(points, top, bottom, scroll) {
  const visible = [];
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index];
    const [previousX, previousY] = points[index - 1];
    if (y < top) continue;
    if (!visible.length && previousY <= bottom) visible.push([previousX, previousY - scroll]);
    if (y > bottom) {
      if (previousY < bottom) visible.push([mix(previousX, x, (bottom - previousY) / (y - previousY)), bottom - scroll]);
      break;
    }
    visible.push([x, y - scroll]);
  }
  return visible;
}

// Fast pointer moves can cross the ink between events, so intersect the entire mouse stroke.
export function threadIntersection(points, from, to) {
  const rx = to[0] - from[0];
  const ry = to[1] - from[1];
  if (Math.hypot(rx, ry) < 2) return null;
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index - 1];
    const sx = points[index][0] - x;
    const sy = points[index][1] - y;
    const determinant = rx * sy - ry * sx;
    if (Math.abs(determinant) < .01) continue;
    const dx = x - from[0];
    const dy = y - from[1];
    const mouse = (dx * sy - dy * sx) / determinant;
    const line = (dx * ry - dy * rx) / determinant;
    if (mouse >= 0 && mouse <= 1 && line >= 0 && line <= 1) return [x + sx * line, y + sy * line];
  }
  return null;
}

function wavePoint(points, index, pulse, age, scroll) {
  const [x, y] = points[index];
  if (!pulse || index === 0 || index === points.length - 1) return [x, y];
  const distance = Math.hypot(x - pulse.x, y + scroll - pulse.y);
  if (distance > 160) return [x, y];
  const before = points[index - 1];
  const after = points[index + 1];
  const dx = after[0] - before[0];
  const dy = after[1] - before[1];
  const tangent = Math.max(1, Math.hypot(dx, dy));
  const displacement = Math.sin(distance * .12 - age * 26) * 5.2 * Math.exp(-distance / 45 - age * 5.2);
  return [x - dy / tangent * displacement, y + dx / tangent * displacement];
}

export function paintThread(context, points, { width, height, scroll, pulse, age, tip }) {
  if (points.length < 2) return;
  const ink = context.createLinearGradient(0, -height * .08, width, height * .93);
  ink.addColorStop(0, '#9debd4');
  ink.addColorStop(.42, '#a0b7f1');
  ink.addColorStop(.72, '#8784d5');
  ink.addColorStop(1, '#acfae5');
  const weight = width <= 650 ? 2 : 2.45;
  context.beginPath();
  context.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) {
    context.lineTo(...wavePoint(points, index, pulse, age, scroll));
  }
  context.strokeStyle = ink;
  context.globalAlpha = .15;
  context.lineWidth = weight + 4.5;
  context.stroke();
  context.globalAlpha = .89;
  context.lineWidth = weight;
  context.stroke();
  context.globalAlpha = 1;
  if (tip) {
    context.fillStyle = '#b7fae3';
    context.beginPath();
    context.arc(...points.at(-1), weight * 1.15, 0, Math.PI * 2);
    context.fill();
  }
  if (pulse) {
    const y = pulse.y - scroll;
    context.globalAlpha = Math.max(0, (.5 - age) * 1.1);
    context.lineWidth = 1;
    context.strokeStyle = '#c9ffe8';
    context.beginPath();
    context.arc(pulse.x, y, 4 + age * 66, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }
}
