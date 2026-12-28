"use strict";

const catalogUrl = new URL("catalog.json", document.baseURI);
const list = document.querySelector("#map-list");
const template = document.querySelector("#map-card");
const sharedList = document.querySelector("#shared-list");
const sharedTemplate = document.querySelector("#shared-card");
const sharedMapFilter = document.querySelector("#shared-map-filter");
const platformFilter = document.querySelector("#platform-filter");
const count = document.querySelector("#result-count");
const message = document.querySelector("#catalog-message");
const search = document.querySelector("#map-search");
const mapPlatformFilter = document.querySelector("#map-platform-filter");
const address = document.querySelector("#catalog-url");
const copyStatus = document.querySelector("#copy-status");
const previewDialog = document.querySelector("#map-preview");
const previewTitle = document.querySelector("#preview-title");
const previewImage = document.querySelector("#preview-image");
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC"
});
let maps = [];
let currentMapPackages = [];
let currentSharedPackages = [];
let mapDetails = {};
let packageRecords = new Map();

function collapseFaq() {
  document.querySelectorAll("#faq details[open]").forEach(item => { item.open = false; });
}

window.addEventListener("pageshow", collapseFaq);
document.querySelector('nav a[href="#faq"]').addEventListener("click", collapseFaq);

address.value = catalogUrl.href;
document.querySelector("#copy-url").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(address.value);
    copyStatus.textContent = "Catalog URL copied.";
  } catch {
    address.focus();
    address.select();
    copyStatus.textContent = "Copy the selected URL.";
  }
});
document.querySelector("#preview-close").addEventListener("click", () => previewDialog.close());
previewDialog.addEventListener("click", event => {
  if (event.target === previewDialog) previewDialog.close();
});

const identity = (item, platform, architecture) =>
  [item.map_id, item.map_revision, item.package_version, platform, architecture].join("|");

function assetUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, catalogUrl);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function fileSize(bytes) {
  const scale = bytes >= 1e9 ? 1e9 : bytes >= 1e6 ? 1e6 : 1e3;
  return number.format(bytes / scale) + (scale === 1e9 ? " GB" : scale === 1e6 ? " MB" : " KB");
}

function versionCompare(a, b) {
  const left = a.package_version.split(".").map(Number);
  const right = b.package_version.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return right[i] - left[i];
  }
  return a.map_revision.localeCompare(b.map_revision);
}

function latestPackageVersions(items) {
  const latest = new Map();
  for (const item of items) {
    const key = [item.map_id, item.map_revision, item.platform, item.architecture].join("|");
    const current = latest.get(key);
    if (!current || versionCompare(item, current) < 0) latest.set(key, item);
  }
  return [...latest.values()];
}

function latestMapPackages(items) {
  const latest = new Map();
  for (const item of items) {
    const key = [item.map_id, item.platform, item.architecture].join("|");
    const current = latest.get(key);
    const sameRevision = current && item.map_revision === current.map_revision;
    const newerRevision = current && (item.published_at || "").localeCompare(current.published_at || "") > 0;
    if (!current || (sameRevision ? versionCompare(item, current) < 0 : newerRevision)) latest.set(key, item);
  }
  return [...latest.values()];
}

function packageFiles(item) {
  const files = new Map();
  for (const file of item.files ?? []) {
    if (!files.has(file.sha256)) files.set(file.sha256, file);
  }
  return [...files.values()];
}

function dependencies(item) {
  return item.dependencies.map(dep => packageRecords.get(identity(dep, item.platform, item.architecture))).filter(Boolean);
}

function formatTimestamp(value) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? "Invalid date" : dateTime.format(parsed) + " UTC";
}

function setTimestamp(element, value) {
  element.textContent = formatTimestamp(value);
  if (value) element.dateTime = value;
}

