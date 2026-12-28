// Each reel has a single timeline. The underlying homepage remains in the DOM
// so the first and last frames match the unexpanded concept exactly.
const photograph = file => new URL('./assets/' + file + '.jpg', import.meta.url).href;
const glide = 'cubic-bezier(.65,0,.2,1)';
const settle = 'cubic-bezier(.17,.75,.14,1)';
const full = 'inset(0% 0% 0% 0%)';
const below = 'inset(100% 0% 0% 0%)';
const above = 'inset(0% 0% 100% 0%)';

export function mountPlaceReel(screen, id) {
  const hotel = id === 'hotel';
  const reduced = document.documentElement.classList.contains('motion-off') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  const length = hotel ? 7900 : 8900;
  const animations = [];
  const sheet = document.createElement('span');
  sheet.className = 'place-sheet';
  sheet.setAttribute('aria-hidden', 'true');
  screen.append(sheet);

  // Offsets are fractions of the same loop, including the pauses. Freeze a
  // complete composition for reduced motion, including the selected date.
  function track(node, property, stops) {
    const frames = stops.map(([offset, value, easing = glide]) =>
      ({ offset, [property]: value, easing }));
    const animation = node.animate(frames, { duration: length, iterations: Infinity });
    if (reduced) {
      animation.pause();
      animation.currentTime = length * (hotel ? .59 : .41);
    }
    animations.push(animation);
  }
  // Lift the original text ahead of the new composition. A mask alone
  // would cut through the title when the scene returns to its start.
  screen.querySelectorAll(hotel ? '.sol-copy, .sol-stay' : 'strong, .mira-caption').forEach((node,i) => {
    const back = (hotel ? .9 : .927) + i * .014;
    track(node, 'opacity', [[0,1],[.045,0],[back,0],[back+.057,1],[1,1]]);
    track(node, 'transform', [
      [0,'translateY(0)'],[.06,'translateY(-5cqw)'],[.8,'translateY(4cqw)'],
      [back,'translateY(4cqw)',settle],[1,'translateY(0)']
    ]);
  });
  if (hotel) suite(sheet, track);
  else archive(sheet, track);
  return () => {
    for (const animation of animations) animation.cancel();
    sheet.remove();
  };
}

function suite(sheet, track) {
  const rays = Array.from({length: 32}, (_, i) =>
    '<path d="M0 -17V-' + (i % 2 ? 25 : 31) + '" transform="rotate(' + i * 11.25 + ')"/>'
  ).join('');
  sheet.innerHTML = `
    <span class="cs-paper"></span>
    <span class="cs-window">
      <span><img src="${photograph('hotel-room')}" alt=""></span>
    </span>
    <svg class="cs-trim" viewBox="0 0 100 61.73" fill="none" stroke="currentColor" stroke-width=".12">
      <path pathLength="1" stroke-dasharray="1" d="M4.7 56.2V27.1a22.8 22.8 0 1 1 45.6 0v29.1"/>
    </svg>
    <span class="cs-info">
      <span class="cs-name">Casa Sol</span>
      <svg class="cs-sun" viewBox="-32 -32 64 64" stroke="currentColor" fill="none" stroke-width="1.1">
        <circle r="13"/>${rays}
      </svg>
      <span class="cs-type">Garden<br><i>Suite</i></span>
      <span class="cs-spec">King bed　 ·　 Private terrace</span>
      <span class="cs-dates">
        <span>Check in<b>16 Jun</b></span>
        <svg viewBox="0 0 40 12" fill="none" stroke="currentColor"><path d="M0 6H39m-5-5 5 5-5 5"/></svg>
        <span>Check out<b><span class="cs-roll">17 Jun<br>19 Jun</span></b></span>
      </span>
      <span class="cs-rate"><span>2 guests</span>
        <span><span class="cs-roll">1 night　 ·　 €180<br>3 nights　 ·　 €540</span></span>
      </span>
    </span>`;

  const find = selector => sheet.querySelector(selector);
  const arch = 'inset(9% 51% 9% 6% round 21.5% 21.5% 0% 0% / 34.83% 34.83% 0% 0%)';
  const closed = 'inset(100% 31% 0% 31% round 19% 19% 0% 0% / 30.78% 30.78% 0% 0%)';
  const open = 'inset(0% 0% 0% 0% round 0% 0% 0% 0% / 0% 0% 0% 0%)';
  track(find('.cs-paper'), 'clipPath', [[0,below],[.125,full],[.78,full],[.82,above],[1,above]]);
  track(find('.cs-window'), 'clipPath', [[0,closed],[.14,arch],[.64,arch],[.77,open],[.845,open],[.982,closed],[1,closed]]);
  track(find('.cs-window > span'), 'transform', [
    [0,'translateX(-21%) scale(1.25)',settle],
    [.18,'translateX(-23%) scale(.97)','linear'],
    [.64,'translateX(-22%) scale(1.045)'],
    [.77,'translateX(0) scale(1.02)','linear'],
    [1,'translateX(0) scale(1.14)']
  ]);
  track(find('.cs-trim'), 'opacity', [[0,0],[.105,0],[.11,1],[.68,1],[.69,0],[1,0]]);
  track(find('.cs-trim path'), 'strokeDashoffset', [[0,1],[.11,1],[.26,0],[.605,0],[.69,-1],[1,-1]]);
  for (const [i, node] of [...find('.cs-info').children].entries()) {
    const enter = .047 + i * .014;
    const exit = .606 + i * .009;
    track(node, 'opacity', [[0,0],[enter,0],[enter+.05,1],[exit,1],[exit+.045,0],[1,0]]);
    track(node, 'transform', [
      [0,'translateY(5cqw)'], [enter,'translateY(5cqw)',settle], [enter+.105,'translateY(0)'],
      [exit,'translateY(0)'], [exit+.066,'translateY(-3cqw)'], [1,'translateY(-3cqw)']
    ]);
  }
  track(find('.cs-sun'), 'rotate', [[0,'-60deg','linear'],[1,'124deg']]);
  sheet.querySelectorAll('.cs-roll').forEach(node => {
    track(node, 'transform', [[0,'translateY(0)'],[.35,'translateY(0)'],[.426,'translateY(-50%)'],[1,'translateY(-50%)']]);
  });
}

