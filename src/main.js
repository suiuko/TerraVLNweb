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
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Github,
  Layers,
  Maximize2,
  Menu,
  MessageSquareText,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route,
  ScanLine,
  SlidersHorizontal,
  Terminal,
  createIcons,
} from "lucide";
import { SITE_CONFIG } from "./site-config.js";
import "./style.css";

const BASE_URL = import.meta.env.BASE_URL;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SESSION_COLORS = ["#42c5d4", "#eab94f", "#75b77b", "#ee654c"];
const HEIGHT_LOW = new THREE.Color("#2d4348");
const ELEV_STOPS = [
  new THREE.Color("#298fa3"),
  new THREE.Color("#42c5d4"),
  new THREE.Color("#eab94f"),
  new THREE.Color("#ee593f"),
];
const RANGE_STOPS = [
  new THREE.Color("#ee593f"),
  new THREE.Color("#eab94f"),
  new THREE.Color("#42c5d4"),
  new THREE.Color("#365461"),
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
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Github,
  Layers,
  Maximize2,
  Menu,
  MessageSquareText,
  Minimize2,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route,
  ScanLine,
  SlidersHorizontal,
  Terminal,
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
    button.innerHTML = `<i data-lucide="check"></i><span>Copied</span>`;
    refreshIcons();
    window.clearTimeout(button._copyTimer);
    button._copyTimer = window.setTimeout(() => {
      button.classList.remove("copied");
      button.innerHTML = `<i data-lucide="copy"></i><span>${defaultLabel}</span>`;
      refreshIcons();
    }, 1800);
  } catch (error) {
    console.warn("Clipboard write failed", error);
  }
}

