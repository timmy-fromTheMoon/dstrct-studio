export function mountPointerPresence({ reducedMotion } = {}) {
  if (reducedMotion) return () => {};

  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const light = document.createElement('div');
  light.className = 'pointer-presence';
  light.setAttribute('aria-hidden', 'true');
  const dot = document.createElement('span');
  dot.className = 'pointer-dot';
  dot.setAttribute('aria-hidden', 'true');
  light.append(dot);
  document.body.append(light);

  const controller = new AbortController();
  const { signal } = controller;
  // Modal dialogs paint above fixed page elements, regardless of z-index.
  const layer = new MutationObserver(() => {
    const parent = document.querySelector('dialog[open]') || document.body;
    if (light.parentElement !== parent) parent.append(light);
  });
  for (const dialog of document.querySelectorAll('dialog')) {
    layer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
  let x = 0;
  let y = 0;
  let aimX = 0;
  let aimY = 0;
  let frame = 0;
  let previousTime = 0;
  let speed = 0;
  let angle = 0;

  function paint(time) {
    frame = 0;
    const elapsed = previousTime ? Math.max(0, Math.min(time - previousTime, 40)) : 16;
    const ease = 1 - Math.exp(-elapsed / 12);
    previousTime = time;
    const dx = aimX - x;
    const dy = aimY - y;
    x += dx * ease;
    y += dy * ease;
    const motion = Math.min(1, Math.hypot(dx, dy) / 28);
    speed += (motion - speed) * Math.min(1, ease * 1.4);
    if (motion > .04) angle = Math.atan2(dy, dx) * 180 / Math.PI;

    if (Math.hypot(aimX - x, aimY - y) < .35) {
      x = aimX;
      y = aimY;
    } else {
      frame = requestAnimationFrame(paint);
    }

    light.style.setProperty('--pointer-x', `${x.toFixed(2)}px`);
    light.style.setProperty('--pointer-y', `${y.toFixed(2)}px`);
    light.style.setProperty('--dot-stretch', (1 + speed * .42).toFixed(3));
    light.style.setProperty('--dot-squash', (1 - speed * .17).toFixed(3));
    light.style.setProperty('--dot-rotate', `${angle.toFixed(2)}deg`);
  }

  function hide() {
    light.removeAttribute('data-pointer-active');
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    speed = 0;
  }

  function move(event) {
    if (event.pointerType !== 'mouse' || !finePointer.matches ||
        event.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
      hide();
      return;
    }

    aimX = event.clientX;
    aimY = event.clientY;
    if (!light.hasAttribute('data-pointer-active')) {
      x = aimX;
      y = aimY;
      paint(performance.now());
      light.setAttribute('data-pointer-active', '');
    } else if (!frame) {
      frame = requestAnimationFrame(paint);
    }
  }

  window.addEventListener('pointermove', move, { passive: true, signal });
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') hide();
  }, { passive: true, signal });
  document.addEventListener('pointerleave', hide, { signal });
  window.addEventListener('blur', hide, { signal });
  document.addEventListener('visibilitychange', hide, { signal });
  finePointer.addEventListener('change', hide, { signal });

  return () => {
    controller.abort();
    layer.disconnect();
    hide();
    light.remove();
  };
}
