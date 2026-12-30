import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Github,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sparkles,
  X,
  createIcons,
} from "lucide";
import { SITE_CONFIG } from "./site-config.js";
import "./style.css";
import "./showcase.css";

const BASE_URL = import.meta.env.BASE_URL;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const assetUrl = (p) => `${BASE_URL}${p}`;

const ICONS = {
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Github,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sparkles,
  X,
};
const refreshIcons = () => createIcons({ icons: ICONS });

const SURFACE_COLORS = [
  new THREE.Color("#2f8cff"),
  new THREE.Color("#2cc373"),
  new THREE.Color("#ea5238"),
  new THREE.Color("#56666d"),
];

const SEASON_COLORS = {
  winter: "#64b5ff",
  spring: "#38c6d9",
  late_spring: "#2cc373",
  summer: "#ebb844",
};

const SC_I18N = {
  en: {
    htmlLang: "en",
    pageTitle: "TerraVLN V0.1 | Deep Visual & Semantic Showcase",
    nav: {
      yolo3d: "YOLO 3D Cloud",
      perception: "2D Perception",
      videos: "Video Library",
      gallery: "24-Sample Gallery",
      ledger: "28 Sessions",
      backHome: "Main Page",
      github: "GitHub",
    },
    intro: {
      eyebrow: "TerraVLN V0.1 · Deep Visual & Semantic Explorer",
      title: "YOLO 3D semantics, perception pairs, videos & full corpus gallery.",
      lead: "An extended interactive gallery of TerraVLN: isolate all 10 YOLO-World + SAM 3D static object classes across the 28-session campus, inspect matched 2D YOLO+LiDAR and SegFormer perception frames, stream 10 semantic and multi-season videos, and review all 28 pose-graph-aligned sessions.",
      stats: [
        ["205,907", "Fused 3D YOLO voxels"],
        ["10 classes", "YOLO-World + SAM objects"],
        ["10 videos", "3D semantics & driving"],
        ["24 GT frames", "Multi-season waypoints"],
      ],
    },
    yolo: {
      loading: "Loading 80,000 YOLO-World + SAM 3D semantic object points…",
      eyebrow: "YOLO-World + SAM · 10 Static 3D Object Classes",
      title: "Interactive 3D semantic object landmark cloud.",
      bgGrey: "Grey LiDAR",
      bgSem: "Surface Sem",
      bgNone: "YOLO Only",
      cam3d: "3D",
      camTop: "Top",
      camClose: "Close",
      panelTitle: "10 YOLO-World Classes",
      all: "All",
      clear: "Clear",
      solo: "Solo",
      voxelsUnit: "voxels",
      instUnit: "inst",
      readout: (activeCls, shownPts, totalVoxels) =>
        `${activeCls}/10 classes active · ${shownPts.toLocaleString()} rendered / ${totalVoxels.toLocaleString()} fused 3D object voxels`,
    },
    perception: {
      eyebrow: "2D-to-3D Perception Pipeline",
      title: "YOLO-World + LiDAR projection vs. SegFormer surfaces.",
      desc: "Exact same-frame RGB comparisons across Winter, Spring, Late Spring, and Summer. Left shows YOLO-World bounding boxes, SAM segmentation masks, and calibrated 3D LiDAR point projections (white dots); right shows 4-class SegFormer navigation surface segmentation.",
      all: "All (12)",
      winter: "Winter",
      spring: "Spring",
      lateSpring: "Late Spring",
      summer: "Summer",
      both: "Side-by-Side",
      yoloOnly: "YOLO + LiDAR",
      segOnly: "SegFormer",
      tagYolo: "YOLO-World + SAM + LiDAR",
      tagSeg: "SegFormer 4-Class Surface",
    },
    videos: {
      eyebrow: "Extended Video Library · 10 Reels",
      title: "3D semantic point-cloud tours & multi-season driving.",
      catAll: "All (10)",
      catSem: "3D Semantics (4)",
      catDrive: "Multi-Season RGB (6)",
      badgeSem: "3D Semantic Cloud",
      badgeDrive: "Continuous RGB",
    },
    gallery: {
      eyebrow: "Extended Multi-Season Ground Truth · 24 Samples",
      title: "Language instructions & 5-waypoint targets across seasons.",
      allMan: "All (24)",
      left: "Left",
      straight: "Straight",
      right: "Right",
      allSea: "All Months",
      apr: "Apr",
      may: "May",
      aug: "Aug",
      wpOn: "Waypoints",
      wpOff: "Hidden",
      maneuvers: { left: "left", straight: "straight", right: "right" },
    },
    ledger: {
      eyebrow: "6-DoF Pose-Graph Quality & Full Session Breakdown",
      title: "Before vs. after elevation refinement across all 28 sessions.",
      lead: "Two-stage 6-DoF submap pose-graph optimization resolves per-session IMU gravity tilt and open-loop vertical drift across 662 submaps and 1,597 verified ICP loop closures while preserving real campus slopes and the 4.2 m pedestrian footbridge.",
      expand: "Expand diagnostic chart",
      tableTitle: "All 28 Fused Multi-Season Sessions",
      all: "All 28",
      winter: "Nov–Jan",
      spring: "Apr",
      lateSpring: "May",
      summer: "Aug",
      kpis: [
        ["3.1 cm", "Median Cross-Session |dz|", "Down from 85.1 cm (27.5× improvement)"],
        ["14.0 cm", "95th Percentile |dz|", "Down from 8.81 m (62.9× improvement)"],
        ["1,597", "Verified 6-DoF ICP Loops", "Median point-to-plane RMSE 0.195 m"],
        ["2.37×", "De-Ghosting Compression", "20.58M → 8.67M clean 0.20 m voxels"],
      ],
      headers: [
        "Session",
        "Season",
        "Distance",
        "Before Med / Max |dz|",
        "After Med / Max |dz|",
        "Z Range (m)",
        "YOLO 3D Inst.",
      ],
    },
    footer: {
      tagline: "Deep Visual & Semantic Showcase · Contributor: Gaojing Zhang",
      home: "Main Page",
      repo: "GitHub Repo",
      top: "Top ↑",
    },
  },
  zh: {
    htmlLang: "zh-CN",
    pageTitle: "TerraVLN V0.1 | 深度数据与语义点云展厅",
    nav: {
      yolo3d: "YOLO 3D 点云",
      perception: "2D 感知对照",
      videos: "视频库",
      gallery: "24 组多季节样本",
      ledger: "28 会话报告",
      backHome: "返回主页",
      github: "GitHub",
    },
    intro: {
      eyebrow: "TerraVLN V0.1 · 深度视觉与 3D 语义展厅",
      title: "YOLO 3D 语义点云、2D 感知对照、视频库与全量样本展厅。",
      lead: "本展厅全面呈现 TerraVLN 数据集细节：支持按类别交互式单独查看 10 类 YOLO-World + SAM 3D 静态物体地标点云，对照浏览跨四季同帧 2D YOLO+激光投影与 SegFormer 地表分割，观看 10 段 3D 语义点云与多季节实拍视频，并检索 24 组多季节航点标注与全部 28 条 6-DoF 闭环优化会话。",
      stats: [
        ["205,907", "融合 3D YOLO 物体体素"],
        ["10 类物体", "YOLO-World + SAM 地标"],
        ["10 段视频", "3D 语义巡检与多季节实拍"],
        ["24 组标注", "跨季节像素航点与指令"],
      ],
    },
    yolo: {
      loading: "正在加载 80,000 个 YOLO-World + SAM 3D 语义物体点…",
      eyebrow: "YOLO-World + SAM · 10 类静态 3D 物体语义点云",
      title: "交互式 10 类 3D 静态物体地标点云浏览器。",
      bgGrey: "灰模底图",
      bgSem: "地表语义底图",
      bgNone: "仅看 YOLO",
      cam3d: "3D 视角",
      camTop: "俯视",
      camClose: "近景",
      panelTitle: "10 类 YOLO-World 物体筛选",
      all: "全选",
      clear: "清空",
      solo: "独显",
      voxelsUnit: "体素",
      instUnit: "实例",
      readout: (activeCls, shownPts, totalVoxels) =>
        `已选 ${activeCls}/10 类 · 渲染 ${shownPts.toLocaleString()} / 融合 ${totalVoxels.toLocaleString()} 个 3D 物体体素`,
    },
    perception: {
      eyebrow: "2D 到 3D 语义感知管线实拍",
      title: "同帧对照：YOLO-World + 激光投影 vs. SegFormer 路面分割。",
      desc: "精选跨冬、春、晚春、夏四季的 12 组同帧 RGB 感知结果。左侧为 YOLO-World 检测框、SAM 掩码与标定投影的 3D 激光点（白色点云）；右侧为 SegFormer 4 类导航地表分割（可通行路面/草地/建筑/结构）。点击任意图片可放大细看。",
      all: "全部 (12)",
      winter: "冬季",
      spring: "春季",
      lateSpring: "晚春",
      summer: "夏季",
      both: "并排对照",
      yoloOnly: "仅 YOLO+激光",
      segOnly: "仅 SegFormer",
      tagYolo: "YOLO-World + SAM + 激光投影",
      tagSeg: "SegFormer 4 类地表分割",
    },
    videos: {
      eyebrow: "扩展视频库 · 10 段精选实拍与 3D 动画",
      title: "3D 语义点云巡检动画与多季节连续实拍。",
      catAll: "全部 (10)",
      catSem: "3D 语义点云 (4)",
      catDrive: "多季节实拍 (6)",
      badgeSem: "3D 语义点云展示",
      badgeDrive: "多季节连续实拍",
    },
    gallery: {
      eyebrow: "扩展多季节多动作标注图库 · 24 组样本",
      title: "跨季节自然语言指令与 5 点像素航点真值。",
      allMan: "全部 (24)",
      left: "左转",
      straight: "直行",
      right: "右转",
      allSea: "全部月份",
      apr: "4 月",
      may: "5 月",
      aug: "8 月",
      wpOn: "航点显示",
      wpOff: "已隐藏",
      maneuvers: { left: "左转", straight: "直行", right: "右转" },
    },
    ledger: {
      eyebrow: "6-DoF 位姿图闭环质量评估与 28 会话明细",
      title: "全部 28 条多季节会话的高程优化前后对照。",
      lead: "双阶段 6-DoF 子图位姿图优化在 662 个子图关键帧与 1,597 条验证 ICP 回环边上联合求解，将跨会话高程中位误差从 85.1 cm 降至 3.1 cm，同时完整保留真实校园坡度与 4.2 m 人行天桥/下穿立体通道。",
      expand: "放大查看对比图",
      tableTitle: "全部 28 条融合会话明细表",
      all: "全部 28 条",
      winter: "11–1 月",
      spring: "4 月",
      lateSpring: "5 月",
      summer: "8 月",
      kpis: [
        ["3.1 cm", "跨会话中位高程误差", "较优化前 85.1 cm 提升 27.5×"],
        ["14.0 cm", "95% 分位高程误差", "较优化前 8.81 m 提升 62.9×"],
        ["1,597", "验证 6-DoF ICP 回环边", "点到面 ICP 中位 RMSE 0.195 m"],
        ["2.37×", "多层重影体素精炼", "2,058 万 → 867 万纯净 0.2 m 体素"],
      ],
      headers: [
        "会话 ID",
        "季节",
        "行驶里程",
        "优化前 中位 / 最大 |dz|",
        "优化后 中位 / 最大 |dz|",
        "高程范围 (m)",
        "YOLO 3D 实例",
      ],
    },
    footer: {
      tagline: "深度视觉与 3D 语义展厅 · 贡献者：Gaojing Zhang",
      home: "返回主页",
      repo: "GitHub 仓库",
      top: "返回顶部 ↑",
    },
  },
};