function sampleRamp(stops, t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return [
    a.r + (b.r - a.r) * localT,
    a.g + (b.g - a.g) * localT,
    a.b + (b.b - a.b) * localT,
  ];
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

  // Subtle dark outer stroke for readability over bright pavement
  ctx.strokeStyle = "rgba(14, 20, 21, 0.55)";
  ctx.lineWidth = Math.max(5.5, 7.5 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  ctx.strokeStyle = "#ee593f";
  ctx.lineWidth = Math.max(2.8, 4.4 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  mapped.forEach(([x, y], index) => {
    const isLast = index === mapped.length - 1;
    const isActive = index === activeIndex;
    const radius = Math.max(6.5, (isActive ? 11.5 : 8.8) * scale);

    if (isActive) {
      ctx.beginPath();
      ctx.arc(x, y, radius + 7, 0, Math.PI * 2);
      ctx.fillStyle = isLast ? "rgba(65, 191, 208, 0.28)" : "rgba(238, 89, 63, 0.3)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isLast ? "#41bfd0" : "#ee593f";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.max(9, (isActive ? 11 : 10) * scale)}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), x, y + 0.5);

    if (isActive) {
      const [rawU, rawV] = points[index];
      const tag = `WP${index + 1} (${rawU}, ${rawV})`;
      ctx.font = "700 11px ui-monospace, monospace";
      const metrics = ctx.measureText(tag);
      const padX = 8;
      const boxW = metrics.width + padX * 2;
      const boxH = 22;
      const boxX = Math.max(8, Math.min(cssWidth - boxW - 8, x - boxW / 2));
      const boxY = Math.max(8, y - radius - boxH - 12);
      ctx.fillStyle = "rgba(14, 20, 21, 0.9)";
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = isLast ? "#41bfd0" : "#ee593f";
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
  // Vehicle frame (x fwd, y left, z up) -> Three.js (-y, z, -x)
  return [-raw[index + 1], raw[index + 2], -raw[index]];
}

function computeColors(raw, mode, palette, elevationColors = null) {
  const count = raw.length / 4;
  const colors = new Float32Array(count * 3);
  const paletteColors = palette.map((c) => new THREE.Color(c));
  const elevationLow = elevationColors ? new THREE.Color(elevationColors[0]) : null;
  const elevationHigh = elevationColors ? new THREE.Color(elevationColors[1]) : null;

  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;
  let rMax = 1;
  for (let i = 0; i < count; i += 1) {
    const x = raw[i * 4];
    const y = raw[i * 4 + 1];
    const z = raw[i * 4 + 2];
    if (z < zMin) zMin = z;
    if (z > zMax) zMax = z;
    if (mode === "range") {
      const dist = Math.hypot(x, y);
      if (dist > rMax) rMax = dist;
    }
  }
  const zSpan = Math.max(0.01, zMax - zMin);
  const rCap = Math.min(rMax, 36);

  for (let i = 0; i < count; i += 1) {
    const source = i * 4;
    const target = i * 3;
    const zNorm = THREE.MathUtils.clamp((raw[source + 2] - zMin) / zSpan, 0, 1);

    if (mode === "elevation") {
      if (elevationLow && elevationHigh) {
        colors[target] = elevationLow.r + (elevationHigh.r - elevationLow.r) * zNorm;
        colors[target + 1] = elevationLow.g + (elevationHigh.g - elevationLow.g) * zNorm;
        colors[target + 2] = elevationLow.b + (elevationHigh.b - elevationLow.b) * zNorm;
      } else {
        const [r, g, b] = sampleRamp(ELEV_STOPS, zNorm);
        colors[target] = r;
        colors[target + 1] = g;
        colors[target + 2] = b;
      }
    } else if (mode === "range") {
      const dist = Math.hypot(raw[source], raw[source + 1]);
      const rNorm = THREE.MathUtils.clamp(dist / Math.max(1, rCap), 0, 1);
      const [r, g, b] = sampleRamp(RANGE_STOPS, rNorm);
      colors[target] = r;
      colors[target + 1] = g;
      colors[target + 2] = b;
    } else {
      // Session coloring modulated by height
      const group = Math.max(0, Math.min(paletteColors.length - 1, Math.round(raw[source + 3])));
      const high = paletteColors[group];
      const mix = 0.36 + zNorm * 0.64;
      colors[target] = HEIGHT_LOW.r + (high.r - HEIGHT_LOW.r) * mix;
      colors[target + 1] = HEIGHT_LOW.g + (high.g - HEIGHT_LOW.g) * mix;
      colors[target + 2] = HEIGHT_LOW.b + (high.b - HEIGHT_LOW.b) * mix;
    }
  }
  return colors;
}

function makePointGeometry(raw, palette, mode, elevationColors = null) {
  const count = raw.length / 4;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = rawToScene(raw, i * 4);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }
  const colors = computeColors(raw, mode, palette, elevationColors);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function makePath(raw, offset, count, color, addBeacons = false) {
  const group = new THREE.Group();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = rawToScene(raw, (offset + i) * 4);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y + 0.32;
    positions[i * 3 + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.96 }),
  );
  group.add(line);

  if (addBeacons && count > 1) {
    const endIdx = (count - 1) * 3;
    const goalMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: "#41bfd0" }),
    );
    goalMesh.position.set(positions[endIdx], positions[endIdx + 1], positions[endIdx + 2]);
    group.add(goalMesh);
  }
  return group;
}

function makeRobotAnchorTriad() {
  const triad = new THREE.Group();
  const len = 1.9;
  // +x forward -> Three.js (0, 0, -1)
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.15, 0), len, 0xee593f, 0.45, 0.24));
  // +y left -> Three.js (-1, 0, 0)
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.15, 0), len * 0.78, 0x69b872, 0.36, 0.2));
  // +z up -> Three.js (0, 1, 0)
  triad.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.15, 0), len * 0.65, 0x41bfd0, 0.32, 0.18));

  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  ring.position.y = 0.08;
  triad.add(ring);
  return triad;
}

class PointCloudViewer {
  constructor(canvas, pointRaw, pathRaw, groups, options = {}) {
    this.canvas = canvas;
    this.pointRaw = pointRaw;
    this.groups = groups;
    this.options = options;
    this.palette = options.palette || SESSION_COLORS;
    this.colorMode = options.initialColorMode || "session";
    this.colorCache = new Map();
    this.activeId = options.initialGroup || "all";
    this.cameraPreset = options.initialPreset || "orbit";
    this.pathsVisible = true;
    this.inView = true;
    this.transition = null;
    this.basePointSize = options.pointSize || 1.0;
    this.pointSizeScale = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(options.background || "#0e1415");
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 5000);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.autoRotate = options.autoRotate ?? false;
    this.controls.autoRotateSpeed = 0.26;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = options.minDistance ?? 4;
    this.controls.maxDistance = options.maxDistance ?? 2400;
    this.controls.addEventListener("start", () => {
      this.transition = null;
    });

