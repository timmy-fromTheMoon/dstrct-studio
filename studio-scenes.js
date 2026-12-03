const clamp = (value) => Math.min(1, Math.max(0, value));
const segment = (progress, from, to) => clamp((progress - from) / (to - from));
const ease = (value) => value * value * (3 - 2 * value);
const through = (progress, from, to) => ease(segment(progress, from, to));

function rangeOf(section, stage, scrollY) {
  const top = Number.parseFloat(getComputedStyle(stage).top) || 0;
  return {
    start: section.getBoundingClientRect().top + scrollY - top,
    distance: Math.max(1, section.offsetHeight - stage.offsetHeight),
  };
}

function writePose(element, pose) {
  for (const [name, value] of Object.entries(pose)) element.style.setProperty(name, value);
}

function applyControls(controls, active, token) {
  controls.forEach((button, index) => {
    if (index === active) button.setAttribute('aria-current', token);
    else button.removeAttribute('aria-current');
  });
}

function accessibleControls(controls) {
  const list = [...new Set(controls.flatMap((button) => [button, button.parentElement]))];
  const initiallyHidden = list.filter((element) => element.hidden);
  const initiallyCurrent = controls.map((button) => button.getAttribute('aria-current'));
  initiallyHidden.forEach((element) => { element.hidden = false; });
  return () => {
    initiallyHidden.forEach((element) => { element.hidden = true; });
    controls.forEach((button, index) => {
      if (initiallyCurrent[index] === null) button.removeAttribute('aria-current');
      else button.setAttribute('aria-current', initiallyCurrent[index]);
    });
  };
}

function bindSteps(controls, jump, signal) {
  controls.forEach((button, index) => {
    button.addEventListener('click', () => jump(index), { signal });
    button.addEventListener('keydown', (event) => {
      const position = {
        ArrowLeft: index - 1,
        ArrowRight: index + 1,
        Home: 0,
        End: controls.length - 1,
      }[event.key];
      if (position === undefined) return;
      event.preventDefault();
      const target = Math.min(controls.length - 1, Math.max(0, position));
      controls[target].focus({ preventScroll: true });
      jump(target);
    }, { signal });
  });
}

function methodImagePose(index, chapter, phase) {
  const side = chapter % 2 === 0 ? 1 : -1;
  const turn = through(phase, 0.52, 1);
  if (index === chapter + 1) {
    const curtain = (1 - turn) * 55;
    return {
      '--method-image-x': `${side * (1 - turn) * 30}%`,
      '--method-image-y': `${(1 - turn) * 15}%`,
      '--method-image-scale': 0.89 + turn * 0.11,
      '--method-image-tilt': `${(1 - turn) * side * 4}deg`,
      '--method-image-alpha': through(phase, 0.52, 0.74),
      '--method-image-clip': `inset(${(1 - turn) * 16}% ${side < 0 ? curtain : 0}% 0% ${side > 0 ? curtain : 0}%)`,
      '--method-image-depth': 2,
    };
  }
  const drift = through(phase, 0, 0.58);
  return {
    '--method-image-x': `${-side * turn * 24}%`,
    '--method-image-y': `${-(drift * 1.8 + turn * 10)}%`,
    '--method-image-scale': 1 + drift * 0.035 + turn * 0.14,
    '--method-image-tilt': `${-side * turn * 3}deg`,
    '--method-image-alpha': index === chapter ? 1 - through(phase, 0.57, 0.97) : 0,
    '--method-image-clip': 'inset(0%)',
    '--method-image-depth': 1,
  };
}

function methodPanelPose(index, chapter, phase) {
  const leave = through(phase, 0.55, 0.85);
  const enter = through(phase, 0.66, 0.99);
  const incoming = index === chapter + 1;
  const outgoing = index === chapter;
  const alpha = incoming ? enter : outgoing ? 1 - leave : 0;
  return {
    '--method-panel-alpha': alpha,
    '--method-title-y': `${incoming ? 58 * (1 - enter) : -43 * leave}%`,
    '--method-copy-y': `${incoming ? 32 * (1 - through(phase, 0.72, 1)) : -27 * leave}%`,
    '--method-panel-clip': `inset(${outgoing ? leave * 46 : 0}% 0% ${incoming ? (1 - enter) * 55 : 0}% 0%)`,
  };
}