function detectLang() {
  const q = new URLSearchParams(window.location.search).get("lang");
  if (q === "zh" || q === "en") return q;
  try {
    const saved = window.localStorage.getItem("terravln_lang");
    if (saved === "zh" || saved === "en") return saved;
  } catch {}
  return "en";
}

let currentLang = detectLang();
const langListeners = [];
const t = () => SC_I18N[currentLang];
const resolveKey = (obj, path) => path.split(".").reduce((a, k) => (a ? a[k] : undefined), obj);

function homeHref() {
  return currentLang === "zh" ? "./?lang=zh" : "./?lang=en";
}

function applyStatic() {
  const d = t();
  document.documentElement.lang = d.htmlLang;
  document.title = d.pageTitle;
  document.querySelectorAll("[data-s]").forEach((el) => {
    const val = resolveKey(d, el.dataset.s);
    if (typeof val === "string") el.textContent = val;
  });
  const bh = document.querySelector("#brand-home-link");
  const fh = document.querySelector("#footer-home-link");
  if (bh) bh.setAttribute("href", homeHref());
  if (fh) fh.setAttribute("href", homeHref());

  const headerActions = document.querySelector("#showcase-header-actions");
  headerActions.innerHTML = `
    <div class="lang-switch" role="group" aria-label="Language switch">
      <button type="button" data-lang="en" class="${currentLang === "en" ? "active" : ""}">EN</button>
      <button type="button" data-lang="zh" class="${currentLang === "zh" ? "active" : ""}">中文</button>
    </div>
    <a class="nav-btn" href="${SITE_CONFIG.links.github.url}" target="_blank" rel="noopener noreferrer">
      <i data-lucide="github"></i><span>${d.nav.github}</span>
    </a>
    <a class="nav-btn primary" href="${homeHref()}">
      <i data-lucide="arrow-left"></i><span>${d.nav.backHome}</span>
    </a>
  `;
  headerActions.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.lang !== currentLang) setLang(btn.dataset.lang);
    });
  });

  document.querySelector("#sc-quick-stats").innerHTML = d.intro.stats
    .map(([v, l]) => `<div class="sc-stat-box"><strong>${v}</strong><span>${l}</span></div>`)
    .join("");

  document.querySelector("#sc-footer-links").innerHTML = `
    <a href="${homeHref()}"><i data-lucide="arrow-left"></i>${d.footer.home}</a>
    <a href="${SITE_CONFIG.project.repoUrl}" target="_blank" rel="noopener noreferrer"><i data-lucide="github"></i>${d.footer.repo}</a>
    <a href="#yolo-3d">${d.footer.top}</a>
  `;
  refreshIcons();
}

