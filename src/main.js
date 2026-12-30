import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  ArrowDown,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Github,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
  createIcons,
} from "lucide";
import { SITE_CONFIG } from "./site-config.js";
import { TRANSLATIONS } from "./i18n.js";
import "./style.css";

const BASE_URL = import.meta.env.BASE_URL;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SURFACE_COLORS = [
  new THREE.Color("#2f8cff"), // 0: traversable
  new THREE.Color("#2cc373"), // 1: grass
  new THREE.Color("#ea5238"), // 2: building
  new THREE.Color("#56666d"), // 3: obstacle / structure
];

const OBJECT_COLORS = [
  new THREE.Color("#f59e0b"),
  new THREE.Color("#f43f5e"),
  new THREE.Color("#fb923c"),
  new THREE.Color("#34d399"),
  new THREE.Color("#22d3ee"),
  new THREE.Color("#a78bfa"),
  new THREE.Color("#60a5fa"),
  new THREE.Color("#fb7185"),
  new THREE.Color("#c084fc"),
  new THREE.Color("#facc15"),
];

const SEASON_COLORS = {
  winter: "#64b5ff",
  spring: "#38c6d9",
  late_spring: "#2cc373",
  summer: "#ebb844",
};

const ELEV_STOPS = [
  new THREE.Color("#254edb"), // deep indigo-blue (lowest ground)
  new THREE.Color("#06b6d4"), // bright cyan (base campus level)
  new THREE.Color("#10b981"), // emerald (mid terrain / trees)
  new THREE.Color("#facc15"), // vivid yellow (building facades)
  new THREE.Color("#ef4444"), // vivid coral-red (roofline & hilltop)
];

const ELEV_HEX = ["#254edb", "#06b6d4", "#10b981", "#facc15", "#ef4444"];

const RANGE_STOPS = [
  new THREE.Color("#ea5238"),
  new THREE.Color("#ebb844"),
  new THREE.Color("#38c6d9"),
  new THREE.Color("#324e5a"),
];

const ICONS = {
  ArrowDown,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Github,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
};

const refreshIcons = () => createIcons({ icons: ICONS });
const assetUrl = (path) => `${BASE_URL}${path}`;

/* ── Bilingual i18n State ──────────────────────────────── */

function detectInitialLang() {
  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get("lang");
  if (queryLang === "zh" || queryLang === "en") return queryLang;
  try {
    const saved = window.localStorage.getItem("terravln_lang");
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // ignore storage restrictions
  }
  return "en";
}

let currentLang = detectInitialLang();
const langListeners = [];
const t = () => TRANSLATIONS[currentLang];

function resolveKey(obj, dotPath) {
  return dotPath.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

function applyStaticTranslations() {
  const dict = t();
  document.documentElement.lang = dict.htmlLang;
  document.title = dict.pageTitle;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const val = resolveKey(dict, el.dataset.i18n);
    if (typeof val === "string") el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const val = resolveKey(dict, el.dataset.i18nHtml);
    if (typeof val === "string") el.innerHTML = val;
  });

  dict.overview.modalities.forEach(([title, sub], i) => {
    const titleEl = document.querySelector(`[data-mod-title="${i}"]`);
    const subEl = document.querySelector(`[data-mod-sub="${i}"]`);
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = sub;
  });

  dict.overview.pipeline.forEach(([title, desc], i) => {
    const titleEl = document.querySelector(`[data-pipe-title="${i}"]`);
    const descEl = document.querySelector(`[data-pipe-desc="${i}"]`);
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.innerHTML = desc;
  });

  dict.episodes.facts.forEach((label, i) => {
    const el = document.querySelector(`[data-ep-fact="${i}"]`);
    if (el) el.textContent = label;
  });

  const schemaRowsEl = document.querySelector("#schema-rows");
  if (schemaRowsEl) {
    schemaRowsEl.innerHTML = dict.gallery.schemaRows
      .map(
        ([name, shape, desc]) =>
          `<div class="schema-row"><code>${name}</code><strong>${shape}</strong><span>${desc}</span></div>`,
      )
      .join("");
  }

  const svgInv = document.querySelector("#svg-inverted-label");
  const svgVeh = document.querySelector("#svg-vehicle-label");
  if (svgInv) svgInv.textContent = dict.calibration.svgInverted;
  if (svgVeh) svgVeh.textContent = dict.calibration.svgVehicle;

  const incEl = document.querySelector("#scope-included-list");
  const corpusEl = document.querySelector("#scope-corpus-list");
  if (incEl) incEl.innerHTML = dict.calibration.includedList.map((s) => `<li>${s}</li>`).join("");
  if (corpusEl) corpusEl.innerHTML = dict.calibration.corpusList.map((s) => `<li>${s}</li>`).join("");
}

function setLanguage(lang) {
  const next = lang === "zh" ? "zh" : "en";
  currentLang = next;
  try {
    window.localStorage.setItem("terravln_lang", next);
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", next);
    window.history.replaceState({}, "", url.toString());
  }
  applyStaticTranslations();
  renderSiteChrome(false);
  langListeners.forEach((fn) => fn());
  refreshIcons();
}

async function loadFloat32(path) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`Unable to load ${path}: ${response.status}`);
  return new Float32Array(await response.arrayBuffer());
}

async function copyText(text, button, labelGetter) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.classList.add("copied");
    button.innerHTML = `<i data-lucide="check"></i><span>${t().gallery.copied}</span>`;
    refreshIcons();
    window.clearTimeout(button._copyTimer);
    button._copyTimer = window.setTimeout(() => {
      button.classList.remove("copied");
      const defaultLabel = typeof labelGetter === "function" ? labelGetter() : labelGetter;
      button.innerHTML = `<i data-lucide="copy"></i><span>${defaultLabel}</span>`;
      refreshIcons();
    }, 1800);
  } catch (error) {
    console.warn("Clipboard copy failed", error);
  }
}