    const geometry = makePointGeometry(
      pointRaw,
      this.palette,
      this.colorMode,
      options.elevationColors,
    );
    this.colorCache.set(this.colorMode, geometry.getAttribute("color").array);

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
    groups.forEach((group, index) => {
      const pathObj = makePath(
        pathRaw,
        group.pathOffset,
        group.pathCount,
        options.pathColor || this.palette[index % this.palette.length],
        Boolean(options.showRobotAnchor),
      );
      pathObj.userData.groupId = group.id;
      this.paths.set(group.id, pathObj);
      this.scene.add(pathObj);
    });

    if (options.showRobotAnchor) {
      this.scene.add(makeRobotAnchorTriad());
    }

    const grid = new THREE.GridHelper(
      options.gridSize || 1100,
      options.gridDivisions || 22,
      "#304044",
      "#1f292c",
    );
    grid.position.y = options.gridY ?? -8;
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
    this.setGroup(this.activeId, false);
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

  getActiveBounds() {
    if (this.activeId === "all") return this.options.allBounds;
    const group = this.groups.find((item) => item.id === this.activeId);
    return group ? group.bounds : this.options.allBounds;
  }

  computeCameraPose(bounds, preset = this.cameraPreset) {
    const [x, y, z] = bounds.center;
    const target = new THREE.Vector3(-y, z, -x);
    const radius = Math.max(bounds.radius, 8);
    const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * this.camera.aspect);
    const fitFov = Math.min(verticalFov, horizontalFov);
    const distance = (radius / Math.sin(fitFov / 2)) * (this.options.fitPadding ?? 1.0);

    if (preset === "pov") {
      // Driver chase POV right behind robot origin looking along vehicle +x (-z in Three.js)
      return {
        target: new THREE.Vector3(-y * 0.25, Math.max(0.6, z * 0.45), -Math.min(18, Math.max(11, x))),
        position: new THREE.Vector3(0, 3.6, 6.8),
        radius,
      };
    }

    if (preset === "top") {
      return {
        target,
        position: target.clone().add(new THREE.Vector3(0, distance * 0.96, 0.08)),
        radius,
      };
    }

    if (preset === "oblique") {
      const dir = new THREE.Vector3(0.42, 0.34, 1.0).normalize();
      return {
        target,
        position: target.clone().addScaledVector(dir, distance * 0.88),
        radius,
      };
    }

