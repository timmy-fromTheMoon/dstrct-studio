const symbols = ['<', '>', '{', '}', '[', ']', '/', ';', ':', '#', '.', '=', '&', '+', '*', '?', '_', '(', ')', '!', '%', '|', '=>', '//', '&&', '!='];
const inks = [
  { fill: '#a9e7c9', ink: '#192a25', edge: '#74bb9e' },
  { fill: '#b2a1e8', ink: '#262047', edge: '#7766aa' },
  { fill: '#a9c8e8', ink: '#1d293d', edge: '#6f8eab' },
  { fill: '#eeeae0', ink: '#28282d', edge: '#b1a99e' },
  { fill: '#343540', ink: '#e8e3f2', edge: '#727185' },
  { fill: '#848af0', ink: '#1b1b38', edge: '#57599e' },
];
const step = 1 / 120;
const gravity = 1450;
const maxSpeed = 1000;
const spriteMargin = 5;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function outline(context, points, offsetX = 0, offsetY = 0) {
  const first = points[0];
  const last = points.at(-1);
  context.beginPath();
  context.moveTo((first.x + last.x) / 2 + offsetX, (first.y + last.y) / 2 + offsetY);
  for (const [index, point] of points.entries()) {
    const next = points[(index + 1) % points.length];
    context.quadraticCurveTo(point.x + offsetX, point.y + offsetY, (point.x + next.x) / 2 + offsetX, (point.y + next.y) / 2 + offsetY);
  }
  context.closePath();
}