function sampleRamp(stops, val) {
  const clamped = THREE.MathUtils.clamp(val, 0, 1);
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return [a.r + (b.r - a.r) * localT, a.g + (b.g - a.g) * localT, a.b + (b.b - a.b) * localT];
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

function drawWaypoints(canvas, image, points, mode = "contain", activeIndex = -1) {
  if (!image.complete || !image.naturalWidth) return;
  const { width, height, dpr, cssWidth, cssHeight } = canvasSize(canvas);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  if (!points?.length) return;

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

  ctx.strokeStyle = "rgba(9, 13, 14, 0.58)";
  ctx.lineWidth = Math.max(4.5, 7 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  ctx.strokeStyle = "#ea5238";
  ctx.lineWidth = Math.max(2.4, 4.2 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  mapped.forEach(([x, y], index) => {
    const isLast = index === mapped.length - 1;
    const isActive = index === activeIndex;
    const radius = Math.max(5.5, (isActive ? 11.5 : 8.2) * scale);

    if (isActive) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 7, 0, Math.PI * 2);
      ctx.fillStyle = isLast ? "rgba(56, 198, 217, 0.28)" : "rgba(234, 82, 56, 0.3)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isLast ? "#38c6d9" : "#ea5238";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.max(8.5, (isActive ? 10.5 : 9.5) * scale)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), x, y + 0.5);

    if (isActive) {
      const [rawU, rawV] = points[index];
      const tag = `WP${index + 1} (${rawU}, ${rawV})`;
      ctx.font = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
      const padX = 8;
      const boxW = ctx.measureText(tag).width + padX * 2;
      const boxH = 22;
      const boxX = Math.max(8, Math.min(cssWidth - boxW - 8, x - boxW / 2));
      const boxY = Math.max(8, y - radius - boxH - 10);
      ctx.fillStyle = "rgba(9, 13, 14, 0.9)";
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = isLast ? "#38c6d9" : "#ea5238";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, boxX + padX, boxY + boxH / 2 + 0.5);
    }
  });

  ctx.restore();
}

function rawToScene(raw, index) {
  return [-raw[index + 1], raw[index + 2], -raw[index]];
}

/* ── 3D Campus Stitched Atlas Viewer ───────────────────── */

function computeCampusColors(raw, mode) {
  const count = raw.length / 4;
  const colors = new Float32Array(count * 3);
  let q0 = -4.5;
  let q1 = -1.2;
  let q2 = 1.0;
  let q3 = 5.5;
  let q4 = 15.0;
  if (mode === "elevation") {
    const sampleStep = Math.max(1, Math.floor(count / 12000));
    const zs = [];
    for (let i = 0; i < count; i += sampleStep) {
      zs.push(raw[i * 4 + 2]);
    }
    zs.sort((a, b) => a - b);
    const at = (p) => zs[Math.min(zs.length - 1, Math.max(0, Math.floor(zs.length * p)))] ?? 0;
    q0 = at(0.02);
    q1 = at(0.25);
    q2 = at(0.55);
    q3 = at(0.84);
    q4 = Math.max(at(0.98), q3 + 1.5);
  }

  const pieceMap = (z) => {
    if (z <= q0) return 0;
    if (z >= q4) return 1;
    if (z <= q1) return 0.25 * ((z - q0) / Math.max(0.05, q1 - q0));
    if (z <= q2) return 0.25 + 0.25 * ((z - q1) / Math.max(0.05, q2 - q1));
    if (z <= q3) return 0.5 + 0.25 * ((z - q2) / Math.max(0.05, q3 - q2));
    return 0.75 + 0.25 * ((z - q3) / Math.max(0.05, q4 - q3));
  };

  for (let i = 0; i < count; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    const z = raw[src + 2];
    if (mode === "semantics") {
      const cid = Math.max(0, Math.min(SURFACE_COLORS.length - 1, Math.round(raw[src + 3])));
      const base = SURFACE_COLORS[cid];
      const shade = THREE.MathUtils.clamp(0.76 + ((z + 4) / 22) * 0.34, 0.58, 1.12);
      colors[dst] = Math.min(1, base.r * shade);
      colors[dst + 1] = Math.min(1, base.g * shade);
      colors[dst + 2] = Math.min(1, base.b * shade);
    } else {
      const val = pieceMap(z);
      const [r, g, b] = sampleRamp(ELEV_STOPS, val);
      colors[dst] = r;
      colors[dst + 1] = g;
      colors[dst + 2] = b;
    }
  }
  return colors;
}

function buildCampusPositions(raw) {
  const count = raw.length / 4;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = rawToScene(raw, i * 4);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }
  return positions;
}

function buildObjectGeometry(objRaw) {
  const count = objRaw.length / 4;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    const [x, y, z] = rawToScene(objRaw, src);
    positions[dst] = x;
    positions[dst + 1] = y + 0.15;
    positions[dst + 2] = z;
    const cid = Math.max(0, Math.min(OBJECT_COLORS.length - 1, Math.round(objRaw[src + 3])));
    const col = OBJECT_COLORS[cid];
    colors[dst] = col.r;
    colors[dst + 1] = col.g;
    colors[dst + 2] = col.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

class CampusAtlasViewer {
  constructor(canvas, pointRaw, objectRaw, pathRaw, atlasMeta, options = {}) {
    this.canvas = canvas;
    this.pointRaw = pointRaw;
    this.atlasMeta = atlasMeta;
    this.options = options;
    this.colorMode = options.initialColorMode || "semantics";
    this.colorCache = new Map();
    this.cameraPreset = options.initialPreset || "orbit";
    this.activeSeason = "all";
    this.pathsVisible = true;
    this.objectsVisible = options.showObjects ?? true;
    this.inView = true;
    this.transition = null;
    this.basePointSize = options.pointSize || 1.35;
    this.pointSizeScale = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = options.transparent ? null : new THREE.Color(options.background || "#090d0e");
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 5000);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: Boolean(options.transparent),
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enableZoom = options.enableZoom ?? true;
    this.controls.enablePan = options.enablePan ?? true;
    this.controls.autoRotate = options.autoRotate ?? !REDUCED_MOTION;
    this.controls.autoRotateSpeed = options.autoRotateSpeed ?? 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 1900;
    this.controls.addEventListener("start", () => {
      this.transition = null;
    });

    const positions = buildCampusPositions(pointRaw);
    const colors = computeCampusColors(pointRaw, this.colorMode);
    this.colorCache.set(this.colorMode, colors);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: this.basePointSize,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: options.pointOpacity ?? 0.88,
      }),
    );
    this.scene.add(this.points);

    if (objectRaw) {
      const objGeo = buildObjectGeometry(objectRaw);
      this.objects = new THREE.Points(
        objGeo,
        new THREE.PointsMaterial({
          size: this.basePointSize * 1.9,
          sizeAttenuation: true,
          vertexColors: true,
          transparent: true,
          opacity: 0.96,
        }),
      );
      this.objects.visible = this.objectsVisible;
      this.scene.add(this.objects);
    }

    this.sessionLines = [];
    atlasMeta.sessions.forEach((session) => {
      const pos = new Float32Array(session.pathCount * 3);
      for (let i = 0; i < session.pathCount; i += 1) {
        const [x, y, z] = rawToScene(pathRaw, (session.pathOffset + i) * 4);
        pos[i * 3] = x;
        pos[i * 3 + 1] = y + 0.65;
        pos[i * 3 + 2] = z;
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const color = SEASON_COLORS[session.season] || "#38c6d9";
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: options.pathOpacity ?? 0.9 }),
      );
      line.userData.season = session.season;
      this.sessionLines.push(line);
      this.scene.add(line);
    });

    if (options.showGrid !== false) {
      const grid = new THREE.GridHelper(1100, 22, "#243438", "#152023");
      grid.position.y = -12;
      this.scene.add(grid);
    }

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: "160px" },
    );
    this.intersectionObserver.observe(canvas);

    this.resize();
    this.setCameraPreset(this.cameraPreset, false);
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
    this.renderer.render(this.scene, this.camera);
  }

  computePose(preset) {
    const [bx, by, bz] = this.atlasMeta.bounds.center;
    const shiftX = this.options.targetOffsetX || 0;
    const target = new THREE.Vector3(-by + shiftX, bz, -bx);
    const radius = Math.max(this.atlasMeta.bounds.radius, 220);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * (this.options.fitPadding ?? 0.78);

    if (preset === "top") {
      return { target, position: target.clone().add(new THREE.Vector3(0, dist * 1.05, 0.2)) };
    }
    if (preset === "oblique") {
      const dir = new THREE.Vector3(0.55, 0.28, 0.85).normalize();
      return { target, position: target.clone().addScaledVector(dir, dist * 0.72) };
    }
    if (preset === "hero") {
      const dir = new THREE.Vector3(0.45, 0.56, 0.86).normalize();
      return { target, position: target.clone().addScaledVector(dir, dist * 0.72) };
    }
    const dir = new THREE.Vector3(0.32, 0.72, 0.92).normalize();
    return { target, position: target.clone().addScaledVector(dir, dist * 0.85) };
  }

  setCameraPreset(preset, smooth = true) {
    this.cameraPreset = preset;
    const pose = this.computePose(preset);
    if (!smooth || REDUCED_MOTION) {
      this.transition = null;
      this.controls.target.copy(pose.target);
      this.camera.position.copy(pose.position);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.transition = {
      startTime: performance.now(),
      duration: 500,
      fromPos: this.camera.position.clone(),
      toPos: pose.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: pose.target.clone(),
    };
  }

  setColorMode(mode) {
    if (this.colorMode === mode) return;
    this.colorMode = mode;
    let colors = this.colorCache.get(mode);
    if (!colors) {
      colors = computeCampusColors(this.pointRaw, mode);
      this.colorCache.set(mode, colors);
    }
    const attr = this.points.geometry.getAttribute("color");
    attr.array.set(colors);
    attr.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  setSeason(season) {
    this.activeSeason = season;
    this.sessionLines.forEach((line) => {
      line.visible = this.pathsVisible && (season === "all" || line.userData.season === season);
    });
    this.renderer.render(this.scene, this.camera);
  }

  setPathsVisible(visible) {
    this.pathsVisible = visible;
    this.setSeason(this.activeSeason);
  }

  setObjectsVisible(visible) {
    this.objectsVisible = visible;
    if (this.objects) this.objects.visible = visible;
    this.renderer.render(this.scene, this.camera);
  }

  adjustPointSize(mult) {
    this.pointSizeScale = THREE.MathUtils.clamp(this.pointSizeScale * mult, 0.5, 2.5);
    this.points.material.size = this.basePointSize * this.pointSizeScale;
    if (this.objects) this.objects.material.size = this.basePointSize * 1.9 * this.pointSizeScale;
    this.renderer.render(this.scene, this.camera);
  }

  setAutoRotate(value) {
    this.controls.autoRotate = value;
  }

  animate(now = performance.now()) {
    requestAnimationFrame(this.animate);
    if (!this.inView && !this.transition) return;
    if (this.transition) {
      const ratio = Math.min(1, (now - this.transition.startTime) / this.transition.duration);
      const ease = 1 - Math.pow(1 - ratio, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (ratio >= 1) this.transition = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/* ── 5 cm Dense Local Episode Viewer ───────────────────── */

function computeLocalColors(raw, mode) {
  const count = raw.length / 4;
  const colors = new Float32Array(count * 3);
  const low = new THREE.Color("#35bfd1");
  const high = new THREE.Color("#f2b94b");

  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < count; i += 1) {
    const z = raw[i * 4 + 2];
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
  }
  const zSpan = Math.max(0.01, zMax - zMin);

  for (let i = 0; i < count; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    if (mode === "range") {
      const dist = Math.hypot(raw[src], raw[src + 1]);
      const [r, g, b] = sampleRamp(RANGE_STOPS, THREE.MathUtils.clamp(dist / 34, 0, 1));
      colors[dst] = r;
      colors[dst + 1] = g;
      colors[dst + 2] = b;
    } else {
      const val = THREE.MathUtils.clamp((raw[src + 2] - zMin) / zSpan, 0, 1);
      colors[dst] = low.r + (high.r - low.r) * val;
      colors[dst + 1] = low.g + (high.g - low.g) * val;
      colors[dst + 2] = low.b + (high.b - low.b) * val;
    }
  }
  return colors;
}

function makeRobotAnchorTriad() {
  const triad = new THREE.Group();
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.14, 0), 1.9, 0xea5238, 0.45, 0.24));
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.14, 0), 1.45, 0x2cc373, 0.36, 0.2));
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.14, 0), 1.25, 0x38c6d9, 0.3, 0.18));
  const ringGeo = new THREE.RingGeometry(0.42, 0.58, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  ring.position.y = 0.08;
  triad.add(ring);
  return triad;
}

