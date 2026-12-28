import { mountBrandFilm } from './brand-film.js?v=signal-1';
import { mountStudioScenes } from './studio-scenes.js?v=signal-1';
import { mountPreviews } from './preview-player.js?v=signal-1';
import { renderDemo } from './project-demo.js?v=signal-1';
import { mountPointerPresence } from './pointer-presence.js';
import { mountSoftScroll } from './soft-scroll.js';
import { mountNextUp } from './next-up.js?v=signal-1';
import { mountStudioMenu } from './studio-menu.js?v=signal-1';
import { mountGlyphPit } from './glyph-pit.js';

const root = document.documentElement;

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('.motion-toggle');
const motionLabel = motionToggle.querySelector('[data-motion-label]');
let motionPaused = false;
let cleanups = [];


try { motionPaused = localStorage.getItem('district-motion') === 'off'; } catch { /* Optional preference. */ }

function setMotion() {
  for (const cleanup of cleanups) cleanup();
  const reducedMotion = motionPaused || motionPreference.matches;

  root.classList.toggle('motion-off', reducedMotion);
  root.classList.toggle('motion-enabled', !reducedMotion);
  motionToggle.hidden = motionPreference.matches;
  motionToggle.setAttribute('aria-pressed', String(motionPaused));
  motionLabel.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
  cleanups = [mountBrandFilm, mountStudioScenes, mountGlyphPit, mountPointerPresence, mountSoftScroll]
    .map((mount) => mount({ reducedMotion }));
}

motionToggle.addEventListener('click', () => {
  motionPaused = !motionPaused;
  try { localStorage.setItem('district-motion', motionPaused ? 'off' : 'on'); } catch { /* Optional preference. */ }
  setMotion();
});
motionPreference.addEventListener('change', setMotion);


const projects = {
  restaurant: ['Lido', 'Restaurant · Reservations', 'Try a table for two or a whole group. Guests can check their choices before confirming.'],
  shop: ['Form', 'Online shop · Shopping bag', 'Change the quantity or add headphones to your bag. The total updates as you shop.'],
  hotel: ['Casa Sol', 'Hotel · Room selection', 'Compare two rooms and see the cost of your stay change with the number of nights.'],
  portfolio: ['Mira Vale', 'Portfolio · Photography', 'Move through a photo series using the gallery controls or the arrow keys.'],
};
const projectDialog = document.querySelector('#project-dialog');
const previewScreen = projectDialog.querySelector('.example-screen');
const demo = projectDialog.querySelector('.project-demo');
const switches = projectDialog.querySelectorAll('[data-switch]');

function showDemo(id) {
  const [name, category, summary] = projects[id];
  const preview = document.querySelector('.sample[data-project="' + id + '"] .site-preview').cloneNode(true);
  previewScreen.replaceChildren(preview);
  document.getElementById('project-dialog-title').textContent = name;
  document.getElementById('project-dialog-category').textContent = category;
  document.getElementById('project-dialog-summary').textContent = summary;
  for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.switch === id));
  renderDemo(demo, id, preview);
  if (!projectDialog.open) projectDialog.showModal();
  projectDialog.scrollTop = 0;
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('.feature-copy [data-project]');
  if (!trigger) return;
  trigger.focus({preventScroll:true});
  showDemo(trigger.dataset.project);
});
for (const button of switches) button.addEventListener('click', () => {
  if (button.getAttribute('aria-pressed') !== 'true') showDemo(button.dataset.switch);
});

const briefDialog = document.querySelector('#brief-dialog');
const briefForm = briefDialog.querySelector('form');
const briefStatus = briefDialog.querySelector('.brief-status');
for (const trigger of document.querySelectorAll('[data-open-brief]')) {
  trigger.addEventListener('click', () => {trigger.focus({preventScroll:true});briefDialog.showModal()});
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
mountPreviews(showDemo);
mountNextUp();
mountStudioMenu();
