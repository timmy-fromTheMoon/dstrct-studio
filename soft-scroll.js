const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab', 'Escape']);

function usesNativeScroll(event, root) {
  for (const element of event.composedPath()) {
    if (element === root || element === document.body) break;
    if (!(element instanceof HTMLElement)) continue;
    if (element.matches('dialog, select, input[type="number"]')) return true;
    if (element.scrollHeight > element.clientHeight &&
        /^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY)) return true;
  }
  return false;
}

export function mountSoftScroll({ reducedMotion } = {}) {
  const root = document.scrollingElement;
  if (!root || reducedMotion) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const limit = (value, max) => Math.sign(value) * Math.min(Math.abs(value), max);
  const bound = (value) => Math.max(0, Math.min(root.scrollHeight - root.clientHeight, value));
  let frame = 0;
  let position = 0;
  let target = 0;
  let previousTime = 0;
  let decay = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    decay = 0;
  }

  function move(time) {
    // Yield to native navigation, the scrollbar, and newly opened dialogs.
    if (Math.abs(root.scrollTop - position) > 1 || document.querySelector('dialog[open]')) {
      stop();
      return;
    }
    const elapsed = Math.max(0, Math.min(time - previousTime, 120));
    previousTime = time;
    target = bound(target);
    const remaining = target - position;
    const done = Math.abs(remaining) < .5;
    // Avoid a catch-up jump after a slow frame, especially during image reveals.
    const advance = remaining * (1 - Math.exp(-elapsed / decay));
    position = done ? target : position + limit(advance, 42);

    // Bypass CSS anchor easing so there is only one animation per frame.
    window.scrollTo({ top: position, behavior: 'instant' });
    if (done) stop();
    else frame = requestAnimationFrame(move);
  }

  function onWheel(event) {
    const { deltaMode, deltaX, deltaY } = event;
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(deltaY) <= Math.abs(deltaX) ||
        document.querySelector('dialog[open]') || usesNativeScroll(event, root)) {
      stop();
      return;
    }

    const current = root.scrollTop;
    const height = root.clientHeight;
    const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? height : 1;
    const step = limit(deltaY * unit * .78, Math.min(280, height * .36));
    if (!frame || Math.abs(current - position) > 1 || step * (target - position) < 0) {
      stop();
      position = target = current;
    }

    // Budget distance in CSS pixels. Splitting one gesture into more events
    // cannot multiply its travel, and rapid bursts can only queue half a scene.
    const carry = limit(target - position + step, Math.min(440, height * .5));
    target = bound(position + carry);
    if (target === position) {
      stop();
      return;
    }

    // Fine adjustments settle quickly. Longer gestures retain their glide even
    // as the remaining distance shrinks, without a late burst of speed.
    decay = Math.max(decay, 90 + 245 * (1 - Math.exp(-Math.abs(carry) / 145)));
    event.preventDefault();
    if (!frame) {
      previousTime = performance.now();
      frame = requestAnimationFrame(move);
    }
  }

  window.addEventListener('wheel', onWheel, { passive: false, signal });
  window.addEventListener('pointerdown', stop, { capture: true, passive: true, signal });
  window.addEventListener('keydown', (event) => {
    if (scrollKeys.has(event.key)) stop();
  }, { capture: true, signal });
  window.addEventListener('hashchange', stop, { signal });
  window.addEventListener('popstate', stop, { signal });
  window.addEventListener('blur', stop, { signal });
  document.addEventListener('visibilitychange', stop, { signal });

  return () => {
    controller.abort();
    stop();
  };
}
