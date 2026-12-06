const clamp = (value) => Math.min(1, Math.max(0, value));

function ease(value, start, end) {
  const progress = clamp((value - start) / (end - start));
  return progress * progress * (3 - 2 * progress);
}

function paintBeat(beat, index, phase, arrival, narrow, last) {
  const entering = index === 0 ? arrival : ease(phase, index - .77, index - .34);
  const leaving = last ? 0 : ease(phase, index + .25, index + .70);
  const copyIn = index === 0 ? arrival : ease(phase, index - .60, index - .26);
  const copyOut = last ? 0 : ease(phase, index + .22, index + .56);
  const opacity = entering * (1 - leaving);
  const copyOpacity = copyIn * (1 - copyOut);
  const visible = opacity > .001 || copyOpacity > .001;
  beat.toggleAttribute('data-deck-visible', visible);
  if (!visible) return;

  const direction = index % 2 ? -1 : 1;
  const stacking = (1 - entering) + leaving;
  beat.style.setProperty('--copy-opacity', copyOpacity.toFixed(3));
  beat.style.setProperty('--copy-y', `${((1 - copyIn) * 28 - copyOut * 25).toFixed(2)}px`);
  beat.style.setProperty('--art-opacity', opacity.toFixed(3));
  beat.style.setProperty('--art-x', `${(direction * (narrow ? 22 : 61) * (1 - entering - leaving)).toFixed(2)}px`);
  beat.style.setProperty('--art-y', `${((1 - entering) * 42 - leaving * 33).toFixed(2)}px`);
  beat.style.setProperty('--art-angle', `${(stacking * direction * (narrow ? 3.5 : 6)).toFixed(2)}deg`);
  beat.style.setProperty('--art-scale', (1 - .115 * (1 - entering) - .08 * leaving).toFixed(3));
  beat.style.setProperty('--sheet-spread', (.35 + entering * .65 + leaving * .18).toFixed(3));
  beat.style.setProperty('--front-scale', (1 + .13 * stacking).toFixed(3));
}

const restoredBeat = new WeakMap();

export function mountStoryDeck({ reducedMotion = false } = {}) {
  const section = document.querySelector('#story-deck');
  const stage = section?.querySelector('.opener-stage');
  const beats = [...(section?.querySelectorAll('[data-story-beat]') ?? [])];
  const controls = [...(section?.querySelectorAll('[data-story-step]') ?? [])];
  if (!stage || beats.length < 2 || beats.length !== controls.length) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const compact = matchMedia('(max-height: 465px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let animated;
  let active;
  let frame = 0;
  let resize;
  let rect = { start: 0, distance: 1 };
  let position = -1;
  let lastScroll = -1;
  let targetX = 0;
  let targetY = 0;
  let driftX = 0;
  let driftY = 0;

  function show(index) {
    if (active === index) return;
    active = index;
    restoredBeat.set(section, index);
    beats.forEach((beat, step) => {
      if (animated) {
        beat.inert = step !== index;
      } else {
        beat.hidden = step !== index;
      }
      if (step === index) controls[step].setAttribute('aria-current', 'step');
      else controls[step].removeAttribute('aria-current');
    });
  }

  function paint() {
    frame = 0;
    if (!animated) return;
    const scroll = Math.max(0, window.scrollY);
    if (resize) {
      const bounds = section.getBoundingClientRect();
      rect = { start: bounds.top + scroll, distance: Math.max(1, section.offsetHeight - stage.offsetHeight) };
      lastScroll = -1;
      resize = false;
    }

    if (Math.abs(driftX - targetX) > .15 || Math.abs(driftY - targetY) > .15) {
      driftX += (targetX - driftX) * .19;
      driftY += (targetY - driftY) * .19;
      stage.style.setProperty('--deck-drift-x', `${driftX.toFixed(2)}px`);
      stage.style.setProperty('--deck-drift-y', `${driftY.toFixed(2)}px`);
      schedule();
    }
    if (lastScroll === scroll) return;
    lastScroll = scroll;
    const phase = clamp((scroll - rect.start) / rect.distance) * (beats.length - 1);
    const entry = ease(scroll - rect.start, -window.innerHeight * .74, -window.innerHeight * .06);
    const narrow = stage.clientWidth < 731;
    beats.forEach((beat, index) => paintBeat(beat, index, phase, entry, narrow, index === beats.length - 1));
    const index = Math.round(phase);
    if (position === index) return;
    position = index;
    show(index);
  }

  function schedule() {
    if (animated && !frame) frame = requestAnimationFrame(paint);
  }

  function remeasure() {
    resize = true;
    schedule();
  }

  function updateMode() {
    const preferred = restoredBeat.get(section) ?? 0;
    animated = !reducedMotion && !compact.matches;
    section.toggleAttribute('data-story-deck-ready', animated);
    section.toggleAttribute('data-story-deck-static', !animated);
    for (const beat of beats) {
      beat.hidden = false;
      beat.inert = false;
    }
    active = undefined;
    position = -1;
    if (animated) {
      resize = true;
      paint();
    } else {
      show(preferred);
    }
  }

  function goTo(index) {
    if (!animated) {
      show(index);
      return;
    }

    const fraction = Math.max(.02, Math.min(.95, index / (beats.length - 1)));
    window.scrollTo({ top: rect.start + fraction * rect.distance, behavior: 'smooth' });
  }

  controls.forEach((button, index) => {
    button.hidden = false;
    button.addEventListener('click', () => goTo(index), { signal });
  });

  stage.addEventListener('pointermove', (event) => {
    if (!fine.matches || event.pointerType !== 'mouse') return;
    const bounds = stage.getBoundingClientRect();
    targetX = ((event.clientX - bounds.left) / bounds.width - .5) * 15;
    targetY = ((event.clientY - bounds.top) / bounds.height - .5) * 12;
    schedule();
  }, { passive: true, signal });
  stage.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
    schedule();
  }, { signal });

  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('resize', remeasure, { signal });
  window.addEventListener('pageshow', remeasure, { signal });
  compact.addEventListener('change', updateMode, { signal });
  const observer = new ResizeObserver(remeasure);
  observer.observe(stage);
  observer.observe(section);
  updateMode();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    section.removeAttribute('data-story-deck-ready');
    section.removeAttribute('data-story-deck-static');
    stage.style.removeProperty('--deck-drift-x');
    stage.style.removeProperty('--deck-drift-y');
    for (const beat of beats) {
      beat.hidden = false;
      beat.inert = false;
      beat.removeAttribute('data-deck-visible');
      beat.removeAttribute('style');
    }
    for (const button of controls) {
      button.hidden = true;
      button.removeAttribute('aria-current');
    }
  };
}
