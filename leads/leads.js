import { createLeadMap } from './lead-map.js?v=movable-pin';

const form = document.getElementById('lead-scan-form');
const radius = form.elements.namedItem('radiusKm');
const locationField = document.getElementById('lead-location');
const startButton = document.getElementById('lead-start');
const sampleButton = document.getElementById('lead-sample');
const providerStatus = document.getElementById('lead-provider-status');
const signIn = document.getElementById('lead-sign-in');
const resultsRegion = document.getElementById('lead-results-region');
const runSummary = document.getElementById('lead-run-summary');
const filterField = document.getElementById('lead-filter-field');
const filter = document.getElementById('lead-filter');
const feedback = document.getElementById('lead-feedback');
const groups = document.getElementById('lead-groups');
const sources = document.getElementById('lead-sources');
const googleSource = document.getElementById('lead-source-google');
const osmSource = document.getElementById('lead-source-osm');
const notes = document.getElementById('lead-notes');
const limits = document.getElementById('lead-limits');
const mapElement = document.getElementById('lead-map');
const mapState = document.getElementById('lead-map-state');
const mapSearch = document.getElementById('lead-map-search');
const mapLegend = document.getElementById('lead-map-legend');
const mapSelection = document.getElementById('lead-map-selection');

const statuses = new Map([
  ['no_website', 'No website listed'],
  ['social_only', 'Social or directory link only'],
  ['outdated', 'Website needs a review'],
  ['needs_check', 'Needs a manual check'],
  ['no_flags', 'No flags found'],
]);
const kilometres = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const tripadvisorGroups = new Set(['food', 'stays', 'tourism']);
const publicMode = document.body.dataset.finderMode === 'public';
const localReview = !publicMode && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) && location.protocol === 'http:';
let searchPublicLeads;
let configured = false;
let needsSignIn = false;
let running = false;
let results;
let draftCenter;
let mappedLeads = new Map();
const leadCards = new Map();
let selectedLeadId;
const leadMap = createLeadMap(mapElement, { onSelect: showSelection, onCenterChange: setSearchCenter });

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function outbound(url, name) {
  try {
    const destination = new URL(url);
    if (!['https:', 'http:'].includes(destination.protocol) || destination.username || destination.password) return null;
    const link = node('a', '', name);
    link.href = destination.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  } catch {
    return null;
  }
}

function webSearch(lead, subject, label) {
  const search = new URL('https://www.google.com/search');
  search.searchParams.set('q', `${lead.name} ${lead.address || results.location} ${subject}`);
  return outbound(search, label);
}

function setFeedback(message, error = false) {
  feedback.textContent = message;
  feedback.toggleAttribute('data-error', error);
}

function updateControls() {
  startButton.disabled = running || !configured || needsSignIn;
  sampleButton.disabled = running || needsSignIn || (publicMode && !searchPublicLeads);
  locationField.disabled = running;
  radius.disabled = running;
  mapSearch.disabled = startButton.disabled;
  mapSearch.hidden = !draftCenter;
  leadMap.setCenterLocked(running);
  if (signIn) signIn.hidden = !needsSignIn;
}

async function request(options) {
  const response = await fetch('/api/leads', { cache: 'no-store', ...options });
  const data = await response.json().catch(() => null);
  if (response.status === 401) {
    needsSignIn = true;
    providerStatus.textContent = 'Sign in to use the lead finder.';
    updateControls();
  }
  if (!response.ok || !data) {
    throw new Error(data?.error || 'The lead finder is unavailable right now.');
  }
  return data;
}

function listEmpty(message) {
  const empty = node('div', 'lead-empty');
  empty.append(node('p', '', message));
  groups.replaceChildren(empty);
}

function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}

function previewSearchRadius() {
  if (!draftCenter || !radius.validity.valid) return;
  leadMap.place({ center: draftCenter, radiusKm: radius.valueAsNumber });
}

function setSearchCenter({ latitude, longitude }) {
  if (running) return;
  const lat = latitude.toFixed(5);
  const lng = longitude.toFixed(5);
  draftCenter = { latitude: Number(lat), longitude: Number(lng) };
  locationField.value = `${lat}, ${lng}`;
  previewSearchRadius();
  mapState.textContent = 'New search center';
  updateControls();
}

function statusLabel(lead) {
  const label = node('p', 'lead-signal-label', statuses.get(lead.status) ?? 'Needs a manual check');
  label.dataset.status = lead.status;
  return label;
}