function setLang(lang) {
  currentLang = lang === "zh" ? "zh" : "en";
  try {
    window.localStorage.setItem("terravln_lang", currentLang);
  } catch {}
  const url = new URL(window.location.href);
  url.searchParams.set("lang", currentLang);
  window.history.replaceState({}, "", url.toString());
  applyStatic();
  langListeners.forEach((fn) => fn());
  refreshIcons();
}

async function loadFloat32(path) {
  const res = await fetch(assetUrl(path));
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
  return new Float32Array(await res.arrayBuffer());
}

function rawToScene(raw, index) {
  return [-raw[index + 1], raw[index + 2], -raw[index]];
}

function drawWaypoints(canvas, image, points, mode = "cover") {
  if (!image.complete || !image.naturalWidth) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  if (!points?.length) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  const sx = rect.width / image.naturalWidth;
  const sy = rect.height / image.naturalHeight;
  const scale = mode === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
  const ox = (rect.width - image.naturalWidth * scale) / 2;
  const oy = (rect.height - image.naturalHeight * scale) / 2;
  const mapped = points.map(([x, y]) => [ox + x * scale, oy + y * scale]);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(9,13,14,0.6)";
  ctx.lineWidth = Math.max(4, 6.5 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  ctx.strokeStyle = "#ea5238";
  ctx.lineWidth = Math.max(2.2, 3.8 * scale);
  ctx.beginPath();
  mapped.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  mapped.forEach(([x, y], i) => {
    const isLast = i === mapped.length - 1;
    const r = Math.max(5, 7.8 * scale);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = isLast ? "#38c6d9" : "#ea5238";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.max(8, 9.2 * scale)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), x, y + 0.5);
  });
  ctx.restore();
}