    // Default "orbit" or "iso"
    const dir =
      preset === "iso"
        ? new THREE.Vector3(-0.34, 0.72, 1.25).normalize()
        : new THREE.Vector3(0, 0.82, 1.3).normalize();
    return {
      target,
      position: target.clone().addScaledVector(dir, distance),
      radius,
    };
  }

  applyPose(pose, smooth = true) {
    this.camera.near = Math.max(0.1, pose.radius / 500);
    this.camera.far = Math.max(2200, pose.radius * 12);
    this.camera.updateProjectionMatrix();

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
      duration: 460,
      fromPos: this.camera.position.clone(),
      toPos: pose.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: pose.target.clone(),
    };
  }

  setGroup(id, smooth = true) {
    this.activeId = id;
    if (id === "all") {
      this.points.geometry.setDrawRange(0, Infinity);
      this.paths.forEach((line) => {
        line.visible = this.pathsVisible;
      });
    } else {
      const group = this.groups.find((item) => item.id === id);
      if (!group) return;
      this.points.geometry.setDrawRange(group.pointOffset, group.pointCount);
      this.paths.forEach((line, key) => {
        line.visible = this.pathsVisible && key === id;
      });
    }
    this.applyPose(this.computeCameraPose(this.getActiveBounds(), this.cameraPreset), smooth);
  }

  setCameraPreset(preset, smooth = true) {
    this.cameraPreset = preset;
    this.applyPose(this.computeCameraPose(this.getActiveBounds(), preset), smooth);
  }

  setColorMode(mode) {
    if (this.colorMode === mode) return;
    this.colorMode = mode;
    let colors = this.colorCache.get(mode);
    if (!colors) {
      colors = computeColors(
        this.pointRaw,
        mode,
        this.palette,
        mode === "elevation" ? this.options.elevationColors : null,
      );
      this.colorCache.set(mode, colors);
    }
    const attr = this.points.geometry.getAttribute("color");
    attr.array.set(colors);
    attr.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  setPathsVisible(visible) {
    this.pathsVisible = visible;
    this.paths.forEach((line, key) => {
      line.visible = visible && (this.activeId === "all" || key === this.activeId);
    });
    this.renderer.render(this.scene, this.camera);
  }

  adjustPointSize(multiplier) {
    this.pointSizeScale = THREE.MathUtils.clamp(this.pointSizeScale * multiplier, 0.5, 2.6);
    this.points.material.size = this.basePointSize * this.pointSizeScale;
    this.renderer.render(this.scene, this.camera);
  }

  setAutoRotate(value) {
    this.controls.autoRotate = value;
  }

  animate(now = performance.now()) {
    requestAnimationFrame(this.animate);
    if (!this.inView && !this.transition) return;

    if (this.transition) {
      const rawT = Math.min(1, (now - this.transition.startTime) / this.transition.duration);
      const ease = 1 - Math.pow(1 - rawT, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (rawT >= 1) this.transition = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

/* ── Chrome & Config Rendering ─────────────────────────── */

function renderSiteChrome() {
  const { project, links, stats, releaseRoadmap, bibtex } = SITE_CONFIG;

  document.querySelector("#hero-badge").textContent = project.badge;
  document.querySelector("#hero-title").textContent = project.title;
  document.querySelector("#hero-subtitle").textContent = project.subtitle;

  // Header actions
  const headerActions = document.querySelector("#header-actions");
  headerActions.innerHTML = `
    <a class="nav-btn" href="${links.github.url}" target="_blank" rel="noopener noreferrer">
      <i data-lucide="github"></i>
      <span>GitHub</span>
    </a>
    <a class="nav-btn primary" href="#day-map">
      <span>3D Demo</span>
    </a>
  `;

  // Hero authors & affiliation
  const authorsWrap = document.querySelector("#hero-authors");
  const authorHtml = project.authors
    .map((author) =>
      author.url
        ? `<a href="${author.url}" target="_blank" rel="noopener noreferrer">${author.name}<sup>${author.affiliation || ""}</sup></a>`
        : `<span>${author.name}<sup>${author.affiliation || ""}</sup></span>`,
    )
    .join(", ");
  const affilHtml = project.affiliations.map((aff) => `<span>${aff.label}</span>`).join(" · ");
  authorsWrap.innerHTML = `<div>${authorHtml}</div><div class="hero-affiliation">${affilHtml}</div>`;

  // Hero action pills
  const heroActions = document.querySelector("#hero-actions");
  const pillParts = [
    `<a class="action-pill primary" href="#day-map"><i data-lucide="scan-line"></i><span>Explore 3D Atlas</span></a>`,
    `<a class="action-pill" href="${links.github.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i><span>GitHub</span><i data-lucide="arrow-up-right"></i></a>`,
    `<a class="action-pill" href="#citation"><i data-lucide="file-code-2"></i><span>BibTeX</span></a>`,
  ];

  [links.paper, links.code, links.dataset].forEach((item) => {
    if (item.url) {
      pillParts.push(
        `<a class="action-pill" href="${item.url}" target="_blank" rel="noopener noreferrer"><i data-lucide="${item.icon}"></i><span>${item.label}</span><i data-lucide="arrow-up-right"></i></a>`,
      );
    } else {
      pillParts.push(
        `<span class="action-pill muted" aria-disabled="true"><i data-lucide="${item.icon}"></i><span>${item.label}</span><span class="pill-badge">${item.note || "Soon"}</span></span>`,
      );
    }
  });
  heroActions.innerHTML = pillParts.join("");

  // Metrics strip with animated count-up
  const metricsEl = document.querySelector("#metrics");
  metricsEl.innerHTML = stats
    .map(
      (item, idx) => `
      <div class="metric-cell">
        <strong data-target="${item.value}" data-decimals="${item.decimals}" id="metric-val-${idx}">
          ${formatMetric(item.value, item.decimals)}
        </strong>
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
        const duration = 760;
        const tick = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          stats.forEach((item, idx) => {
            const el = document.querySelector(`#metric-val-${idx}`);
            if (el) el.textContent = formatMetric(item.value * eased, item.decimals);
          });
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    obs.observe(metricsEl);
  }

  // Release roadmap cards
  const roadmapEl = document.querySelector("#roadmap-grid");
  roadmapEl.innerHTML = releaseRoadmap
    .map(
      (item) => `
      <article class="roadmap-card ${item.status === "live" ? "live" : ""}">
        <span class="roadmap-badge">${item.badge}</span>
        <h3>${item.title}</h3>
        <p>${item.description}</p>
        ${
          item.actionUrl
            ? `<a class="roadmap-link" href="${item.actionUrl}" target="_blank" rel="noopener noreferrer">${item.actionLabel}<i data-lucide="arrow-up-right"></i></a>`
            : ""
        }
      </article>`,
    )
    .join("");

  // BibTeX block
  const bibEl = document.querySelector("#bibtex-code");
  bibEl.textContent = bibtex;
  const bibCopyBtn = document.querySelector("#bibtex-copy");
  bibCopyBtn.addEventListener("click", () => copyText(bibtex, bibCopyBtn, "Copy BibTeX"));

  // Footer links
  document.querySelector("#footer-links").innerHTML = `
    <a href="${project.repoUrl}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i>Repository</a>
    <a href="${project.repoUrl}/issues" target="_blank" rel="noopener noreferrer">Issues</a>
    <a href="#calibration">Calibration</a>
    <a href="#top">Back to top ↑</a>
  `;

  refreshIcons();
}

function formatMetric(value, decimals) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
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

  // Scrollspy active section highlight
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        navLinks.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === id));
      });
    },
    { rootMargin: "-30% 0px -55% 0px", threshold: 0 },
  );
  sections.forEach((section) => spy.observe(section));
}

