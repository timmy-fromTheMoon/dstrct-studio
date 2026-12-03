const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

function between(start, end, value) {
  const fraction = clamp((value - start) / (end - start));
  return fraction * fraction * (3 - 2 * fraction);
}

export function mountStudioOrbit({ reducedMotion = false } = {}) {
  const scene = document.querySelector('.orbit-scene');
  const stage = scene?.querySelector('.orbit-stage');
  const tiles = Array.from(stage?.querySelectorAll('.orbit-tile') ?? []);
  if (!stage || !tiles.length || reducedMotion) return () => {};

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let geometry;
  let frame = 0;
  let previousProgress;

  function measure() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const compact = width < 670;
    geometry = {
      top: scene.getBoundingClientRect().top + window.scrollY,
      travel: Math.max(1, scene.offsetHeight - height),
      radiusX: compact ? width * .385 : Math.min(width * .355, height * .465),
      radiusY: compact ? Math.min(height * .337, width * .73) : Math.min(height * .365, width * .36),
    };
  }

  function paint() {
    frame = 0;
    if (!geometry) measure();
    const { top, travel, radiusX, radiusY } = geometry;
    const progress = clamp((window.scrollY - top) / travel);
    if (progress === previousProgress) return;
    previousProgress = progress;

    const turn = Math.PI * between(.05, .83, progress);
    const tint = between(.29, .75, progress) * (1 - between(.86, 1, progress));
    const release = between(.87, 1, progress);
    stage.style.setProperty('--orbit-tint', tint.toFixed(3));
    stage.style.setProperty('--orbit-copy-lift', `${(-18 * release).toFixed(1)}px`);
    stage.style.setProperty('--orbit-copy-alpha', (1 - .24 * release).toFixed(3));

    for (const [index, tile] of tiles.entries()) {
      const stagger = index / Math.max(1, tiles.length - 1);
      const entryPoint = .01 + stagger * .21;
      const arrive = between(entryPoint, entryPoint + .145, progress);
      const fly = between(.77 + stagger * .045, .99 + stagger * .009, progress);
      const target = -2.13 + (index / tiles.length) * 2 * Math.PI + Math.sin(index * 2.4) * .105;
      const angle = target + turn - .33 * (1 - arrive) + .18 * fly;
      const travelOut = lerp(.69, 1, arrive) + fly * 1.13;
      const x = Math.cos(angle) * radiusX * travelOut;
      const y = Math.sin(angle) * radiusY * travelOut;
      tile.style.setProperty('--orbit-x', `${x.toFixed(2)}px`);
      tile.style.setProperty('--orbit-y', `${y.toFixed(2)}px`);
      tile.style.setProperty('--orbit-size', lerp(.1, 1, arrive) * (1 + .38 * fly));
      tile.style.setProperty('--orbit-alpha', (arrive * (1 - fly)).toFixed(3));
    }
  }

  function requestPaint() {
    if (scene.classList.contains('orbit-active') && !frame) frame = requestAnimationFrame(paint);
  }

  function invalidate() {
    geometry = undefined;
    previousProgress = undefined;
    requestPaint();
  }

  function applyPreference() {
    scene.classList.toggle('orbit-active', !preference.matches);
    if (preference.matches && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    invalidate();
  }

  const observer = new ResizeObserver(invalidate);
  observer.observe(scene);
  observer.observe(stage);
  window.addEventListener('scroll', requestPaint, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  preference.addEventListener('change', applyPreference);
  applyPreference();

  return () => {
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    scene.classList.remove('orbit-active');
    window.removeEventListener('scroll', requestPaint);
    window.removeEventListener('resize', invalidate);
    preference.removeEventListener('change', applyPreference);
  };
}