/* ── Shared Lightbox ───────────────────────────────────── */

const lbEl = document.querySelector("#sc-lightbox");
const lbImg = document.querySelector("#sc-lb-img");
const lbCanvas = document.querySelector("#sc-lb-canvas");
const lbCap = document.querySelector("#sc-lb-caption");
let lbWaypoints = null;

function redrawLb() {
  if (!lbWaypoints) {
    const ctx = lbCanvas.getContext("2d");
    ctx.clearRect(0, 0, lbCanvas.width, lbCanvas.height);
    return;
  }
  drawWaypoints(lbCanvas, lbImg, lbWaypoints, "contain");
}

function openLightbox(src, caption, waypoints = null) {
  lbWaypoints = waypoints;
  lbImg.src = src;
  lbCap.textContent = caption;
  lbEl.hidden = false;
  if (lbImg.complete) requestAnimationFrame(redrawLb);
}

lbImg.addEventListener("load", redrawLb);
new ResizeObserver(() => {
  if (!lbEl.hidden) redrawLb();
}).observe(lbCanvas);

function closeLightbox() {
  lbEl.hidden = true;
  lbWaypoints = null;
}
document.querySelector("#sc-lightbox-close").addEventListener("click", closeLightbox);
lbEl.addEventListener("click", (e) => {
  if (e.target === lbEl) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !lbEl.hidden) closeLightbox();
});

/* ── 1. Interactive 10-Class YOLO-World + SAM 3D Viewer ── */

class Yolo3DViewer {
  constructor(canvas, bgRaw, yoloRaw, pathRaw, atlasMeta, yoloMeta) {
    this.canvas = canvas;
    this.bgRaw = bgRaw;
    this.atlasMeta = atlasMeta;
    this.yoloMeta = yoloMeta;
    this.bgMode = "grey";
    this.pathsVisible = true;
    this.baseSize = 2.45;
    this.sizeScale = 1.0;
    this.preset = "orbit";
    this.inView = true;
    this.transition = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#070b0c");
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 5000);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.autoRotate = !REDUCED_MOTION;
    this.controls.autoRotateSpeed = 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 24;
    this.controls.maxDistance = 1700;
    this.controls.addEventListener("start", () => {
      this.transition = null;
    });

