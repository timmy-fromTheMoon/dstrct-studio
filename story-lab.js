function connectBranches(hub, tabs, branches) {
  const origin = hub.getBoundingClientRect();
  const originX = origin.left + origin.width / 2;
  const originY = origin.top + origin.height / 2;
  for (const [index, tab] of tabs.entries()) {
    const branch = branches[index];
    if (!branch) continue;
    const { left, top, width, height } = tab.getBoundingClientRect();
    const dx = left + width / 2 - originX;
    const dy = top + height / 2 - originY;
    branch.style.setProperty('--branch-angle', `${Math.atan2(dy, dx)}rad`);
    branch.style.setProperty('--branch-length', `${Math.hypot(dx, dy)}px`);
    branch.style.setProperty('--branch-delay', String(.033 + index * .08));
  }
}

function installDemos(lab, signal) {
  const motion = lab.querySelector('#tool-motion');
  const bead = motion.querySelector('[data-lab-motion-bead]');
  const type = lab.querySelector('#tool-type');
  const weight = type.querySelector('#lab-weight');
  const weightValue = type.querySelector('[data-lab-weight]');
  const field = lab.querySelector('[data-lab-interaction]');
  const toggle = field.querySelector('[data-lab-switch]');
  const toggleLabel = field.querySelector('[data-lab-switch-label]');
  const stateLabel = lab.querySelector('[data-lab-interaction-state]');
  const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => systemMotion.matches || document.documentElement.classList.contains('motion-off');
  let animation;
  let atEnd = false;

  function setWeight() {
    type.style.setProperty('--lab-weight', weight.value);
    weightValue.value = weight.value;
    weight.setAttribute('aria-valuetext', weight.value);
  }

  motion.querySelector('[data-lab-play]').addEventListener('click', () => {
    animation?.cancel();
    const from = atEnd ? 100 : 0;
    const to = atEnd ? 0 : 100;
    atEnd = !atEnd;
    bead.style.left = `${to}%`;
    if (reduced()) return;

    const spring = motion.querySelector('input:checked').value === 'spring';
    const start = { left: `${from}%`, easing: spring ? 'cubic-bezier(.15,.83,.3,1)' : 'cubic-bezier(.12,.76,.19,1)' };
    const end = { left: `${to}%` };
    const overshoot = { left: `${to + (to - from) * .058}%`, offset: .69, easing: 'ease-out' };
    animation = bead.animate(spring ? [start, overshoot, end] : [start, end], { duration: spring ? 740 : 910 });
  }, { signal });

  function resetPointer() {
    field.style.removeProperty('--field-x');
    field.style.removeProperty('--field-y');
  }

  field.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || reduced()) return;
    const frame = field.getBoundingClientRect();
    field.style.setProperty('--field-x', `${event.clientX - frame.left}px`);
    field.style.setProperty('--field-y', `${event.clientY - frame.top}px`);
  }, { passive: true, signal });
  field.addEventListener('pointerleave', resetPointer, { signal });
  toggle.addEventListener('click', () => {
    const isOn = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(isOn));
    toggleLabel.textContent = isOn ? 'Switch off' : 'Switch on';
    stateLabel.textContent = isOn ? 'Active' : 'Idle';
  }, { signal });
  weight.addEventListener('input', setWeight, { signal });
  setWeight();

  return () => animation?.cancel();
}

export function mountStoryLab() {
  const lab = document.querySelector('.story-lab');
  const tabList = lab?.querySelector('[data-lab-tabs]');
  const hub = lab?.querySelector('[data-story-lab-pin]');
  if (!lab || !tabList || !hub) return () => {};
  const tabs = [...tabList.querySelectorAll('button')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
  const branches = [...lab.querySelectorAll('[data-lab-branches] > i')];
  if (tabs.length === 0 || panels.some((panel) => !panel)) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  let activeIndex = -1;

  function show(index, focus = false) {
    if (index !== activeIndex) {
      activeIndex = index;
      for (const [position, tab] of tabs.entries()) {
        const selected = position === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        panels[position].hidden = !selected;
        branches[position]?.toggleAttribute('data-active', selected);
      }
    }
    if (focus) tabs[index].focus({ preventScroll: true });
  }

  tabList.hidden = false;
  tabList.setAttribute('role', 'tablist');
  lab.setAttribute('data-lab-mounted', '');
  for (const [index, tab] of tabs.entries()) {
    tab.setAttribute('role', 'tab');
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => show(index), { signal });
  }
  tabList.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(next, true);
  }, { signal });

  show(0);
  const measure = () => connectBranches(hub, tabs, branches);
  const observer = new ResizeObserver(measure);
  observer.observe(tabList);
  for (const tab of tabs) observer.observe(tab);
  measure();
  const stopDemos = installDemos(lab, signal);

  return () => {
    controller.abort();
    observer.disconnect();
    stopDemos();
    lab.removeAttribute('data-lab-mounted');
    tabList.hidden = true;
    tabList.removeAttribute('role');
    for (const panel of panels) {
      panel.hidden = false;
      panel.removeAttribute('role');
      panel.removeAttribute('aria-labelledby');
    }
  };
}