class LocalEpisodeViewer {
  constructor(canvas, pointRaw, pathRaw, episodes, initialId) {
    this.canvas = canvas;
    this.pointRaw = pointRaw;
    this.episodes = episodes;
    this.activeId = initialId;
    this.colorMode = "elevation";
    this.colorCache = new Map();
    this.cameraPreset = "iso";
    this.inView = true;
    this.transition = null;
    this.basePointSize = 0.16;
    this.pointSizeScale = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#090d0e");
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 1500);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 120;
    this.controls.addEventListener("start", () => {
      this.transition = null;
    });

    const positions = buildCampusPositions(pointRaw);
    const colors = computeLocalColors(pointRaw, this.colorMode);
    this.colorCache.set(this.colorMode, colors);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: this.basePointSize,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.scene.add(this.points);

    this.paths = new Map();
    episodes.forEach((ep) => {
      const group = new THREE.Group();
      const pos = new Float32Array(ep.pathCount * 3);
      for (let i = 0; i < ep.pathCount; i += 1) {
        const [x, y, z] = rawToScene(pathRaw, (ep.pathOffset + i) * 4);
        pos[i * 3] = x;
        pos[i * 3 + 1] = y + 0.3;
        pos[i * 3 + 2] = z;
      }
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      group.add(new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: "#ea5238", transparent: true, opacity: 0.96 })));
      if (ep.pathCount > 1) {
        const last = (ep.pathCount - 1) * 3;
        const goal = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 16, 16),
          new THREE.MeshBasicMaterial({ color: "#38c6d9" }),
        );
        goal.position.set(pos[last], pos[last + 1], pos[last + 2]);
        group.add(goal);
      }
      this.paths.set(ep.id, group);
      this.scene.add(group);
    });

    this.scene.add(makeRobotAnchorTriad());
    const grid = new THREE.GridHelper(64, 16, "#2c3c40", "#182326");
    grid.position.y = -0.65;
    this.scene.add(grid);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: "120px" },
    );
    this.intersectionObserver.observe(canvas);

    this.resize();
    this.setEpisode(initialId, false);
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
    this.renderer.render(this.scene, this.camera);
  }

  computePose(bounds, preset) {
    const [x, y, z] = bounds.center;
    const target = new THREE.Vector3(-y, z, -x);
    const radius = Math.max(bounds.radius, 10);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.96;

    if (preset === "pov") {
      return {
        target: new THREE.Vector3(-y * 0.25, Math.max(0.6, z * 0.45), -Math.min(18, Math.max(11, x))),
        position: new THREE.Vector3(0, 3.6, 6.8),
      };
    }
    if (preset === "top") {
      return { target, position: target.clone().add(new THREE.Vector3(0, dist * 0.96, 0.08)) };
    }
    const dir = new THREE.Vector3(-0.34, 0.72, 1.25).normalize();
    return { target, position: target.clone().addScaledVector(dir, dist) };
  }

  applyPose(pose, smooth = true) {
    if (!smooth || REDUCED_MOTION) {
      this.transition = null;
      this.controls.target.copy(pose.target);
      this.camera.position.copy(pose.position);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.transition = {
      startTime: performance.now(),
      duration: 440,
      fromPos: this.camera.position.clone(),
      toPos: pose.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: pose.target.clone(),
    };
  }

  setEpisode(id, smooth = true) {
    const ep = this.episodes.find((item) => item.id === id);
    if (!ep) return;
    this.activeId = id;
    this.points.geometry.setDrawRange(ep.pointOffset, ep.pointCount);
    this.paths.forEach((group, key) => {
      group.visible = key === id;
    });
    this.applyPose(this.computePose(ep.bounds, this.cameraPreset), smooth);
  }

  setCameraPreset(preset, smooth = true) {
    this.cameraPreset = preset;
    const ep = this.episodes.find((item) => item.id === this.activeId);
    if (ep) this.applyPose(this.computePose(ep.bounds, preset), smooth);
  }

  setColorMode(mode) {
    if (this.colorMode === mode) return;
    this.colorMode = mode;
    let colors = this.colorCache.get(mode);
    if (!colors) {
      colors = computeLocalColors(this.pointRaw, mode);
      this.colorCache.set(mode, colors);
    }
    const attr = this.points.geometry.getAttribute("color");
    attr.array.set(colors);
    attr.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  adjustPointSize(mult) {
    this.pointSizeScale = THREE.MathUtils.clamp(this.pointSizeScale * mult, 0.5, 2.5);
    this.points.material.size = this.basePointSize * this.pointSizeScale;
    this.renderer.render(this.scene, this.camera);
  }

  animate(now = performance.now()) {
    requestAnimationFrame(this.animate);
    if (!this.inView && !this.transition) return;
    if (this.transition) {
      const ratio = Math.min(1, (now - this.transition.startTime) / this.transition.duration);
      const ease = 1 - Math.pow(1 - ratio, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (ratio >= 1) this.transition = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/* ── Chrome & Config Rendering ─────────────────────────── */

function formatMetric(value, decimals, suffix = "") {
  return (
    value.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + suffix
  );
}

let statsAnimatedOnce = false;

function renderSiteChrome(allowCountUp = true) {
  const { project, links, stats, bibtex } = SITE_CONFIG;
  const dict = t();

  // Top-right Header Actions + EN / 中文 language toggle
  const showcaseHref = currentLang === "zh" ? "showcase.html?lang=zh" : "showcase.html?lang=en";
  document.querySelectorAll('a[href^="showcase.html"]').forEach((a) => {
    a.setAttribute("href", showcaseHref);
  });

  const headerActions = document.querySelector("#header-actions");
  headerActions.innerHTML = `
    <div class="lang-switch" role="group" aria-label="Language switch">
      <button type="button" data-lang="en" class="${currentLang === "en" ? "active" : ""}" aria-pressed="${currentLang === "en"}">EN</button>
      <button type="button" data-lang="zh" class="${currentLang === "zh" ? "active" : ""}" aria-pressed="${currentLang === "zh"}">中文</button>
    </div>
    <a class="nav-btn" href="${links.github.url}" target="_blank" rel="noopener noreferrer">
      <i data-lucide="github"></i>
      <span>${dict.nav.github}</span>
    </a>
    <a class="nav-btn primary" href="${showcaseHref}">
      <span>${dict.nav.atlasBtn}</span>
    </a>
  `;
  headerActions.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.lang !== currentLang) setLanguage(btn.dataset.lang);
    });
  });

  // Hero author / contributor
  const primaryAuthor = project.authors[0];
  document.querySelector("#hero-authors").innerHTML = `
    <div><span>${dict.hero.authorsPrefix} </span><a href="${primaryAuthor.url}" target="_blank" rel="noopener noreferrer">${dict.hero.authorsLabel}</a></div>
    <div class="hero-affiliation">${dict.hero.affiliation}</div>
  `;

  // Hero action pills
  const pillParts = [
    `<a class="action-pill primary" href="#atlas"><i data-lucide="scan-line"></i><span>${dict.hero.ctaAtlas}</span></a>`,
    `<a class="action-pill accent-cyan" href="${showcaseHref}"><i data-lucide="sparkles"></i><span>${dict.hero.ctaShowcase}</span><i data-lucide="arrow-up-right"></i></a>`,
    `<a class="action-pill" href="${links.github.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i><span>${dict.hero.ctaGithub}</span><i data-lucide="arrow-up-right"></i></a>`,
    `<a class="action-pill" href="#videos"><i data-lucide="play"></i><span>${dict.hero.ctaVideos}</span></a>`,
    `<a class="action-pill" href="#citation"><i data-lucide="file-code-2"></i><span>${dict.hero.ctaBibtex}</span></a>`,
  ];
  const upcomingItems = [
    { ...links.paper, label: dict.hero.paper },
    { ...links.code, label: dict.hero.toolkit },
    { ...links.dataset, label: dict.hero.dataset },
  ];
  upcomingItems.forEach((item) => {
    if (item.url) {
      pillParts.push(
        `<a class="action-pill" href="${item.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="${item.icon}"></i><span>${item.label}</span><i data-lucide="arrow-up-right"></i></a>`,
      );
    } else {
      pillParts.push(
        `<span class="action-pill muted" aria-disabled="true"><i data-lucide="${item.icon}"></i><span>${item.label}</span><span class="pill-badge">${dict.hero.soon}</span></span>`,
      );
    }
  });
  document.querySelector("#hero-actions").innerHTML = pillParts.join("");

  // Metrics strip
  const metricsGrid = document.querySelector("#metrics-grid");
  metricsGrid.innerHTML = stats
    .map(
      (item, idx) => `
      <div class="metric-cell">
        <strong id="metric-val-${idx}">${formatMetric(item.value, item.decimals, item.suffix)}</strong>
        <span>${dict.stats[idx].label}</span>
        <small>${dict.stats[idx].detail}</small>
      </div>`,
    )
    .join("");

  if (allowCountUp && !statsAnimatedOnce && !REDUCED_MOTION) {
    const obs = new IntersectionObserver(
      (entries) => {
        if (statsAnimatedOnce || !entries.some((e) => e.isIntersecting)) return;
        statsAnimatedOnce = true;
        obs.disconnect();
        const start = performance.now();
        const tick = (now) => {
          const p = Math.min(1, (now - start) / 720);
          const eased = 1 - Math.pow(1 - p, 3);
          stats.forEach((item, idx) => {
            const el = document.querySelector(`#metric-val-${idx}`);
            if (el) el.textContent = formatMetric(item.value * eased, item.decimals, item.suffix);
          });
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    obs.observe(metricsGrid);
  }

  // Roadmap horizontal list
  document.querySelector("#roadmap-grid").innerHTML = dict.release.roadmap
    .map(
      (item) => `
      <article class="roadmap-row ${item.status === "live" ? "live" : ""}">
        <span class="roadmap-badge">${item.badge}</span>
        <h3>${item.title}</h3>
        <p>${item.description}</p>
        ${
          item.actionLabel
            ? `<a class="roadmap-link" href="${project.repoUrl}" target="_blank" rel="noopener noreferrer">${item.actionLabel}<i data-lucide="arrow-up-right"></i></a>`
            : "<span></span>"
        }
      </article>`,
    )
    .join("");

  // BibTeX text
  document.querySelector("#bibtex-code").textContent = bibtex;

  // Footer links
  document.querySelector("#footer-links").innerHTML = `
    <a href="${showcaseHref}"><i data-lucide="sparkles"></i>${dict.footer.showcase}</a>
    <a href="${project.repoUrl}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i>${dict.footer.repo}</a>
    <a href="${project.repoUrl}/issues" target="_blank" rel="noopener noreferrer">${dict.footer.issues}</a>
    <a href="#stitched-map">${dict.footer.bigMap}</a>
    <a href="#top">${dict.footer.top}</a>
  `;

  refreshIcons();
}

function setupNavigation() {
  const header = document.querySelector("#site-header");
  const toggle = document.querySelector("#menu-toggle");
  const panel = document.querySelector("#nav-panel");
  const progress = document.querySelector("#scroll-progress");
  const navLinks = Array.from(document.querySelectorAll("#nav-links a"));

  const updateScroll = () => {
    const y = window.scrollY;
    header.classList.toggle("scrolled", y > 28);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = `scaleX(${Math.min(1, y / maxScroll)})`;
  };
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  toggle.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  panel.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => {
      panel.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }),
  );

  const bibBtn = document.querySelector("#bibtex-copy");
  bibBtn.addEventListener("click", () => copyText(SITE_CONFIG.bibtex, bibBtn, () => t().release.copyBibtex));

  const sections = navLinks
    .map((a) => {
      const href = a.getAttribute("href");
      return href && href.startsWith("#") ? document.querySelector(href) : null;
    })
    .filter(Boolean);
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === id));
      });
    },
    { rootMargin: "-28% 0px -58% 0px" },
  );
  sections.forEach((s) => spy.observe(s));
}

