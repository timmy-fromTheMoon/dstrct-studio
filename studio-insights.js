const clamp = (value) => Math.max(0, Math.min(1, value));

function between(value, start, end) {
  const progress = clamp((value - start) / (end - start));
  return progress * progress * (3 - 2 * progress);
}

function setVariables(element, variables) {
  for (const [name, value] of Object.entries(variables)) element.style.setProperty(name, value);
}

function panelState(element) {
  return {
    element,
    words: [...element.querySelectorAll('[data-insight-word]')],
    pieces: [...element.querySelectorAll('[data-insight-piece]')],
    visible: undefined,
    previousInert: element.inert,
    previousAria: element.getAttribute('aria-hidden'),
  };
}

function paint(panel, position, index, final) {
  const phase = position - index;
  const visible = phase >= -0.36 && (phase < 1 || final);
  if (visible !== panel.visible) {
    panel.visible = visible;
    panel.element.style.setProperty('--insight-panel-visibility', visible ? 'visible' : 'hidden');
  }
  if (!visible) return;

  const visual = between(phase, -0.36, 0.16);
  const leave = final ? 0 : between(phase, 0.69, 0.995);
  const body = between(phase, 0.04, 0.31);
  const side = index % 2 === 0 ? 1 : -1;
  setVariables(panel.element, {
    '--insight-visual-alpha': visual * (1 - leave),
    '--insight-visual-scale': 0.84 + visual * 0.16 + leave * 0.05,
    '--insight-visual-shift': `${side * (1 - visual) * 9 - side * leave * 6}%`,
    '--insight-crop': `${(1 - visual) * 13 + leave * 3}%`,
    '--insight-body-alpha': body * (1 - leave),
    '--insight-body-shift': `${(1 - body) * 39 - leave * 18}%`,
    '--insight-focus-alpha': between(phase, 0.21, 0.42) * (1 - leave),
  });

  panel.words.forEach((word, wordIndex) => {
    const delay = wordIndex * 0.055;
    const entered = between(phase, -0.09 + delay, 0.19 + delay);
    setVariables(word, {
      '--insight-word-shift': `${(1 - entered) * 105 - leave * 78}%`,
      '--insight-word-alpha': entered * (1 - leave),
    });
  });

  panel.pieces.forEach((piece, pieceIndex) => {
    const delay = pieceIndex * 0.055;
    const assembled = between(phase, -0.3 + delay, 0.13 + delay);
    setVariables(piece, {
      '--insight-piece-stage': 1 - assembled,
      '--insight-piece-alpha': 0.22 + assembled * 0.78,
    });
  });
}

function removeProperties(element, names) {
  for (const name of names) element.style.removeProperty(`--insight-${name}`);
}

function restorePanel({ element, words, pieces, previousInert, previousAria }) {
  element.inert = previousInert;
  if (previousAria === null) element.removeAttribute('aria-hidden');
  else element.setAttribute('aria-hidden', previousAria);
  removeProperties(element, ['panel-visibility', 'visual-alpha', 'visual-scale', 'visual-shift', 'crop', 'body-alpha', 'body-shift', 'focus-alpha']);
  words.forEach((word) => removeProperties(word, ['word-shift', 'word-alpha']));
  pieces.forEach((piece) => removeProperties(piece, ['piece-stage', 'piece-alpha']));
}

export function mountStudioInsights({ reducedMotion = false } = {}) {
  const section = document.querySelector('.studio-insights');
  const stage = section?.querySelector('.insights-stage');
  const nav = section?.querySelector('.insights-controls');
  const controls = [...(nav?.querySelectorAll('[data-insight-step]') ?? [])];
  const panels = [...(section?.querySelectorAll('[data-insight-panel]') ?? [])];
  const media = window.matchMedia('(prefers-reduced-motion: reduce), (max-height: 558px)');
  if (!stage || !nav || panels.length < 2 || panels.length !== controls.length || reducedMotion) return () => {};

  const preferenceController = new AbortController();
  let disconnect;

  function activate() {
    const controller = new AbortController();
    const { signal } = controller;
    const states = panels.map(panelState);
    const initiallyHidden = nav.hidden;
    const priorCurrent = controls.map((button) => button.getAttribute('aria-current'));
    let frame = 0;
    let previousProgress;
    let previousChapter;

    section.dataset.insightsReady = '';
    nav.hidden = false;

    function range() {
      const top = Number.parseFloat(getComputedStyle(stage).top) || 0;
      return {
        start: section.getBoundingClientRect().top + window.scrollY - top,
        length: Math.max(1, section.offsetHeight - stage.offsetHeight),
      };
    }

    function update() {
      frame = 0;
      const { start, length } = range();
      const progress = clamp((window.scrollY - start) / length);
      if (progress === previousProgress) return;
      previousProgress = progress;
      const position = progress * states.length;
      const chapter = Math.min(states.length - 1, Math.floor(position + 0.025));
      states.forEach((state, index) => paint(state, position, index, index === states.length - 1));

      if (chapter === previousChapter) return;
      previousChapter = chapter;
      states.forEach(({ element }, index) => {
        const active = index === chapter;
        element.inert = !active;
        if (active) element.removeAttribute('aria-hidden');
        else element.setAttribute('aria-hidden', 'true');
        if (active) controls[index].setAttribute('aria-current', 'step');
        else controls[index].removeAttribute('aria-current');
      });
    }

    function onFrame() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function jump(index) {
      const { start, length } = range();
      window.scrollTo({ top: start + (index + 0.41) / panels.length * length, behavior: 'smooth' });
    }

    controls.forEach((button, index) => {
      button.addEventListener('click', () => jump(index), { signal });
      button.addEventListener('keydown', (event) => {
        const targets = {
          ArrowLeft: index - 1,
          ArrowRight: index + 1,
          Home: 0,
          End: controls.length - 1,
        };
        const target = targets[event.key];
        if (target === undefined) return;
        event.preventDefault();
        const next = Math.max(0, Math.min(target, controls.length - 1));
        controls[next].focus({ preventScroll: true });
        jump(next);
      }, { signal });
    });

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(onFrame) : null;
    observer?.observe(stage);
    window.addEventListener('scroll', onFrame, { passive: true, signal });
    window.addEventListener('resize', onFrame, { passive: true, signal });
    update();

    return () => {
      controller.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      delete section.dataset.insightsReady;
      nav.hidden = initiallyHidden;
      states.forEach(restorePanel);
      controls.forEach((button, index) => {
        if (priorCurrent[index] === null) button.removeAttribute('aria-current');
        else button.setAttribute('aria-current', priorCurrent[index]);
      });
    };
  }

  function syncPreference() {
    disconnect?.();
    disconnect = media.matches ? undefined : activate();
  }

  media.addEventListener('change', syncPreference, { signal: preferenceController.signal });
  syncPreference();

  return () => {
    preferenceController.abort();
    disconnect?.();
  };
}
