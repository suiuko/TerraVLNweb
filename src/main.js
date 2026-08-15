import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  ArrowDown,
  Camera,
  Code2,
  Database,
  FileText,
  Menu,
  MessageSquareText,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route,
  ScanLine,
  createIcons,
} from "lucide";
import "./style.css";

const BASE_URL = import.meta.env.BASE_URL;
const SESSION_COLORS = ["#42c5d4", "#eab94f", "#75b77b", "#ee654c"];
const HEIGHT_LOW = new THREE.Color("#33494d");

createIcons({
  icons: {
    ArrowDown,
    Camera,
    Code2,
    Database,
    FileText,
    Menu,
    MessageSquareText,
    Navigation,
    Pause,
    Play,
    RotateCcw,
    Route,
    ScanLine,
  },
});

const assetUrl = (path) => `${BASE_URL}${path}`;

async function loadFloat32(path) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`Unable to load ${path}: ${response.status}`);
  return new Float32Array(await response.arrayBuffer());
}

function canvasSize(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return { width, height, dpr, cssWidth: rect.width, cssHeight: rect.height };
}

function drawWaypoints(canvas, image, points, mode = "contain") {
  if (!image.complete || !image.naturalWidth) return;
  const { width, height, dpr, cssWidth, cssHeight } = canvasSize(canvas);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(dpr, dpr);

  const sx = cssWidth / image.naturalWidth;
  const sy = cssHeight / image.naturalHeight;
  const scale = mode === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
  const offsetX = (cssWidth - image.naturalWidth * scale) / 2;
  const offsetY = (cssHeight - image.naturalHeight * scale) / 2;
  const mapped = points.map(([x, y]) => [offsetX + x * scale, offsetY + y * scale]);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#ee593f";
  ctx.lineWidth = Math.max(3, 5 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  mapped.forEach(([x, y], index) => {
    const radius = Math.max(7, 9 * scale);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = index === mapped.length - 1 ? "#42c5d4" : "#ee593f";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.max(9, 10 * scale)}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), x, y + 0.5);
  });
  ctx.restore();
}

function rawToScene(raw, index) {
  // Vehicle frame -> Three.js: image-left stays left, forward points into the scene.
  return [-raw[index + 1], raw[index + 2], -raw[index]];
}

function makePointGeometry(raw, ranges, palette, elevationColors = null) {
  const count = raw.length / 4;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const elevationLow = elevationColors ? new THREE.Color(elevationColors[0]) : null;
  const elevationHigh = elevationColors ? new THREE.Color(elevationColors[1]) : null;
  const paletteColors = palette.map((color) => new THREE.Color(color));
  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < count; i += 1) {
    zMin = Math.min(zMin, raw[i * 4 + 2]);
    zMax = Math.max(zMax, raw[i * 4 + 2]);
  }

  for (let i = 0; i < count; i += 1) {
    const source = i * 4;
    const target = i * 3;
    const [x, y, z] = rawToScene(raw, source);
    positions[target] = x;
    positions[target + 1] = y;
    positions[target + 2] = z;
    const group = Math.max(0, Math.min(palette.length - 1, Math.round(raw[source + 3])));
    const high = elevationHigh || paletteColors[group];
    const elevation = THREE.MathUtils.clamp((raw[source + 2] - zMin) / Math.max(0.01, zMax - zMin), 0, 1);
    const base = elevationLow || HEIGHT_LOW;
    const mix = elevationLow ? elevation : 0.38 + elevation * 0.62;
    colors[target] = base.r + (high.r - base.r) * mix;
    colors[target + 1] = base.g + (high.g - base.g) * mix;
    colors[target + 2] = base.b + (high.b - base.b) * mix;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.userData.ranges = ranges;
  return geometry;
}

function makePath(raw, offset, count, color) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = rawToScene(raw, (offset + i) * 4);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y + 0.35;
    positions[i * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }),
  );
}

