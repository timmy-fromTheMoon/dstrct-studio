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
  const impulseGain = .0025;
  const decayTime = 480;
  const maxVelocity = 3.2;
  let frame = 0;
  let position = root.scrollTop;
  let velocity = 0;
  let previousTime = 0;
  let animating = false;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    animating = false;
    velocity = 0;
    position = root.scrollTop;
  }

  function move(time) {
    frame = 0;
    const elapsed = previousTime ? Math.min(time - previousTime, 40) : 16;
    previousTime = time;
    const external = root.scrollTop - position;
    if (Math.abs(external) > 2) {
      // A scrollbar drag or native navigation has taken over.
      position = root.scrollTop;
      velocity = 0;
      stop();
      return;
    }

    const next = bound(position + velocity * elapsed);
    const atLimit = next === 0 || next === root.scrollHeight - root.clientHeight;
    position = next;

    // CSS smooth scrolling is useful for links, but it must not animate every
    // frame of this wheel integrator. Write each eased position immediately.
    window.scrollTo({ top: position, behavior: 'instant' });
    velocity *= Math.exp(-elapsed / decayTime);
    if (atLimit || Math.abs(velocity) < .02) {
      stop();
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
      position = current;
      velocity = 0;
    }
    const impulse = deltaY * unit * impulseGain;
    if (velocity && Math.sign(velocity) !== Math.sign(impulse) && Math.abs(impulse) > .04) {
      velocity = impulse;
    } else {
      velocity += impulse;
    }
    velocity = Math.max(-maxVelocity, Math.min(maxVelocity, velocity));

    event.preventDefault();
    start();
  }

  function onScroll() {
    // Native navigation, restoration, and scrollbar dragging should take over
    // without fighting the interpolated wheel position.
    if (animating) return;
    const current = root.scrollTop;
    position = current;
    velocity = 0;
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
