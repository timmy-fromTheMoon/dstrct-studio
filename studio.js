import { mountBrandFilm } from './brand-film.js?v=sweep';
import { mountScrollGuide } from './scroll-guide.js?v=continuous-thread';
import { mountPointerPresence } from './pointer-presence.js';
import { mountSoftScroll } from './soft-scroll.js';
import { mountIntroMotion } from './intro-motion.js?v=drawn-opening';
import { mountStudioOrbit } from './studio-orbit.js';
import { mountStudioScenes } from './studio-scenes.js';
import { mountStudioInsights } from './studio-insights.js';
import { mountGlyphPit } from './glyph-pit.js';

const root = document.documentElement;
const navigation = document.querySelector('.main-nav');
const menu = document.querySelector('.menu-toggle');

root.classList.add('nav-enhanced');
menu.hidden = false;
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
  navigation.classList.toggle('is-open', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('.motion-toggle');
const motionLabel = motionToggle.querySelector('[data-motion-label]');
let motionPaused = false;
let cleanups = [];
let stopBrandFilm = () => {};

try { motionPaused = localStorage.getItem('district-motion') === 'off'; } catch { /* Optional preference. */ }

function setMotion() {
  for (const cleanup of cleanups) cleanup();
  const reducedMotion = motionPaused || motionPreference.matches;
  if (reducedMotion) stopBrandFilm();
  root.classList.toggle('motion-off', reducedMotion);
  root.classList.toggle('motion-enabled', !reducedMotion);
  motionToggle.hidden = motionPreference.matches;
  motionToggle.setAttribute('aria-pressed', String(motionPaused));
  motionLabel.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
  cleanups = [mountIntroMotion, mountStudioOrbit, mountStudioScenes, mountStudioInsights, mountGlyphPit, mountScrollGuide,
    mountPointerPresence, mountSoftScroll]
    .map((mount) => mount({ reducedMotion }));
}

motionToggle.addEventListener('click', () => {
  motionPaused = !motionPaused;
  try { localStorage.setItem('district-motion', motionPaused ? 'off' : 'on'); } catch { /* Optional preference. */ }
  setMotion();
});
motionPreference.addEventListener('change', setMotion);

const projects = {
  pastizzi: {
    title: 'A Pastizzi Experience', category: 'Web design · Development', image: 'pastizzi-drawn.webp',
    alt: 'Pastel illustration of golden pastizzi on a dark oven tray',
    summary: 'A website for a hands-on Maltese pastry workshop. The experience takes visitors from the story behind pastizzi to class booking and the shop.',
    url: 'https://apastizziexperience.mt/',
  },
  negative: {
    title: 'Negative Space', category: 'Art direction · Studio study', image: 'motion-stone.webp',
    alt: 'Chalk drawing of an impossible staircase edged in silver',
    summary: 'A drawing study in composition and scale. The staircase gave us a way to test how cropping and motion can lead the eye through a page.',
  },
  afterlight: {
    title: 'Afterlight', category: 'Motion · Studio study', image: 'motion-night.webp',
    alt: 'Hand-drawn city at night with violet light trails',
    summary: 'A motion study built around the view from a moving tram. Drawn light trails and shifting crops explore how a sequence can feel fast while giving the eye somewhere to rest.',
  },
};

const projectDialog = document.querySelector('#project-dialog');
const projectImage = projectDialog.querySelector('.dialog-media');
const projectTitle = projectDialog.querySelector('#project-dialog-title');
const projectCategory = projectDialog.querySelector('#project-dialog-category');
const projectSummary = projectDialog.querySelector('#project-dialog-summary');
const projectLink = projectDialog.querySelector('#project-dialog-link');

for (const trigger of document.querySelectorAll('[data-project]')) {
  trigger.addEventListener('click', () => {
    const project = projects[trigger.dataset.project];
    projectImage.src = new URL(`./assets/${project.image}`, import.meta.url).href;
    projectImage.alt = project.alt;
    projectTitle.textContent = project.title;
    projectCategory.textContent = project.category;
    projectSummary.textContent = project.summary;
    projectLink.hidden = !project.url;
    if (project.url) projectLink.href = project.url;
    projectDialog.showModal();
  });
}

const briefDialog = document.querySelector('#brief-dialog');
const briefForm = briefDialog.querySelector('form');
const briefStatus = briefDialog.querySelector('.brief-status');
document.querySelector('[data-open-brief]').addEventListener('click', () => briefDialog.showModal());

for (const dialog of [projectDialog, briefDialog]) {
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

briefForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(briefForm);
  const content = `d/str/ct Studio — Project brief\n\nName: ${fields.get('name').trim()}\nEmail: ${fields.get('email').trim()}\n\nProject\n${fields.get('description').trim()}\n`;
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'district-project-brief.txt';
  briefForm.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  briefStatus.textContent = 'Your brief is ready to share.';
});

setMotion();
stopBrandFilm = mountBrandFilm({ reducedMotion: motionPaused || motionPreference.matches });