class PointCloudViewer {
  constructor(canvas, pointRaw, pathRaw, groups, options = {}) {
    this.canvas = canvas;
    this.groups = groups;
    this.options = options;
    this.activeId = "all";
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(options.background || "#101617");
    this.camera = new THREE.PerspectiveCamera(43, 1, 0.1, 5000);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.autoRotate = options.autoRotate ?? false;
    this.controls.autoRotateSpeed = 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 2200;

    const geometry = makePointGeometry(
      pointRaw,
      groups,
      options.palette || SESSION_COLORS,
      options.elevationColors,
    );
    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: options.pointSize || 1.15,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.scene.add(this.points);

    this.paths = new Map();
    groups.forEach((group, index) => {
      const line = makePath(pathRaw, group.pathOffset, group.pathCount, (options.palette || SESSION_COLORS)[index]);
      line.userData.groupId = group.id;
      this.paths.set(group.id, line);
      this.scene.add(line);
    });

    const grid = new THREE.GridHelper(options.gridSize || 1100, options.gridDivisions || 22, "#344144", "#263033");
    grid.position.y = options.gridY ?? -8;
    this.scene.add(grid);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.setGroup(options.initialGroup || "all", false);
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  fit(bounds, immediate = false) {
    const [x, y, z] = bounds.center;
    const target = new THREE.Vector3(-y, z, -x);
    const radius = Math.max(bounds.radius, 8);
    const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * this.camera.aspect);
    const fitFov = Math.min(verticalFov, horizontalFov);
    const distance = (radius / Math.sin(fitFov / 2)) * (this.options.fitPadding ?? 1.05);
    const direction = new THREE.Vector3(0, 0.82, 1.3).normalize();
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.camera.near = Math.max(0.1, radius / 500);
    this.camera.far = Math.max(2000, radius * 10);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    if (immediate) this.renderer.render(this.scene, this.camera);
  }

  setGroup(id, immediate = true) {
    this.activeId = id;
    if (id === "all") {
      this.points.geometry.setDrawRange(0, Infinity);
      this.paths.forEach((line) => { line.visible = true; });
      this.fit(this.options.allBounds, immediate);
      return;
    }
    const group = this.groups.find((item) => item.id === id);
    if (!group) return;
    this.points.geometry.setDrawRange(group.pointOffset, group.pointCount);
    this.paths.forEach((line, key) => { line.visible = key === id; });
    this.fit(group.bounds, immediate);
  }

  setAutoRotate(value) {
    this.controls.autoRotate = value;
  }

  animate() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.animate);
  }
}

function setupNavigation() {
  const header = document.querySelector("#site-header");
  const toggle = document.querySelector("#menu-toggle");
  const panel = document.querySelector("#nav-panel");
  const updateHeader = () => header.classList.toggle("scrolled", window.scrollY > 32);
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();
  toggle.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  panel.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
    panel.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }));
}

function populateHero(metadata) {
  const primary = metadata.hero;
  const image = document.querySelector("#hero-image");
  const canvas = document.querySelector("#hero-waypoints");
  image.src = assetUrl(primary.image);
  document.querySelector("#hero-label").textContent = `Task · April 23 · E${String(primary.episode).padStart(2, "0")}`;
  document.querySelector("#hero-instruction").textContent = primary.instruction;
  const redraw = () => drawWaypoints(canvas, image, primary.waypoints, "cover");
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);
}

function populateSample(metadata) {
  const strip = document.querySelector("#frame-strip");
  strip.replaceChildren();
  metadata.primaryFrames.forEach((path, index) => {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.src = assetUrl(path);
    image.alt = `Chronological robot observation frame ${index + 1}`;
    const caption = document.createElement("figcaption");
    caption.textContent = index === metadata.primaryFrames.length - 1 ? `t0 · current` : `t-${metadata.primaryFrames.length - 1 - index}`;
    figure.append(image, caption);
    strip.append(figure);
  });
}

function makeButton(label, value, active, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.value = value;
  button.classList.toggle("active", active);
  button.addEventListener("click", onClick);
  return button;
}