    // Background campus geometry (grey or semantics)
    const bgCount = bgRaw.length / 4;
    const bgPos = new Float32Array(bgCount * 3);
    this.bgColorsGrey = new Float32Array(bgCount * 3);
    this.bgColorsSem = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i += 1) {
      const s = i * 4;
      const d = i * 3;
      const [x, y, z] = rawToScene(bgRaw, s);
      bgPos[d] = x;
      bgPos[d + 1] = y;
      bgPos[d + 2] = z;

      const shade = THREE.MathUtils.clamp(0.24 + ((bgRaw[s + 2] + 5) / 22) * 0.22, 0.16, 0.46);
      this.bgColorsGrey[d] = shade * 0.92;
      this.bgColorsGrey[d + 1] = shade * 1.0;
      this.bgColorsGrey[d + 2] = shade * 1.05;

      const cid = Math.max(0, Math.min(3, Math.round(bgRaw[s + 3])));
      const c = SURFACE_COLORS[cid];
      this.bgColorsSem[d] = c.r * 0.48;
      this.bgColorsSem[d + 1] = c.g * 0.48;
      this.bgColorsSem[d + 2] = c.b * 0.48;
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.bgColorsGrey), 3));
    this.bgPoints = new THREE.Points(
      bgGeo,
      new THREE.PointsMaterial({ size: 1.15, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.58 }),
    );
    this.scene.add(this.bgPoints);

    // Split YOLO 3D object points into 10 independent THREE.Points layers for instant 0-ms toggling!
    const buckets = Array.from({ length: yoloMeta.classes.length }, () => []);
    const yCount = yoloRaw.length / 4;
    for (let i = 0; i < yCount; i += 1) {
      const s = i * 4;
      const cid = Math.max(0, Math.min(buckets.length - 1, Math.round(yoloRaw[s + 3])));
      const [x, y, z] = rawToScene(yoloRaw, s);
      buckets[cid].push(x, y + 0.18, z);
    }

    this.classLayers = yoloMeta.classes.map((cls, cid) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(buckets[cid]), 3));
      const mat = new THREE.PointsMaterial({
        color: new THREE.Color(cls.color),
        size: this.baseSize,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.96,
      });
      const pts = new THREE.Points(geo, mat);
      this.scene.add(pts);
      return pts;
    });

    // 28 Robot Trajectories
    this.pathGroup = new THREE.Group();
    atlasMeta.sessions.forEach((sess) => {
      const pos = new Float32Array(sess.pathCount * 3);
      for (let i = 0; i < sess.pathCount; i += 1) {
        const [x, y, z] = rawToScene(pathRaw, (sess.pathOffset + i) * 4);
        pos[i * 3] = x;
        pos[i * 3 + 1] = y + 0.65;
        pos[i * 3 + 2] = z;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const line = new THREE.Line(
        g,
        new THREE.LineBasicMaterial({ color: SEASON_COLORS[sess.season] || "#38c6d9", transparent: true, opacity: 0.42 }),
      );
      this.pathGroup.add(line);
    });
    this.scene.add(this.pathGroup);

    const grid = new THREE.GridHelper(1100, 22, "#1f2e32", "#121b1e");
    grid.position.y = -11;
    this.scene.add(grid);

    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver((es) => {
      this.inView = es.some((e) => e.isIntersecting);
    }).observe(canvas);

    this.resize();
    this.setPreset("orbit", false);
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  setBackdrop(mode) {
    this.bgMode = mode;
    if (mode === "none") {
      this.bgPoints.visible = false;
    } else {
      this.bgPoints.visible = true;
      const attr = this.bgPoints.geometry.getAttribute("color");
      attr.array.set(mode === "semantics" ? this.bgColorsSem : this.bgColorsGrey);
      attr.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  setClassVisible(cid, visible) {
    if (this.classLayers[cid]) this.classLayers[cid].visible = visible;
    this.renderer.render(this.scene, this.camera);
  }

  setPathsVisible(visible) {
    this.pathsVisible = visible;
    this.pathGroup.visible = visible;
    this.renderer.render(this.scene, this.camera);
  }

  adjustSize(mult) {
    this.sizeScale = THREE.MathUtils.clamp(this.sizeScale * mult, 0.5, 2.8);
    this.classLayers.forEach((l) => {
      l.material.size = this.baseSize * this.sizeScale;
    });
    this.renderer.render(this.scene, this.camera);
  }

  setPreset(preset, smooth = true) {
    this.preset = preset;
    const [bx, by, bz] = this.atlasMeta.bounds.center;
    const target = new THREE.Vector3(-by + 40, bz, -bx);
    const radius = Math.max(this.atlasMeta.bounds.radius, 220);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    const dist = (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.78;
    let pos;
    if (preset === "top") {
      pos = target.clone().add(new THREE.Vector3(0, dist * 0.98, 0.2));
    } else if (preset === "closeup") {
      const dir = new THREE.Vector3(0.42, 0.34, 0.84).normalize();
      pos = target.clone().addScaledVector(dir, dist * 0.42);
    } else {
      const dir = new THREE.Vector3(0.32, 0.66, 0.92).normalize();
      pos = target.clone().addScaledVector(dir, dist * 0.76);
    }
    if (!smooth || REDUCED_MOTION) {
      this.transition = null;
      this.controls.target.copy(target);
      this.camera.position.copy(pos);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.transition = {
      start: performance.now(),
      duration: 480,
      fromPos: this.camera.position.clone(),
      toPos: pos,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
    };
  }

  animate(now = performance.now()) {
    requestAnimationFrame(this.animate);
    if (!this.inView && !this.transition) return;
    if (this.transition) {
      const p = Math.min(1, (now - this.transition.start) / this.transition.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(this.transition.fromPos, this.transition.toPos, ease);
      this.controls.target.lerpVectors(this.transition.fromTarget, this.transition.toTarget, ease);
      if (p >= 1) this.transition = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

async function setupYolo3D(terravln, showcase) {
  const atlas = terravln.campusAtlas;
  const yolo = showcase.yoloCloud;
  const [bgRaw, yoloRaw, pathRaw] = await Promise.all([
    loadFloat32(atlas.pointsFile),
    loadFloat32(yolo.file),
    loadFloat32(atlas.pathsFile),
  ]);

  const viewer = new Yolo3DViewer(
    document.querySelector("#yolo-canvas"),
    bgRaw,
    yoloRaw,
    pathRaw,
    atlas,
    yolo,
  );
  document.querySelector("#yolo-status").classList.add("done");

  const activeSet = new Set(yolo.classes.map((c) => c.id));
  const listEl = document.querySelector("#yolo-class-list");
  const readoutEl = document.querySelector("#yolo-readout");

  const syncClassUI = () => {
    const yd = t().yolo;
    listEl.innerHTML = yolo.classes
      .map((c) => {
        const on = activeSet.has(c.id);
        const label = currentLang === "zh" ? `${c.nameZh} (${c.name})` : c.name;
        return `
        <div class="yolo-cls-row ${on ? "" : "off"}" data-cid="${c.id}">
          <button type="button" class="yolo-cls-toggle" data-toggle="${c.id}">
            <span class="yolo-swatch" style="background:${c.color}"></span>
            <span class="yolo-cls-text">
              <strong>${label}</strong>
              <small>${c.fusedVoxels.toLocaleString()} ${yd.voxelsUnit} · ${c.sessionInstances} ${yd.instUnit}</small>
            </span>
          </button>
          <button type="button" class="yolo-solo-btn" data-solo="${c.id}">${yd.solo}</button>
        </div>`;
      })
      .join("");

    listEl.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = Number(btn.dataset.toggle);
        if (activeSet.has(cid)) activeSet.delete(cid);
        else activeSet.add(cid);
        viewer.setClassVisible(cid, activeSet.has(cid));
        syncClassUI();
      });
    });

    listEl.querySelectorAll("[data-solo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = Number(btn.dataset.solo);
        activeSet.clear();
        activeSet.add(cid);
        yolo.classes.forEach((c) => viewer.setClassVisible(c.id, c.id === cid));
        syncClassUI();
      });
    });

    const shownPts = yolo.classes
      .filter((c) => activeSet.has(c.id))
      .reduce((sum, c) => sum + c.sampledPoints, 0);
    readoutEl.textContent = yd.readout(activeSet.size, shownPts, yolo.fusedVoxelCount);
  };

  syncClassUI();
  langListeners.push(syncClassUI);

  document.querySelector("#yolo-select-all").addEventListener("click", () => {
    yolo.classes.forEach((c) => {
      activeSet.add(c.id);
      viewer.setClassVisible(c.id, true);
    });
    syncClassUI();
  });
  document.querySelector("#yolo-clear-all").addEventListener("click", () => {
    activeSet.clear();
    yolo.classes.forEach((c) => viewer.setClassVisible(c.id, false));
    syncClassUI();
  });

  const bgTabs = document.querySelector("#yolo-backdrop-tabs");
  bgTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      bgTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      viewer.setBackdrop(btn.dataset.bg);
    });
  });

  const camTabs = document.querySelector("#yolo-camera-tabs");
  camTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      camTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      viewer.setPreset(btn.dataset.preset, true);
    });
  });

  const pathsBtn = document.querySelector("#yolo-toggle-paths");
  pathsBtn.addEventListener("click", () => {
    const next = !viewer.pathsVisible;
    viewer.setPathsVisible(next);
    pathsBtn.classList.toggle("active-tool", next);
    pathsBtn.setAttribute("aria-pressed", String(next));
  });

  document.querySelector("#yolo-size-down").addEventListener("click", () => viewer.adjustSize(0.8));
  document.querySelector("#yolo-size-up").addEventListener("click", () => viewer.adjustSize(1.25));

  const motionBtn = document.querySelector("#yolo-motion");
  let rot = viewer.controls.autoRotate;
  motionBtn.addEventListener("click", () => {
    rot = !rot;
    viewer.controls.autoRotate = rot;
    motionBtn.innerHTML = rot ? '<i data-lucide="pause"></i>' : '<i data-lucide="play"></i>';
    refreshIcons();
  });
  document.querySelector("#yolo-reset").addEventListener("click", () => viewer.setPreset(viewer.preset, true));

  const stage = document.querySelector("#yolo-3d");
  const fsBtn = document.querySelector("#yolo-fullscreen");
  const syncFs = () => {
    const isFs = document.fullscreenElement === stage || stage.classList.contains("is-fullscreen");
    fsBtn.innerHTML = isFs ? '<i data-lucide="minimize-2"></i>' : '<i data-lucide="maximize-2"></i>';
    refreshIcons();
    window.setTimeout(() => viewer.resize(), 60);
  };
  fsBtn.addEventListener("click", async () => {
    if (document.fullscreenElement === stage) {
      await document.exitFullscreen().catch(() => {});
    } else if (stage.requestFullscreen) {
      try {
        await stage.requestFullscreen();
      } catch {
        stage.classList.toggle("is-fullscreen");
        syncFs();
      }
    } else {
      stage.classList.toggle("is-fullscreen");
      syncFs();
    }
  });
  document.addEventListener("fullscreenchange", syncFs);
}