function setupHeroPOV(demoMeta) {
  const primary = demoMeta.hero;
  const image = document.querySelector("#hero-image");
  const canvas = document.querySelector("#hero-waypoints");
  const toggleBtn = document.querySelector("#hero-toggle-waypoints");
  let showWaypoints = true;

  image.src = assetUrl(primary.image);
  document.querySelector("#hero-instruction").textContent = primary.instruction;

  const syncHeroText = () => {
    document.querySelector("#hero-label").textContent = t().hero.heroLabel(primary.episode);
    toggleBtn.innerHTML = showWaypoints
      ? `<i data-lucide="eye"></i><span>${t().hero.waypointsOn}</span>`
      : `<i data-lucide="eye-off"></i><span>${t().hero.waypointsOff}</span>`;
    refreshIcons();
  };

  const redraw = () => {
    canvas.classList.toggle("hidden", !showWaypoints);
    if (showWaypoints) drawWaypoints(canvas, image, primary.waypoints, "cover");
  };
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);

  toggleBtn.addEventListener("click", () => {
    showWaypoints = !showWaypoints;
    toggleBtn.setAttribute("aria-pressed", String(showWaypoints));
    syncHeroText();
    redraw();
  });

  syncHeroText();
  langListeners.push(syncHeroText);
}

