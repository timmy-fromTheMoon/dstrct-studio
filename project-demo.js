// Each opening is a fresh, local preview. No account or network writes.
const rooms = [
  { name: 'Pool terrace', rate: 240, file: 'hotel.jpg', alt: 'The pool terrace at Casa Sol' },
  { name: 'Garden suite', rate: 180, file: 'hotel-room.jpg', alt: 'The garden suite at Casa Sol' },
];

const slides = [
  { name: 'Red earth', file: 'portfolio.jpg', alt: 'A desert road winds into rust-red mountains' },
  { name: 'Afterglow', file: 'portfolio-2.jpg', alt: 'Overlapping blue-grey ridges in a peach haze' },
  { name: 'Still water', file: 'portfolio-3.jpg', alt: 'A wooden cabin on a lake beneath misty mountains' },
];

function showPhoto(preview, item) {
  const image = preview.querySelector('[data-photo]');
  const caption = preview.querySelector('[data-variant]');
  image.src = new URL(`./assets/${item.file}`, import.meta.url).href;
  image.alt = item.alt;
  if (caption) caption.textContent = item.name;
}

function countControl(label, value, max, onChange) {
  const row = document.createElement('div');
  row.className = 'demo-row';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  row.innerHTML = `
    <span>${label}</span>
    <div class="demo-count">
      <button type="button" aria-label="Decrease ${label.toLowerCase()}">−</button>
      <output aria-label="${label}">${value}</output>
      <button type="button" aria-label="Increase ${label.toLowerCase()}">+</button>
    </div>`;
  const [less, more] = row.querySelectorAll('button');
  const count = row.querySelector('output');

  function set(next) {
    if (next < 1 || next > max) return;
    value = next;
    count.textContent = value;
    // Keep focus on the pressed control even at either limit.
    less.setAttribute('aria-disabled', String(value === 1));
    more.setAttribute('aria-disabled', String(value === max));
    onChange(value);
  }
  less.addEventListener('click', () => set(value - 1));
  more.addEventListener('click', () => set(value + 1));
  set(value);
  return row;
}

function choices(label, names, onChange) {
  const row = document.createElement('div');
  row.className = 'demo-options';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);

  names.forEach((name, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', String(index === 0));
    button.addEventListener('click', () => {
      for (const option of row.children) option.setAttribute('aria-pressed', String(option === button));
      onChange(index);
    });
    row.append(button);
  });
  return row;
}

function restaurant(container) {
  const times = ['18:30', '19:30', '20:30'];
  let time = times[0];
  let guests = 2;
  container.innerHTML = `
    <p class="demo-note">Demo · No table will be booked</p>
    <div class="demo-fields"></div>
    <div class="demo-review" role="status" hidden></div>
    <button type="button" class="demo-action">Preview reservation</button>`;
  const fields = container.querySelector('.demo-fields');
  const review = container.querySelector('.demo-review');
  const action = container.querySelector('.demo-action');
  fields.append(
    countControl('Guests', guests, 8, value => { guests = value; }),
    choices('Dinner time', times, index => { time = times[index]; }),
  );
  action.addEventListener('click', () => {
    fields.hidden = !fields.hidden;
    review.hidden = !fields.hidden;
    review.textContent = fields.hidden ? `Dinner for ${guests} at ${time}` : '';
    action.textContent = fields.hidden ? 'Edit reservation' : 'Preview reservation';
  });
}

function shop(container,preview) {
  const counter=preview.querySelector('[data-bag]');
  const price = 249;
  let quantity = 1;
  let added = false;
  container.innerHTML = `
    <p class="demo-note">Demo · No order will be placed</p>
    <div class="demo-row" role="status">
      <span>H–01</span>
      <strong></strong>
    </div>
    <button type="button" class="demo-action"></button>`;
  const total = container.querySelector('.demo-row');
  const action = container.querySelector('.demo-action');

  function update() {
    counter.textContent = added ? quantity : 0;
    total.querySelector('span').textContent = added ? 'Bag total' : 'H–01 · Subtotal';
    total.querySelector('strong').textContent = `€${quantity * price}`;
    action.textContent = added ? 'Remove from bag' : 'Add to bag';
    action.classList.toggle('is-added', added);
  }
  total.before(countControl('Quantity', quantity, 9, value => {
    quantity = value;
    update();
  }));
  action.addEventListener('click', () => {
    added = !added;
    update();
  });
}

function hotel(container, preview) {
  let room = rooms[0];
  let nights = 1;
  container.innerHTML = `
    <p class="demo-note">Demo · Sample rates per night</p>
    <div class="demo-row" role="status"><span></span><strong></strong></div>`;
  const total = container.querySelector('.demo-row');

  function update() {
    total.querySelector('span').textContent = `€${room.rate} × ${nights} ${nights === 1 ? 'night' : 'nights'}`;
    total.querySelector('strong').textContent = `€${room.rate * nights}`;
  }
  showPhoto(preview, room);
  total.before(
    choices('Room', rooms.map(item => item.name), index => {
      room = rooms[index];
      showPhoto(preview, room);
      update();
    }),
    countControl('Nights', nights, 30, value => {
      nights = value;
      update();
    }),
  );
}

function portfolio(container, preview) {
  let index = 0;
  container.innerHTML = `
    <p class="demo-note">Gallery demo</p>
    <div class="demo-row" role="status"><strong></strong><span></span></div>
    <div class="demo-options">
      <button type="button"><span aria-hidden="true">←</span> Previous</button>
      <button type="button">Next <span aria-hidden="true">→</span></button>
    </div>`;
  const controls = container.querySelector('.demo-options');
  const [previous, next] = controls.querySelectorAll('button');

  function move(step) {
    index = (index + step + slides.length) % slides.length;
    showPhoto(preview, slides[index]);
    container.querySelector('strong').textContent = slides[index].name;
    container.querySelector('.demo-row span').textContent = `${index + 1} / ${slides.length}`;
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  container.closest('dialog').onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  };
  move(0);
}

export function renderDemo(container, id, preview) {
  container.closest('dialog').onkeydown = null;
  const demos = { restaurant, shop, hotel, portfolio };
  demos[id](container, preview);
}
