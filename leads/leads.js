const form = document.getElementById('lead-scan-form');
const radius = form.elements.namedItem('radiusKm');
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

function renderLead(lead, groupId, sample) {
  const card = node('li', 'lead-card');
  const place = node('div', 'lead-place');
  const heading = node('div', 'lead-card-heading');
  heading.append(node('h4', '', lead.name));
  if (Number.isFinite(lead.score)) heading.append(node('span', 'lead-score', `Priority ${lead.score}`));
  place.append(heading);

  const distance = Number.isFinite(lead.distanceKm) ? `${kilometres.format(lead.distanceKm)} km away` : '';
  const metadata = [lead.type, lead.address, distance].filter(Boolean).join(' · ');
  if (metadata) place.append(node('p', 'lead-meta', metadata));

  const evidence = node('div', 'lead-evidence');
  const status = node('p', 'lead-signal-label', statuses.get(lead.status) ?? 'Needs a manual check');
  status.dataset.status = lead.status;
  evidence.append(status);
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

function renderResults() {
  let visible = 0;
  const fragment = document.createDocumentFragment();
  for (const group of results.groups) {
    const leads = group.leads.filter(matchesStatus);
    if (leads.length === 0) continue;

    visible += leads.length;
    const section = node('section', 'lead-group');
    const heading = node('div', 'lead-group-title');
    heading.append(node('h3', '', group.label), node('p', '', `${leads.length} ${leads.length === 1 ? 'result' : 'results'}`));
    const list = node('ol', 'lead-list');
    for (const lead of leads) list.append(renderLead(lead, group.id, results.mode === 'sample'));
    section.append(heading, list);
    fragment.append(section);
  }

  const sample = results.mode === 'sample';
  const scope = sample ? 'Fictional example · No providers queried' : `${results.location} · ${results.radiusKm} km radius`;
  runSummary.textContent = `${scope} · ${results.totalChecked} checked · ${visible} shown`;
  sources.hidden = sample || visible === 0;
  if (googleSource) googleSource.hidden = results.discovery === 'openstreetmap';
  osmSource.hidden = results.discovery !== 'openstreetmap';
  if (visible) groups.replaceChildren(fragment);
  else listEmpty(results.totalChecked ? 'No businesses match this website status.' : 'No businesses came back in this area. Try another location, radius or business type.');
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

async function startScan(mode) {
  if (running || needsSignIn || (mode === 'live' && !configured)) return;
  const input = scanInput(mode);
  if (mode === 'live' && !input.location) {
    setFeedback('Enter a city, postcode or address.', true);
    document.getElementById('lead-location').focus();
    return;
  }
  if (input.types.length === 0) {
    setFeedback('Select at least one business type.', true);
    form.querySelector('input[name="types"]').focus();
    return;
  }

  running = true;
  results = undefined;
  filterField.hidden = true;
  sources.hidden = true;
  notes.hidden = true;
  resultsRegion.setAttribute('aria-busy', 'true');
  updateControls();
  setFeedback(mode === 'sample' ? 'Loading the sample…' : 'Looking up businesses and checking available sources…');
  groups.replaceChildren();
  runSummary.textContent = '';

  try {
    const scan = publicMode ? await searchPublicLeads(input) : await request({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!Array.isArray(scan.groups)) throw new Error('The scan returned an unreadable response.');
    if (localReview && mode === 'live') {
      setFeedback('Checking shortlisted websites…');
      await reviewLocalHomepages(scan);
    }
    results = scan;
    filter.value = 'opportunities';
    filterField.hidden = scan.totalChecked === 0;
    notes.hidden = false;
    limits.replaceChildren(...(scan.limits ?? []).map((limit) => node('li', '', limit)));
    renderResults();
  } catch (error) {
    setFeedback(error.message, true);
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
filter.addEventListener('change', () => {
  if (results) renderResults();
});

async function loadProviders() {
  try {
    if (publicMode) {
      updateControls();
      ({ searchPublicLeads } = await import('./public-search.js'));
      configured = typeof searchPublicLeads === 'function';
      providerStatus.textContent = configured ? 'Search OpenStreetMap across Europe within 10 km. No sign-in required.' :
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
