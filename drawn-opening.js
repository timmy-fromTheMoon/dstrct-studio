import { appendThreadCurve, appendThreadLine } from './thread-path.js?v=quiet-thread';

const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
export function cue(value, start, end) {
  const amount = clamp((value - start) / (end - start));
  return amount * amount * (3 - 2 * amount);
}

const centre = ({ left, top, width, height }) => [left + width / 2, top + height / 2];
const mix = ([x, y], [nextX, nextY], amount) => [lerp(x, nextX, amount), lerp(y, nextY, amount)];

function gradient(context, [x, y], [nextX, nextY]) {
  const ink = context.createLinearGradient(x, y, nextX, nextY);
  ink.addColorStop(0, '#8284d4');
  ink.addColorStop(.52, '#a3c6f7');
  ink.addColorStop(1, '#a8f3d9');
  return ink;
}

function stroke(context, start, end, opacity, weight) {
  context.strokeStyle = gradient(context, start, end);
  context.lineWidth = weight + 4;
  context.globalAlpha = opacity * .12;
  context.stroke();
  context.lineWidth = weight;
  context.globalAlpha = opacity;
  context.stroke();
  context.globalAlpha = 1;
}

// Draw a partial cubic with an exact moving endpoint, so it can light the next node.
function curve(context, from, controlOne, controlTwo, to, amount, opacity, weight, spark = false) {
  if (amount <= 0 || opacity <= 0) return;
  const a = mix(from, controlOne, amount);
  const b = mix(controlOne, controlTwo, amount);
  const c = mix(controlTwo, to, amount);
  const d = mix(a, b, amount);
  const tip = mix(d, mix(b, c, amount), amount);
  context.beginPath();
  context.moveTo(...from);
  context.bezierCurveTo(...a, ...d, ...tip);
  stroke(context, from, to, opacity, weight);
  if (spark && amount < .995) {
    context.globalAlpha = opacity;
    context.fillStyle = '#c9ffe8';
    context.beginPath();
    context.arc(...tip, weight * 1.15, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }
}

function outline(context, vertices, amount, opacity, weight) {
  if (amount <= 0 || opacity <= 0) return;
  const lengths = vertices.slice(1).map(([x, y], index) => Math.hypot(x - vertices[index][0], y - vertices[index][1]));
  let distance = lengths.reduce((total, length) => total + length, 0) * amount;
  context.beginPath();
  context.moveTo(...vertices[0]);
  for (const [index, length] of lengths.entries()) {
    context.lineTo(...mix(vertices[index], vertices[index + 1], Math.min(distance / Math.max(length, .01), 1)));
    distance -= length;
    if (distance <= 0) break;
  }
  stroke(context, vertices[0], vertices[Math.floor(vertices.length / 2)], opacity, weight);
}

function frameVertices({ left, right, top, bottom, width, height }) {
  return [
    [left, top], [left + width * .76, top], [right, top + height * .24],
    [right, bottom], [left + width * .24, bottom], [left, top + height * .76], [left, top],
  ];
}

function setNodeVisible(node, active) {
  const hidden = String(!active);
  if (node.getAttribute('aria-hidden') !== hidden) node.setAttribute('aria-hidden', hidden);
  node.toggleAttribute('data-node-active', active);
}

export function createDrawnOpening(opener, context) {
  const stage = opener?.querySelector('.opener-stage');
  const diagram = stage?.querySelector('[data-drawn-diagram]');
  const hub = stage?.querySelector('[data-drawn-hub]');
  const art = stage?.querySelector('[data-drawn-frame]');
  const rule = stage?.querySelector('[data-drawn-rule]');
  const copy = stage?.querySelector('.opener-copy');
  const nodes = [...(diagram?.querySelectorAll('[data-drawn-node]') ?? [])].map((node) => ({
    node,
    pin: node.querySelector('[data-node-pin]'),
  }));
  if (!stage || !diagram || !hub || !art || !rule || !copy || nodes.length === 0 || nodes.some(({ pin }) => !pin)) return null;

  function read(headerHeight) {
    const section = opener.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    return {
      frame,
      progress: clamp((headerHeight - section.top) / Math.max(1, section.height - frame.height)),
      exit: cue(headerHeight - frame.top, 0, frame.height * .6),
    };
  }

  function paint({ scene, height, filmEnd, filmHeight, scroll, dot, trackX }) {
    const { frame, progress, exit } = scene;
    const originProgress = cue(scroll, 8, filmHeight * .46);
    const origin = centre(dot);
    const launch = [trackX, filmEnd - scroll];
    const points = [];
    if (launch[1] > -28) {
      const drop = Math.max(15, launch[1] - origin[1]);
      points.push(origin);
      appendThreadCurve(points, [origin[0] + drop * .025, origin[1] + drop * .42],
        [launch[0], launch[1] - drop * .39], launch, originProgress);
    } else {
      points.push([trackX, -28]);
    }

    if (frame.top >= height + 12 || frame.bottom <= 0) {
      hideControls();
      if (originProgress >= .999) appendThreadLine(points, [trackX, Math.min(frame.top, height + 32)]);
      return { points, complete: false };
    }
    const point = centre(hub.getBoundingClientRect());
    const field = diagram.getBoundingClientRect();
    const ruleBox = rule.getBoundingClientRect();
    const copyBox = copy.getBoundingClientRect();
    const silhouette = frameVertices(art.getBoundingClientRect());
    const terminals = nodes.map(({ pin }) => centre(pin.getBoundingClientRect()));
    const arrival = cue(height - frame.top, 0, Math.min(height * .77, frame.height * .84)) *
      cue(scroll, filmHeight * .46, filmHeight * .59);
    const alpha = 1 - exit;
    const title = cue(progress, .05, .26);
    const frameBuild = cue(progress, .24, .65);

    stage.style.setProperty('--route-copy', title.toFixed(3));
    stage.style.setProperty('--route-art', cue(progress, .32, .62).toFixed(3));
    stage.style.setProperty('--route-hub', cue(arrival, .70, .97).toFixed(3));
    stage.style.setProperty('--route-exit', exit.toFixed(3));

    const departure = cue(progress, .52, .94);
    if (originProgress >= .999) {
      const handleX = Math.min(field.width * .15, point[0] * .38);
      const handleY = Math.min(frame.height * .17, (frame.bottom - point[1]) * .36);
      appendThreadLine(points, [trackX, frame.top]);
      appendThreadCurve(points, [trackX, lerp(frame.top, point[1], .45)],
        [point[0] + handleX, point[1] - handleY], point, arrival);
      if (arrival >= .999 && departure > 0) {
        appendThreadCurve(points, [point[0] - handleX, point[1] + handleY],
          [trackX, lerp(point[1], frame.bottom, .58)], [trackX, frame.bottom], departure);
      }
    }

    context.save();
    context.beginPath();
    context.rect(frame.left, Math.max(0, frame.top), frame.width, Math.min(height, frame.bottom) - Math.max(0, frame.top));
    context.clip();

    const radial = cue(progress, .015, .27);
    if (radial > 0 && radial < 1) {
      context.globalAlpha = Math.sin(radial * Math.PI) * .46 * alpha;
      context.strokeStyle = '#b7f9e3';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(...point, 4 + radial * 26, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }

    const narrow = field.top >= copyBox.bottom - 12;
    const titleCorner = [narrow ? Math.max(ruleBox.right, Math.min(point[0], field.right)) : copyBox.right + 18, ruleBox.top];
    curve(context, point, [point[0], lerp(point[1], titleCorner[1], .58)], [titleCorner[0], titleCorner[1]],
      titleCorner, cue(progress, .018, .155), alpha * .65, 1.35, true);
    outline(context, [titleCorner, [ruleBox.right, ruleBox.top], [ruleBox.left, ruleBox.top]],
      cue(progress, .105, .29), alpha * .83, 1.35);

    nodes.forEach(({ node }, index) => {
      const terminal = terminals[index];
      const drawn = cue(progress, .09 + index * .072, .36 + index * .092);
      const landed = cue(drawn, .79, 1);
      context.globalAlpha = cue(arrival, .72, 1) * (1 - landed) * alpha * .52;
      context.strokeStyle = '#b7cef5';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(...terminal, 4.5, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
      node.style.setProperty('--node-reveal', landed.toFixed(3));
      setNodeVisible(node, drawn > .96 && alpha > .44);
      const horizontal = lerp(point[0], terminal[0], .64);
      curve(context, point, [horizontal, point[1]], [horizontal, terminal[1]], terminal,
        drawn, alpha * .79, 1.55, true);
    });

    const framePath = [point, ...silhouette];
    outline(context, framePath, frameBuild, alpha * .87, 1.6);
    context.restore();

    return { points, complete: departure >= .999 && arrival >= .999 };
  }

  function hideControls() {
    for (const { node } of nodes) setNodeVisible(node, false);
  }

  return {
    read,
    paint,
    hideControls,
    cleanup() {
      for (const name of ['copy', 'art', 'hub', 'exit']) stage.style.removeProperty(`--route-${name}`);
      for (const { node } of nodes) {
        node.style.removeProperty('--node-reveal');
        setNodeVisible(node, false);
      }
    },
  };
}
