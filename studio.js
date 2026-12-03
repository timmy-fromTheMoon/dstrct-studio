import './journey.js';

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

const projects = {
  pastizzi: {
    title: 'A Pastizzi Experience', category: 'Web design · Development', image: 'pastizzi.webp',
    alt: 'Golden pastizzi cooling on a dark oven tray',
    summary: 'A website for a hands-on Maltese pastry workshop. The experience takes visitors from the story behind pastizzi to class booking and the shop.',
    url: 'https://apastizziexperience.mt/',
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