/* ── Unified 28-Session 3D Campus Atlas ────────────────── */

let pendingHeroMode = "semantics";
let pendingAtlasMode = "semantics";
let heroViewerRef = null;
let atlasViewerRef = null;
let onAtlasColorChangeRef = null;

function bindEarlyColorToggles() {
  const heroModeWrap = document.querySelector("#hero-cloud-mode");
  if (heroModeWrap) {
    heroModeWrap.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        pendingHeroMode = btn.dataset.mode;
        heroModeWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        if (heroViewerRef) heroViewerRef.setColorMode(pendingHeroMode);
      });
    });
  }

  const colorTabs = document.querySelector("#atlas-color-tabs");
  if (colorTabs) {
    colorTabs.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        pendingAtlasMode = btn.dataset.mode;
        colorTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        if (onAtlasColorChangeRef) onAtlasColorChangeRef(pendingAtlasMode);
      });
    });
  }
}

async function setupCampus3D(terravln) {
  const atlas = terravln.campusAtlas;
  const [pointRaw, objectRaw, pathRaw] = await Promise.all([
    loadFloat32(atlas.pointsFile),
    loadFloat32(atlas.objectsFile),
    loadFloat32(atlas.pathsFile),
  ]);

  const heroViewer = new CampusAtlasViewer(
    document.querySelector("#hero-cloud-canvas"),
    pointRaw,
    null,
    pathRaw,
    atlas,
    {
      transparent: true,
      showGrid: false,
      showObjects: false,
      enableZoom: false,
      enablePan: false,
      autoRotate: !REDUCED_MOTION,
      autoRotateSpeed: 0.22,
      initialPreset: "hero",
      initialColorMode: pendingHeroMode,
      pointSize: 1.65,
      pointOpacity: 0.86,
      pathOpacity: 0.78,
      fitPadding: 0.72,
      targetOffsetX: -75,
    },
  );
  heroViewerRef = heroViewer;

  const atlasSection = document.querySelector("#atlas");
  const statusEl = document.querySelector("#campus-status");
  const explorer = new CampusAtlasViewer(
    document.querySelector("#campus-canvas"),
    pointRaw,
    objectRaw,
    pathRaw,
    atlas,
    {
      background: "#090d0e",
      showGrid: true,
      showObjects: pendingAtlasMode === "semantics",
      autoRotate: !REDUCED_MOTION,
      autoRotateSpeed: 0.24,
      initialPreset: "orbit",
      initialColorMode: pendingAtlasMode,
      pointSize: 1.45,
      fitPadding: 0.84,
    },
  );
  atlasViewerRef = explorer;
  statusEl.classList.add("done");

  const legendEl = document.querySelector("#atlas-legend");
  const readoutEl = document.querySelector("#atlas-readout");
  const objBtn = document.querySelector("#atlas-toggle-objects");
  let activeColorMode = pendingAtlasMode;
  let activeSeason = "all";
  let userPrefObjectsInSemantics = true;

  const syncObjectBtn = (visible) => {
    explorer.setObjectsVisible(visible);
    objBtn.classList.toggle("active-tool", visible);
    objBtn.setAttribute("aria-pressed", String(visible));
  };
  syncObjectBtn(activeColorMode === "semantics" && userPrefObjectsInSemantics);

  const renderLegend = () => {
    const dict = t().atlas;
    if (activeColorMode === "semantics") {
      legendEl.innerHTML =
        atlas.surfaceClasses
          .map((c, idx) => `<span class="legend-pill"><i style="background:${c.color}"></i>${dict.surfaceNames[idx]}</span>`)
          .join("") +
        `<span class="legend-pill"><i style="background:#facc15"></i>${dict.landmarksLegend}</span>`;
    } else {
      legendEl.innerHTML = dict.elevLegend
        .map((label, idx) => `<span class="legend-pill"><i style="background:${ELEV_HEX[idx] || "#ef4444"}"></i>${label}</span>`)
        .join("");
    }
  };

  const updateReadout = () => {
    const filtered = activeSeason === "all" ? atlas.sessions : atlas.sessions.filter((s) => s.season === activeSeason);
    const km = (filtered.reduce((sum, s) => sum + s.distanceM, 0) / 1000).toFixed(2);
    readoutEl.textContent = t().atlas.readout(
      atlas.sampledPointCount,
      (atlas.fusedGeometryPoints / 1e6).toFixed(2),
      filtered.length,
      km,
    );
    const allSeasonBtn = document.querySelector('#atlas-season-tabs button[data-season="all"]');
    if (allSeasonBtn) {
      allSeasonBtn.textContent = currentLang === "zh" ? `全部 ${atlas.sessionCount} 条` : `All ${atlas.sessionCount}`;
    }
  };

  onAtlasColorChangeRef = (mode) => {
    activeColorMode = mode;
    explorer.setColorMode(activeColorMode);
    // Keep Elevation pure by hiding semantic landmark dots automatically; restore when back to Semantics
    if (activeColorMode === "elevation") {
      syncObjectBtn(false);
    } else {
      syncObjectBtn(userPrefObjectsInSemantics);
    }
    renderLegend();
  };

  renderLegend();
  updateReadout();
  langListeners.push(() => {
    renderLegend();
    updateReadout();
  });

  const seasonTabs = document.querySelector("#atlas-season-tabs");
  seasonTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSeason = btn.dataset.season;
      seasonTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      explorer.setSeason(activeSeason);
      updateReadout();
    });
  });

  const presetTabs = document.querySelector("#atlas-camera-presets");
  presetTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      presetTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      explorer.setCameraPreset(btn.dataset.preset, true);
    });
  });

  objBtn.addEventListener("click", () => {
    const next = !explorer.objectsVisible;
    if (activeColorMode === "semantics") userPrefObjectsInSemantics = next;
    syncObjectBtn(next);
  });

  const pathsBtn = document.querySelector("#atlas-toggle-paths");
  pathsBtn.addEventListener("click", () => {
    const next = !explorer.pathsVisible;
    explorer.setPathsVisible(next);
    pathsBtn.classList.toggle("active-tool", next);
    pathsBtn.setAttribute("aria-pressed", String(next));
  });

  document.querySelector("#atlas-size-down").addEventListener("click", () => explorer.adjustPointSize(0.8));
  document.querySelector("#atlas-size-up").addEventListener("click", () => explorer.adjustPointSize(1.25));

  const motionBtn = document.querySelector("#atlas-motion");
  let rotating = explorer.controls.autoRotate;
  const syncMotion = () => {
    motionBtn.innerHTML = rotating ? '<i data-lucide="pause"></i>' : '<i data-lucide="play"></i>';
    refreshIcons();
  };
  motionBtn.addEventListener("click", () => {
    rotating = !rotating;
    explorer.setAutoRotate(rotating);
    syncMotion();
  });
  syncMotion();

  document.querySelector("#atlas-reset").addEventListener("click", () => explorer.setCameraPreset(explorer.cameraPreset, true));

  const fsBtn = document.querySelector("#atlas-fullscreen");
  const syncFs = () => {
    const isFs = document.fullscreenElement === atlasSection || atlasSection.classList.contains("is-fullscreen");
    fsBtn.innerHTML = isFs ? '<i data-lucide="minimize-2"></i>' : '<i data-lucide="maximize-2"></i>';
    refreshIcons();
    window.setTimeout(() => explorer.resize(), 60);
  };
  fsBtn.addEventListener("click", async () => {
    if (document.fullscreenElement === atlasSection) {
      await document.exitFullscreen().catch(() => {});
    } else if (atlasSection.requestFullscreen) {
      try {
        await atlasSection.requestFullscreen();
      } catch {
        atlasSection.classList.toggle("is-fullscreen");
        syncFs();
      }
    } else {
      atlasSection.classList.toggle("is-fullscreen");
      syncFs();
    }
  });
  document.addEventListener("fullscreenchange", syncFs);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && atlasSection.classList.contains("is-fullscreen")) {
      atlasSection.classList.remove("is-fullscreen");
      syncFs();
    }
  });
}