function populateHero(metadata) {
  const primary = metadata.hero;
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

function makeButton(label, value, active, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.value = value;
  button.classList.toggle("active", active);
  button.addEventListener("click", onClick);
  return button;
}

/* ── Full-Day 3D Point Cloud Atlas ─────────────────────── */

async function setupDayMap(metadata) {
  const statusEl = document.querySelector("#day-map-status");
  const sectionEl = document.querySelector("#day-map");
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
      autoRotate: !REDUCED_MOTION,
      gridSize: 1260,
      gridDivisions: 28,
      gridY: -11,
      pointSize: 0.78,
      fitPadding: 0.88,
      initialColorMode: "session",
      initialPreset: "orbit",
    },
  );
  statusEl.classList.add("done");

  const tabs = document.querySelector("#day-map-tabs");
  const legend = document.querySelector("#map-legend");
  const readout = document.querySelector("#map-readout");
  const presetWrap = document.querySelector("#day-camera-presets");

  const setSelection = (id) => {
    viewer.setGroup(id, true);
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.value === id));
    legend.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.value === id));
    if (id === "all") {
      const mins = (metadata.day.durationS / 60).toFixed(1);
      readout.textContent = `${metadata.day.rawPointCount.toLocaleString()} pts · ${metadata.day.episodes} episodes · ${metadata.day.pathDistanceM.toFixed(1)} m · ${mins} min`;
    } else {
      const session = metadata.day.sessions.find((item) => item.id === id);
      const mins = (session.durationS / 60).toFixed(1);
      readout.textContent = `${session.rawPointCount.toLocaleString()} pts · ${session.episodes} episodes · ${session.pathDistanceM.toFixed(1)} m · ${mins} min`;
    }
  };

  tabs.replaceChildren(makeButton("All", "all", true, () => setSelection("all")));
  metadata.day.sessions.forEach((session) =>
    tabs.append(makeButton(session.label, session.id, false, () => setSelection(session.id))),
  );

  legend.replaceChildren();
  metadata.day.sessions.forEach((session, index) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "legend-chip";
    chip.dataset.value = session.id;
    chip.innerHTML = `<i style="background:${SESSION_COLORS[index]}"></i>${session.label} · ${session.episodes} ep`;
    chip.addEventListener("click", () => {
      setSelection(viewer.activeId === session.id ? "all" : session.id);
    });
    legend.append(chip);
  });
  setSelection("all");

  // Camera presets
  presetWrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      presetWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      viewer.setCameraPreset(preset, true);
    });
  });

  // Color mode toggle (Session vs Height)
  const colorBtn = document.querySelector("#day-color-mode");
  colorBtn.addEventListener("click", () => {
    const nextMode = viewer.colorMode === "session" ? "elevation" : "session";
    viewer.setColorMode(nextMode);
    colorBtn.classList.toggle("active-tool", nextMode === "elevation");
    colorBtn.title = nextMode === "elevation" ? "Coloring: Elevation (click for Session)" : "Coloring: Session (click for Elevation)";
  });

  // Paths toggle
  const pathsBtn = document.querySelector("#day-toggle-paths");
  pathsBtn.addEventListener("click", () => {
    const next = !viewer.pathsVisible;
    viewer.setPathsVisible(next);
    pathsBtn.classList.toggle("active-tool", next);
    pathsBtn.setAttribute("aria-pressed", String(next));
  });

  // Point size
  document.querySelector("#day-size-down").addEventListener("click", () => viewer.adjustPointSize(0.8));
  document.querySelector("#day-size-up").addEventListener("click", () => viewer.adjustPointSize(1.25));

  // Auto-rotate
  const motion = document.querySelector("#map-motion");
  let rotating = viewer.controls.autoRotate;
  const renderMotionIcon = () => {
    motion.innerHTML = rotating ? '<i data-lucide="pause"></i>' : '<i data-lucide="play"></i>';
    motion.title = rotating ? "Pause rotation" : "Resume rotation";
    motion.setAttribute("aria-label", motion.title);
    refreshIcons();
  };
  motion.addEventListener("click", () => {
    rotating = !rotating;
    viewer.setAutoRotate(rotating);
    renderMotionIcon();
  });
  renderMotionIcon();

  document.querySelector("#map-reset").addEventListener("click", () => viewer.setGroup(viewer.activeId, true));

  // Fullscreen toggle
  const fsBtn = document.querySelector("#day-fullscreen");
  const syncFsIcon = () => {
    const isFs = document.fullscreenElement === sectionEl || sectionEl.classList.contains("is-fullscreen");
    fsBtn.innerHTML = isFs ? '<i data-lucide="minimize-2"></i>' : '<i data-lucide="maximize-2"></i>';
    fsBtn.title = isFs ? "Exit fullscreen" : "Enter fullscreen";
    refreshIcons();
    window.setTimeout(() => viewer.resize(), 60);
  };
  fsBtn.addEventListener("click", async () => {
    if (document.fullscreenElement === sectionEl) {
      await document.exitFullscreen().catch(() => {});
    } else if (sectionEl.requestFullscreen) {
      try {
        await sectionEl.requestFullscreen();
      } catch {
        sectionEl.classList.toggle("is-fullscreen");
        syncFsIcon();
      }
    } else {
      sectionEl.classList.toggle("is-fullscreen");
      syncFsIcon();
    }
  });
  document.addEventListener("fullscreenchange", syncFsIcon);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sectionEl.classList.contains("is-fullscreen")) {
      sectionEl.classList.remove("is-fullscreen");
      syncFsIcon();
    }
  });

  return viewer;
}