function fileLink(url) {
  const link = document.createElement("a");
  link.href = url;
  if (link.hostname === "github.com") {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
}

function appendFiles(container, files) {
  const list = document.createElement("ul");
  for (const file of files) {
    const row = document.createElement("li");
    const url = assetUrl(file.url);
    const label = url ? fileLink(url) : document.createElement("span");
    label.textContent = file.name;
    row.append(label, " · " + fileSize(file.bytes));
    list.append(row);
  }
  container.append(list);
}

function downloadFiles(files) {
  for (const file of files) {
    const url = assetUrl(file.url);
    if (!url) continue;
    const link = fileLink(url);
    // Browsers block multiple new tabs from one click. Keep batch downloads in place.
    if (files.length > 1) link.removeAttribute("target");
    link.download = file.name;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  }
}

function mapCard(group) {
  const card = template.content.cloneNode(true);
  const selected = group.versions[0];
  const displayName = group.details.title || selected.display_name;
  const preview = assetUrl(group.details.preview || selected.preview_url);
  const frame = card.querySelector(".map-image");
  if (preview) {
    const image = frame.querySelector("img");
    image.src = preview;
    if (group.details.preview_fit === "contain") image.style.objectFit = "contain";
    image.alt = group.details.alt || displayName + " in the Pedestrian client";
    image.hidden = false;
    frame.setAttribute("aria-label", "Open " + displayName + " map preview");
    frame.addEventListener("click", () => {
      previewTitle.textContent = displayName;
      previewImage.src = preview;
      previewImage.alt = image.alt;
      previewDialog.showModal();
    });
    image.addEventListener("error", () => { frame.hidden = true; });
  } else {
    frame.hidden = true;
  }
  card.querySelector("h3").textContent = displayName;
  card.querySelector(".platform").textContent = selected.platform + " · " + selected.architecture;
  card.querySelector(".map-description").textContent =
    group.details.description || selected.changelog || "Downloadable pedestrian map.";
  card.querySelector(".revision").textContent = selected.map_revision;
  card.querySelector(".version").textContent = "v" + selected.package_version;
  card.querySelector(".size").textContent = fileSize(packageFiles(selected).reduce((sum, file) => sum + file.bytes, 0));
  setTimestamp(card.querySelector(".built"), selected.built_at);
  setTimestamp(card.querySelector(".published"), selected.published_at);
  const required = dependencies(selected);
  const dependencyNote = card.querySelector(".map-dependencies");
  if (required.length) {
    const names = [...new Set(required.map(item => item.display_name))];
    dependencyNote.textContent = "Uses " + names.join(" and ") + " from the shared section above.";
  } else {
    dependencyNote.hidden = true;
  }
  const releases = card.querySelector(".release-list");
  for (const item of group.versions) {
    const heading = document.createElement("h4");
    heading.textContent = "Package v" + item.package_version;
    const revision = document.createElement("p");
    revision.className = "release-revision";
    revision.textContent = "Map revision " + item.map_revision;
    const compatibility = document.createElement("p");
    compatibility.textContent =
      item.platform + " " + item.architecture + " · " + item.client_release + " · SDK " + item.sdk_version;
    const dates = document.createElement("p");
    dates.className = "release-dates";
    dates.textContent = "Built " + formatTimestamp(item.built_at) + " · Published " + formatTimestamp(item.published_at);
    releases.append(heading, revision, compatibility, dates);
    appendFiles(releases, packageFiles(item));
  }
  return card;
}

function sharedCard(item, mapPackages, details) {
  const card = sharedTemplate.content.cloneNode(true);
  card.querySelector(".platform").textContent = item.platform + " · " + item.architecture;
  card.querySelector(".revision").textContent = item.map_revision;
  card.querySelector(".version").textContent = "v" + item.package_version + " · latest";
  const files = packageFiles(item);
  card.querySelector(".size").textContent = fileSize(files.reduce((sum, file) => sum + file.bytes, 0));
  const download = card.querySelector(".download-all");
  download.textContent = files.length === 1 ? "Download shared file" : "Download all " + files.length + " shared files";
  download.addEventListener("click", () => downloadFiles(files));
  setTimestamp(card.querySelector(".built"), item.built_at);
  setTimestamp(card.querySelector(".published"), item.published_at);

  const key = identity(item, item.platform, item.architecture);
  const usedBy = [...new Set(mapPackages.filter(map => map.dependencies.some(dep =>
    identity(dep, map.platform, map.architecture) === key)).map(map =>
    details[map.map_id]?.title || map.display_name))];
  card.querySelector("h3").textContent = usedBy.length === 1
    ? usedBy[0] + " shared assets" : usedBy.length > 1 ? "CARLA towns shared assets" : item.display_name;
  card.querySelector(".shared-description").textContent = usedBy.length === 1
    ? "A dedicated compatibility asset set for " + usedBy[0] + "."
    : usedBy.length > 1 ? "Common meshes, materials and textures reused by " + usedBy.join(", ") + "."
      : "Preserved for an older compatible map release.";

  const releases = card.querySelector(".release-list");
  const compatibility = document.createElement("p");
  compatibility.textContent = item.client_release + " · SDK " + item.sdk_version + " · " + item.engine;
  releases.append(compatibility);
  appendFiles(releases, files);
  return card;
}

function renderShared() {
  const selectedMap = sharedMapFilter.value;
  const platformMaps = currentMapPackages.filter(item => !platformFilter.value || item.platform === platformFilter.value);
  const requiredBy = selectedMap ? platformMaps.filter(item => item.map_id === selectedMap) : platformMaps;
  const requiredKeys = new Set(requiredBy.flatMap(item => item.dependencies.map(dep =>
    identity(dep, item.platform, item.architecture))));
  const visible = currentSharedPackages.filter(item => requiredKeys.has(identity(item, item.platform, item.architecture)));
  sharedList.replaceChildren(...visible.map(item => sharedCard(item, platformMaps, mapDetails)));
  if (!visible.length) {
    const empty = document.createElement("p");
    empty.className = "shared-loading";
    empty.textContent = "This map has no separate shared package.";
    sharedList.append(empty);
  }
}

function renderMapFilter() {
  const selected = sharedMapFilter.value;
  const available = new Set(currentMapPackages.filter(item => !platformFilter.value || item.platform === platformFilter.value).map(item => item.map_id));
  sharedMapFilter.replaceChildren(new Option("All maps", ""));
  for (const group of maps.filter(item => available.has(item.id))) {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = group.details.title || group.versions[0].display_name;
    sharedMapFilter.append(option);
  }
  if (available.has(selected)) sharedMapFilter.value = selected;
}

function render() {
  const query = search.value.trim().toLocaleLowerCase();
  const matches = maps.map(map => ({ ...map, versions: map.versions.filter(item =>
    !platformFilter.value || item.platform === platformFilter.value) }))
    .filter(map => map.versions.length && (!sharedMapFilter.value || map.id === sharedMapFilter.value)
      && [map.id, map.details.title, ...map.versions.flatMap(item =>
      [item.display_name, item.map_revision, item.platform])].filter(Boolean).join(" ").toLocaleLowerCase().includes(query));
  list.replaceChildren(...matches.map(mapCard));
  count.textContent = matches.length === 1 ? "1 map" : matches.length + " maps";
  message.hidden = matches.length !== 0;
  if (!matches.length) message.textContent = query ? "No maps match your search." : "This catalog has no map packages.";
}
search.addEventListener("input", render);
sharedMapFilter.addEventListener("change", () => {
  renderShared();
  render();
});
platformFilter.addEventListener("change", () => {
  mapPlatformFilter.value = platformFilter.value;
  renderMapFilter();
  renderShared();
  render();
});
mapPlatformFilter.addEventListener("change", () => {
  platformFilter.value = mapPlatformFilter.value;
  renderMapFilter();
  renderShared();
  render();
});

Promise.all([
  fetch(catalogUrl, { cache: "no-store" }).then(response => {
    if (!response.ok) throw new Error("Catalog request failed");
    return response.json();
  }),
  fetch("map-details.json", { cache: "no-store" }).then(response => response.ok ? response.json() : {}).catch(() => ({}))
]).then(([catalog, details]) => {
  if (catalog.schema_version !== 1 || !Array.isArray(catalog.packages)) throw new Error("Unsupported catalog");
  packageRecords = new Map(catalog.packages.map(item => [identity(item, item.platform, item.architecture), item]));
  const grouped = new Map();
  const mapPackages = catalog.packages.filter(item => item.kind === "map");
  for (const item of catalog.packages) {
    if (item.kind !== "map") continue;
    if (!grouped.has(item.map_id)) {
      grouped.set(item.map_id, { id: item.map_id, details: details[item.map_id] || {}, versions: [] });
    }
    grouped.get(item.map_id).versions.push(item);
  }
  const title = group => group.details.title || group.versions[0].display_name;
  maps = [...grouped.values()].sort((a, b) => title(a).localeCompare(title(b)));
  maps.forEach(group => group.versions.sort(versionCompare));
  currentMapPackages = latestMapPackages(mapPackages);
  currentSharedPackages = latestPackageVersions(catalog.packages.filter(item => item.kind === "shared")).sort((a, b) =>
    (b.client_release === "pedestrian-1.1") - (a.client_release === "pedestrian-1.1") ||
    (b.published_at || "").localeCompare(a.published_at || ""));
  mapDetails = details;
  const platforms = [...new Set(mapPackages.map(item => item.platform))].sort();
  for (const platform of platforms) {
    const option = document.createElement("option");
    option.value = platform;
    option.textContent = platform;
    platformFilter.append(option);
    mapPlatformFilter.append(option.cloneNode(true));
  }
  renderMapFilter();
  renderShared();
  render();
}).catch(() => {
  count.textContent = "Catalog unavailable";
  message.hidden = false;
  message.textContent = "The map catalog could not be loaded. Refresh this page or check the catalog URL.";
});