/* ── Stitched Big Map & Lightbox ───────────────────────── */

function setupStitchedMaps(terravln) {
  const maps = terravln.stitchedMaps;
  const tabsWrap = document.querySelector("#stitched-tabs");
  const imgEl = document.querySelector("#stitched-image");
  const headEl = document.querySelector("#stitched-heading");
  const capEl = document.querySelector("#stitched-caption");
  const pillsEl = document.querySelector("#stitched-pills");

  const lightbox = document.querySelector("#map-lightbox");
  const lbImg = document.querySelector("#lightbox-img");
  const lbCap = document.querySelector("#lightbox-caption");
  let activeMap = maps[0];

  const renderMapCopy = () => {
    const loc = t().stitched.maps[activeMap.id];
    imgEl.alt = loc.title;
    headEl.textContent = loc.title;
    capEl.textContent = loc.caption;
    pillsEl.innerHTML = loc.metrics.map((m) => `<span>${m}</span>`).join("");
    tabsWrap.querySelectorAll("button").forEach((btn) => {
      const id = btn.dataset.id;
      btn.textContent = t().stitched.maps[id].tab;
      const on = id === activeMap.id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    if (!lightbox.hidden) {
      lbCap.textContent = `${loc.title} — ${loc.caption}`;
    }
  };

  const selectMap = (item) => {
    activeMap = item;
    imgEl.src = assetUrl(item.image);
    renderMapCopy();
  };

  tabsWrap.replaceChildren();
  maps.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.dataset.id = item.id;
    btn.classList.toggle("active", idx === 0);
    btn.addEventListener("click", () => selectMap(item));
    tabsWrap.append(btn);
  });
  selectMap(maps[0]);
  langListeners.push(renderMapCopy);

  const openLightbox = () => {
    const loc = t().stitched.maps[activeMap.id];
    lbImg.src = assetUrl(activeMap.image);
    lbImg.alt = loc.title;
    lbCap.textContent = `${loc.title} — ${loc.caption}`;
    lightbox.hidden = false;
  };
  const closeLightbox = () => {
    lightbox.hidden = true;
  };

  imgEl.addEventListener("click", openLightbox);
  document.querySelector("#stitched-zoom").addEventListener("click", openLightbox);
  document.querySelector("#lightbox-close").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !lightbox.hidden) closeLightbox();
  });
}

/* ── Continuous Video Reels & RGB-D Theatre ────────────── */

function setupVideos(terravln) {
  const videos = terravln.videos;
  const videoEl = document.querySelector("#showcase-video");
  const badgeEl = document.querySelector("#video-badge");
  const titleEl = document.querySelector("#video-title");
  const capEl = document.querySelector("#video-caption");
  const tagsEl = document.querySelector("#video-meta-tags");
  const railEl = document.querySelector("#video-rail");

  let activeItem = videos[0];
  let userPaused = false;

  const renderVideoText = () => {
    const vDict = t().videos;
    const loc = vDict.items[activeItem.id];
    badgeEl.textContent = activeItem.kind === "rgbd" ? vDict.badgeRgbd : vDict.badgeRgb(loc.season);
    titleEl.textContent = loc.title;
    capEl.textContent = loc.caption;
    tagsEl.innerHTML = [activeItem.session, loc.maneuver, `${activeItem.durationS.toFixed(1)} s`]
      .map((tag) => `<span>${tag}</span>`)
      .join("");

    railEl.querySelectorAll("button").forEach((btn) => {
      const id = btn.dataset.id;
      const itemLoc = vDict.items[id];
      btn.classList.toggle("active", id === activeItem.id);
      btn.querySelector(".reel-kicker").textContent = `${itemLoc.season} · ${itemLoc.maneuver}`;
      btn.querySelector(".reel-title").textContent = itemLoc.title;
    });
  };

  const selectVideo = (item, autoplay = true) => {
    activeItem = item;
    userPaused = false;
    videoEl.poster = assetUrl(item.poster);
    videoEl.src = assetUrl(item.video);
    videoEl.load();
    renderVideoText();
    if (autoplay && !REDUCED_MOTION) {
      videoEl.play().catch(() => {});
    }
  };

  railEl.replaceChildren();
  videos.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `reel-item ${idx === 0 ? "active" : ""}`;
    btn.dataset.id = item.id;
    btn.innerHTML = `
      <div class="reel-thumb">
        <img src="${assetUrl(item.poster)}" alt="${item.title}" loading="lazy" />
        <span class="reel-dur">${item.durationS.toFixed(1)}s</span>
      </div>
      <div class="reel-copy">
        <span class="reel-kicker"></span>
        <strong class="reel-title"></strong>
        <small>${item.session}</small>
      </div>
    `;
    btn.addEventListener("click", () => selectVideo(item, true));
    railEl.append(btn);
  });

  videoEl.addEventListener("pause", () => {
    if (!videoEl.ended) userPaused = true;
  });
  videoEl.addEventListener("play", () => {
    userPaused = false;
  });

  const obs = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && !REDUCED_MOTION && !userPaused) {
        videoEl.play().catch(() => {});
      } else if (!visible && !videoEl.paused) {
        videoEl.pause();
        userPaused = false;
      }
    },
    { threshold: 0.35 },
  );
  obs.observe(videoEl);

  selectVideo(videos[0], false);
  langListeners.push(renderVideoText);
}

/* ── Synchronized 5 cm Dense Local Episodes ────────────── */