function methodScene(section, signal) {
  const stage = section.querySelector('.method-stage');
  const panels = [...section.querySelectorAll('[data-method-panel]')];
  const images = [...section.querySelectorAll('[data-method-image]')];
  const controls = [...section.querySelectorAll('[data-method-step]')];
  if (!stage || panels.length < 2 || panels.length !== images.length) return;

  const restoreControls = accessibleControls(controls);
  const initialPanels = panels.map((panel) => ({ inert: panel.inert, hidden: panel.hidden, aria: panel.getAttribute('aria-hidden') }));
  const initialImages = images.map((image) => image.hidden);
  panels.forEach((panel) => { panel.hidden = false; });
  images.forEach((image) => { image.hidden = false; });
  stage.dataset.sceneStage = 'method';
  section.dataset.sceneReady = 'method';

  let activeIndex = -1;
  let progress = -1;

  function render(fraction) {
    if (fraction === progress) return;
    progress = fraction;
    const position = progress * panels.length;
    const chapter = Math.min(panels.length - 1, Math.floor(position));
    const final = chapter === panels.length - 1;
    const phase = final ? Math.min(position - chapter, 0.52) : position - chapter;
    const active = phase > 0.77 && !final ? chapter + 1 : chapter;

    images.forEach((image, index) => writePose(image, methodImagePose(index, chapter, phase)));
    panels.forEach((panel, index) => writePose(panel, methodPanelPose(index, chapter, phase)));
    section.style.setProperty('--method-progress', progress);

    if (active !== activeIndex) {
      activeIndex = active;
      panels.forEach((panel, index) => {
        if (index !== active && panel.contains(document.activeElement)) return;
        panel.inert = index !== active;
        if (index !== active) panel.setAttribute('aria-hidden', 'true');
        else panel.removeAttribute('aria-hidden');
      });
      applyControls(controls, active, 'step');
    }
  }

  function jump(index) {
    const { start, distance } = rangeOf(section, stage, window.scrollY);
    const position = (index + (index === 0 ? 0.16 : 0.28)) / panels.length;
    window.scrollTo({ top: start + position * distance, behavior: 'smooth' });
  }

  bindSteps(controls, jump, signal);

  return {
    section,
    stage,
    render,
    cleanup() {
      restoreControls();
      delete section.dataset.sceneReady;
      delete stage.dataset.sceneStage;
      section.style.removeProperty('--method-progress');
      panels.forEach((panel, index) => {
        panel.inert = initialPanels[index].inert;
        panel.hidden = initialPanels[index].hidden;
        if (initialPanels[index].aria == null) panel.removeAttribute('aria-hidden');
        else panel.setAttribute('aria-hidden', initialPanels[index].aria);
        for (const name of Object.keys(methodPanelPose(0, 0, 0))) panel.style.removeProperty(name);
      });
      images.forEach((image, index) => {
        image.hidden = initialImages[index];
        for (const name of Object.keys(methodImagePose(0, 0, 0))) image.style.removeProperty(name);
      });
    },
  };
}

function reelScene(section, signal, requestFrame) {
  const stage = section.querySelector('.selected-stage');
  const track = section.querySelector('.selected-track');
  const viewport = section.querySelector('.selected-window') ?? track?.parentElement;
  const cards = [...section.querySelectorAll('[data-reel-card]')];
  const controls = [...section.querySelectorAll('[data-reel-step]')];
  if (!stage || !viewport || !track || cards.length < 2) return;

  const restoreControls = accessibleControls(controls);
  section.dataset.sceneReady = 'reel';
  stage.dataset.sceneStage = 'reel';
  let width = 0;
  let travel = 0;
  let stops = [];
  let activeIndex = -1;
  let progress = -1;
  let lastScrollDistance = 0;

  function measure() {
    width = viewport.clientWidth;
    travel = Math.max(0, track.scrollWidth - width);
    const firstX = cards[0].offsetLeft;
    stops = cards.map((card, index) => ({
      x: card.offsetLeft - firstX,
      width: card.offsetWidth,
      stop: index === cards.length - 1 ? travel : Math.min(travel, Math.max(0, card.offsetLeft - firstX)),
    }));
    const desired = travel > 0 ? Math.round(Math.max(stage.offsetHeight * 0.85, travel * 0.94)) : 0;
    if (desired !== lastScrollDistance) {
      section.style.setProperty('--reel-scroll-distance', `${desired}px`);
      lastScrollDistance = desired;
    }
    progress = -1;
  }

  function render(fraction) {
    if (!stops.length) measure();
    if (fraction === progress) return;
    progress = fraction;
    // Let the first image establish itself before the strip moves, then hold the last image for the exit.
    const transfer = segment(progress, 0.065, 0.92);
    const eased = transfer * 0.68 + ease(transfer) * 0.32;
    const shift = travel * eased;
    const closest = stops.reduce((best, card, index) =>
      Math.abs(card.stop - shift) <= Math.abs(stops[best].stop - shift) ? index : best, 0);

    section.style.setProperty('--reel-progress', eased);
    track.style.setProperty('--reel-shift', `${-shift}px`);
    cards.forEach((card, index) => {
      const { x, width: cardWidth } = stops[index];
      const relative = (x + cardWidth / 2 - shift - width / 2) / Math.max(1, width);
      const offset = Math.min(1, Math.max(-1, relative));
      card.style.setProperty('--reel-media-shift', `${offset * -4.5}%`);
      card.style.setProperty('--reel-media-zoom', 1.06 + Math.abs(offset) * 0.07);
      card.style.setProperty('--reel-card-y', `${Math.abs(offset) * 14}px`);
    });

    if (closest !== activeIndex) {
      activeIndex = closest;
      applyControls(controls, closest, 'true');
    }
  }

  function jump(index, behavior = 'smooth') {
    const stop = stops[index];
    if (!stop || travel <= 0) return;
    const target = stop.stop / travel;
    let low = 0;
    let high = 1;
    for (let iteration = 0; iteration < 16; iteration += 1) {
      const midpoint = (low + high) / 2;
      if (midpoint * 0.68 + ease(midpoint) * 0.32 < target) low = midpoint;
      else high = midpoint;
    }
    const position = 0.065 + (low + high) / 2 * 0.855;
    const { start, distance } = rangeOf(section, stage, window.scrollY);
    window.scrollTo({ top: start + position * distance, behavior });
  }

  bindSteps(controls, jump, signal);
  track.addEventListener('focusin', (event) => {
    const index = cards.findIndex((card) => card.contains(event.target));
    if (index === -1) return;
    const card = cards[index].getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    if (card.left < bounds.left - 10 || card.right > bounds.right + 10) jump(index, 'instant');
  }, { signal });

  let observer;
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => {
      measure();
      requestFrame();
    });
    observer.observe(viewport);
    observer.observe(track);
  }

  return {
    section,
    stage,
    measure,
    render,
    cleanup() {
      observer?.disconnect();
      restoreControls();
      delete section.dataset.sceneReady;
      delete stage.dataset.sceneStage;
      section.style.removeProperty('--reel-progress');
      section.style.removeProperty('--reel-scroll-distance');
      track.style.removeProperty('--reel-shift');
      cards.forEach((card) => {
        card.style.removeProperty('--reel-media-shift');
        card.style.removeProperty('--reel-media-zoom');
        card.style.removeProperty('--reel-card-y');
      });
    },
  };
}