/* ── 2. 2D Perception Pairs (YOLO+LiDAR <-> SegFormer) ─── */

function setupPerceptionPairs(showcase) {
  const grid = document.querySelector("#perc-grid");
  let activeSeason = "all";
  let viewMode = "both";

  const render = () => {
    const pd = t().perception;
    grid.innerHTML = showcase.perceptionPairs
      .map((item) => {
        const hide = activeSeason !== "all" && item.season !== activeSeason;
        const seasonTxt = currentLang === "zh" ? item.seasonZh : item.seasonEn;
        const showYolo = viewMode !== "seg";
        const showSeg = viewMode !== "yolo";
        const tags = (item.detectedClasses || []).map((c) => `<span>${c}</span>`).join("");
        return `
        <article class="perc-card ${hide ? "hidden-filter" : ""}">
          <div class="perc-media-pair ${viewMode === "both" ? "" : "single"}">
            ${
              showYolo
                ? `<div class="perc-shot" data-zoom-src="${assetUrl(item.yoloImage)}" data-zoom-cap="${item.session} · ${item.frameName} — ${pd.tagYolo}">
                    <img src="${assetUrl(item.yoloImage)}" alt="YOLO+SAM+LiDAR ${item.session}" loading="lazy" />
                    <span class="perc-shot-tag yolo">${pd.tagYolo}</span>
                  </div>`
                : ""
            }
            ${
              showSeg
                ? `<div class="perc-shot" data-zoom-src="${assetUrl(item.segImage)}" data-zoom-cap="${item.session} · ${item.frameName} — ${pd.tagSeg}">
                    <img src="${assetUrl(item.segImage)}" alt="SegFormer ${item.session}" loading="lazy" />
                    <span class="perc-shot-tag seg">${pd.tagSeg}</span>
                  </div>`
                : ""
            }
          </div>
          <div class="perc-meta">
            <div class="perc-meta-left">${item.date}<span>${seasonTxt} · ${item.frameName}</span></div>
            <div class="perc-tags">${tags}</div>
          </div>
        </article>`;
      })
      .join("");

    grid.querySelectorAll(".perc-shot").forEach((el) => {
      el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomCap));
    });
  };

  const sTabs = document.querySelector("#perc-season-filters");
  sTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSeason = btn.dataset.season;
      sTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      render();
    });
  });

  const vTabs = document.querySelector("#perc-view-mode");
  vTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewMode = btn.dataset.view;
      vTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      render();
    });
  });

  render();
  langListeners.push(render);
}

