const mix = (from, to, phase) => from + (to - from) * phase;

export function appendThreadCurve(points, a, b, end, amount = 1) {
  if (amount <= 0) return;
  const start = points.at(-1);
  const pixels = Math.hypot(a[0] - start[0], a[1] - start[1]) +
    Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(end[0] - b[0], end[1] - b[1]);
  const steps = Math.max(2, Math.ceil(pixels * amount / 6));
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

// Match the tangents at each waypoint while keeping both coordinates between adjacent waypoints.
export function sampleThreadRoute(waypoints) {
  const segments = waypoints.slice(1).map(([x, y], index) => {
    const [previousX, previousY] = waypoints[index];
    return (x - previousX) / (y - previousY);
  });
  const tangents = waypoints.map((_, index) => {
    const before = segments[index - 1];
    const after = segments[index];
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  });
  const points = [waypoints[0]];
  for (let index = 1; index < waypoints.length; index++) {
    const [x, y] = waypoints[index - 1];
    const [nextX, nextY] = waypoints[index];
    const height = (nextY - y) / 3;
    appendThreadCurve(points, [x + tangents[index - 1] * height, y + height],
      [nextX - tangents[index] * height, nextY - height], waypoints[index]);
  }
  return points;
}

function indexAtY(points, y) {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle][1] < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function threadXAt(points, y, index = indexAtY(points, y)) {
  if (index === 0 || y >= points.at(-1)[1]) return points[index][0];
  const [x, top] = points[index - 1];
  const [nextX, bottom] = points[index];
  return mix(x, nextX, (y - top) / (bottom - top));
}

export function visibleThread(points, top, bottom, scroll) {
  if (points.length < 2) return [];
  const start = Math.max(top, points[0][1]);
  const end = Math.min(bottom, points.at(-1)[1]);
  if (start >= end) return [];

  const index = indexAtY(points, start);
  const visible = [[threadXAt(points, start, index), start - scroll]];
  for (let next = index; next < points.length && points[next][1] < end; next++) {
    if (points[next][1] > start) visible.push([points[next][0], points[next][1] - scroll]);
  }
  visible.push([threadXAt(points, end), end - scroll]);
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
  // Keep pointer feedback as a soft acknowledgement instead of a second
  // animation system. The route should stay readable while the cursor is
  // moving through the page.
  const displacement = Math.sin(distance * .1 - age * 18) * 1.8 * Math.exp(-distance / 54 - age * 4.6);
  return [x - dy / tangent * displacement, y + dx / tangent * displacement];
}

export function paintThread(context, points, { width, height, scroll, pulse, age, tip, alpha = 1 }) {
  if (points.length < 2) return;
  const ink = context.createLinearGradient(0, -height * .08, width, height * .93);
  ink.addColorStop(0, '#9debd4');
  ink.addColorStop(.42, '#a0b7f1');
  ink.addColorStop(.72, '#8784d5');
  ink.addColorStop(1, '#acfae5');
  const weight = width <= 650 ? 1.25 : 1.5;
  context.beginPath();
  context.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) {
    context.lineTo(...wavePoint(points, index, pulse, age, scroll));
  }
  context.strokeStyle = ink;
  context.globalAlpha = .045*alpha;
  context.lineWidth = weight + 4.5;
  context.stroke();
  context.globalAlpha = .8*alpha;
  context.lineWidth = weight;
  context.stroke();
  context.globalAlpha = 1;
  if (tip > 0) {
    context.globalAlpha = tip;
    context.fillStyle = '#b7fae3';
    context.beginPath();
    context.arc(...points.at(-1), weight * 1.15, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }
  if (pulse) {
    const y = pulse.y - scroll;
    context.globalAlpha = Math.max(0, (.38 - age) * .8);
    context.lineWidth = 1;
    context.strokeStyle = '#c9ffe8';
    context.beginPath();
    context.arc(pulse.x, y, 4 + age * 38, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }
}
