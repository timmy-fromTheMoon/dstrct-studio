const mapScript = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.18.0/dist/maplibre-gl.js";
const mapStyle = "https://tiles.openfreemap.org/styles/dark";
const worldSize = 512;
const meridianKm = 40075.0167;
const maxLatitude = 85.05112878;
const minZoom = 2;
const maxZoom = 18;

const statuses = {
  no_website: "No website listed",
  social_only: "Social or directory link only",
  outdated: "Website needs a review",
  needs_check: "Needs a manual check",
  no_flags: "No flags found",
};

let libraryRequest;

function loadMapLibrary() {
  if (libraryRequest) return libraryRequest;

  libraryRequest = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timer = setTimeout(() => fail(), 10000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      reject(new Error("Street map unavailable"));
    }
    script.src = mapScript;
    script.integrity = "sha256-vHEBYGqJP5AYrEoNJ/feB9APs4UiMZUfzz3ZAHlt39c=";
    script.crossOrigin = "anonymous";
    script.onload = () => {
      if (!window.maplibregl) {
        fail();
        return;
      }
      clearTimeout(timer);
      resolve(window.maplibregl);
    };
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    libraryRequest = undefined;
    throw error;
  });
  return libraryRequest;
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

function clamp(value, lower, upper) {
  return Math.min(upper, Math.max(lower, value));
}

function isPosition(position) {
  return Number.isFinite(position?.latitude) && Number.isFinite(position?.longitude);
}

function project({ latitude, longitude }) {
  const sine = Math.sin(clamp(latitude, -maxLatitude, maxLatitude) * Math.PI / 180);
  return {
    x: (longitude + 180) / 360,
    y: 0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI),
  };
}

function unproject({ x, y }) {
  return [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI];
}

function wrappedDelta(value) {
  return value - Math.round(value);
}