function mountEntries() {
  const entries = [...document.querySelectorAll('[data-enter]')];
  if (!entries.length || typeof IntersectionObserver !== 'function') return () => {};
  const observer = new IntersectionObserver((records) => {
    for (const record of records) {
      if (!record.isIntersecting) continue;
      record.target.dataset.enterState = 'visible';
      observer.unobserve(record.target);
    }
  }, { rootMargin: '0px 0px -7% 0px' });

  entries.forEach((entry) => {
    const bounds = entry.getBoundingClientRect();
    entry.dataset.enterState = bounds.top >= window.innerHeight ? 'pending' : 'visible';
    observer.observe(entry);
  });
  return () => {
    observer.disconnect();
    entries.forEach((entry) => { delete entry.dataset.enterState; });
  };
}

export function mountStudioScenes({ reducedMotion = false } = {}) {
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion || motionPreference.matches) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const method = document.querySelector('.sequence--method');
  const reel = document.querySelector('.sequence--selected');
  const compact = window.matchMedia('(max-height: 479px)');
  const cleanEntries = mountEntries();
  let frame = 0;
  let sceneController;
  let scenes = [];
  const stageObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(requestFrame) : null;

  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render() {
    frame = 0;
    const scrollY = window.scrollY;
    const positions = scenes.map((scene) => {
      const { start, distance } = rangeOf(scene.section, scene.stage, scrollY);
      return clamp((scrollY - start) / distance);
    });
    scenes.forEach((scene, index) => scene.render(positions[index]));
  }

  function clearScenes() {
    sceneController?.abort();
    stageObserver?.disconnect();
    scenes.forEach((scene) => scene.cleanup());
    scenes = [];
  }

  function reset() {
    clearScenes();
    if (compact.matches || motionPreference.matches) return;
    sceneController = new AbortController();
    const sceneSignal = sceneController.signal;
    scenes = [
      method && methodScene(method, sceneSignal),
      reel && reelScene(reel, sceneSignal, requestFrame),
    ].filter(Boolean);
    scenes.forEach((scene) => {
      scene.measure?.();
      stageObserver?.observe(scene.stage);
    });
    requestFrame();
  }

  window.addEventListener('scroll', requestFrame, { passive: true, signal });
  window.addEventListener('resize', () => {
    scenes.forEach((scene) => scene.measure?.());
    requestFrame();
  }, { passive: true, signal });
  compact.addEventListener('change', reset, { signal });
  motionPreference.addEventListener('change', reset, { signal });
  reset();

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    clearScenes();
    cleanEntries();
  };
}