function showSelection(id) {
  const lead = mappedLeads.get(id);
  leadCards.get(selectedLeadId)?.removeAttribute('data-selected');
  selectedLeadId = lead?.id;
  mapSelection.replaceChildren();
  mapSelection.hidden = !lead;
  if (!lead) return;

  const card = leadCards.get(id);
  card?.setAttribute('data-selected', '');
  const title = node('h3', '', lead.name);
  const distance = Number.isFinite(lead.distanceKm) ? `${kilometres.format(lead.distanceKm)} km from center` : '';
  const metadata = node('p', 'lead-meta', [lead.type, distance].filter(Boolean).join(' · '));
  const information = node('div', 'lead-map-selection-copy');
  information.append(title, metadata, statusLabel(lead), node('p', 'lead-description', lead.description));
  mapSelection.append(information);
  if (card) {
    const details = node('button', 'lead-map-action', 'View details ↓');
    details.type = 'button';
    details.addEventListener('click', () => {
      card.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
      card.focus({ preventScroll: true });
    });
    mapSelection.append(details);
  }
}

function showMap(scan, leads, options) {
  const mapped = leads.filter(({ position }) => Number.isFinite(position?.latitude) && Number.isFinite(position?.longitude));
  mappedLeads = new Map(mapped.map((lead) => [lead.id, lead]));
  mapLegend.hidden = mapped.length === 0;
  leadMap.show(scan, mapped, { ...options, preserveCenter: Boolean(draftCenter) });
  showSelection(selectedLeadId);
  const count = `${mapped.length} ${mapped.length === 1 ? 'marker' : 'markers'}`;
  mapState.textContent = draftCenter && !running ? 'New search center' : options.scanning ? `${count} · checking listings` :
    scan.mode === 'sample' ? `${count} · sample` : mapped.length ? count : 'No markers';
}

function renderLead(lead, groupId, sample) {
  const card = node('li', 'lead-card');
  card.tabIndex = -1;
  leadCards.set(lead.id, card);
  const place = node('div', 'lead-place');
  const heading = node('div', 'lead-card-heading');
  heading.append(node('h4', '', lead.name));
  if (Number.isFinite(lead.score)) heading.append(node('span', 'lead-score', `Priority ${lead.score}`));
  place.append(heading);

  const distance = Number.isFinite(lead.distanceKm) ? `${kilometres.format(lead.distanceKm)} km away` : '';
  const metadata = [lead.type, lead.address, distance].filter(Boolean).join(' · ');
  if (metadata) place.append(node('p', 'lead-meta', metadata));
  if (lead.position) {
    const locate = node('button', 'lead-map-action', 'Locate on map ↑');
    locate.type = 'button';
    locate.addEventListener('click', () => {
      leadMap.select(lead.id);
      showSelection(lead.id);
      mapSelection.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
    });
    place.append(locate);
  }

  const evidence = node('div', 'lead-evidence');
  evidence.append(statusLabel(lead));
  if (lead.description) evidence.append(node('p', 'lead-description', lead.description));
  if (lead.signals?.length) {
    const signals = node('ul', 'lead-signal-list');
    for (const signal of lead.signals) signals.append(node('li', '', signal));
    evidence.append(signals);
  }

  if (!sample) {
    const links = node('div', 'lead-links');
    const maps = outbound(lead.mapsUrl, 'Open in Google Maps');
    const listing = outbound(lead.sourceUrl, 'OpenStreetMap listing');
    const wikidata = outbound(lead.wikidataUrl, 'Wikidata record');
    const website = outbound(lead.websiteUrl, 'Open website');
    if (maps) place.append(maps);
    if (listing) links.append(listing);
    if (wikidata) links.append(wikidata);
    if (website) links.append(website);
    if (website && lead.status !== 'social_only') {
      const report = new URL('https://pagespeed.web.dev/analysis');
      report.searchParams.set('url', website.href);
      links.append(outbound(report, 'Check mobile speed'));
    } else {
      links.append(webSearch(lead, 'official website', 'Look for a website'));
    }
    for (const mention of lead.mentions ?? []) {
      const link = outbound(mention.url, `View ${mention.source} mention`);
      if (link) links.append(link);
    }
    if (tripadvisorGroups.has(groupId) && !lead.mentions?.some(({ source }) => source === 'Tripadvisor')) {
      links.append(webSearch(lead, 'site:tripadvisor.com', 'Check for a Tripadvisor listing'));
    }
    if (links.childElementCount) evidence.append(links);
  }
  card.append(place, evidence);
  return card;
}