function mapLink(text, href) {
  const link = node("a", "", text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

export function createLeadMap(element, { onSelect } = {}) {
  const streetMap = node("div", "lead-map-streets");
  const grid = node("div", "lead-map-grid");
  const coverage = node("div", "lead-map-coverage");
  const pulse = node("div", "lead-map-pulse");
  const centerMark = node("span", "lead-map-center");
  coverage.append(pulse, centerMark);
  const pins = node("div", "lead-map-pins");
  const empty = node("p", "lead-map-empty", "Your scan will appear here.");
  const mapLabel = node("span", "lead-map-mode", "Search map");
  const north = node("span", "lead-map-north", "N");
  const attribution = node("div", "lead-map-attribution");
  attribution.append(
    mapLink("OpenFreeMap", "https://openfreemap.org/"),
    " · ",
    mapLink("© OpenMapTiles", "https://openmaptiles.org/"),
    " · ",
    mapLink("© OpenStreetMap", "https://www.openstreetmap.org/copyright"),
  );
  const controls = node("div", "lead-map-controls");
  const zoomIn = addControl("+", "Zoom in", () => changeZoom(1));
  const zoomOut = addControl("−", "Zoom out", () => changeZoom(-1));
  addControl("⊙", "Fit search radius", () => {
    fitView();
    paint();
  });
  element.append(streetMap, grid, coverage, pins, empty, mapLabel, north, attribution, controls);
  element.setAttribute("role", "region");
  element.setAttribute("aria-label", "Business Finder map");
  [streetMap, grid, coverage, north].forEach((part) => part.setAttribute("aria-hidden", "true"));
  [coverage, north, attribution, controls].forEach((part) => { part.hidden = true; });

  const markers = new Map();
  let area = null;
  let center = { x: 0.5, y: 0.5 };
  let zoom = 4;
  let width = element.clientWidth;
  let height = element.clientHeight;
  let selectedId = null;
  let moved = false;
  let frame = 0;
  let drag = null;
  let vector = null;
  let tileState = "idle";
  let tileTimer = 0;
  let tileAttempt = 0;
  let lastStreetView = "";

  function addControl(symbol, label, action) {
    const button = node("button", "lead-map-control", symbol);
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.addEventListener("click", action);
    controls.append(button);
    return button;
  }

  function fitView() {
    if (!area) return;
    center = project(area);
    const radiusAtOrigin = area.radius / (meridianKm * Math.cos(area.latitude * Math.PI / 180));
    const fitSize = Math.max(50, Math.min(width, height) - 78);
    zoom = clamp(Math.log2(fitSize / (2 * radiusAtOrigin * worldSize)), minZoom, maxZoom);
    moved = false;
  }

  function changeZoom(delta) {
    if (!area) return;
    zoom = clamp(zoom + delta, minZoom, maxZoom);
    moved = true;
    paint();
  }

  function pixel(position) {
    const scale = worldSize * 2 ** zoom;
    return {
      x: width / 2 + wrappedDelta(position.x - center.x) * scale,
      y: height / 2 + (position.y - center.y) * scale,
    };
  }

  function paint() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const active = Boolean(area);
      const showStreets = active && !area.sample && tileState === "ready";
      element.dataset.active = String(active);
      streetMap.classList.toggle("is-visible", showStreets);
      attribution.hidden = !showStreets;
      empty.hidden = active;
      coverage.hidden = !active;
      controls.hidden = !active;
      north.hidden = !active;
      if (!active) {
        mapLabel.textContent = "Search map";
        return;
      }
      mapLabel.textContent = area.sample ? "Sample map"
        : showStreets ? "Live map"
          : tileState === "error" ? "Coordinate map · Street tiles unavailable" : "Coordinate map";
      zoomIn.disabled = zoom >= maxZoom;
      zoomOut.disabled = zoom <= minZoom;

      const origin = pixel(project(area));
      const radius = area.radius * worldSize * 2 ** zoom /
        (meridianKm * Math.cos(area.latitude * Math.PI / 180));
      coverage.style.left = `${origin.x}px`;
      coverage.style.top = `${origin.y}px`;
      coverage.style.setProperty("--coverage-diameter", `${radius * 2}px`);
      grid.style.backgroundPosition = `${origin.x}px ${origin.y}px`;

      for (const marker of markers.values()) {
        const point = pixel(marker.position);
        marker.button.style.left = `${point.x + marker.dx}px`;
        marker.button.style.top = `${point.y + marker.dy}px`;
        marker.button.hidden = point.x < -18 || point.x > width + 18 || point.y < -18 || point.y > height + 18;
      }

      if (vector && !area.sample) {
        const signature = `${center.x}/${center.y}/${zoom}`;
        if (signature !== lastStreetView) {
          lastStreetView = signature;
          vector.jumpTo({ center: unproject(center), zoom });
        }
      }
    });
  }

  function stopTiles() {
    tileAttempt += 1;
    clearTimeout(tileTimer);
    vector?.remove();
    vector = null;
    lastStreetView = "";
    streetMap.classList.remove("is-visible");
    tileState = "idle";
  }

  function startTiles() {
    if (tileState !== "idle" || !area || area.sample) return;
    tileState = "loading";
    const attempt = ++tileAttempt;

    function unavailable() {
      if (tileAttempt !== attempt) return;
      stopTiles();
      tileState = "error";
      paint();
    }

    tileTimer = setTimeout(unavailable, 14000);
    loadMapLibrary().then((library) => {
      if (tileAttempt !== attempt || !area || area.sample) return;
      vector = new library.Map({
        container: streetMap,
        style: mapStyle,
        center: unproject(center),
        zoom,
        minZoom,
        maxZoom,
        attributionControl: false,
        interactive: false,
        trackResize: false,
      });
      vector.on("sourcedata", (event) => {
        if (event.sourceId !== "openmaptiles" || !event.coord || event.tile?.state !== "loaded") return;
        clearTimeout(tileTimer);
        tileState = "ready";
        paint();
      });
      vector.on("error", (event) => {
        if (event.sourceId || tileState === "ready") return;
        unavailable();
      });
      paint();
    }).catch(unavailable);
  }

  function setArea(scan) {
    if (!isPosition(scan?.center)) return;
    const latitude = clamp(scan.center.latitude, -maxLatitude, maxLatitude);
    const longitude = scan.center.longitude;
    const radius = Math.max(0.1, Number(scan.radiusKm) || 3);
    const sample = scan.mode === "sample";
    const changed = !area || latitude !== area.latitude || longitude !== area.longitude ||
      radius !== area.radius || sample !== area.sample;
    if (changed) {
      if (area && sample !== area.sample) stopTiles();
      if (tileState === "error") tileState = "idle";
      area = { latitude, longitude, radius, sample };
      fitView();
      startTiles();
    }
    paint();
  }

  function setMarkers(leads, animate) {
    const seen = new Set();
    const locations = new Map();
    for (const lead of leads) {
      if (lead.id == null || !isPosition(lead.position)) continue;
      const id = String(lead.id);
      if (seen.has(id)) continue;
      seen.add(id);
      let marker = markers.get(id);
      if (!marker) {
        const button = node("button", "lead-map-pin");
        button.type = "button";
        button.setAttribute("aria-pressed", "false");
        button.append(node("span", "lead-map-pin-core"));
        button.addEventListener("click", () => {
          if (element.classList.contains("was-dragging")) return;
          select(id);
          onSelect?.(id);
        });
        if (animate) {
          button.classList.add("is-arriving");
          button.style.setProperty("--arrival-delay", `${Math.min(850, (seen.size - 1) * 55)}ms`);
        }
        pins.append(button);
        marker = { button };
        markers.set(id, marker);
      }
      const status = Object.hasOwn(statuses, lead.status) ? lead.status : "needs_check";
      const label = `${lead.name || "Business"} · ${statuses[status]}`;
      marker.button.dataset.status = status;
      marker.button.title = label;
      marker.button.setAttribute("aria-label", label);
      marker.position = project(lead.position);

      const key = `${lead.position.latitude.toFixed(5)},${lead.position.longitude.toFixed(5)}`;
      const slot = locations.get(key) || 0;
      locations.set(key, slot + 1);
      const angle = slot * 2.4;
      const spread = Math.min(23, Math.sqrt(slot) * 8);
      marker.dx = Math.cos(angle) * spread;
      marker.dy = Math.sin(angle) * spread;
    }
    for (const [id, marker] of markers) {
      if (seen.has(id)) continue;
      marker.button.remove();
      markers.delete(id);
    }
    if (!seen.has(selectedId)) selectedId = null;
    paint();
  }

  function select(id) {
    const previous = markers.get(selectedId);
    previous?.button.setAttribute("aria-pressed", "false");
    selectedId = id == null ? null : String(id);
    const selected = markers.get(selectedId);
    if (!selected) return;
    selected.button.setAttribute("aria-pressed", "true");
    const point = pixel(selected.position);
    if (point.x < 34 || point.x > width - 34 || point.y < 34 || point.y > height - 34) {
      center = selected.position;
      moved = true;
      paint();
    }
  }

  function reset() {
    area = null;
    setMarkers([], false);
    stopTiles();
    delete element.dataset.scanning;
    empty.textContent = "Your scan will appear here.";
    paint();
  }

  function locate(scan) {
    if (!scan?.center) reset();
    empty.textContent = "Finding the search location…";
    element.dataset.scanning = "true";
    setArea(scan);
  }

  function show(scan, leads, { animate = true, scanning = false } = {}) {
    element.dataset.scanning = String(scanning);
    setArea(scan);
    setMarkers(leads, animate);
  }

  element.addEventListener("pointerdown", (event) => {
    if (!area || event.button !== 0 || event.target.closest("button, a")) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, center };
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    const scale = worldSize * 2 ** zoom;
    center = { x: drag.center.x - dx / scale, y: clamp(drag.center.y - dy / scale, 0, 1) };
    element.classList.add("is-dragging");
    moved = true;
    paint();
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (!element.classList.contains("is-dragging")) return;
    element.classList.remove("is-dragging");
    element.classList.add("was-dragging");
    setTimeout(() => element.classList.remove("was-dragging"), 0);
  }
  element.addEventListener("pointerup", endDrag);
  element.addEventListener("pointercancel", endDrag);
  element.addEventListener("lostpointercapture", endDrag);

  new ResizeObserver(() => {
    width = element.clientWidth;
    height = element.clientHeight;
    vector?.resize();
    if (!moved) fitView();
    paint();
  }).observe(element);
  paint();

  return { locate, show, select, reset };
}