function archive(sheet, track) {
  const works = [
    ['Red earth','portfolio',36.5],
    ['Afterglow','portfolio-2',50],
    ['Still water','portfolio-3',63.5]
  ];
  sheet.innerHTML = `
    <span class="mv-ground"></span>
    ${works.map(([title,file,center], index) => `
      <span class="mv-plate">
        <span><img src="${photograph(file)}" alt=""></span>
        <span class="mv-heading" style="left:${center}%">
          <span class="mv-index">Plate　0${index + 1}</span>
          <span class="mv-title">${[...title].map(letter => '<span>' + (letter === ' ' ? '&nbsp;' : letter) + '</span>').join('')}</span>
        </span>
      </span>`).join('')}
    <span class="mv-catalogue">Selected works
      <span class="mv-track"><span></span></span>
      <span class="mv-count"><span>01<br>02<br>03</span></span> / 03
    </span>`;

  const layouts = [
    [[5,68],[69,83],[84,95]],
    [[5,17],[18,82],[83,95]],
    [[5,16],[17,31],[32,95]],
  ];
  const panel = ([left,right]) => 'inset(17% ' + (100-right) + '% 17% ' + left + '%)';
  const edge = 'inset(17% 0% 17% 100%)';
  track(sheet.querySelector('.mv-ground'),'opacity', [[0,0],[.082,1],[.86,1],[.955,0],[1,0]]);
  sheet.querySelectorAll('.mv-plate').forEach((plate, index) => {
    // The position of the crop moves independently from the film gate. This
    // preserves the focal point while the other photographs turn into slivers.
    const [a,b,c] = layouts.map(layout => panel(layout[index]));
    const delay = index * .01;
    track(plate, 'clipPath', [
      [0,index ? edge : full],[.12+delay,a],[.233,a],[.36,b],[.493,b],[.62,c],
      [.773,c],[.896,index === 2 ? full : 'inset(17% 100% 17% 0%)'],
      [1,index === 2 ? full : 'inset(17% 100% 17% 0%)']
    ]);
    const camera = plate.firstElementChild;
    const shift = [
      ['-10%','-33%','-37%'],
      ['21%',  '0%',  '-22%'],
      ['36%',  '32%', '12%']
    ][index];
    const focus = (x, k) => 'translateX(' + x + ') scale(' + k + ')';
    track(camera, 'transform', [
      [0,focus(index ? shift[0] : '0%',1.05)], [.131,focus(shift[0],1.04),'linear'],
      [.233,focus(shift[0],1.09)], [.36,focus(shift[1],1.03),'linear'],
      [.493,focus(shift[1],1.09)], [.62,focus(shift[2],1.04),'linear'],
      [.773,focus(shift[2],1.1)], [.896,focus('0%',1.02),'linear'], [1,focus('0%',1.07)]
    ]);
    const start = .046 + index * .255;
    const end = .215 + index * .266;
    track(plate.querySelector('.mv-index'), 'opacity', [
      [0,0],[start,0],[start+.07,1],[end,1],[end+.04,0],[1,0]
    ]);
    plate.querySelectorAll('.mv-title > span').forEach((letter, i) => {
      const offset = i * .0034;
      track(letter, 'transform', [
        [0,'translateY(108%)'],[start+offset,'translateY(108%)',settle],
        [start+offset+.083,'translateY(0)'],[end+offset,'translateY(0)'],
        [end+offset+.059,'translateY(-108%)'],[1,'translateY(-108%)']
      ]);
    });
  });

  const caption = sheet.querySelector('.mv-catalogue');
  track(caption, 'opacity', [[0,0],[.063,0],[.12,1],[.77,1],[.836,0],[1,0]]);
  track(caption.querySelector('.mv-track > span'), 'transform', [
    [0,'translateX(0)'],[.233,'translateX(0)'],[.36,'translateX(100%)'],
    [.493,'translateX(100%)'],[.62,'translateX(200%)'],[1,'translateX(200%)']
  ]);
  track(caption.querySelector('.mv-count > span'), 'transform', [
    [0,'translateY(0)'],[.26,'translateY(0)'],[.33,'translateY(-33.3333%)'],
    [.52,'translateY(-33.3333%)'],[.59,'translateY(-66.6667%)'],[1,'translateY(-66.6667%)']
  ]);
  // One last full-frame print lifts off the contact sheet.
  track(sheet, 'clipPath', [[0,below],[.068,full],[.876,full],[.995,above],[1,above]]);
}