/* ── Synchronized Episode Explorer ─────────────────────── */

async function setupEpisodes(metadata) {
  const statusEl = document.querySelector("#episode-map-status");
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
      pathColor: "#ee593f",
      elevationColors: ["#35bfd1", "#f2b94b"],
      initialColorMode: "elevation",
      initialPreset: "iso",
      showRobotAnchor: true,
      pointSize: 0.16,
      gridSize: 64,
      gridDivisions: 16,
      gridY: -0.65,
      fitPadding: 0.96,
      minDistance: 2.5,
      maxDistance: 120,
    },
  );
  viewer.controls.autoRotate = false;
  statusEl.classList.add("done");

  const tabs = document.querySelector("#episode-tabs");
  const image = document.querySelector("#episode-image");
  const canvas = document.querySelector("#episode-waypoints");
  const chipsWrap = document.querySelector("#episode-waypoint-chips");
  const toggleBtn = document.querySelector("#episode-toggle-waypoints");
  const presetWrap = document.querySelector("#episode-camera-presets");

  let activeIndex = Math.max(
    0,
    metadata.episodes.findIndex((ep) => ep.id === metadata.primaryEpisode),
  );
  let activeEpisode = metadata.episodes[activeIndex];
  let showWaypoints = true;
  let hoveredWaypoint = -1;

  const redraw = () => {
    canvas.classList.toggle("hidden", !showWaypoints);
    if (showWaypoints) drawWaypoints(canvas, image, activeEpisode.waypoints, "contain", hoveredWaypoint);
  };
  image.addEventListener("load", redraw);
  new ResizeObserver(redraw).observe(canvas);

  const renderWaypointChips = (episode) => {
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

  const selectEpisodeByIndex = (idx) => {
    activeIndex = (idx + metadata.episodes.length) % metadata.episodes.length;
    const episode = metadata.episodes[activeIndex];
    activeEpisode = episode;
    hoveredWaypoint = -1;
    viewer.setGroup(episode.id, true);
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.value === episode.id));
    image.src = assetUrl(episode.image);
    document.querySelector("#episode-frame-badge").textContent = `Current RGB · 640 × 480 · Anchor #${episode.anchorFrame}`;
    document.querySelector("#episode-label").textContent =
      `${episode.sessionLabel} · Episode ${String(episode.episode).padStart(2, "0")} · anchor base_link`;
    document.querySelector("#episode-instruction").textContent = episode.instruction;
    document.querySelector("#episode-distance").textContent = `${episode.distanceM.toFixed(1)} m`;
    document.querySelector("#episode-duration").textContent = `${episode.durationS.toFixed(1)} s`;
    document.querySelector("#episode-points").textContent = `${episode.densePointCount.toLocaleString()}`;
    document.querySelector("#episode-path-count").textContent = `${episode.pathCount} poses`;
    document.querySelector("#episode-cloud-badge").textContent =
      `${episode.pointCount.toLocaleString()} shown / ${episode.densePointCount.toLocaleString()} dense 5 cm voxels`;
    renderWaypointChips(episode);
  };

  tabs.replaceChildren();
  metadata.episodes.forEach((episode, idx) => {
    const label = `${episode.sessionLabel.slice(0, 5)} · E${String(episode.episode).padStart(2, "0")}`;
    tabs.append(makeButton(label, episode.id, idx === activeIndex, () => selectEpisodeByIndex(idx)));
  });

  document.querySelector("#episode-prev").addEventListener("click", () => selectEpisodeByIndex(activeIndex - 1));
  document.querySelector("#episode-next").addEventListener("click", () => selectEpisodeByIndex(activeIndex + 1));
  document.querySelector("#episodes").addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") selectEpisodeByIndex(activeIndex - 1);
    if (event.key === "ArrowRight") selectEpisodeByIndex(activeIndex + 1);
  });

  // Camera presets
  presetWrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.preset;
      presetWrap.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      viewer.setCameraPreset(preset, true);
    });
  });

  // Height / Range color toggle
  const colorBtn = document.querySelector("#episode-color-mode");
  colorBtn.addEventListener("click", () => {
    const nextMode = viewer.colorMode === "elevation" ? "range" : "elevation";
    viewer.setColorMode(nextMode);
    colorBtn.classList.toggle("active-tool", nextMode === "range");
    colorBtn.title = nextMode === "range" ? "Coloring: Range from robot (click for Elevation)" : "Coloring: Elevation (click for Range)";
  });

  document.querySelector("#episode-size-down").addEventListener("click", () => viewer.adjustPointSize(0.8));
  document.querySelector("#episode-size-up").addEventListener("click", () => viewer.adjustPointSize(1.25));
  document.querySelector("#episode-reset").addEventListener("click", () => viewer.setGroup(activeEpisode.id, true));

  toggleBtn.addEventListener("click", () => {
    showWaypoints = !showWaypoints;
    toggleBtn.setAttribute("aria-pressed", String(showWaypoints));
    toggleBtn.innerHTML = showWaypoints
      ? '<i data-lucide="eye"></i><span>Waypoints</span>'
      : '<i data-lucide="eye-off"></i><span>Hidden</span>';
    refreshIcons();
    redraw();
  });

  selectEpisodeByIndex(activeIndex);
  return viewer;
}