function matchesStatus(lead) {
  if (filter.value === 'all') return true;
  if (filter.value === 'opportunities') return lead.status !== 'no_flags';
  return lead.status === filter.value;
}

function renderResults(animate = false) {
  leadCards.clear();
  const visibleLeads = [];
  const fragment = document.createDocumentFragment();
  for (const group of results.groups) {
    const leads = group.leads.filter(matchesStatus);
    if (leads.length === 0) continue;

    visibleLeads.push(...leads);
    const section = node('section', 'lead-group');
    const heading = node('div', 'lead-group-title');
    heading.append(node('h3', '', group.label), node('p', '', `${leads.length} ${leads.length === 1 ? 'result' : 'results'}`));
    const list = node('ol', 'lead-list');
    for (const lead of leads) list.append(renderLead(lead, group.id, results.mode === 'sample'));
    section.append(heading, list);
    fragment.append(section);
  }

  const visible = visibleLeads.length;
  const sample = results.mode === 'sample';
  const scope = sample ? 'Fictional example · No providers queried' : `${results.location} · ${results.radiusKm} km radius`;
  runSummary.textContent = `${scope} · ${results.totalChecked} checked · ${visible} shown`;
  sources.hidden = sample || visible === 0;
  if (googleSource) googleSource.hidden = results.discovery === 'openstreetmap';
  osmSource.hidden = results.discovery !== 'openstreetmap';
  if (visible) groups.replaceChildren(fragment);
  else listEmpty(results.totalChecked ? 'No businesses match this website status.' : 'No businesses came back in this area. Try another location, radius or business type.');
  showMap(results, visibleLeads, { animate });
  setFeedback(`${visible} ${visible === 1 ? 'result' : 'results'} shown.`);
}

function scanInput(mode) {
  const values = new FormData(form);
  const location = values.get('location').trim();
  const radiusKm = Number(values.get('radiusKm'));
  const types = values.getAll('types');
  if (mode === 'sample') {
    return {
      mode,
      location: 'Sample area',
      radiusKm: Number.isInteger(radiusKm) && radiusKm >= 1 && radiusKm <= (publicMode ? 10 : 50) ? radiusKm : 5,
      types: types.length ? types : ['food', 'stays', 'tourism'],
    };
  }
  return { mode, location, radiusKm, types };
}

function httpsOrigin(value) {
  try { return `https://${new URL(value).hostname}`; } catch { return ''; }
}

async function reviewLocalHomepages(scan) {
  const leads = scan.groups.flatMap(({ leads }) => leads).filter(({ status, websiteUrl }) =>
    status === 'needs_check' && websiteUrl);
  const origins = new Map();
  for (const lead of leads) {
    const origin = httpsOrigin(lead.websiteUrl);
    if (!origin) continue;
    if (!origins.has(origin) && origins.size === 3) continue;
    if (!origins.has(origin)) origins.set(origin, []);
    origins.get(origin).push(lead);
  }
  if (!origins.size) return;
  try {
    const response = await fetch('/__district_website_review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: [...origins.keys()] }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return;
    const { reviews } = await response.json();
    let completed = 0;
    for (const review of reviews) {
      const related = origins.get(review.origin);
      if (!related || !review.reviewed) continue;
      completed += 1;
      for (const lead of related) {
        if (review.signals.length) {
          lead.signals.push(...review.signals);
          lead.status = 'outdated';
          lead.description = 'The homepage check found issues worth reviewing. See the checks below.';
          lead.score = Math.min(100, lead.score + 25);
        } else {
          lead.signals.push('Basic homepage check found no mobile markup flags.');
        }
      }
    }
    for (const group of scan.groups) group.leads.sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm || a.name.localeCompare(b.name));
    scan.limits.push(`The local preview checked ${completed} of ${origins.size} shortlisted HTTPS homepages for mobile markup and broken links.`);
  } catch {
    // The hosted and static preview still show the public provider results.
  }
}

function scanProgress(update) {
  if (update.phase === 'located') {
    leadMap.locate(update);
    mapState.textContent = `${update.radiusKm} km · searching`;
    setFeedback(`Searching near ${update.location}…`);
  } else if (update.phase === 'found') {
    const { scan } = update;
    showMap(scan, scan.groups.flatMap(({ leads }) => leads), { animate: true, scanning: true });
    setFeedback(`Found ${scan.totalChecked} businesses. Checking available website and directory links…`);
  }
}

