const clamp = (value) => Math.max(0, Math.min(1, value));

function cue(value, start, end) {
  const amount = clamp((value - start) / (end - start));
  return amount * amount * (3 - 2 * amount);
}

// Every tile has its own travel, turn and exit beat. Coordinates are fractions
// of the stage so the same motion stretches across phones and wide displays.
const tileMotion = {
  night: { x: -.65, y: -.22, turn: -22, delay: .03 },
  stone: { x: .07, y: -.64, turn: 21, delay: .09 },
  bloom: { x: .62, y: -.38, turn: 28, delay: .13 },
  veil: { x: -.53, y: .52, turn: -30, delay: .17 },
  surge: { x: .56, y: .48, turn: -23, delay: .20 },
};

export function mountIntroMotion({ reducedMotion = false } = {}) {
  const root = document.documentElement;
  const header = document.querySelector('.topbar');
  const opener = document.querySelector('.opener');
  const stage = opener.querySelector('.opener-stage');
  const tiles = Array.from(opener.querySelectorAll('.opener-tile'));
  const titleRows = Array.from(opener.querySelectorAll('.opener-mask'));
  const statement = document.querySelector('.intro-statement');
  const statementWords = Array.from(statement.querySelectorAll('h2 span'));
  const statementArt = Array.from(statement.querySelectorAll('.statement-crop'));
  const contact = document.querySelector('.contact');
  const pit = document.querySelector('.glyph-pit');
  const chapters = Array.from(header.querySelectorAll('[data-chapter-link]'), (link) => ({
    link,
    section: document.getElementById(link.hash.slice(1)),
  }));
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let frame = 0;
  let headerHeight = header.offsetHeight;
  let pointerX = 0;
  let pointerY = 0;
  let aimedX = 0;
  let aimedY = 0;
  let activeChapter;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paintOpening() {
    const opening = opener.getBoundingClientRect();
    if (opening.bottom < -20 || opening.top > innerHeight + 20) return;
    const screenWidth = stage.clientWidth;
    const screenHeight = stage.clientHeight;
    const progress = clamp((headerHeight - opening.top) / Math.max(1, opening.height - screenHeight));
    pointerX += (aimedX - pointerX) * .16;
    pointerY += (aimedY - pointerY) * .16;
    if (Math.abs(aimedX - pointerX) + Math.abs(aimedY - pointerY) > .3) schedule();

    for (const [index, tile] of tiles.entries()) {
      const { x, y, turn, delay } = tileMotion[tile.dataset.crop];
      const gather = cue(progress, .01 + delay * .4, .26 + delay * .25);
      const fly = cue(progress, .17 + delay, .65 + delay * .75);
      const pointer = (1 - cue(progress, .14, .43)) * (.45 + index * .2);
      const driftX = screenWidth * x * (fly - gather * (1 - fly) * .15) + pointerX * pointer;
      const driftY = screenHeight * y * (fly - gather * (1 - fly) * .13) + pointerY * pointer;
      tile.style.setProperty('--tile-dx', `${driftX.toFixed(1)}px`);
      tile.style.setProperty('--tile-dy', `${driftY.toFixed(1)}px`);
      tile.style.setProperty('--tile-spin', `${turn * fly - 4 * gather}deg`);
      tile.style.setProperty('--tile-scale', (1 + .21 * gather - .39 * fly).toFixed(3));
      tile.style.setProperty('--tile-zoom', (1.05 + .23 * gather - .13 * fly).toFixed(3));
      tile.style.setProperty('--tile-opacity', (1 - cue(fly, .55, .99)).toFixed(3));
    }

    const lower = cue(progress, .60, .98);
    const arrive = cue(progress, .21, .53);
    const kicker = cue(progress, .45, .70);
    opener.style.setProperty('--opener-copy-y', `${-86 * lower + 14 * arrive}px`);
    opener.style.setProperty('--opener-copy-scale', (1 + .06 * arrive - .14 * lower).toFixed(3));
    opener.style.setProperty('--opener-copy-opacity', (1 - cue(progress, .77, 1)).toFixed(3));
    opener.style.setProperty('--opener-kicker-y', `${-42 * kicker}px`);
    opener.style.setProperty('--opener-summary-y', `${33 * kicker}px`);
    opener.style.setProperty('--opener-kicker-opacity', (1 - kicker).toFixed(3));
    opener.style.setProperty('--opener-shade', (1 - cue(progress, .39, .76)).toFixed(3));
    titleRows.forEach((row, index) => {
      const lift = cue(progress, .68 + .065 * index, .94 + .055 * index);
      row.style.setProperty('--opener-line-y', `${-125 * lift}%`);
      row.style.setProperty('--opener-line-angle', `${-3.5 * lift}deg`);
    });
    header.style.setProperty('--mark-scale', (1 - .13 * cue(progress, .18, .8)).toFixed(3));
  }

  function paintStatement() {
    const bounds = statement.getBoundingClientRect();
    if (bounds.bottom < -30 || bounds.top > innerHeight + 30) return;
    const position = clamp((innerHeight - bounds.top) / (innerHeight + bounds.height - headerHeight));
    statementWords.forEach((word, index) => {
      const enter = cue(position, .12 + .075 * index, .43 + .06 * index);
      word.style.setProperty('--statement-opacity', enter.toFixed(3));
      word.style.setProperty('--statement-dy', `${70 * (1 - enter)}px`);
      word.style.setProperty('--statement-turn', `${5 * (1 - enter)}deg`);
    });
    const body = cue(position, .32, .62);
    statement.style.setProperty('--statement-copy-y', `${42 * (1 - body)}px`);
    statement.style.setProperty('--statement-copy-opacity', body.toFixed(3));
    statementArt.forEach((art, index) => {
      const sign = index === 0 ? -1 : 1;
      const enter = cue(position, .07 + index * .07, .49 + index * .07);
      const leave = cue(position, .64, .99);
      art.style.setProperty('--statement-image-x', `${sign * (164 * (1 - enter) + 115 * leave)}px`);
      art.style.setProperty('--statement-image-y', `${-111 * position * sign}px`);
      art.style.setProperty('--statement-image-opacity', (.78 * enter * (1 - .68 * leave)).toFixed(3));
    });
  }

  function paint() {
    frame = 0;
    if (!reducedMotion) {
      if (!root.classList.contains('has-drawn-opening')) paintOpening();
      paintStatement();
      const contactBox = contact.getBoundingClientRect();
      if (contactBox.bottom > 0 && contactBox.top < innerHeight) {
        const enter = clamp((innerHeight - contactBox.top) / (innerHeight - headerHeight));
        contact.style.setProperty('--contact-rise', `${-44 * Math.sin(enter * Math.PI)}px`);
      }
    }

    let active;
    for (const chapter of chapters) {
      if (chapter.section?.getBoundingClientRect().top <= headerHeight + innerHeight * .24) active = chapter;
    }
    if (active && pit.getBoundingClientRect().top < headerHeight + innerHeight * .23) active = undefined;
    if (activeChapter !== active) {
      activeChapter?.link.removeAttribute('aria-current');
      active?.link.setAttribute('aria-current', 'location');
      activeChapter = active;
    }
  }

  function move(event) {
    if (root.classList.contains('has-drawn-opening') || !finePointer.matches || event.pointerType === 'touch') return;
    const bounds = stage.getBoundingClientRect();
    aimedX = ((event.clientX - bounds.left) / bounds.width - .5) * 51;
    aimedY = ((event.clientY - bounds.top) / bounds.height - .5) * 34;
    schedule();
  }

  function leave() {
    aimedX = 0;
    aimedY = 0;
    schedule();
  }

  function resize() {
    headerHeight = Math.round(header.getBoundingClientRect().height);
    root.style.setProperty('--studio-header-height', `${headerHeight}px`);
    schedule();
  }

  const headerObserver = new ResizeObserver(resize);
  headerObserver.observe(header);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  if (!reducedMotion) {
    root.classList.add('intro-moving');
    stage.addEventListener('pointermove', move, { passive: true });
    stage.addEventListener('pointerleave', leave);
  }
  resize();

  return () => {
    cancelAnimationFrame(frame);
    headerObserver.disconnect();
    root.classList.remove('intro-moving');
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', resize);
    stage.removeEventListener('pointermove', move);
    stage.removeEventListener('pointerleave', leave);
    activeChapter?.link.removeAttribute('aria-current');
    header.style.removeProperty('--mark-scale');
    for (const element of [opener, ...tiles, ...titleRows, statement, ...statementWords, ...statementArt, contact]) {
      element.removeAttribute('style');
    }
  };
}
