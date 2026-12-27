import { mountBrandFilm } from './brand-film.js?v=next-up';
import { mountScrollGuide } from './scroll-guide.js?v=footer-menu';
import { mountPointerPresence } from './pointer-presence.js';
import { mountSoftScroll } from './soft-scroll.js';
import { mountIntroMotion } from './intro-motion.js?v=design-studies';
import { mountNextUp } from './next-up.js?v=design-studies';
import { mountStudioMenu } from './studio-menu.js?v=footer-menu';
import { mountStudioOrbit } from './studio-orbit.js';
import { mountStudioScenes } from './studio-scenes.js';
import { mountStudioInsights } from './studio-insights.js';
import { mountGlyphPit } from './glyph-pit.js';

const root = document.documentElement;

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
    title: 'A Pastizzi Experience', category: 'Web design · Development', image: 'site-study-responsive-v2.png',
    alt: 'Hand-drawn responsive website system with desktop, tablet, and phone panels',
    summary: 'A website for a hands-on Maltese pastry workshop. The illustration explores how the workshop story, class booking, and shop could share one page.',
    url: 'https://apastizziexperience.mt/',
  },
  negative: {
    title: 'Negative Space', category: 'Editorial web design · Studio study', image: 'site-study-flow-v2.png',
    alt: 'Hand-drawn website system flowing into modular interface components',
    summary: 'An editorial website concept that uses a modular grid, generous margins, and an oversized headline to give each story a clear place on the page.',
  },
  afterlight: {
    title: 'Afterlight', category: 'Motion · Studio study', image: 'site-study-type-v2.png',
    alt: 'Hand-drawn motion storyboard with expressive type and timing frames',
    summary: 'A study in scroll-driven reveals. Three page states and a timing curve map when text appears and how it settles into place.',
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
for (const trigger of document.querySelectorAll('[data-open-brief]')) {
  trigger.addEventListener('click', () => briefDialog.showModal());
}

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
mountNextUp();
mountStudioMenu();
stopBrandFilm = mountBrandFilm({ reducedMotion: motionPaused || motionPreference.matches });
