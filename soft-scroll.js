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
  let target = 0;
  let position = 0;
  let written = 0;
  let previousTime = 0;
  let direction = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
  }

  function move(time) {
    frame = 0;
    // Let navigation, scroll restoration and scrollbar drags take over.
    if (Math.abs(window.scrollY - written) > 1) {
      stop();
      return;
    }

    const elapsed = previousTime ? Math.min(time - previousTime, 40) : 16;
    previousTime = time;
    target = bound(target);
    position += (target - position) * (1 - Math.exp(-elapsed / 76));
    const reached = Math.abs(target - position) < .75;

    window.scrollTo({ top: reached ? target : position, behavior: 'instant' });
    written = window.scrollY;
    if (!reached) frame = requestAnimationFrame(move);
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
    const current = window.scrollY;
    const nextDirection = Math.sign(deltaY);
    if (!frame || Math.abs(current - written) > 1 || direction !== nextDirection) {
      written = position = target = current;
      previousTime = 0;
    }
    direction = nextDirection;
    target = bound(target + deltaY * unit);
    if (Math.abs(target - current) < .5) {
      stop();
      return;
    }

    event.preventDefault();
    if (!frame) frame = requestAnimationFrame(move);
  }

  window.addEventListener('wheel', onWheel, { passive: false, signal });
  window.addEventListener('pointerdown', stop, { capture: true, passive: true, signal });
  window.addEventListener('click', stop, { capture: true, signal });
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