async function setupEpisodes(demoMeta) {
  const statusEl = document.querySelector("#episode-map-status");
  const [points, paths] = await Promise.all([
    loadFloat32(demoMeta.episodePointsFile),
    loadFloat32(demoMeta.episodePathsFile),
  ]);

  const viewer = new LocalEpisodeViewer(
    document.querySelector("#episode-map-canvas"),
    points,
    paths,
    demoMeta.episodes,
    demoMeta.primaryEpisode,
  );
  statusEl.classList.add("done");

  const tabs = document.querySelector("#episode-tabs");
  const image = document.querySelector("#episode-image");
  const canvas = document.querySelector("#episode-waypoints");
  const chipsWrap = document.querySelector("#episode-waypoint-chips");
  const toggleBtn = document.querySelector("#episode-toggle-waypoints");
  const presetWrap = document.querySelector("#episode-camera-presets");

  let activeIndex = Math.max(
    0,
    demoMeta.episodes.findIndex((ep) => ep.id === demoMeta.primaryEpisode),
  );
  let activeEpisode = demoMeta.episodes[activeIndex];
  let showWaypoints = true;
  let hoveredWaypoint = -1;

  const redraw = () => {
    canvas.classList.toggle("hidden", !showWaypoints);
    if (showWaypoints) drawWaypoints(canvas, image, activeEpisode.waypoints, "contain", hoveredWaypoint);
  };
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);

  const syncEpisodeText = () => {
    const ep = activeEpisode;
    const ed = t().episodes;
    document.querySelector("#episode-frame-badge").textContent = ed.frameBadge(ep.anchorFrame);
    document.querySelector("#episode-label").textContent = ed.epLabel(ep.sessionLabel, ep.episode);
    document.querySelector("#episode-path-count").textContent = ed.posesUnit(ep.pathCount);
    document.querySelector("#episode-cloud-badge").textContent = ed.cloudBadge(ep.pointCount, ep.densePointCount);
    toggleBtn.innerHTML = showWaypoints
      ? `<i data-lucide="eye"></i><span>${t().hero.waypointsOn}</span>`
      : `<i data-lucide="eye-off"></i><span>${t().hero.waypointsOff}</span>`;
    refreshIcons();
  };

  const renderChips = (episode) => {
    chipsWrap.replaceChildren();
    episode.waypoints.forEach(([u, v], idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `wp-chip ${idx === episode.waypoints.length - 1 ? "terminal" : ""}`;
      chip.innerHTML = `<b>${idx + 1}</b><span>(${u}, ${v})</span>`;
      const highlight = (on) => {
        hoveredWaypoint = on ? idx : -1;
        chipsWrap.querySelectorAll(".wp-chip").forEach((c, i) => c.classList.toggle("active", on && i === idx));
        if (on && !showWaypoints) {
          showWaypoints = true;
          toggleBtn.setAttribute("aria-pressed", "true");
          syncEpisodeText();
        }
        redraw();
      };
      chip.addEventListener("mouseenter", () => highlight(true));
      chip.addEventListener("mouseleave", () => highlight(false));
      chip.addEventListener("focus", () => highlight(true));
      chip.addEventListener("blur", () => highlight(false));
      chip.addEventListener("click", () => highlight(hoveredWaypoint !== idx));
      chipsWrap.append(chip);
    });
  };

  const selectByIndex = (idx) => {
    activeIndex = (idx + demoMeta.episodes.length) % demoMeta.episodes.length;
    const ep = demoMeta.episodes[activeIndex];
    activeEpisode = ep;
    hoveredWaypoint = -1;
    viewer.setEpisode(ep.id, true);
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.value === ep.id));
    image.src = assetUrl(ep.image);
    document.querySelector("#episode-instruction").textContent = ep.instruction;
    document.querySelector("#episode-distance").textContent = `${ep.distanceM.toFixed(1)} m`;
    document.querySelector("#episode-duration").textContent = `${ep.durationS.toFixed(1)} s`;
    document.querySelector("#episode-points").textContent = ep.densePointCount.toLocaleString();
    renderChips(ep);
    syncEpisodeText();
  };

  tabs.replaceChildren();
  demoMeta.episodes.forEach((ep, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.value = ep.id;
    btn.textContent = `${ep.sessionLabel.slice(0, 5)} · E${String(ep.episode).padStart(2, "0")}`;
    btn.classList.toggle("active", idx === activeIndex);
    btn.addEventListener("click", () => selectByIndex(idx));
    tabs.append(btn);
  });

  document.querySelector("#episode-prev").addEventListener("click", () => selectByIndex(activeIndex - 1));
  document.querySelector("#episode-next").addEventListener("click", () => selectByIndex(activeIndex + 1));
  document.querySelector("#episodes").addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") selectByIndex(activeIndex - 1);
    if (event.key === "ArrowRight") selectByIndex(activeIndex + 1);
  });

  presetWrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      presetWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      viewer.setCameraPreset(btn.dataset.preset, true);
    });
  });

  const epColorTabs = document.querySelector("#episode-color-tabs");
  if (epColorTabs) {
    epColorTabs.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        epColorTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        viewer.setColorMode(btn.dataset.mode);
      });
    });
  }

  document.querySelector("#episode-size-down").addEventListener("click", () => viewer.adjustPointSize(0.8));
  document.querySelector("#episode-size-up").addEventListener("click", () => viewer.adjustPointSize(1.25));
  document.querySelector("#episode-reset").addEventListener("click", () => viewer.setEpisode(activeEpisode.id, true));

  toggleBtn.addEventListener("click", () => {
    showWaypoints = !showWaypoints;
    toggleBtn.setAttribute("aria-pressed", String(showWaypoints));
    syncEpisodeText();
    redraw();
  });

  selectByIndex(activeIndex);
  langListeners.push(syncEpisodeText);
}

/* ── Multi-Season Gallery & Training Unit ──────────────── */