function printDisc(ball, density) {
  const { radius, ink, glyph, index } = ball;
  const random = randomSource((index + 17) * 87553);
  const sprite = document.createElement('canvas');
  const size = Math.ceil(2 * (radius + spriteMargin) * density);
  sprite.width = sprite.height = size;
  const context = sprite.getContext('2d');
  context.setTransform(density, 0, 0, density, size / 2, size / 2);

  const points = Array.from({ length: 20 }, (_, i) => {
    const angle = i * Math.PI / 10;
    const distance = radius - .5 + (random() - .5) * 2.45;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
  outline(context, points, 1.8, 1.25);
  context.fillStyle = ink.edge;
  context.fill();

  outline(context, points);
  context.fillStyle = ink.fill;
  context.fill();
  context.strokeStyle = ink.ink;
  context.lineWidth = 1.15;
  context.stroke();
  context.save();
  context.clip();

  // Tiny ink flecks, baked into each disc so they move with the print.
  context.fillStyle = ink.ink;
  for (let i = 0; i < 165; i += 1) {
    context.globalAlpha = .06 + random() * .23;
    const size = .35 + random() * .95;
    context.fillRect((random() - .5) * radius * 2, (random() - .5) * radius * 2, size, size * .72);
  }

  context.globalAlpha = 1;
  context.font = `700 ${Math.round(radius * (glyph.length > 1 ? .85 : 1.23))}px 'IBM Plex Mono', ui-monospace, monospace`;
  context.textAlign = 'center';
  const metrics = context.measureText(glyph);
  const middle = ((metrics.actualBoundingBoxAscent ?? radius / 2) - (metrics.actualBoundingBoxDescent ?? 0)) / 2;
  context.fillStyle = ink.edge;
  context.fillText(glyph, 1.55, middle + 1.25);
  context.fillStyle = ink.ink;
  context.fillText(glyph, 0, middle);
  context.restore();
  return sprite;
}

function contain(ball, width, height) {
  const { radius } = ball;
  if (ball.x < radius || ball.x > width - radius) {
    ball.x = clamp(ball.x, radius, width - radius);
    ball.vx = (ball.x === radius ? 1 : -1) * Math.abs(ball.vx) * .63;
  }
  if (ball.y < radius) {
    ball.y = radius;
    ball.vy = Math.abs(ball.vy) * .5;
  }
  if (ball.y > height - radius) {
    ball.y = height - radius;
    ball.vy = ball.vy > 28 ? -ball.vy * .54 : Math.min(0, ball.vy);
    ball.vx *= .965;
    ball.spin += (ball.vx / radius - ball.spin) * .26;
  }
}

function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distanceSquared = dx * dx + dy * dy;
  const spacing = a.radius + b.radius;
  if (distanceSquared >= spacing * spacing) return;

  const distance = Math.sqrt(distanceSquared);
  const nx = distance > .0001 ? dx / distance : 1;
  const ny = distance > .0001 ? dy / distance : 0;
  const shareA = a.inverseMass / (a.inverseMass + b.inverseMass);
  const shareB = 1 - shareA;
  const overlap = Math.max(0, spacing - distance - .12) * .86;
  a.x -= nx * overlap * shareA;
  a.y -= ny * overlap * shareA;
  b.x += nx * overlap * shareB;
  b.y += ny * overlap * shareB;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const approach = rvx * nx + rvy * ny;
  if (approach >= 0) return;

  const impulse = -approach * (approach < -40 ? 1.66 : 1);
  a.vx -= impulse * nx * shareA;
  a.vy -= impulse * ny * shareA;
  b.vx += impulse * nx * shareB;
  b.vy += impulse * ny * shareB;

  const slip = rvx * -ny + rvy * nx - a.spin * a.radius - b.spin * b.radius;
  const friction = clamp(slip * .1, -impulse * .18, impulse * .18);
  a.vx -= friction * ny * shareA;
  a.vy += friction * nx * shareA;
  b.vx += friction * ny * shareB;
  b.vy -= friction * nx * shareB;
  a.spin += 2 * friction * shareA / a.radius;
  b.spin += 2 * friction * shareB / b.radius;
}

function moveBall(ball, pointer) {
  ball.vy += gravity * step;
  if (pointer) {
    const dx = ball.x - pointer.x;
    const dy = ball.y - pointer.y;
    const distance = Math.hypot(dx, dy);
    const range = ball.radius + 78;
    if (distance < range) {
      const kick = 4200 * (1 - distance / range) ** 2 * step;
      const nx = distance > .01 ? dx / distance : 1;
      const ny = distance > .01 ? dy / distance : 0;
      ball.vx += nx * kick;
      ball.vy += ny * kick;
      ball.spin += nx * kick * .022;
    }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > maxSpeed) {
    ball.vx *= maxSpeed / speed;
    ball.vy *= maxSpeed / speed;
  }
  ball.vx *= .998;
  ball.spin = clamp(ball.spin * .99, -13, 13);
  ball.x += ball.vx * step;
  ball.y += ball.vy * step;
  ball.angle += ball.spin * step;
}

export function mountGlyphPit({ reducedMotion } = {}) {
  const pit = document.querySelector('.glyph-pit');
  const field = pit?.querySelector('.glyph-pit-field');
  const canvas = field?.querySelector('.glyph-pit-canvas');
  const stir = pit?.querySelector('.glyph-pit-stir');
  const context = canvas?.getContext('2d');
  if (!field || !context || !stir) return () => {};

  const systemMotion = typeof reducedMotion === 'object' && reducedMotion
    ? reducedMotion
    : window.matchMedia('(prefers-reduced-motion: reduce)');
  const random = randomSource(140379);
  let balls = [];
  let width = 0;
  let height = 0;
  let density = 1;
  let nearby = !('IntersectionObserver' in window);
  let enabled = false;
  let disposed = false;
  let frame = 0;
  let lastFrame;
  let accumulated = 0;
  let awakeUntil = 0;
  let pointer;

  function draw() {
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width + 1, height + 1);
    for (const ball of balls) {
      const size = ball.sprite.width / density;
      context.save();
      context.translate(ball.x, ball.y);
      context.rotate(ball.angle);
      context.drawImage(ball.sprite, -size / 2, -size / 2, size, size);
      context.restore();
    }
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = undefined;
    accumulated = 0;
  }

  function schedule() {
    if (enabled && nearby && !document.hidden && width && !frame) {
      frame = requestAnimationFrame(tick);
    }
  }

  function wake(milliseconds) {
    awakeUntil = Math.max(awakeUntil, performance.now() + milliseconds);
    schedule();
  }

  function tick(now) {
    frame = 0;
    accumulated += Math.min(.04, (now - (lastFrame ?? now)) / 1000);
    lastFrame = now;
    const influence = pointer && now < pointer.until ? pointer : null;

    for (; accumulated >= step; accumulated -= step) {
      for (const ball of balls) moveBall(ball, influence);
      for (let pass = 0; pass < 2; pass += 1) {
        for (const [index, ball] of balls.entries()) {
          for (let other = index + 1; other < balls.length; other += 1) collide(ball, balls[other]);
          contain(ball, width, height);
        }
      }
    }
    draw();
    if (now < awakeUntil) schedule();
    else pause();
  }

  function renderSprites() {
    for (const ball of balls) ball.sprite = printDisc(ball, density);
    draw();
  }

  function resize() {
    if (!enabled) return;
    const nextWidth = field.clientWidth;
    const nextHeight = field.clientHeight;
    const nextDensity = Math.min(window.devicePixelRatio || 1, 2);
    if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height && nextDensity === density)) return;

    const count = nextWidth < 560 ? 22 : nextWidth < 900 ? 29 : 35;
    const size = Math.min(39, Math.max(18, nextWidth * .039 + 8));
    const previous = balls;
    balls = Array.from({ length: count }, (_, index) => {
      const spread = .77 + ((index * 7) % 29) / 62;
      const radius = size * spread;
      const original = previous[index];
      return {
        radius,
        index,
        inverseMass: 1 / (radius * radius),
        glyph: symbols[index % symbols.length],
        ink: inks[(index + Math.floor(index / inks.length)) % inks.length],
        x: original ? clamp(original.x * nextWidth / width, radius, nextWidth - radius)
          : radius + (nextWidth - radius * 2) * (((index + .5) * .618034) % 1),
        y: original ? clamp(original.y * nextHeight / height, radius, nextHeight - radius)
          : radius + (nextHeight - radius * 2) * (.08 + ((index * 11) % 17) / 23),
        vx: original?.vx ?? (random() - .5) * 75,
        vy: original?.vy ?? random() * 70,
        angle: original?.angle ?? (random() - .5) * .62,
        spin: original?.spin ?? (random() - .5) * 3.2,
      };
    });
    width = nextWidth;
    height = nextHeight;
    density = nextDensity;
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    renderSprites();
    wake(3900);
  }

  function movePointer(event) {
    if (!enabled || !nearby || !event.isPrimary) return;
    const bounds = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top, until: performance.now() + 140 };
    wake(3100);
  }

  function clearPointer() {
    pointer = undefined;
  }

  // Sweep the full distance between frames, even during a fast flick.
  // Impulse is proportional to distance travelled, independent of refresh rate.
  function brush({detail:{px,py,dx,dy}}) {
    if (!enabled || !nearby) return;
    const distance = Math.hypot(dx,dy);
    if (!distance || distance > height*.5) return;
    for (const ball of balls) {
      const k=clamp(((px-ball.x)*dx+(py-ball.y)*dy)/(distance*distance),0,1);
      const x=ball.x-px+k*dx, y=ball.y-py+k*dy;
      const radius=Math.hypot(x,y);
      const range=ball.radius*2.2;
      if(radius>=range)continue;
      const force=Math.min(distance,range)*9*(1-radius/range)**2;
      const push=x/Math.max(1,radius)+dx/distance*.38;
      ball.vx+=push*force;
      ball.vy-=force*(.78+Math.max(0,-y)/range);
      ball.spin+=push*force*.022;
    }
    wake(2300);
  }

  function stirPit() {
    if (!enabled) return;
    for (const ball of balls) {
      ball.vx = (random() - .5) * 650;
      ball.vy = -320 - random() * 500;
      ball.spin = (random() - .5) * 15;
    }
    wake(5100);
  }

  function updateVisibility() {
    if (!nearby || document.hidden) {
      clearPointer();
      pause();
    } else if (balls.some((ball) => Math.abs(ball.vy) > 20 || Math.abs(ball.vx) > 20)) {
      wake(2800);
    }
  }

  function updateMotion() {
    enabled = reducedMotion !== true && !systemMotion.matches;
    pit.classList.toggle('has-live-pit', enabled);
    stir.hidden = !enabled;
    if (enabled) {
      resize();
      wake(3900);
    } else {
      clearPointer();
      pause();
    }
  }

  const intersection = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    updateVisibility();
  }, { rootMargin: '80px 0px' }) : null;
  const layout = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
  intersection?.observe(field);
  layout?.observe(field);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', updateVisibility);
  systemMotion.addEventListener?.('change', updateMotion);
  field.addEventListener('pointermove', movePointer, { passive: true });
  field.addEventListener('pointerdown', movePointer, { passive: true });
  field.addEventListener('pointerleave', clearPointer);
  field.addEventListener('pointercancel', clearPointer);
  field.addEventListener('threadmove', brush);
  stir.addEventListener('click', stirPit);
  updateMotion();
  document.fonts?.load("400 16px 'IBM Plex Mono'").then(() => {
    if (!disposed && balls.length) renderSprites();
  }).catch(() => {});

  return () => {
    disposed = true;
    enabled = false;
    pause();
    intersection?.disconnect();
    layout?.disconnect();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', updateVisibility);
    systemMotion.removeEventListener?.('change', updateMotion);
    field.removeEventListener('pointermove', movePointer);
    field.removeEventListener('pointerdown', movePointer);
    field.removeEventListener('pointerleave', clearPointer);
    field.removeEventListener('pointercancel', clearPointer);
    field.removeEventListener('threadmove', brush);
    stir.removeEventListener('click', stirPit);
    pit.classList.remove('has-live-pit');
    stir.hidden = true;
  };
}
