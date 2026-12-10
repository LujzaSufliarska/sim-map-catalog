"use strict";

const catalogUrl = new URL("catalog.json", document.baseURI);
const list = document.querySelector("#map-list");
const template = document.querySelector("#map-card");
const count = document.querySelector("#result-count");
const message = document.querySelector("#catalog-message");
const search = document.querySelector("#map-search");
const address = document.querySelector("#catalog-url");
const copyStatus = document.querySelector("#copy-status");
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
let maps = [];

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

function releaseFiles(item, records) {
  const dependencies = item.dependencies.map(dep => records.get(identity(dep, item.platform, item.architecture)));
  const files = new Map();
  for (const pkg of [item, ...dependencies]) {
    for (const file of pkg?.files ?? []) {
      if (!files.has(file.sha256)) files.set(file.sha256, { ...file, shared: pkg !== item });
    }
  }
  return [...files.values()];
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
  card.querySelector(".size").textContent = fileSize(selected.downloadFiles.reduce((sum, file) => sum + file.bytes, 0));
  const releases = card.querySelector(".release-list");
  for (const item of group.versions) {
    const heading = document.createElement("h4");
    heading.textContent = "v" + item.package_version + " · " + item.map_revision;
    const compatibility = document.createElement("p");
    compatibility.textContent =
      item.platform + " " + item.architecture + " · " + item.client_release + " · SDK " + item.sdk_version;
    const files = document.createElement("ul");
    for (const file of item.downloadFiles) {
      const row = document.createElement("li");
      const url = assetUrl(file.url);
      const label = url ? document.createElement("a") : document.createElement("span");
      if (url) label.href = url;
      label.textContent = file.name;
      row.append(label, " · " + fileSize(file.bytes) + (file.shared ? " · shared" : ""));
      files.append(row);
    }
    releases.append(heading, compatibility, files);
  }
  return card;
}

function render() {
  const query = search.value.trim().toLocaleLowerCase();
  const matches = maps.filter(map => [map.id, map.details.title, ...map.versions.flatMap(item =>
    [item.display_name, item.map_revision, item.platform])].filter(Boolean).join(" ").toLocaleLowerCase().includes(query));
  list.replaceChildren(...matches.map(mapCard));
  count.textContent = matches.length === 1 ? "1 map" : matches.length + " maps";
  message.hidden = matches.length !== 0;
  if (!matches.length) message.textContent = query ? "No maps match your search." : "This catalog has no map packages.";
}
search.addEventListener("input", render);

Promise.all([
  fetch(catalogUrl).then(response => {
    if (!response.ok) throw new Error("Catalog request failed");
    return response.json();
  }),
  fetch("map-details.json").then(response => response.ok ? response.json() : {}).catch(() => ({}))
]).then(([catalog, details]) => {
  if (catalog.schema_version !== 1 || !Array.isArray(catalog.packages)) throw new Error("Unsupported catalog");
  const records = new Map(catalog.packages.map(item => [identity(item, item.platform, item.architecture), item]));
  const grouped = new Map();
  for (const item of catalog.packages) {
    if (item.kind !== "map") continue;
    if (!grouped.has(item.map_id)) {
      grouped.set(item.map_id, { id: item.map_id, details: details[item.map_id] || {}, versions: [] });
    }
    grouped.get(item.map_id).versions.push({ ...item, downloadFiles: releaseFiles(item, records) });
  }
  const title = group => group.details.title || group.versions[0].display_name;
  maps = [...grouped.values()].sort((a, b) => title(a).localeCompare(title(b)));
  maps.forEach(group => group.versions.sort(versionCompare));
  render();
}).catch(() => {
  count.textContent = "Catalog unavailable";
  message.hidden = false;
  message.textContent = "The map catalog could not be loaded. Refresh this page or check the catalog URL.";
});