/* ── 3. Extended Video Library (10 Videos) ─────────────── */

function setupVideoLibrary(showcase) {
  const videos = showcase.videos;
  const videoEl = document.querySelector("#sc-video");
  const badgeEl = document.querySelector("#sc-video-badge");
  const titleEl = document.querySelector("#sc-video-title");
  const subEl = document.querySelector("#sc-video-sub");
  const tagsEl = document.querySelector("#sc-video-tags");
  const gridEl = document.querySelector("#sc-video-grid");

  let active = videos[0];
  let activeCat = "all";

  const renderInfo = () => {
    const vd = t().videos;
    badgeEl.textContent = active.category === "semantic3d" ? vd.badgeSem : vd.badgeDrive;
    titleEl.textContent = currentLang === "zh" ? active.titleZh : active.titleEn;
    subEl.textContent = currentLang === "zh" ? active.subtitleZh : active.subtitleEn;
    const sea = currentLang === "zh" ? active.seasonZh : active.seasonEn;
    tagsEl.innerHTML = [active.session, sea, `${active.durationS.toFixed(1)} s`]
      .map((s) => `<span>${s}</span>`)
      .join("");
  };

  const renderGrid = () => {
    const vd = t().videos;
    gridEl.innerHTML = videos
      .map((item) => {
        const hide = activeCat !== "all" && item.category !== activeCat;
        const on = item.id === active.id;
        const title = currentLang === "zh" ? item.titleZh : item.titleEn;
        const sea = currentLang === "zh" ? item.seasonZh : item.seasonEn;
        const catTag = item.category === "semantic3d" ? vd.badgeSem : vd.badgeDrive;
        return `
        <button type="button" class="sc-vid-card ${on ? "active" : ""} ${hide ? "hidden-filter" : ""}" data-vid="${item.id}">
          <div class="sc-vid-thumb">
            <img src="${assetUrl(item.poster)}" alt="${title}" loading="lazy" />
            <span class="sc-vid-cat">${catTag}</span>
            <span class="sc-vid-dur">${item.durationS.toFixed(1)}s</span>
          </div>
          <div class="sc-vid-body">
            <strong>${title}</strong>
            <small>${sea}</small>
          </div>
        </button>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-vid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = videos.find((v) => v.id === btn.dataset.vid);
        if (found) selectVideo(found, true);
      });
    });
  };

  const selectVideo = (item, autoplay = true) => {
    active = item;
    videoEl.poster = assetUrl(item.poster);
    videoEl.src = assetUrl(item.video);
    videoEl.load();
    renderInfo();
    renderGrid();
    if (autoplay && !REDUCED_MOTION) videoEl.play().catch(() => {});
  };

  const catTabs = document.querySelector("#vidlib-cat-tabs");
  catTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.cat;
      catTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      renderGrid();
    });
  });

  selectVideo(videos[0], false);
  langListeners.push(() => {
    renderInfo();
    renderGrid();
  });
}

/* ── 4. Extended 24-Sample Multi-Season Gallery ────────── */

function setupExtendedGallery(showcase) {
  const grid = document.querySelector("#ext-gallery-grid");
  const wpBtn = document.querySelector("#ext-wp-toggle");
  let activeMan = "all";
  let activeSea = "all";
  let showWp = true;

  grid.replaceChildren();
  const cards = showcase.extendedGallery.map((item) => {
    const card = document.createElement("article");
    card.className = "ext-card";
    card.dataset.maneuver = item.maneuver;
    card.dataset.season = item.season;

    const media = document.createElement("div");
    media.className = "ext-media";
    const img = document.createElement("img");
    img.src = assetUrl(item.image);
    img.alt = `${item.date} ${item.maneuver}`;
    img.loading = "lazy";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const badge = document.createElement("span");
    badge.className = `maneuver-badge ${item.maneuver}`;
    media.append(img, canvas, badge);

    const redraw = () => {
      canvas.classList.toggle("hidden", !showWp);
      if (showWp) drawWaypoints(canvas, img, item.waypoints, "cover");
    };
    img.addEventListener("load", redraw);
    new ResizeObserver(redraw).observe(canvas);

    const body = document.createElement("div");
    body.className = "ext-body";
    body.innerHTML = `
      <div class="ext-meta">
        <span>${item.date}</span>
        <span>${item.trajectory} · f${item.anchorFrame}</span>
      </div>
      <p>${item.instruction}</p>
    `;
    card.append(media, body);
    card.addEventListener("click", () => {
      const wpStr = item.waypoints.map(([u, v], i) => `WP${i + 1}(${u},${v})`).join(" ");
      openLightbox(
        assetUrl(item.image),
        `${item.date} · ${item.trajectory} · Anchor #${item.anchorFrame} — ${item.instruction} [${wpStr}]`,
        showWp ? item.waypoints : null,
      );
    });
    grid.append(card);
    return { card, badge, maneuver: item.maneuver, redraw };
  });

  const applyFilters = () => {
    cards.forEach(({ card, redraw }) => {
      const hide =
        (activeMan !== "all" && card.dataset.maneuver !== activeMan) ||
        (activeSea !== "all" && card.dataset.season !== activeSea);
      card.classList.toggle("hidden-filter", hide);
      if (!hide) requestAnimationFrame(redraw);
    });
  };

  const syncLabels = () => {
    const gd = t().gallery;
    cards.forEach(({ badge, maneuver }) => {
      badge.textContent = gd.maneuvers[maneuver] || maneuver;
    });
    wpBtn.innerHTML = showWp
      ? `<i data-lucide="eye"></i><span>${gd.wpOn}</span>`
      : `<i data-lucide="eye-off"></i><span>${gd.wpOff}</span>`;
    refreshIcons();
  };

  const mTabs = document.querySelector("#ext-maneuver-filters");
  mTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeMan = btn.dataset.maneuver;
      mTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });
  });

  const sTabs = document.querySelector("#ext-season-filters");
  sTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSea = btn.dataset.season;
      sTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });
  });

  wpBtn.addEventListener("click", () => {
    showWp = !showWp;
    wpBtn.classList.toggle("active", showWp);
    wpBtn.setAttribute("aria-pressed", String(showWp));
    syncLabels();
    cards.forEach(({ redraw }) => redraw());
  });

  syncLabels();
  langListeners.push(syncLabels);
}