async function setupDayMap(metadata) {
  const [points, paths] = await Promise.all([
    loadFloat32(metadata.day.pointsFile),
    loadFloat32(metadata.day.pathsFile),
  ]);
  const viewer = new PointCloudViewer(
    document.querySelector("#day-map-canvas"),
    points,
    paths,
    metadata.day.sessions,
    {
      allBounds: metadata.day.bounds,
      autoRotate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      gridSize: 1260,
      gridDivisions: 28,
      gridY: -11,
      pointSize: 0.75,
      fitPadding: 0.9,
    },
  );

  const tabs = document.querySelector("#day-map-tabs");
  const readout = document.querySelector("#map-readout");
  const setSelection = (id) => {
    viewer.setGroup(id);
    tabs.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button.dataset.value === id));
    if (id === "all") {
      readout.textContent = `${metadata.day.rawPointCount.toLocaleString()} map points · ${metadata.day.episodes} episodes · ${metadata.day.pathDistanceM.toFixed(1)} m`;
    } else {
      const session = metadata.day.sessions.find((item) => item.id === id);
      readout.textContent = `${session.rawPointCount.toLocaleString()} map points · ${session.episodes} episodes · ${session.pathDistanceM.toFixed(1)} m`;
    }
  };
  tabs.append(makeButton("All", "all", true, () => setSelection("all")));
  metadata.day.sessions.forEach((session) => tabs.append(makeButton(session.label, session.id, false, () => setSelection(session.id))));

  const legend = document.querySelector("#map-legend");
  metadata.day.sessions.forEach((session, index) => {
    const item = document.createElement("span");
    item.innerHTML = `<i style="background:${SESSION_COLORS[index]}"></i>${session.label}`;
    legend.append(item);
  });
  setSelection("all");

  const motion = document.querySelector("#map-motion");
  let rotating = viewer.controls.autoRotate;
  const renderMotionIcon = () => {
    motion.innerHTML = rotating ? '<i data-lucide="pause"></i>' : '<i data-lucide="play"></i>';
    motion.title = rotating ? "Pause rotation" : "Resume rotation";
    motion.setAttribute("aria-label", motion.title);
    createIcons({ icons: { Pause, Play } });
  };
  motion.addEventListener("click", () => {
    rotating = !rotating;
    viewer.setAutoRotate(rotating);
    renderMotionIcon();
  });
  renderMotionIcon();
  document.querySelector("#map-reset").addEventListener("click", () => viewer.setGroup(viewer.activeId));
  return viewer;
}

async function setupEpisodes(metadata) {
  const [points, paths] = await Promise.all([
    loadFloat32(metadata.episodePointsFile),
    loadFloat32(metadata.episodePathsFile),
  ]);
  const viewer = new PointCloudViewer(
    document.querySelector("#episode-map-canvas"),
    points,
    paths,
    metadata.episodes,
    {
      allBounds: metadata.episodes[0].bounds,
      initialGroup: metadata.primaryEpisode,
      palette: SESSION_COLORS,
      elevationColors: ["#35bfd1", "#f2b94b"],
      pointSize: 0.16,
      gridSize: 60,
      gridDivisions: 12,
      gridY: -0.65,
      fitPadding: 1,
    },
  );
  viewer.controls.autoRotate = false;

  const tabs = document.querySelector("#episode-tabs");
  const image = document.querySelector("#episode-image");
  const canvas = document.querySelector("#episode-waypoints");
  let activeEpisode = metadata.episodes[0];
  const redraw = () => drawWaypoints(canvas, image, activeEpisode.waypoints, "contain");
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);

  const selectEpisode = (episode) => {
    activeEpisode = episode;
    viewer.setGroup(episode.id);
    tabs.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button.dataset.value === episode.id));
    image.src = assetUrl(episode.image);
    document.querySelector("#episode-label").textContent = `${episode.sessionLabel} · Episode ${String(episode.episode).padStart(2, "0")} · base_link local map`;
    document.querySelector("#episode-instruction").textContent = episode.instruction;
    document.querySelector("#episode-distance").textContent = `${episode.distanceM.toFixed(1)} m`;
    document.querySelector("#episode-duration").textContent = `${episode.durationS.toFixed(1)} s`;
    document.querySelector("#episode-points").textContent = episode.pointCount.toLocaleString();
  };

  metadata.episodes.forEach((episode) => {
    const label = `${episode.sessionLabel.slice(0, 5)} · E${String(episode.episode).padStart(2, "0")}`;
    tabs.append(makeButton(label, episode.id, episode.id === metadata.primaryEpisode, () => selectEpisode(episode)));
  });
  selectEpisode(metadata.episodes.find((episode) => episode.id === metadata.primaryEpisode));
  return viewer;
}

async function main() {
  setupNavigation();
  const response = await fetch(assetUrl("data/demo.json"));
  if (!response.ok) throw new Error(`Unable to load demo metadata: ${response.status}`);
  const metadata = await response.json();
  populateHero(metadata);
  populateSample(metadata);
  await Promise.all([setupDayMap(metadata), setupEpisodes(metadata)]);
  document.documentElement.dataset.ready = "true";
}

main().catch((error) => {
  console.error(error);
  document.documentElement.dataset.ready = "error";
});
