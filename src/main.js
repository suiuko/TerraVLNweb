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
  new THREE.Color("#f59e0b"), // recycling bin
  new THREE.Color("#f43f5e"), // bench
  new THREE.Color("#fb923c"), // trash bin
  new THREE.Color("#34d399"), // pole
  new THREE.Color("#22d3ee"), // bollard
  new THREE.Color("#a78bfa"), // building entrance
  new THREE.Color("#60a5fa"), // fence
  new THREE.Color("#fb7185"), // planter
  new THREE.Color("#c084fc"), // bicycle rack
  new THREE.Color("#facc15"), // traffic sign
];

const SEASON_COLORS = {
  winter: "#64b5ff",
  spring: "#38c6d9",
  late_spring: "#2cc373",
  summer: "#ebb844",
};

const ELEV_STOPS = [
  new THREE.Color("#206a7c"),
  new THREE.Color("#38c6d9"),
  new THREE.Color("#ebb844"),
  new THREE.Color("#ea5238"),
];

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

async function loadFloat32(path) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`Unable to load ${path}: ${response.status}`);
  return new Float32Array(await response.arrayBuffer());
}

async function copyText(text, button, defaultLabel = "Copy") {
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
    button.innerHTML = '<i data-lucide="check"></i><span>Copied</span>';
    refreshIcons();
    window.clearTimeout(button._copyTimer);
    button._copyTimer = window.setTimeout(() => {
      button.classList.remove("copied");
      button.innerHTML = `<i data-lucide="copy"></i><span>${defaultLabel}</span>`;
      refreshIcons();
    }, 1800);
  } catch (error) {
    console.warn("Clipboard copy failed", error);
  }
}

function sampleRamp(stops, t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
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
  // Z-up vehicle/world frame (x, y, z) -> Three.js (-y, z, -x)
  return [-raw[index + 1], raw[index + 2], -raw[index]];
}

/* ── 3D Campus Stitched Atlas Viewer (Hero + Full Explorer) ── */