/* ── Sample Unit & Interactive Inspector ───────────────── */

function setupSample(metadata) {
  const strip = document.querySelector("#frame-strip");
  const playBtn = document.querySelector("#sample-play");
  const activeLabel = document.querySelector("#sample-active-label");
  const primaryEpisode =
    metadata.episodes.find((ep) => ep.id === metadata.primaryEpisode) || metadata.episodes[0];
  const frameCount = metadata.primaryFrames.length;
  let activeFrame = frameCount - 1;
  let timer = null;

  strip.replaceChildren();
  const cards = metadata.primaryFrames.map((path, index) => {
    const isCurrent = index === frameCount - 1;
    const stepTag = isCurrent ? "t0 · current" : `t-${frameCount - 1 - index}`;
    const figure = document.createElement("figure");
    figure.className = "frame-card";
    figure.tabIndex = 0;

    const thumb = document.createElement("div");
    thumb.className = "frame-thumb";
    const image = document.createElement("img");
    image.src = assetUrl(path);
    image.alt = `Chronological robot observation ${stepTag}`;
    thumb.append(image);

    if (isCurrent) {
      const overlay = document.createElement("canvas");
      overlay.setAttribute("aria-hidden", "true");
      thumb.append(overlay);
      const drawOverlay = () => drawWaypoints(overlay, image, primaryEpisode.waypoints, "cover");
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
    figure.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        stopPlayback();
        setActiveFrame(index);
      }
    });
    strip.append(figure);
    return { figure, stepTag };
  });

  const setActiveFrame = (idx) => {
    activeFrame = idx;
    cards.forEach(({ figure }, i) => figure.classList.toggle("active", i === idx));
    activeLabel.textContent = `Inspecting ${cards[idx].stepTag}`;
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
    timer = window.setInterval(() => {
      setActiveFrame((activeFrame + 1) % frameCount);
    }, 900);
  });

  setActiveFrame(frameCount - 1);

  // Sample JSON / Asset Tree inspector
  const sampleRecord = {
    session: primaryEpisode.sessionLabel,
    episode: primaryEpisode.episode,
    anchor_frame: primaryEpisode.anchorFrame,
    rgb_history: metadata.primaryFrames,
    instruction: primaryEpisode.instruction,
    waypoints_uv: primaryEpisode.waypoints,
    base_link: metadata.coordinateFrame.axes,
    metrics: {
      distance_m: primaryEpisode.distanceM,
      duration_s: primaryEpisode.durationS,
      dense_voxels_5cm: primaryEpisode.densePointCount,
      local_poses: primaryEpisode.pathCount,
    },
  };
  const snippets = {
    json: JSON.stringify(sampleRecord, null, 2),
    tree: SITE_CONFIG.assetTree,
  };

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