async function startScan(mode) {
  if (running || needsSignIn || (mode === 'live' && !configured)) return;
  const input = scanInput(mode);
  if (mode === 'live' && !input.location) {
    setFeedback('Enter a city, postcode or coordinates.', true);
    locationField.focus();
    return;
  }
  if (input.types.length === 0) {
    setFeedback('Select at least one business type.', true);
    form.querySelector('input[name="types"]').focus();
    return;
  }

  running = true;
  results = undefined;
  mappedLeads.clear();
  leadCards.clear();
  showSelection();
  if (mode === 'live' && draftCenter) {
    leadMap.show({ center: draftCenter, radiusKm: input.radiusKm }, [], { animate: false, scanning: true });
    leadMap.fit();
  } else {
    draftCenter = undefined;
    leadMap.reset();
  }
  mapLegend.hidden = true;
  mapState.textContent = mode === 'sample' ? 'Loading sample' : 'Locating search area';
  filterField.hidden = true;
  sources.hidden = true;
  notes.hidden = true;
  resultsRegion.setAttribute('aria-busy', 'true');
  updateControls();
  setFeedback(mode === 'sample' ? 'Loading the sample…' : 'Looking up businesses and checking available sources…');
  groups.replaceChildren();
  runSummary.textContent = '';
  if (matchMedia('(max-width: 720px)').matches) {
    mapElement.closest('.lead-map-panel').scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  }

  try {
    const scan = publicMode ? await searchPublicLeads(input, scanProgress) : await request({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!Array.isArray(scan.groups)) throw new Error('The scan returned an unreadable response.');
    if (localReview && mode === 'live') {
      scanProgress({ phase: 'found', scan });
      setFeedback('Checking shortlisted websites…');
      await reviewLocalHomepages(scan);
    }
    draftCenter = undefined;
    results = scan;
    filter.value = 'all';
    filterField.hidden = scan.totalChecked === 0;
    notes.hidden = false;
    limits.replaceChildren(...(scan.limits ?? []).map((limit) => node('li', '', limit)));
    renderResults(mappedLeads.size === 0);
  } catch (error) {
    setFeedback(error.message, true);
    leadMap.show(null, [...mappedLeads.values()], { animate: false });
    mapState.textContent = 'Search interrupted';
    listEmpty('Search again or try the sample.');
  } finally {
    running = false;
    resultsRegion.removeAttribute('aria-busy');
    updateControls();
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void startScan('live');
});
sampleButton.addEventListener('click', () => void startScan('sample'));
mapSearch.addEventListener('click', () => form.requestSubmit(startButton));
radius.addEventListener('input', previewSearchRadius);
locationField.addEventListener('input', () => {
  if (!draftCenter) return;
  draftCenter = undefined;
  mapState.textContent = 'Location entered';
  updateControls();
});
filter.addEventListener('change', () => {
  if (results) renderResults();
});

async function loadProviders() {
  try {
    if (publicMode) {
      updateControls();
      ({ searchPublicLeads } = await import('./public-search.js?v=live-map'));
      configured = typeof searchPublicLeads === 'function';
      providerStatus.textContent = configured ? 'Search OpenStreetMap within 10 km. Include the country for a more precise city match.' :
        'The finder could not load. Refresh to try again.';
      return;
    }
    const providers = await request();
    configured = providers.configured === true;
    if (!configured) {
      providerStatus.textContent = 'Live scanning is unavailable. Try the sample to see the results layout.';
      return;
    }
    const openStreetMap = providers.discovery === 'openstreetmap';
    const source = openStreetMap ? 'OpenStreetMap' : 'Google Maps';
    const maximum = openStreetMap ? 10 : 50;
    radius.max = maximum;
    if (radius.valueAsNumber > maximum) radius.value = maximum;
    const providerDetails = [
      `Live discovery uses ${source} (up to ${maximum} km).`,
      providers.mentions ? 'Automatic directory matching is on.' : '',
      providers.websiteAudit ? 'Mobile website audits are on.' :
        localReview ? 'The local preview checks shortlisted homepages for basic mobile issues.' : '',
    ];
    providerStatus.textContent = providerDetails.filter(Boolean).join(' ');
  } catch (error) {
    if (!needsSignIn) providerStatus.textContent = publicMode ? 'The finder could not load. Refresh to try again.' : error.message;
  } finally {
    updateControls();
  }
}

void loadProviders();