function setupGalleryAndSample(terravln, demoMeta) {
  const grid = document.querySelector("#gallery-grid");
  const filterWrap = document.querySelector("#gallery-filters");
  grid.replaceChildren();

  const cards = terravln.gallery.map((item) => {
    const card = document.createElement("article");
    card.className = "gallery-card";
    card.dataset.maneuver = item.maneuver;

    const media = document.createElement("div");
    media.className = "gallery-media";
    const img = document.createElement("img");
    img.src = assetUrl(item.image);
    img.alt = `${item.date} ${item.maneuver} outdoor observation`;
    img.loading = "lazy";
    const overlay = document.createElement("canvas");
    overlay.setAttribute("aria-hidden", "true");
    const badge = document.createElement("span");
    badge.className = `maneuver-badge ${item.maneuver}`;
    media.append(img, overlay, badge);

    const redraw = () => drawWaypoints(overlay, img, item.waypoints, "cover");
    img.addEventListener("load", redraw);
    new ResizeObserver(redraw).observe(overlay);

    const body = document.createElement("div");
    body.className = "gallery-body";
    body.innerHTML = `
      <div class="gallery-meta">
        <span>${item.date}</span>
        <span>${item.trajectory} · f${item.anchorFrame}</span>
      </div>
      <p>${item.instruction}</p>
    `;
    card.append(media, body);
    grid.append(card);
    return { card, badge, maneuver: item.maneuver, redraw };
  });

  filterWrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;
      filterWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      cards.forEach(({ card, redraw }) => {
        const hide = filter !== "all" && card.dataset.maneuver !== filter;
        card.classList.toggle("hidden-filter", hide);
        if (!hide) requestAnimationFrame(redraw);
      });
    });
  });

  const strip = document.querySelector("#frame-strip");
  const playBtn = document.querySelector("#sample-play");
  const activeLabel = document.querySelector("#sample-active-label");
  const primaryEp = demoMeta.episodes.find((e) => e.id === demoMeta.primaryEpisode) || demoMeta.episodes[0];
  const frameCount = demoMeta.primaryFrames.length;
  let activeFrame = frameCount - 1;
  let timer = null;

  strip.replaceChildren();
  const frameCards = demoMeta.primaryFrames.map((path, index) => {
    const isCurrent = index === frameCount - 1;
    const figure = document.createElement("figure");
    figure.className = "frame-card";
    figure.tabIndex = 0;

    const thumb = document.createElement("div");
    thumb.className = "frame-thumb";
    const image = document.createElement("img");
    image.src = assetUrl(path);
    image.alt = `Chronological observation ${index + 1}`;
    thumb.append(image);

    if (isCurrent) {
      const overlay = document.createElement("canvas");
      overlay.setAttribute("aria-hidden", "true");
      thumb.append(overlay);
      const drawOverlay = () => drawWaypoints(overlay, image, primaryEp.waypoints, "cover");
      image.addEventListener("load", drawOverlay);
      new ResizeObserver(drawOverlay).observe(overlay);
    }

    const caption = document.createElement("figcaption");
    caption.innerHTML = '<span class="frame-step-txt"></span><span class="frame-pill"></span>';
    figure.append(thumb, caption);
    figure.addEventListener("click", () => {
      stopPlayback();
      setActiveFrame(index);
    });
    strip.append(figure);
    return { figure, isCurrent, index };
  });

  const syncGalleryAndFrames = () => {
    const gd = t().gallery;
    cards.forEach(({ badge, maneuver }) => {
      badge.textContent = gd.maneuvers[maneuver] || maneuver;
    });
    frameCards.forEach(({ figure, isCurrent, index }) => {
      const tag = isCurrent ? gd.frameCurrent : `t-${frameCount - 1 - index}`;
      figure.querySelector(".frame-step-txt").textContent = tag;
      figure.querySelector(".frame-pill").textContent = isCurrent ? gd.frameWaypointsPill : gd.frameOrderPill(index + 1);
    });
    const curTag = activeFrame === frameCount - 1 ? gd.frameCurrent : `t-${frameCount - 1 - activeFrame}`;
    activeLabel.textContent = gd.inspecting(curTag);
    playBtn.innerHTML = timer
      ? `<i data-lucide="pause"></i><span>${gd.stepPause}</span>`
      : `<i data-lucide="play"></i><span>${gd.stepPlay}</span>`;
    refreshIcons();
  };

  const setActiveFrame = (idx) => {
    activeFrame = idx;
    frameCards.forEach(({ figure }, i) => figure.classList.toggle("active", i === idx));
    syncGalleryAndFrames();
  };

  const stopPlayback = () => {
    if (!timer) return;
    window.clearInterval(timer);
    timer = null;
    syncGalleryAndFrames();
  };

  playBtn.addEventListener("click", () => {
    if (timer) {
      stopPlayback();
      return;
    }
    setActiveFrame(0);
    timer = window.setInterval(() => setActiveFrame((activeFrame + 1) % frameCount), 900);
    syncGalleryAndFrames();
  });

  setActiveFrame(frameCount - 1);
  langListeners.push(syncGalleryAndFrames);

  const sampleRecord = {
    dataset: "TerraVLN V0.1",
    contributor: "Gaojing Zhang",
    session: primaryEp.sessionLabel,
    episode: primaryEp.episode,
    anchor_frame: primaryEp.anchorFrame,
    rgb_history: demoMeta.primaryFrames,
    instruction: primaryEp.instruction,
    waypoints_uv: primaryEp.waypoints,
    base_link: demoMeta.coordinateFrame.axes,
    metrics: {
      distance_m: primaryEp.distanceM,
      duration_s: primaryEp.durationS,
      dense_voxels_5cm: primaryEp.densePointCount,
      local_poses: primaryEp.pathCount,
    },
  };
  const snippets = { json: JSON.stringify(sampleRecord, null, 2), tree: SITE_CONFIG.assetTree };
  const codeEl = document.querySelector("#inspector-code");
  const tabsWrap = document.querySelector("#inspector-tabs");
  const copyBtn = document.querySelector("#inspector-copy");
  let currentTab = "json";

  const renderInspector = (tab) => {
    currentTab = tab;
    codeEl.textContent = snippets[tab];
    tabsWrap.querySelectorAll("button").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  };
  tabsWrap.querySelectorAll("button").forEach((btn) =>
    btn.addEventListener("click", () => renderInspector(btn.dataset.tab)),
  );
  copyBtn.addEventListener("click", () => copyText(snippets[currentTab], copyBtn, () => t().gallery.copy));
  renderInspector("json");
}

/* ── Calibration & Quick Start ─────────────────────────── */

function setupCalibration(terravln, demoMeta) {
  const cf = demoMeta.coordinateFrame;
  const atlas = terravln.campusAtlas;
  const xyzFormatted = cf.sourceToChildXyzM.map((v) => v.toFixed(6)).join(", ");
  const rpyFormatted = cf.sourceToChildRpyDeg.map((v) => `${v.toFixed(1)}°`).join(", ");

  const values = [
    cf.source,
    `${cf.output} (${cf.axes})`,
    `[${xyzFormatted}] m`,
    `[${rpyFormatted}]`,
    `${atlas.sessionCount} sessions · ${atlas.registrationEdges} edges · ${atlas.voxelSizeM} m voxels`,
    cf.episodeCloud,
  ];

  const renderSpecs = () => {
    const labels = t().calibration.specs;
    document.querySelector("#calib-specs").innerHTML = labels
      .map((label, i) => `<div><dt>${label}</dt><dd>${values[i]}</dd></div>`)
      .join("");
  };
  renderSpecs();
  langListeners.push(renderSpecs);

  const codeEl = document.querySelector("#quickstart-code");
  const tabsWrap = document.querySelector("#quickstart-tabs");
  const copyBtn = document.querySelector("#quickstart-copy");
  let currentCmd = "local";

  const renderCmd = (key) => {
    currentCmd = key;
    codeEl.textContent = SITE_CONFIG.commands[key];
    tabsWrap.querySelectorAll("button").forEach((btn) => {
      const active = btn.dataset.cmd === key;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  };
  tabsWrap.querySelectorAll("button").forEach((btn) =>
    btn.addEventListener("click", () => renderCmd(btn.dataset.cmd)),
  );
  copyBtn.addEventListener("click", () => copyText(SITE_CONFIG.commands[currentCmd], copyBtn, () => t().gallery.copy));
  renderCmd("local");
}

/* ── Bootstrap ─────────────────────────────────────────── */

async function main() {
  applyStaticTranslations();
  renderSiteChrome(true);
  setupNavigation();
  bindEarlyColorToggles();

  const [terravlnRes, demoRes] = await Promise.all([
    fetch(assetUrl("data/terravln.json")),
    fetch(assetUrl("data/demo.json")),
  ]);
  if (!terravlnRes.ok) throw new Error(`Unable to load terravln.json: ${terravlnRes.status}`);
  if (!demoRes.ok) throw new Error(`Unable to load demo.json: ${demoRes.status}`);
  const [terravln, demoMeta] = await Promise.all([terravlnRes.json(), demoRes.json()]);

  setupHeroPOV(demoMeta);
  setupStitchedMaps(terravln);
  setupVideos(terravln);
  setupGalleryAndSample(terravln, demoMeta);
  setupCalibration(terravln, demoMeta);

  await Promise.all([setupCampus3D(terravln), setupEpisodes(demoMeta)]);
  document.documentElement.dataset.ready = "true";
}

main().catch((error) => {
  console.error(error);
  document.documentElement.dataset.ready = "error";
  document.querySelectorAll(".viewer-status").forEach((el) => {
    el.textContent = currentLang === "zh" ? "无法加载 3D 预览资产。" : "Unable to load 3D preview assets.";
  });
});