/* ── Calibration Specs & Quick Start ───────────────────── */

function setupCalibration(metadata) {
  const cf = metadata.coordinateFrame;
  const specsEl = document.querySelector("#calib-specs");
  const xyzFormatted = cf.sourceToChildXyzM.map((v) => v.toFixed(6)).join(", ");
  const rpyFormatted = cf.sourceToChildRpyDeg.map((v) => `${v.toFixed(1)}°`).join(", ");

  const rows = [
    ["Source sensor", cf.source],
    ["Output frame", `${cf.output} (${cf.axes})`],
    ["source_to_child_xyz", `[${xyzFormatted}] m`],
    ["source_to_child_rpy", `[${rpyFormatted}]`],
    ["Trajectory quaternions", `${cf.trajectoryQuaternionOrder} · rotate_world=${cf.rotateOutputWorldWithChildAxes}`],
    ["Episode dense cloud", cf.episodeCloud],
  ];

  specsEl.innerHTML = rows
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
  const response = await fetch(assetUrl("data/demo.json"));
  if (!response.ok) throw new Error(`Unable to load demo metadata: ${response.status}`);
  const metadata = await response.json();
  populateHero(metadata);
  setupSample(metadata);
  setupCalibration(metadata);
  await Promise.all([setupDayMap(metadata), setupEpisodes(metadata)]);
  document.documentElement.dataset.ready = "true";
}

main().catch((error) => {
  console.error(error);
  document.documentElement.dataset.ready = "error";
  document.querySelectorAll(".viewer-status").forEach((el) => {
    el.textContent = "Unable to load 3D preview assets.";
  });
});