function computeCampusColors(raw, mode) {
  const count = raw.length / 4;
  const colors = new Float32Array(count * 3);
  let zMin = -6;
  let zMax = 24;
  if (mode === "elevation") {
    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < count; i += 1) {
      const z = raw[i * 4 + 2];
      if (z < minVal) minVal = z;
      if (z > maxVal) maxVal = z;
    }
    zMin = Math.max(minVal, -10);
    zMax = Math.min(maxVal, 26);
  }
  const span = Math.max(0.1, zMax - zMin);

  for (let i = 0; i < count; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    const z = raw[src + 2];
    if (mode === "semantics") {
      const cid = Math.max(0, Math.min(SURFACE_COLORS.length - 1, Math.round(raw[src + 3])));
      const base = SURFACE_COLORS[cid];
      const shade = THREE.MathUtils.clamp(0.72 + ((z + 4) / 24) * 0.36, 0.55, 1.12);
      colors[dst] = Math.min(1, base.r * shade);
      colors[dst + 1] = Math.min(1, base.g * shade);
      colors[dst + 2] = Math.min(1, base.b * shade);
    } else {
      const t = THREE.MathUtils.clamp((z - zMin) / span, 0, 1);
      const [r, g, b] = sampleRamp(ELEV_STOPS, t);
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
      const t = Math.min(1, (now - this.transition.startTime) / this.transition.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (t >= 1) this.transition = null;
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
      const t = THREE.MathUtils.clamp((raw[src + 2] - zMin) / zSpan, 0, 1);
      colors[dst] = low.r + (high.r - low.r) * t;
      colors[dst + 1] = low.g + (high.g - low.g) * t;
      colors[dst + 2] = low.b + (high.b - low.b) * t;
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
      const t = Math.min(1, (now - this.transition.startTime) / this.transition.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (t >= 1) this.transition = null;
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

function renderSiteChrome() {
  const { project, links, stats, releaseRoadmap, bibtex } = SITE_CONFIG;

  document.querySelector("#hero-badge").textContent = project.badge;
  document.querySelector("#hero-subtitle").textContent = project.subtitle;
  document.querySelector("#audit-footnote").textContent = project.auditNote;

  document.querySelector("#header-actions").innerHTML = `
    <a class="nav-btn" href="${links.github.url}" target="_blank" rel="noopener noreferrer">
      <i data-lucide="github"></i>
      <span>GitHub</span>
    </a>
    <a class="nav-btn primary" href="#atlas">
      <span>3D Atlas</span>
    </a>
  `;

  const authorHtml = project.authors
    .map((a) =>
      a.url
        ? `<a href="${a.url}" target="_blank" rel="noopener noreferrer">${a.name}<sup>${a.affiliation || ""}</sup></a>`
        : `<span>${a.name}<sup>${a.affiliation || ""}</sup></span>`,
    )
    .join(", ");
  const affilHtml = project.affiliations.map((aff) => `<span>${aff.label}</span>`).join(" · ");
  document.querySelector("#hero-authors").innerHTML = `<div>${authorHtml}</div><div class="hero-affiliation">${affilHtml}</div>`;

  const pillParts = [
    '<a class="action-pill primary" href="#atlas"><i data-lucide="scan-line"></i><span>Explore 3D Atlas</span></a>',
    `<a class="action-pill" href="${links.github.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i><span>GitHub</span><i data-lucide="arrow-up-right"></i></a>`,
    '<a class="action-pill" href="#videos"><i data-lucide="play"></i><span>Driving Reels</span></a>',
    '<a class="action-pill" href="#citation"><i data-lucide="file-code-2"></i><span>BibTeX</span></a>',
  ];
  [links.paper, links.code, links.dataset].forEach((item) => {
    if (item.url) {
      pillParts.push(
        `<a class="action-pill" href="${item.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="${item.icon}"></i><span>${item.label}</span><i data-lucide="arrow-up-right"></i></a>`,
      );
    } else {
      pillParts.push(
        `<span class="action-pill muted" aria-disabled="true"><i data-lucide="${item.icon}"></i><span>${item.label}</span><span class="pill-badge">${item.note}</span></span>`,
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
        <span>${item.label}</span>
        <small>${item.detail}</small>
      </div>`,
    )
    .join("");

  if (!REDUCED_MOTION) {
    let animated = false;
    const obs = new IntersectionObserver(
      (entries) => {
        if (animated || !entries.some((e) => e.isIntersecting)) return;
        animated = true;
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
  document.querySelector("#roadmap-grid").innerHTML = releaseRoadmap
    .map(
      (item) => `
      <article class="roadmap-row ${item.status === "live" ? "live" : ""}">
        <span class="roadmap-badge">${item.badge}</span>
        <h3>${item.title}</h3>
        <p>${item.description}</p>
        ${
          item.actionUrl
            ? `<a class="roadmap-link" href="${item.actionUrl}" target="_blank" rel="noopener noreferrer">${item.actionLabel}<i data-lucide="arrow-up-right"></i></a>`
            : "<span></span>"
        }
      </article>`,
    )
    .join("");

  // BibTeX
  document.querySelector("#bibtex-code").textContent = bibtex;
  const bibBtn = document.querySelector("#bibtex-copy");
  bibBtn.addEventListener("click", () => copyText(bibtex, bibBtn, "Copy BibTeX"));

  document.querySelector("#footer-links").innerHTML = `
    <a href="${project.repoUrl}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i>Repository</a>
    <a href="${project.repoUrl}/issues" target="_blank" rel="noopener noreferrer">Issues</a>
    <a href="#stitched-map">Stitched Map</a>
    <a href="#top">Top ↑</a>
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

  const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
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
  document.querySelector("#hero-label").textContent = `Episode ${String(primary.episode).padStart(2, "0")} · 23 April 2026`;
  document.querySelector("#hero-instruction").textContent = primary.instruction;

  const redraw = () => {
    canvas.classList.toggle("hidden", !showWaypoints);
    if (showWaypoints) drawWaypoints(canvas, image, primary.waypoints, "cover");
  };
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);

  toggleBtn.addEventListener("click", () => {
    showWaypoints = !showWaypoints;
    toggleBtn.setAttribute("aria-pressed", String(showWaypoints));
    toggleBtn.innerHTML = showWaypoints
      ? '<i data-lucide="eye"></i><span>Waypoints</span>'
      : '<i data-lucide="eye-off"></i><span>Hidden</span>';
    refreshIcons();
    redraw();
  });
}

/* ── Unified 28-Session 3D Campus Atlas (Hero + Section) ── */

async function setupCampus3D(terravln) {
  const atlas = terravln.campusAtlas;
  const [pointRaw, objectRaw, pathRaw] = await Promise.all([
    loadFloat32(atlas.pointsFile),
    loadFloat32(atlas.objectsFile),
    loadFloat32(atlas.pathsFile),
  ]);

  // 1. Hero live 3D stitched campus canvas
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
      initialColorMode: "semantics",
      pointSize: 1.55,
      pointOpacity: 0.72,
      pathOpacity: 0.82,
      fitPadding: 0.72,
      targetOffsetX: -75,
    },
  );

  const heroModeWrap = document.querySelector("#hero-cloud-mode");
  heroModeWrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      heroModeWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      heroViewer.setColorMode(btn.dataset.mode);
    });
  });

  // 2. Full interactive 28-session Campus Atlas Explorer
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
      showObjects: true,
      autoRotate: !REDUCED_MOTION,
      autoRotateSpeed: 0.24,
      initialPreset: "orbit",
      initialColorMode: "semantics",
      pointSize: 1.4,
      fitPadding: 0.84,
    },
  );
  statusEl.classList.add("done");

  const legendEl = document.querySelector("#atlas-legend");
  const readoutEl = document.querySelector("#atlas-readout");

  const renderLegend = (mode) => {
    if (mode === "semantics") {
      legendEl.innerHTML =
        atlas.surfaceClasses
          .map((c) => `<span class="legend-pill"><i style="background:${c.color}"></i>${c.name}</span>`)
          .join("") +
        '<span class="legend-pill"><i style="background:#facc15"></i>10-Class 3D Landmarks</span>';
    } else {
      legendEl.innerHTML = `
        <span class="legend-pill"><i style="background:#206a7c"></i>Low elevation</span>
        <span class="legend-pill"><i style="background:#38c6d9"></i>Mid terrain</span>
        <span class="legend-pill"><i style="background:#ebb844"></i>Buildings</span>
        <span class="legend-pill"><i style="background:#ea5238"></i>High roofline</span>
      `;
    }
  };

  const updateReadout = (season) => {
    const filtered = season === "all" ? atlas.sessions : atlas.sessions.filter((s) => s.season === season);
    const km = filtered.reduce((sum, s) => sum + s.distanceM, 0) / 1000;
    readoutEl.textContent =
      `${atlas.sampledPointCount.toLocaleString()} shown / ${(atlas.fusedGeometryPoints / 1e6).toFixed(2)}M fused pts · ` +
      `${filtered.length} sessions · ${km.toFixed(2)} km`;
  };

  renderLegend("semantics");
  updateReadout("all");

  const colorTabs = document.querySelector("#atlas-color-tabs");
  colorTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      colorTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      explorer.setColorMode(btn.dataset.mode);
      renderLegend(btn.dataset.mode);
    });
  });

  const seasonTabs = document.querySelector("#atlas-season-tabs");
  seasonTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      seasonTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      explorer.setSeason(btn.dataset.season);
      updateReadout(btn.dataset.season);
    });
  });

  const presetTabs = document.querySelector("#atlas-camera-presets");
  presetTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      presetTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      explorer.setCameraPreset(btn.dataset.preset, true);
    });
  });

  const objBtn = document.querySelector("#atlas-toggle-objects");
  objBtn.addEventListener("click", () => {
    const next = !explorer.objectsVisible;
    explorer.setObjectsVisible(next);
    objBtn.classList.toggle("active-tool", next);
    objBtn.setAttribute("aria-pressed", String(next));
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
    motionBtn.title = rotating ? "Pause rotation" : "Resume rotation";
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

  const selectMap = (item) => {
    activeMap = item;
    imgEl.src = assetUrl(item.image);
    imgEl.alt = item.title;
    headEl.textContent = item.title;
    capEl.textContent = item.caption;
    pillsEl.innerHTML = item.metrics.map((m) => `<span>${m}</span>`).join("");
    tabsWrap.querySelectorAll("button").forEach((btn) => {
      const on = btn.dataset.id === item.id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
  };

  tabsWrap.replaceChildren();
  maps.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.dataset.id = item.id;
    btn.textContent = item.tab;
    btn.classList.toggle("active", idx === 0);
    btn.addEventListener("click", () => selectMap(item));
    tabsWrap.append(btn);
  });
  selectMap(maps[0]);

  const openLightbox = () => {
    lbImg.src = assetUrl(activeMap.image);
    lbImg.alt = activeMap.title;
    lbCap.textContent = `${activeMap.title} — ${activeMap.caption}`;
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

  let activeId = videos[0].id;
  let userPaused = false;

  const selectVideo = (item, autoplay = true) => {
    activeId = item.id;
    userPaused = false;
    videoEl.poster = assetUrl(item.poster);
    videoEl.src = assetUrl(item.video);
    videoEl.load();
    badgeEl.textContent = item.kind === "rgbd" ? "Continuous RGB + Depth" : `Clean RGB · ${item.season}`;
    titleEl.textContent = item.title;
    capEl.textContent = item.caption;
    tagsEl.innerHTML = [item.session, item.maneuver, `${item.durationS.toFixed(1)} s`]
      .map((t) => `<span>${t}</span>`)
      .join("");
    railEl.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.id === item.id));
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
        <span>${item.season} · ${item.maneuver}</span>
        <strong>${item.title}</strong>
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

  // Autoplay gently when scrolled into viewport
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
          toggleBtn.innerHTML = '<i data-lucide="eye"></i><span>Waypoints</span>';
          refreshIcons();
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
    document.querySelector("#episode-frame-badge").textContent = `Current RGB · 640 × 480 · Anchor #${ep.anchorFrame}`;
    document.querySelector("#episode-label").textContent =
      `${ep.sessionLabel} · Episode ${String(ep.episode).padStart(2, "0")} · anchor base_link`;
    document.querySelector("#episode-instruction").textContent = ep.instruction;
    document.querySelector("#episode-distance").textContent = `${ep.distanceM.toFixed(1)} m`;
    document.querySelector("#episode-duration").textContent = `${ep.durationS.toFixed(1)} s`;
    document.querySelector("#episode-points").textContent = ep.densePointCount.toLocaleString();
    document.querySelector("#episode-path-count").textContent = `${ep.pathCount} poses`;
    document.querySelector("#episode-cloud-badge").textContent =
      `${ep.pointCount.toLocaleString()} shown / ${ep.densePointCount.toLocaleString()} dense 5 cm voxels`;
    renderChips(ep);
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

  const colorBtn = document.querySelector("#episode-color-mode");
  colorBtn.addEventListener("click", () => {
    const next = viewer.colorMode === "elevation" ? "range" : "elevation";
    viewer.setColorMode(next);
    colorBtn.classList.toggle("active-tool", next === "range");
    colorBtn.title = next === "range" ? "Coloring: Range (click for Elevation)" : "Coloring: Elevation (click for Range)";
  });

  document.querySelector("#episode-size-down").addEventListener("click", () => viewer.adjustPointSize(0.8));
  document.querySelector("#episode-size-up").addEventListener("click", () => viewer.adjustPointSize(1.25));
  document.querySelector("#episode-reset").addEventListener("click", () => viewer.setEpisode(activeEpisode.id, true));

  toggleBtn.addEventListener("click", () => {
    showWaypoints = !showWaypoints;
    toggleBtn.setAttribute("aria-pressed", String(showWaypoints));
    toggleBtn.innerHTML = showWaypoints
      ? '<i data-lucide="eye"></i><span>Waypoints</span>'
      : '<i data-lucide="eye-off"></i><span>Hidden</span>';
    refreshIcons();
    redraw();
  });

  selectByIndex(activeIndex);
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
    badge.textContent = item.maneuver;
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
    return { card, redraw };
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

  // 4-frame chronological training unit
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
    const stepTag = isCurrent ? "t0 · current" : `t-${frameCount - 1 - index}`;
    const figure = document.createElement("figure");
    figure.className = "frame-card";
    figure.tabIndex = 0;

    const thumb = document.createElement("div");
    thumb.className = "frame-thumb";
    const image = document.createElement("img");
    image.src = assetUrl(path);
    image.alt = `Chronological observation ${stepTag}`;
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
    caption.innerHTML = `<span>${stepTag}</span><span class="frame-pill">${isCurrent ? "5 waypoints" : `frame ${index + 1}/4`}</span>`;
    figure.append(thumb, caption);
    figure.addEventListener("click", () => {
      stopPlayback();
      setActiveFrame(index);
    });
    strip.append(figure);
    return { figure, stepTag };
  });

  const setActiveFrame = (idx) => {
    activeFrame = idx;
    frameCards.forEach(({ figure }, i) => figure.classList.toggle("active", i === idx));
    activeLabel.textContent = `Inspecting ${frameCards[idx].stepTag}`;
  };

  const stopPlayback = () => {
    if (!timer) return;
    window.clearInterval(timer);
    timer = null;
    playBtn.innerHTML = '<i data-lucide="play"></i><span>Step sequence</span>';
    refreshIcons();
  };

  playBtn.addEventListener("click", () => {
    if (timer) {
      stopPlayback();
      return;
    }
    setActiveFrame(0);
    playBtn.innerHTML = '<i data-lucide="pause"></i><span>Pause</span>';
    refreshIcons();
    timer = window.setInterval(() => setActiveFrame((activeFrame + 1) % frameCount), 900);
  });
  setActiveFrame(frameCount - 1);

  const sampleRecord = {
    dataset: "TerraVLN V0.1",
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
  copyBtn.addEventListener("click", () => copyText(snippets[currentTab], copyBtn, "Copy"));
  renderInspector("json");
}

