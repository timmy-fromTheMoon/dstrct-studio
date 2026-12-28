const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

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
  const bound = (value) => Math.min(Math.max(0, root.scrollHeight - root.clientHeight), Math.max(0, value));
  let frame = 0;
  let target = root.scrollTop;
  let position = root.scrollTop;
  let previousTime = 0;
  let animating = false;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    animating = false;
    position = target = root.scrollTop;
  }

  function move(time) {
    frame = 0;
    const elapsed = previousTime ? Math.min(time - previousTime, 40) : 16;
    previousTime = time;
    target = bound(target);
    const distance = target - position;
    position += distance * (1 - Math.exp(-elapsed / 84));
    const reached = Math.abs(distance) < .55;

    // CSS smooth scrolling is useful for links, but it must not animate every
    // frame of this wheel integrator. Write each eased position immediately.
    window.scrollTo({ top: reached ? target : position, behavior: 'instant' });
    if (reached) {
      animating = false;
      previousTime = 0;
    } else {
      frame = requestAnimationFrame(move);
    }
  }

  function start() {
    if (frame) return;
    animating = true;
    frame = requestAnimationFrame(move);
  }

  function onWheel(event) {
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || document.querySelector('dialog[open]') ||
        usesNativeScroll(event, root)) {
      stop();
      return;
    }

    const { deltaMode, deltaX, deltaY } = event;
    if (Math.abs(deltaY) <= Math.abs(deltaX)) {
      stop();
      return;
    }

    const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? root.clientHeight : 1;
    const current = root.scrollTop;
    if (!animating || Math.abs(current - position) > 2) {
      position = target = current;
    }
    const inputDirection = Math.sign(deltaY);
    const glideDirection = Math.sign(target - position);
    if (animating && glideDirection && inputDirection !== glideDirection) {
      // A deliberate reversal should take over from the current frame instead
      // of carrying the previous wheel impulse past the user's intent.
      position = target = current;
    }
    target = bound(target + deltaY * unit);
    if (Math.abs(target - current) < .5) {
      stop();
      return;
    }

    event.preventDefault();
    start();
  }

  function onScroll() {
    // Native navigation, restoration, and scrollbar dragging should take over
    // without fighting the interpolated wheel position.
    if (animating) return;
    const current = root.scrollTop;
    position = target = current;
  }

  window.addEventListener('wheel', onWheel, { passive: false, signal });
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.clientX >= document.documentElement.clientWidth) stop();
  }, { capture: true, passive: true, signal });
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('keydown', (event) => {
    if (scrollKeys.has(event.key)) stop();
  }, { capture: true, signal });
  window.addEventListener('hashchange', stop, { signal });
  window.addEventListener('popstate', stop, { signal });
  document.addEventListener('visibilitychange', stop, { signal });

  return () => {
    controller.abort();
    stop();
  };
}