/* ── 5. Pose-Graph Diagnostics & 28-Session Ledger ─────── */

function setupLedger(showcase) {
  const diag = showcase.poseGraphDiagnostics;
  const diagImg = document.querySelector("#diag-figure-img");
  diagImg.src = assetUrl(diag.image);

  const openDiag = () => openLightbox(assetUrl(diag.image), t().ledger.title);
  diagImg.addEventListener("click", openDiag);
  document.querySelector("#diag-zoom-btn").addEventListener("click", openDiag);

  let activeSea = "all";
  const render = () => {
    const ld = t().ledger;
    document.querySelector("#diag-kpi-grid").innerHTML = ld.kpis
      .map(([v, label, sub]) => `<div class="diag-kpi"><strong>${v}</strong><span>${label}</span><small>${sub}</small></div>`)
      .join("");

    document.querySelector("#ledger-thead-row").innerHTML = ld.headers.map((h) => `<th>${h}</th>`).join("");

    const rows = showcase.sessionLedger.filter((r) => activeSea === "all" || r.season === activeSea);
    document.querySelector("#ledger-tbody").innerHTML = rows
      .map((r) => {
        const sea = currentLang === "zh" ? r.seasonZh : r.seasonEn;
        const badCls = r.beforeMaxDz >= 10 ? "dz-bad" : "";
        return `
        <tr>
          <td><strong>${r.session}</strong></td>
          <td>${sea}</td>
          <td>${(r.distanceM / 1000).toFixed(2)} km</td>
          <td class="${badCls}">${r.beforeMedDz.toFixed(2)} m / ${r.beforeMaxDz.toFixed(2)} m</td>
          <td class="dz-good">${r.afterMedDz.toFixed(2)} m / ${r.afterMaxDz.toFixed(2)} m</td>
          <td>[${r.zMin.toFixed(1)}, ${r.zMax.toFixed(1)}]</td>
          <td>${r.yoloInstances.toLocaleString()}</td>
        </tr>`;
      })
      .join("");
  };

  const sTabs = document.querySelector("#ledger-season-filters");
  sTabs.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSea = btn.dataset.season;
      sTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      render();
    });
  });

  render();
  langListeners.push(render);
}

/* ── Mobile Menu & Bootstrap ───────────────────────────── */

function setupMenu() {
  const toggle = document.querySelector("#menu-toggle");
  const panel = document.querySelector("#nav-panel");
  toggle.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  panel.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      panel.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }),
  );
}

async function main() {
  applyStatic();
  setupMenu();

  const [tvRes, scRes] = await Promise.all([
    fetch(assetUrl("data/terravln.json")),
    fetch(assetUrl("data/showcase.json")),
  ]);
  if (!tvRes.ok) throw new Error(`terravln.json: ${tvRes.status}`);
  if (!scRes.ok) throw new Error(`showcase.json: ${scRes.status}`);
  const [terravln, showcase] = await Promise.all([tvRes.json(), scRes.json()]);

  setupPerceptionPairs(showcase);
  setupVideoLibrary(showcase);
  setupExtendedGallery(showcase);
  setupLedger(showcase);
  await setupYolo3D(terravln, showcase);

  document.documentElement.dataset.ready = "true";
}

main().catch((err) => {
  console.error(err);
  document.documentElement.dataset.ready = "error";
});