/* ── Calibration & Quick Start ─────────────────────────── */

function setupCalibration(terravln, demoMeta) {
  const cf = demoMeta.coordinateFrame;
  const atlas = terravln.campusAtlas;
  const xyzFormatted = cf.sourceToChildXyzM.map((v) => v.toFixed(6)).join(", ");
  const rpyFormatted = cf.sourceToChildRpyDeg.map((v) => `${v.toFixed(1)}°`).join(", ");

  const rows = [
    ["Source sensor", cf.source],
    ["Output vehicle frame", `${cf.output} (${cf.axes})`],
    ["source_to_child_xyz", `[${xyzFormatted}] m`],
    ["source_to_child_rpy", `[${rpyFormatted}]`],
    ["Multi-session fusion", `${atlas.sessionCount} sessions · ${atlas.registrationEdges} edges · ${atlas.voxelSizeM} m voxels`],
    ["Local episode cloud", cf.episodeCloud],
  ];
  document.querySelector("#calib-specs").innerHTML = rows
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("");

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
  copyBtn.addEventListener("click", () => copyText(SITE_CONFIG.commands[currentCmd], copyBtn, "Copy"));
  renderCmd("local");
}

/* ── Bootstrap ─────────────────────────────────────────── */

async function main() {
  renderSiteChrome();
  setupNavigation();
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
    el.textContent = "Unable to load 3D preview assets.";
  });
});
