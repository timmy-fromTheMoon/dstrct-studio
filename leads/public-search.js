// server/lead-openstreetmap.mjs
var GEONAMES_SEARCH = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/geonames-all-cities-with-a-population-1000/records";
var PHOTON_SEARCH = "https://photon.komoot.io/api/";
var OVERPASS_SEARCH = "https://ovp.dresel.systems/api/interpreter";
var CLIENT = "DistrictStudioLeadFinder/1.0 (https://timmy-fromthemoon.github.io/dstrct-studio/)";
var CLIENT_HEADERS = typeof window === "undefined" ? { "User-Agent": CLIENT } : {};
var MAX_RESULTS = 60;
var CITY_CACHE_MS = 5 * 60 * 1e3;
var cityCache = /* @__PURE__ */ new Map();
var categoryTags = {
  food: {
    amenity: ["restaurant", "cafe", "bar", "pub", "fast_food", "ice_cream"],
    shop: ["bakery", "deli", "coffee"]
  },
  stays: { tourism: ["hotel", "hostel", "guest_house", "motel", "chalet", "camp_site", "apartment"] },
  tourism: {
    tourism: ["attraction", "museum", "theme_park", "aquarium", "zoo", "gallery"],
    office: ["tour_operator"],
    shop: ["travel_agency"]
  },
  retail: { shop: ["books", "bicycle", "clothes", "gift", "hardware", "houseware", "jewelry", "pet", "shoes"] },
  services: {
    amenity: ["veterinary"],
    office: ["estate_agent"],
    shop: ["hairdresser", "beauty", "laundry", "tailor", "car_repair"]
  },
  trades: {
    craft: ["electrician", "plumber", "roofer", "painter", "locksmith", "hvac", "builder", "carpenter"],
    office: ["moving_company"]
  }
};
var OpenStreetMapError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function providerUrl(value, fallback) {
  if (!value) return new URL(fallback);
  try {
    const url = new URL(value);
    const publicName = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\.?$/i.test(url.hostname) && !/\.(?:local|localhost|test|internal|invalid|example|onion)\.?$/i.test(url.hostname);
    if (url.protocol === "https:" && publicName && !url.port && !url.username && !url.password && !url.search && !url.hash) return url;
  } catch {
  }
  throw new OpenStreetMapError(503, "The map provider needs a public HTTPS endpoint.");
}
function validCoordinates(latitude, longitude) {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}
async function requestJson(url, options, provider, signal, milliseconds) {
  const timeout = AbortSignal.timeout(milliseconds);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const request = {
    ...options,
    headers: { Accept: "application/json", ...CLIENT_HEADERS, ...options.headers },
    redirect: "manual",
    signal: requestSignal
  };
  for (let attempt = 0; ; attempt += 1) {
    let response2;
    try {
      response2 = await fetch(url, request);
      if (response2.status === 429) throw new OpenStreetMapError(429, `${provider} is busy. Wait a moment and try again.`);
      if (!response2.ok) throw new OpenStreetMapError(502, `${provider} could not complete the search. Try again shortly.`);
      return await response2.json();
    } catch (error) {
      if (error instanceof OpenStreetMapError) throw error;
      if (attempt === 0 && !requestSignal.aborted && (!response2 || options.method === "POST")) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      if (requestSignal.aborted) {
        throw new OpenStreetMapError(504, `${provider} did not return results in time. Try again shortly.`);
      }
      const problem = response2 ? "returned an unreadable response" : "could not be reached";
      throw new OpenStreetMapError(502, `${provider} ${problem}. Try again shortly.`);
    }
  }
}
async function locateCity(location, signal) {
  const cacheKey = location.toLowerCase();
  const cached = cityCache.get(cacheKey);
  if (cached?.expiresAt > Date.now()) return cached.center;
  cityCache.delete(cacheKey);
  const [name, ...qualifiers] = location.split(",").map((part) => part.trim());
  if (!name || [name, ...qualifiers].some((part) => !/^[\p{L}\p{M}\p{N}\s.'’()-]+$/u.test(part))) return null;
  const nameLiteral = JSON.stringify(name.toLowerCase());
  const names = [
    "lower(name) = " + nameLiteral,
    "lower(ascii_name) = " + nameLiteral,
    "alternate_names = " + JSON.stringify(name)
  ];
  if (!qualifiers.length) names.push("(lower(cou_name_en) = " + nameLiteral + ' AND feature_code = "PPLC")');
  const areas = qualifiers.map((part) => {
    const value = JSON.stringify(part.toLowerCase().replace(/^usa$|^u\.s\.a\.$/u, "us").replace(/^uk$|^u\.k\.$/u, "gb"));
    return "(lower(cou_name_en) = " + value + " OR lower(country_code) = " + value + " OR lower(admin1_code) = " + value + ")";
  });
  const url = new URL(GEONAMES_SEARCH);
  url.search = new URLSearchParams({
    where: ["(" + names.join(" OR ") + ")", ...areas].join(" AND "),
    select: "name,coordinates,cou_name_en,country_code,population,feature_code,timezone",
    order_by: "population desc",
    limit: "8"
  });
  const data = await requestJson(url, {}, "The city search", signal, 4500);
  if (!Array.isArray(data?.results)) {
    throw new OpenStreetMapError(502, "The city search returned incomplete results.");
  }
  const capital = !qualifiers.length && data.results.find((item) => item.feature_code === "PPLC" && item.cou_name_en?.toLowerCase() === name.toLowerCase());
  const match = capital || data.results[0];
  const { lat: latitude, lon: longitude } = match?.coordinates ?? {};
  if (!validCoordinates(latitude, longitude)) return null;
  const center = {
    latitude,
    longitude,
    label: [match.name, match.cou_name_en].filter(Boolean).join(", ").slice(0, 180) || location,
    guidePlace: match.name,
    locality: [match.name].filter(Boolean),
    countryCode: match.country_code,
    timezone: match.timezone
  };
  if (cityCache.size >= 32) cityCache.delete(cityCache.keys().next().value);
  cityCache.set(cacheKey, { center, expiresAt: Date.now() + CITY_CACHE_MS });
  return center;
}
async function locate(location, config, signal) {
  const pair = location.match(/^([+-]?\d+(?:\.\d+)?),\s*([+-]?\d+(?:\.\d+)?)$/u);
  if (pair) {
    const latitude = Number(pair[1]);
    const longitude = Number(pair[2]);
    if (!validCoordinates(latitude, longitude)) {
      throw new OpenStreetMapError(400, "Enter valid latitude and longitude coordinates.");
    }
    return { latitude, longitude, label: location, locality: [] };
  }
  if (!config.photonUrl) {
    const city = await locateCity(location, signal).catch((error) => {
      if (signal?.aborted) throw error;
      return null;
    });
    if (city) return city;
  }
  return locatePhoton(location, config.photonUrl, signal).catch((error) => {
    if (signal?.aborted || config.photonUrl || !(error instanceof OpenStreetMapError) || error.status === 404) throw error;
    throw new OpenStreetMapError(
      error.status,
      "The location lookup is unavailable. Try a nearby city with its country, or enter latitude, longitude."
    );
  });
}
async function locatePhoton(location, configuredUrl, signal) {
  const url = providerUrl(configuredUrl, PHOTON_SEARCH);
  url.search = new URLSearchParams({ q: location, limit: "1" });
  const data = await requestJson(url, {}, "The location search", signal, 6500);
  if (!Array.isArray(data?.features)) {
    throw new OpenStreetMapError(502, "The location search returned incomplete results. Try again shortly.");
  }
  const match = data.features[0];
  if (!match) throw new OpenStreetMapError(404, "Could not locate that area. Try a nearby city with its country, or enter latitude, longitude.");
  const [longitude, latitude] = Array.isArray(match.geometry?.coordinates) ? match.geometry.coordinates : [];
  if (!validCoordinates(latitude, longitude)) throw new OpenStreetMapError(502, "The location search returned incomplete coordinates.");
  const { name, city, town, village, district, country, county, countrycode } = match.properties ?? {};
  const label = [...new Set([name, city, town, village, country].filter(Boolean))].join(", ").slice(0, 180);
  return {
    latitude,
    longitude,
    label: label || location,
    guidePlace: city || town || village || name,
    locality: [city, town, village, district, county, name].filter(Boolean),
    countryCode: countrycode
  };
}
var northAmerica = /* @__PURE__ */ new Set(["CA", "GL", "MX", "PM", "US"]);
var centralAmerica = /* @__PURE__ */ new Set([
  "AG",
  "AI",
  "AW",
  "BB",
  "BL",
  "BQ",
  "BS",
  "BZ",
  "CR",
  "CU",
  "CW",
  "DM",
  "DO",
  "GD",
  "GP",
  "GT",
  "HN",
  "HT",
  "JM",
  "KN",
  "KY",
  "LC",
  "MF",
  "MQ",
  "MS",
  "NI",
  "PA",
  "PR",
  "SV",
  "SX",
  "TC",
  "TT",
  "VC",
  "VG",
  "VI"
]);
var southAmerica = /* @__PURE__ */ new Set(["AR", "BO", "BR", "CL", "CO", "EC", "FK", "GF", "GY", "PE", "PY", "SR", "UY", "VE"]);
var overpassRegion = { Africa: "-af", Asia: "-as", Australia: "-oc", Pacific: "-oc" };
function regionalOverpassUrl({ latitude, longitude, countryCode = "", timezone = "" }) {
  const code = countryCode?.toUpperCase();
  const continent = timezone?.split("/")[0];
  let region = "";
  if (northAmerica.has(code)) region = "-na";
  else if (centralAmerica.has(code)) region = "-ca";
  else if (southAmerica.has(code)) region = "-sa";
  else if (Object.hasOwn(overpassRegion, continent)) region = overpassRegion[continent];
  else if (!continent && longitude < -55 && longitude >= -170 && latitude >= 25) region = "-na";
  else if (!continent && longitude < -35 && longitude > -82 && latitude < 0) region = "-sa";
  else if (!continent && longitude >= 110 && latitude <= -12) region = "-oc";
  else if (!continent && longitude >= 60 && latitude >= 0) region = "-as";
  else if (!continent && longitude > -18 && longitude <= 52 && latitude < 25) region = "-af";
  const url = new URL(OVERPASS_SEARCH);
  url.pathname = "/api" + region + "/interpreter";
  return url.href;
}
function address(tags) {
  const line = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
  const city = tags["addr:city"] || tags["addr:town"] || tags["addr:village"];
  return [line, city, tags["addr:postcode"]].filter(Boolean).join(", ");
}
async function discoverOpenStreetMap(options, config, signal, onProgress) {
  if (options.radiusKm > 10) throw new OpenStreetMapError(400, "OpenStreetMap scans support a radius of 1\u201310 km.");
  const center = await locate(options.location, config, signal);
  onProgress?.({
    phase: "located",
    center: { latitude: center.latitude, longitude: center.longitude },
    radiusKm: options.radiusKm,
    location: center.label
  });
  const circle = [Math.round(options.radiusKm * 1e3), center.latitude, center.longitude].join(",");
  const parts = options.types.map((group) => {
    const selectors = Object.entries(categoryTags[group]).map(([tag, values]) => `nwr(around:${circle})["name"]["${tag}"~"^(${values.join("|")})$"];`);
    return `(${selectors.join("")})->.${group};.${group} out center qt ${MAX_RESULTS};`;
  });
  const body = new URLSearchParams({ data: `[out:json][timeout:10][maxsize:33554432];${parts.join("")}` });
  const data = await requestJson(providerUrl(config.overpassUrl, regionalOverpassUrl(center)), {
    method: "POST",
    body
  }, "OpenStreetMap", signal, 18e3);
  if (!Array.isArray(data?.elements) || !data.elements.length && data.remark) {
    throw new OpenStreetMapError(502, "OpenStreetMap could not finish this area search. Try a smaller radius.");
  }
  const places = [];
  for (const element of data.elements.slice(0, MAX_RESULTS * options.types.length)) {
    const tags = element?.tags ?? {};
    if (!tags.name || !["node", "way", "relation"].includes(element.type) || !Number.isSafeInteger(element.id) || tags.disused === "yes" || tags.abandoned === "yes" || tags.closed === "yes" || tags.opening_hours === "closed") continue;
    const match = options.types.flatMap((group) => {
      const feature = Object.entries(categoryTags[group]).find(([tag, values]) => values.includes(tags[tag]));
      return feature ? [{ group, category: tags[feature[0]] }] : [];
    })[0];
    if (!match) continue;
    const { lat: latitude, lon: longitude } = element.center ?? element;
    if (!validCoordinates(latitude, longitude)) continue;
    places.push({
      ...match,
      id: `osm-${element.type}-${element.id}`,
      sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      name: tags.name,
      address: address(tags),
      website: tags.website || tags["contact:website"] || tags.url || tags["contact:facebook"] || tags["contact:instagram"],
      directoryUrls: [tags["contact:yelp"], tags["contact:booking"]],
      tripadvisorTags: [tags["contact:tripadvisor"], tags.tripadvisor],
      wikidataId: tags.wikidata,
      location: { latitude, longitude },
      areas: [tags["addr:city"], tags["addr:town"], tags["addr:village"], tags["addr:postcode"], tags["addr:street"]].filter(Boolean)
    });
  }
  return { center, places, partial: Boolean(data.remark) };
}

// server/lead-wikivoyage.mjs
var CLIENT2 = "DistrictStudioLeadFinder/1.1 (https://dstrct-studio.elegantchip2.chatgpt.site)";
var CLIENT_HEADER = typeof window === "undefined" ? "User-Agent" : "Api-User-Agent";
var MAX_SOURCE_LENGTH = 35e4;
var MATCH_DISTANCE_METRES = 150;
function normalizedName(name) {
  return typeof name === "string" ? name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() : "";
}
function listingFields(source, offset) {
  const fields = /* @__PURE__ */ new Map();
  const tokens = /<!--[^]*?-->|\{\{|\}\}|\[\[|\]\]|\|/gu;
  const end = offset + 8e3;
  let templates = 0;
  let links = 0;
  let start = offset;
  tokens.lastIndex = offset;
  for (let match = tokens.exec(source); match && match.index < end; match = tokens.exec(source)) {
    const token = match[0];
    if (!templates && !links && (token === "|" || token === "}}")) {
      const field = /^\s*(name|lat|long|url)\s*=\s*([^]*)$/iu.exec(source.slice(start, match.index));
      if (field) fields.set(field[1].toLowerCase(), field[2].trim());
      if (token === "}}") return fields;
      start = tokens.lastIndex;
    } else if (token === "{{") templates += 1;
    else if (token === "}}" && templates) templates -= 1;
    else if (token === "[[") links += 1;
    else if (token === "]]" && links) links -= 1;
  }
  return /* @__PURE__ */ new Map();
}
function coordinates(position) {
  return Number.isFinite(position.latitude) && Math.abs(position.latitude) <= 90 && Number.isFinite(position.longitude) && Math.abs(position.longitude) <= 180;
}
function isNearby(first, second) {
  const longitudeDelta = (first.longitude - second.longitude + 540) % 360 - 180;
  const longitudeAtLatitude = longitudeDelta * Math.cos((first.latitude + second.latitude) * Math.PI / 360);
  return Math.hypot(first.latitude - second.latitude, longitudeAtLatitude) * 111195 <= MATCH_DISTANCE_METRES;
}
function officialWebsite(value) {
  if (!value || /\s/u.test(value)) return null;
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
  }
  return null;
}
function namedListings(source, guideUrl) {
  const listings = /* @__PURE__ */ new Map();
  for (const match of source.matchAll(/\{\{\s*(?:listing|see|do|buy|eat|drink|sleep)\s*\|/giu)) {
    const fields = listingFields(source, match.index + match[0].length);
    const title = fields.get("name");
    const name = normalizedName(title);
    if (name.length < 4 || !fields.get("lat") || !fields.get("long") || /[\[\]{}<>]/u.test(title)) continue;
    const position = { latitude: Number(fields.get("lat")), longitude: Number(fields.get("long")) };
    if (!coordinates(position)) continue;
    const url = new URL(guideUrl);
    url.hash = title.replace(/\s+/gu, "_");
    const listing = { ...position, url: url.href, website: officialWebsite(fields.get("url")) };
    if (!listings.has(name)) listings.set(name, []);
    listings.get(name).push(listing);
  }
  return listings;
}
async function findWikivoyageMentions(center, businesses, signal) {
  const place = center.guidePlace?.trim() || (center.locality?.length ? center.label?.split(",")[0].trim() : "");
  const candidates = businesses.filter((business) => coordinates(business));
  if (!place || place.length > 120 || !candidates.length) return /* @__PURE__ */ new Map();
  const endpoint = new URL("https://en.wikivoyage.org/w/api.php");
  endpoint.search = new URLSearchParams({
    action: "parse",
    page: place,
    prop: "wikitext",
    redirects: "1",
    format: "json",
    formatversion: "2",
    maxlag: "5",
    origin: "*"
  });
  let article;
  try {
    const timeout = AbortSignal.timeout(3500);
    const response2 = await fetch(endpoint, {
      redirect: "manual",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { Accept: "application/json", [CLIENT_HEADER]: CLIENT2 }
    });
    if (!response2.ok) return /* @__PURE__ */ new Map();
    article = (await response2.json()).parse;
  } catch {
    return /* @__PURE__ */ new Map();
  }
  if (typeof article?.title !== "string" || typeof article.wikitext !== "string" || article.wikitext.length > MAX_SOURCE_LENGTH) return /* @__PURE__ */ new Map();
  const articlePath = article.title.replace(/\s+/gu, "_").split("/").map(encodeURIComponent).join("/");
  const listings = namedListings(article.wikitext, `https://en.wikivoyage.org/wiki/${articlePath}`);
  const candidatesByListing = /* @__PURE__ */ new Map();
  for (const business of candidates) {
    const nearby = (listings.get(normalizedName(business.name)) ?? []).filter((listing2) => isNearby(business, listing2));
    if (nearby.length !== 1) continue;
    const listing = nearby[0];
    if (!candidatesByListing.has(listing)) candidatesByListing.set(listing, []);
    candidatesByListing.get(listing).push(business.id);
  }
  return new Map([...candidatesByListing].flatMap(([{ url, website }, ids]) => ids.length === 1 ? [[ids[0], { url, website }]] : []));
}

// server/lead-finder.mjs
var TYPES = Object.freeze({
  food: {
    label: "Food & drink",
    places: ["restaurant", "cafe", "coffee_shop", "bar", "bakery", "meal_takeaway", "ice_cream_shop", "pub"],
    examples: ["The Paper Kettle Caf\xE9", "Juniper & Grain Kitchen", "The Lantern Table"]
  },
  stays: {
    label: "Accommodation",
    places: ["hotel", "guest_house", "bed_and_breakfast", "hostel", "motel", "resort_hotel", "campground", "inn", "lodging"],
    examples: ["Blue Finch Guesthouse", "Wren & Willow Inn", "The Alder Rooms"]
  },
  tourism: {
    label: "Attractions & tours",
    places: ["tour_agency", "tourist_attraction", "travel_agency", "museum", "amusement_park", "aquarium", "zoo"],
    examples: ["Maple Lantern Tours", "The Printed Path Museum", "Marble Kite Walks"]
  },
  retail: {
    label: "Retail",
    places: ["book_store", "bicycle_store", "clothing_store", "gift_shop", "hardware_store", "home_goods_store", "jewelry_store", "pet_store", "shoe_store"],
    examples: ["Juniper Paper Goods", "Common Finch Books", "The Folded Leaf Shop"]
  },
  services: {
    label: "Local services",
    places: ["barber_shop", "beauty_salon", "hair_salon", "laundry", "real_estate_agency", "nail_salon", "tailor", "veterinary_care", "car_repair"],
    examples: ["Three Swallows Tailoring", "Stillwell Hair Studio", "Alder Bicycle Repair"]
  },
  trades: {
    label: "Trades",
    places: ["electrician", "plumber", "roofing_contractor", "painter", "locksmith", "moving_company"],
    examples: ["Juniper Ridge Roofing", "Blue Lantern Electrical", "Ash & Alder Painting"]
  }
});
var PLACE_FIELDS = [
  "id",
  "displayName",
  "primaryType",
  "location",
  "formattedAddress",
  "addressComponents",
  "businessStatus",
  "websiteUri"
].map((name) => `places.${name}`).join(",");
var SOCIAL_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "tiktok.com",
  "linkedin.com",
  "x.com",
  "twitter.com",
  "linktr.ee",
  "wa.me",
  "whatsapp.com",
  "youtube.com",
  "t.me"
];
var DIRECTORY_DOMAINS = [
  ["Tripadvisor", [
    "tripadvisor.com",
    "tripadvisor.co.uk",
    "tripadvisor.ca",
    "tripadvisor.com.au",
    "tripadvisor.ie",
    "tripadvisor.de",
    "tripadvisor.fr",
    "tripadvisor.it",
    "tripadvisor.es",
    "tripadvisor.hu"
  ]],
  ["Yelp", ["yelp.com", "yelp.co.uk", "yelp.ca", "yelp.de", "yelp.fr"]],
  ["Booking.com", ["booking.com"]],
  ["Viator", ["viator.com"]],
  ["GetYourGuide", ["getyourguide.com"]],
  ["Lonely Planet", ["lonelyplanet.com"]]
];
var PROFILE_DOMAINS = [
  ...SOCIAL_DOMAINS,
  ...DIRECTORY_DOMAINS.flatMap(([, domains]) => domains),
  "google.com",
  "google.hu",
  "google.co.uk",
  "goo.gl",
  "maps.app.goo.gl",
  "foursquare.com",
  "opentable.com",
  "thefork.com",
  "deliveroo.com",
  "ubereats.com",
  "wolt.com",
  "doordash.com",
  "foodora.com"
];
var AUDIT_LIMIT = 5;
var WIKIDATA_LIMIT = 40;
var CLIENT3 = "DistrictStudioLeadFinder/1.0 (https://dstrct-studio.elegantchip2.chatgpt.site)";
var CLIENT_HEADER2 = typeof window === "undefined" ? "User-Agent" : "Api-User-Agent";
var VENUE_GROUPS = /* @__PURE__ */ new Set(["food", "stays", "tourism"]);
var LeadScanError = class extends Error {
  constructor(status, message) {
    super(message);
    this.name = "LeadScanError";
    this.status = status;
  }
};
function criteria(input) {
  const location = typeof input?.location === "string" ? input.location.trim().replace(/\s+/gu, " ") : "";
  if (location.length < 2 || location.length > 180) {
    throw new LeadScanError(400, "Enter a city, postcode, or address with 2 to 180 characters.");
  }
  const rawRadius = input.radiusKm;
  const radiusKm = typeof rawRadius === "number" ? rawRadius : typeof rawRadius === "string" && rawRadius.trim() ? Number(rawRadius) : NaN;
  if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 50) {
    throw new LeadScanError(400, "Choose a radius between 1 and 50 km.");
  }
  const submitted = Array.isArray(input.types) ? input.types : [];
  if (submitted.length < 1 || submitted.length > Object.keys(TYPES).length || submitted.some((id) => typeof id !== "string" || !Object.hasOwn(TYPES, id))) {
    throw new LeadScanError(400, "Choose at least one of the listed business types.");
  }
  return { location, radiusKm, types: [...new Set(submitted)] };
}
function publicUrl(value) {
  if (typeof value !== "string" || value.length > 2e3) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port || !url.hostname.includes(".") || /^\d+(?:\.\d+){3}$/u.test(url.hostname) || /\.(?:local|localhost|test|internal|invalid|example|onion)\.?$/iu.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}
function isHost(host, domain) {
  const normal = host.replace(/\.$/u, "");
  return normal === domain || normal.endsWith(`.${domain}`);
}
function directorySource(url) {
  return DIRECTORY_DOMAINS.find(([, domains]) => domains.some((domain) => isHost(url.hostname, domain)))?.[0];
}
function tripadvisorLink(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^[1-9]\d{0,14}$/u.test(text)) {
    const url2 = new URL("https://www.tripadvisor.com/Search");
    url2.search = new URLSearchParams({ q: text, searchNearby: "false" });
    return url2;
  }
  const url = osmWebsite(text);
  return url && directorySource(url) === "Tripadvisor" && url.pathname.length > 1 ? url : null;
}
function safeText(value, maxLength) {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim().slice(0, maxLength) : "";
}
function normalized(value) {
  return safeText(value, 1600).replace(/<[^>]*>/gu, " ").replace(/&(?:amp|nbsp|quot|apos|#39);/giu, " ").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function signalWithTimeout(signal, milliseconds) {
  const timeout = AbortSignal.timeout(milliseconds);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}
async function providerJson(url, options, signal, milliseconds) {
  const response2 = await fetch(url, {
    ...options,
    redirect: "manual",
    cache: "no-store",
    signal: signalWithTimeout(signal, milliseconds)
  });
  if (response2.status === 429) throw new LeadScanError(429, "A data provider hit its rate limit. Try again later.");
  if (!response2.ok) throw new LeadScanError(502, "A data provider could not complete its request.");
  return response2.json();
}
function inRange(latitude, longitude) {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}
function distanceMeters(center, location) {
  const { latitude, longitude } = location ?? {};
  if (!inRange(latitude, longitude)) return null;
  const radians = (value) => value * Math.PI / 180;
  const a = Math.sin(radians(latitude - center.latitude) / 2) ** 2 + Math.cos(radians(center.latitude)) * Math.cos(radians(latitude)) * Math.sin(radians(longitude - center.longitude) / 2) ** 2;
  return 12742e3 * Math.asin(Math.sqrt(Math.min(1, a)));
}
function osmWebsite(value) {
  const text = safeText(value, 2001);
  return publicUrl(text) ?? (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/|$)/i.test(text) ? publicUrl(`https://${text}`) : null);
}
function osmLead(place, center, radius) {
  const name = safeText(place.name, 200);
  if (!name) return null;
  const distance = distanceMeters(center, place.location);
  if (distance == null || distance > radius) return null;
  const address2 = safeText(place.address, 260);
  const url = osmWebsite(place.website);
  const unusableUrl = !url && Boolean(safeText(place.website, 10));
  const profile = Boolean(url && PROFILE_DOMAINS.some((domain) => isHost(url.hostname, domain)));
  const directoryLinks = [url, ...place.tripadvisorTags.map(tripadvisorLink), ...place.directoryUrls.map(osmWebsite)].filter(Boolean);
  const mentions = /* @__PURE__ */ new Map();
  for (const link of directoryLinks) {
    const source = directorySource(link);
    if (source && link.pathname.length > 1 && !mentions.has(source)) mentions.set(source, { source, url: link.href });
  }
  const maps = new URL("https://www.google.com/maps/search/");
  maps.search = new URLSearchParams({ api: "1", query: [name, address2 || center.locality[0] || `${place.location.latitude},${place.location.longitude}`].join(" ") });
  return {
    group: place.group,
    areas: [...new Set([...place.areas, ...center.locality].filter((value) => normalized(value).length >= 3))],
    id: place.id,
    name,
    address: address2,
    type: safeText(place.category, 100).replaceAll("_", " ").replace(/^./u, (char) => char.toUpperCase()) || TYPES[place.group].label,
    distanceKm: Math.round(distance / 100) / 10,
    position: place.location,
    websiteUrl: url?.href ?? null,
    mapsUrl: maps.href,
    sourceUrl: place.sourceUrl,
    status: profile ? "social_only" : url || unusableUrl ? "needs_check" : "no_website",
    signals: [
      unusableUrl ? "The OpenStreetMap website link could not be validated." : !url ? "OpenStreetMap has no website listed for this business." : profile ? "The OpenStreetMap website link goes to a profile or directory." : "OpenStreetMap lists an independent website."
    ],
    mentions: [...mentions.values()]
  };
}
async function withConcurrency(items, count, task) {
  let cursor = 0;
  const results = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(count, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try {
        results[index] = { value: await task(items[index]) };
      } catch (error) {
        results[index] = { error };
      }
    }
  }));
  return results;
}
function interleave(items, types, cap) {
  const queues = types.map((type) => items.filter((item) => item.group === type));
  const result = [];
  const longest = Math.max(0, ...queues.map((queue) => queue.length));
  for (let index = 0; index < longest; index++) {
    for (const queue of queues) {
      if (queue[index]) result.push(queue[index]);
      if (result.length === cap) return result;
    }
  }
  return result;
}
async function hostnameDoesNotResolve(hostname, signal) {
  const url = new URL("https://dns.google/resolve");
  url.search = new URLSearchParams({ name: hostname, type: "A", edns_client_subnet: "0.0.0.0/0" });
  const data = await providerJson(url, { headers: { Accept: "application/dns-json" } }, signal, 2200);
  const question = Array.isArray(data?.Question) && data.Question.find((item) => item?.type === 1 && typeof item.name === "string" && item.name.replace(/\.$/u, "").toLowerCase() === hostname);
  if (!question || data.TC !== false || ![0, 3].includes(data.Status)) throw new Error("Unusable DNS result.");
  return data.Status === 3;
}
function reviewHostnames(leads, signal) {
  const lookups = /* @__PURE__ */ new Map();
  return withConcurrency(leads, 3, async (lead) => {
    const hostname = new URL(lead.websiteUrl).hostname.replace(/\.$/u, "");
    if (!lookups.has(hostname)) lookups.set(hostname, hostnameDoesNotResolve(hostname, signal));
    if (await lookups.get(hostname)) {
      lead.status = "outdated";
      lead.signals.push("The listed website hostname did not resolve in Google Public DNS.");
    }
  });
}
function ranking(lead) {
  const opportunity = { no_website: 65, social_only: 60, outdated: 52, needs_check: 27, no_flags: 4 }[lead.status];
  const hasTripadvisor = lead.mentions.some(({ source }) => source === "Tripadvisor");
  const directoryBoost = lead.mentions.length ? (hasTripadvisor ? 30 : 18) + Math.min(7, (lead.mentions.length - 1) * 4) : 0;
  return Math.min(100, opportunity + directoryBoost);
}
function describeLead(lead, mode) {
  const reason = {
    no_website: "The available listings show no website. Check before reaching out.",
    social_only: "The link leads to a social profile or directory. An independent site may exist.",
    outdated: "The listed site has issues worth reviewing. See the checks below.",
    needs_check: "Review the listed website to confirm it belongs to this business and still works.",
    no_flags: "The checks completed so far found no website issues."
  }[lead.status];
  if (mode === "sample") return lead.signals[0];
  const mention = lead.mentions.find(({ source }) => source === "Tripadvisor") ?? lead.mentions[0];
  return mention ? `${reason} Also listed on ${mention.source}.` : reason;
}
function response(mode, input, leads, limits, discovery, center) {
  const { latitude, longitude } = center;
  return {
    mode,
    discovery,
    location: input.location,
    radiusKm: input.radiusKm,
    totalChecked: leads.length,
    limits,
    center: { latitude, longitude },
    groups: input.types.map((id) => ({
      id,
      label: TYPES[id].label,
      leads: leads.filter((lead) => lead.group === id).map(({ group, areas, ...lead }) => {
        const signals = [...lead.signals];
        if (mode === "live" && lead.status !== "social_only" && lead.websiteUrl?.startsWith("http://")) {
          signals.push("The listed website address uses HTTP. It may redirect to HTTPS.");
        }
        return { ...lead, signals, description: describeLead(lead, mode), score: ranking(lead) };
      }).sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm || a.name.localeCompare(b.name))
    }))
  };
}
function sampleLeads(input) {
  const options = criteria(input);
  const statuses = ["no_website", "outdated", "social_only"];
  const signals = [
    ["Illustrative example of a listing with no website."],
    ["Illustrative example of a slow mobile homepage and a failing viewport check."],
    ["Illustrative example of a business that uses a social profile."]
  ];
  const center = { latitude: 47.4979, longitude: 19.0402 };
  const leads = options.types.flatMap((group, groupIndex) => TYPES[group].examples.map((name, index) => {
    const distance = options.radiusKm * (0.15 + index * 0.24);
    const angle = groupIndex * 1.07 + index * 2.4;
    return {
      group,
      id: `sample-${group}-${index + 1}`,
      name,
      type: TYPES[group].label,
      address: "Fictional example",
      distanceKm: Math.round(distance * 10) / 10,
      position: {
        latitude: center.latitude + distance * Math.cos(angle) / 111.195,
        longitude: center.longitude + distance * Math.sin(angle) / (111.195 * Math.cos(center.latitude * Math.PI / 180))
      },
      websiteUrl: null,
      mapsUrl: null,
      status: statuses[index],
      signals: signals[index],
      mentions: []
    };
  }));
  return response("sample", options, leads, ["Sample mode uses fictional businesses and makes no live requests."], void 0, center);
}
function claimValues(entity, property) {
  const claims = entity?.claims?.[property];
  if (!Array.isArray(claims)) return [];
  return ["preferred", "normal"].flatMap((rank) => claims.filter((claim) => claim?.rank === rank && claim.mainsnak?.snaktype === "value").map((claim) => claim.mainsnak.datavalue?.value));
}
async function enrichWikidata(leads, idsByLead, limits, signal) {
  const candidates = leads.filter((lead) => idsByLead.has(lead.id));
  const ids = [...new Set(candidates.map((lead) => idsByLead.get(lead.id)))].slice(0, WIKIDATA_LIMIT).sort();
  if (!ids.length) return;
  const endpoint = new URL("https://www.wikidata.org/w/api.php");
  endpoint.search = new URLSearchParams({
    action: "wbgetentities",
    ids: ids.join("|"),
    props: "claims",
    format: "json",
    maxlag: "5",
    origin: "*"
  });
  let entities;
  try {
    const data = await providerJson(endpoint, { headers: { Accept: "application/json", [CLIENT_HEADER2]: CLIENT3 } }, signal, 4500);
    if (!data?.entities || typeof data.entities !== "object" || Array.isArray(data.entities)) throw new Error("Missing entities");
    entities = data.entities;
  } catch {
    limits.push("Wikidata could not complete its linked-place checks.");
    return;
  }
  const requested = new Set(ids);
  for (const lead of candidates) {
    const id = idsByLead.get(lead.id);
    if (!requested.has(id)) continue;
    const entity = entities[id];
    if (!entity || entity.id !== id) continue;
    if (!lead.mentions.some(({ source }) => source === "Tripadvisor")) {
      const listing = claimValues(entity, "P3134").find((value) => typeof value === "string" && /^[1-9]\d{0,14}$/u.test(value));
      const link = tripadvisorLink(listing);
      if (link) {
        lead.mentions.push({ source: "Tripadvisor", url: link.href });
        lead.signals.push("Wikidata records a Tripadvisor ID for this place.");
        lead.wikidataUrl = `https://www.wikidata.org/wiki/${id}`;
      }
    }
    if (lead.websiteUrl && lead.status !== "social_only") continue;
    const website = claimValues(entity, "P856").map(publicUrl).find((url) => url && !PROFILE_DOMAINS.some((domain) => isHost(url.hostname, domain)));
    if (website) {
      lead.websiteUrl = website.href;
      lead.status = "needs_check";
      lead.signals.push("Wikidata lists an official website.");
      lead.wikidataUrl = `https://www.wikidata.org/wiki/${id}`;
    }
  }
  limits.push(`Wikidata looked up ${ids.length} linked place ${ids.length === 1 ? "record" : "records"}. Website and Tripadvisor coverage varies.`);
}
async function discoverOsm(options, config, signal, radius, onProgress) {
  try {
    const { center, places, partial } = await discoverOpenStreetMap(options, config, signal, onProgress);
    const byId = /* @__PURE__ */ new Map();
    const idsByLead = /* @__PURE__ */ new Map();
    for (const place of places) {
      const lead = osmLead(place, center, radius);
      if (!lead || byId.has(lead.id)) continue;
      byId.set(lead.id, lead);
      if (typeof place.wikidataId === "string" && /^Q[1-9]\d{0,11}$/u.test(place.wikidataId)) {
        idsByLead.set(lead.id, place.wikidataId);
      }
    }
    const sorted = [...byId.values()].sort((a, b) => a.distanceKm - b.distanceKm);
    const leads = options.types.flatMap((group) => sorted.filter((lead) => lead.group === group).slice(0, 20));
    const limits = [
      "OpenStreetMap returns a limited sample of mapped businesses. A missing website tag is a reason to check further."
    ];
    if (partial) limits.push("OpenStreetMap returned partial results. A smaller radius may give better coverage.");
    onProgress?.({ phase: "found", scan: response("live", { ...options, location: center.label }, leads, [...limits], "openstreetmap", center) });
    const guidePlaces = leads.filter((lead) => VENUE_GROUPS.has(lead.group)).map(({ id, name, position }) => ({ id, name, ...position }));
    const [guideMatches] = await Promise.all([
      findWikivoyageMentions(center, guidePlaces, signal),
      enrichWikidata(leads, idsByLead, limits, signal)
    ]);
    for (const lead of leads) {
      const guide = guideMatches.get(lead.id);
      if (!guide) continue;
      lead.mentions.push({ source: "Wikivoyage", url: guide.url });
      if (lead.websiteUrl && lead.status !== "social_only") continue;
      const website = publicUrl(guide.website);
      if (!website || PROFILE_DOMAINS.some((domain) => isHost(website.hostname, domain))) continue;
      lead.websiteUrl = website.href;
      lead.status = "needs_check";
      lead.signals.push("Wikivoyage links to a website for this place.");
    }
    return { center, leads, limits };
  } catch (error) {
    if (error instanceof OpenStreetMapError) throw new LeadScanError(error.status, error.message);
    throw error;
  }
}
function auditCandidates(leads, types) {
  return interleave(leads.filter((lead) => lead.status === "needs_check" && lead.websiteUrl), types, AUDIT_LIMIT);
}
function addPublicReviewLimits(limits, shortlist, reviews) {
  if (shortlist.length) {
    const completed = reviews.filter(({ error }) => !error).length;
    limits.push(`Public DNS checked ${completed} of ${shortlist.length} shortlisted website links. Review any link flagged as unresolved.`);
  }
  limits.push("Open a website\u2019s mobile speed link for a full performance report.");
}
var openDirectoryLimit = "Directory ranking uses linked OpenStreetMap and Wikidata records and matched Wikivoyage listings. Coverage varies by place.";
async function scanPublicLeads(input, requestSignal, onProgress) {
  const options = criteria(input);
  const signal = signalWithTimeout(requestSignal, 34e3);
  const radius = Math.round(options.radiusKm * 1e3);
  const { center, leads, limits } = await discoverOsm(options, {}, signal, radius, onProgress);
  const shortlist = auditCandidates(leads, options.types);
  const reviews = await reviewHostnames(shortlist, signal);
  limits.push(openDirectoryLimit);
  addPublicReviewLimits(limits, shortlist, reviews);
  return response("live", { ...options, location: center.label }, leads, limits, "openstreetmap", center);
}

// scripts/public-leads-entry.mjs
var nextScanAt = 0;
var scanInProgress = false;
async function searchPublicLeads(input, onProgress) {
  if (input?.mode === "sample") return sampleLeads(input);
  if (input?.mode !== "live") throw new LeadScanError(400, "Choose a live or sample scan.");
  const now = Date.now();
  if (scanInProgress) throw new LeadScanError(429, "A nearby search is already running.");
  if (now < nextScanAt) throw new LeadScanError(429, "Wait a few seconds before running another nearby search.");
  nextScanAt = now + 8e3;
  scanInProgress = true;
  try {
    return await scanPublicLeads(input, void 0, onProgress);
  } finally {
    scanInProgress = false;
  }
}
export {
  searchPublicLeads
};
