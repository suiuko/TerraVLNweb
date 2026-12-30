#!/usr/bin/env python3
"""Export rich assets for the dedicated TerraVLN Deep Showcase page (showcase.html).

Generates:
- public/data/yolo-objects.bin         (~80k pose-graph-aligned 10-class YOLO+SAM 3D pts)
- public/data/showcase.json            (YOLO class specs, 12 2D perception pairs, 10 videos,
                                        24 extended GT gallery items, 28-session ledger)
- public/assets/showcase/perception/   (12 exact same-frame YOLO+SAM+LiDAR vs SegFormer pairs)
- public/assets/showcase/videos/       (4 3D semantic videos + 6 multi-season driving clips + posters)
- public/assets/showcase/gallery/      (24 balanced multi-season Left/Straight/Right RGB frames)
- public/assets/showcase/posegraph-before-after.jpg (6-DoF pose-graph before/after diagnostic chart)
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image


VLNCHULI_ROOT = Path("/media/zgj/2T/VLNchuli")
POSEGRAPH_DIR = VLNCHULI_ROOT / "global_map_posegraph_v2"
COMPONENT_DIR = POSEGRAPH_DIR / "component_000"
MEDIAKIT_ROOT = Path(
    "/media/zgj/2T/CampusNav24_ICRA_MediaKit_20260907_v3_corrected/CampusNav24_ICRA_MediaKit_20260906"
)
OUTPUT_ROOT = Path(__file__).resolve().parents[1] / "public"

CLASS_COLORS_HEX = [
    "#f59e0b",  # 0: recycling bin
    "#ec4899",  # 1: bench
    "#fb923c",  # 2: trash bin
    "#22c55e",  # 3: pole
    "#06b6d4",  # 4: bollard
    "#8b5cf6",  # 5: building entrance
    "#3b82f6",  # 6: fence
    "#f97316",  # 7: planter
    "#a855f7",  # 8: bicycle rack
    "#facc15",  # 9: traffic sign
]

CLASS_ZH_NAMES = {
    "recycling bin": "分类回收箱",
    "bench": "户外长椅",
    "trash bin": "垃圾桶",
    "pole": "灯杆 / 立柱",
    "bollard": "防撞路桩",
    "building entrance": "建筑出入口",
    "fence": "护栏 / 围栏",
    "planter": "景观花坛",
    "bicycle rack": "自行车架",
    "traffic sign": "交通标识牌",
}

SHOWCASE_VIDEOS = [
    {
        "id": "yolo-class-inspect",
        "category": "semantic3d",
        "titleEn": "YOLO-World + SAM 3D Object Class Spotlight",
        "titleZh": "YOLO-World + SAM 10 类静态物体 3D 语义点云巡检",
        "subtitleEn": "Animated close-up across detected 3D static object clusters (bollards, poles, benches, bins, signs)",
        "subtitleZh": "逐类高亮展示 3D 点云中的防撞柱、灯杆、长椅、垃圾桶、标识牌等静态语义物体簇",
        "session": "2026-08-22 · 16:47:38",
        "seasonEn": "Summer 2026",
        "seasonZh": "2026 年夏",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/04_semantic_showcase_v2/clips/2026-08-22-16-47-38/objects/2026-08-22-16-47-38_objects_03_class_inspection_clean.mp4",
        "posterTime": "14.0",
        "scale": "1280:-2",
        "crf": "27",
    },
    {
        "id": "segformer-class-inspect",
        "category": "semantic3d",
        "titleEn": "SegFormer 3D Navigation Surface Class Spotlight",
        "titleZh": "SegFormer 4 类导航地表 3D 语义点云巡检",
        "subtitleEn": "Animated inspection of 3D traversable walkways, grass/foliage, buildings, and structures",
        "subtitleZh": "动态高亮展示投影到 3D 激光点云上的可通行路面、草地植被、建筑立面与结构障碍",
        "session": "2026-08-22 · 16:47:38",
        "seasonEn": "Summer 2026",
        "seasonZh": "2026 年夏",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/04_semantic_showcase_v2/clips/2026-08-22-16-47-38/regions/2026-08-22-16-47-38_regions_03_class_inspection_clean.mp4",
        "posterTime": "14.0",
        "scale": "1280:-2",
        "crf": "27",
    },
    {
        "id": "yolo-3d-orbit",
        "category": "semantic3d",
        "titleEn": "360° Orbit — 10-Class YOLO Static Landmark Cloud",
        "titleZh": "360° 环绕预览 — 10 类 YOLO 静态地标 3D 点云",
        "subtitleEn": "Full orthographic rotation of persistent YOLO-World + SAM object landmarks over grey LiDAR geometry",
        "subtitleZh": "以灰色几何激光点云为底图，360° 环绕展示多视角融合后的 10 类持久化静态物体地标",
        "session": "Multi-Session Z-up",
        "seasonEn": "All Seasons",
        "seasonZh": "跨季节融合",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/02_pointcloud_orbits/static_zup_orbit.mp4",
        "posterTime": "3.0",
        "scale": "1280:-2",
        "crf": "27",
    },
    {
        "id": "nav-3d-orbit",
        "category": "semantic3d",
        "titleEn": "360° Orbit — Navigation Surface Semantic Cloud",
        "titleZh": "360° 环绕预览 — 导航地表语义 3D 点云",
        "subtitleEn": "360° rotation showing fused traversable corridors, vegetation, and architectural facades",
        "subtitleZh": "360° 全景环绕查看可通行路径、绿地植被与建筑外墙的 3D 语义分布",
        "session": "Multi-Session Z-up",
        "seasonEn": "All Seasons",
        "seasonZh": "跨季节融合",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/02_pointcloud_orbits/navigation_zup_orbit.mp4",
        "posterTime": "3.0",
        "scale": "1280:-2",
        "crf": "27",
    },
    {
        "id": "drive-dusk-lamps",
        "category": "driving",
        "titleEn": "Twilight Walkway & Streetlamps",
        "titleZh": "傍晚路灯与林荫步道实拍",
        "subtitleEn": "Low-light blue-hour navigation past pedestrians under illuminated campus streetlamps",
        "subtitleZh": "春季傍晚低照度蓝调时刻，在路灯照明下沿人行道与行人交会前行",
        "session": "2026-04-21 · 20:09:23",
        "seasonEn": "Spring (Dusk)",
        "seasonZh": "2026 年春 · 傍晚",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_04_dataset_2026_04_21_200923_001_trajectory_79_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
    {
        "id": "drive-spring-avenue",
        "category": "driving",
        "titleEn": "Evening Campus Avenue & Pedestrians",
        "titleZh": "春季校园主路与晚间穿行",
        "subtitleEn": "Continuous traversal along a long paved avenue in low evening sunlight",
        "subtitleZh": "傍晚低角度光照下沿校园长直步道连续穿行并完成平滑转向",
        "session": "2026-04-21 · 20:38:45",
        "seasonEn": "Spring (Evening)",
        "seasonZh": "2026 年春 · 晚间",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_05_dataset_2026_04_21_203845_001_trajectory_43_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
    {
        "id": "drive-plaza-curve",
        "category": "driving",
        "titleEn": "Open Campus Road & Sweeping Curve",
        "titleZh": "开阔校园道路与大弯道实拍",
        "subtitleEn": "Continuous right-of-way tracking along curbed campus roads and modern glass facades",
        "subtitleZh": "沿带路缘石的校园车行与人行混合弯道平稳绕行并贴合现代玻璃建筑群",
        "session": "2026-04-24 · 19:20:33",
        "seasonEn": "Spring 2026",
        "seasonZh": "2026 年春",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_10_dataset_2026_04_24_192033_001_trajectory_62_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
    {
        "id": "drive-may-garden",
        "category": "driving",
        "titleEn": "Late-Spring Green Corridor",
        "titleZh": "晚春绿荫步道连续行驶",
        "subtitleEn": "Dense May tree canopies, brick walls, and pedestrian pathways in soft afternoon light",
        "subtitleZh": "5 月浓密树荫、砖墙与校园绿地之间的连续人行步道穿行",
        "session": "2026-05-06 · 20:23:55",
        "seasonEn": "Late Spring",
        "seasonZh": "2026 年晚春",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_13_dataset_2026_05_06_202355_trajectory_7_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
    {
        "id": "drive-summer-corridor",
        "category": "driving",
        "titleEn": "Summer Campus Plaza & Facades",
        "titleZh": "夏日校园广场与建筑群穿行",
        "subtitleEn": "Bright August illumination across wide tiled walkways, planters, and architectural entrances",
        "subtitleZh": "8 月强光照下穿行宽阔方砖广场、花坛与建筑出入口区域",
        "session": "2026-08-18 · 18:48:32",
        "seasonEn": "Summer 2026",
        "seasonZh": "2026 年夏",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_14_dataset_2026_08_18_184832_trajectory_70_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
    {
        "id": "drive-summer-hill",
        "category": "driving",
        "titleEn": "Summer Sloped Path & Tree Shadows",
        "titleZh": "夏日坡道与树影斑驳路段",
        "subtitleEn": "Continuous traversal across sloped brick paths with strong summer shadow contrast",
        "subtitleZh": "在强烈树影明暗交替的夏日坡道上保持稳定路径跟踪",
        "session": "2026-08-18 · 19:24:37",
        "seasonEn": "Summer 2026",
        "seasonZh": "2026 年夏",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_16_dataset_2026_08_18_192437_trajectory_31_clean.mp4",
        "posterTime": "2.0",
        "scale": None,
        "crf": "26",
    },
]


def season_of(session_name: str) -> str:
    prefix = session_name[:7]
    if prefix in ("2025-11", "2026-01"):
        return "winter"
    if prefix == "2026-04":
        return "spring"
    if prefix == "2026-05":
        return "late_spring"
    return "summer"


def season_labels(key: str) -> tuple[str, str]:
    return {
        "winter": ("Winter (Nov–Jan)", "冬季（11–1 月）"),
        "spring": ("Spring (Apr)", "春季（4 月）"),
        "late_spring": ("Late Spring (May)", "晚春（5 月）"),
        "summer": ("Summer (Aug)", "夏季（8 月）"),
    }[key]


def build_yolo_objects_cloud(data_dir: Path) -> dict[str, object]:
    """Export ~80k high-detail 10-class YOLO+SAM 3D points in exact campus-points.bin frame."""
    traj_npz = np.load(COMPONENT_DIR / "trajectories.npz", allow_pickle=False)
    traj_pts = np.asarray(traj_npz["points"], dtype=np.float32)
    session_names = [str(v) for v in traj_npz["session_names"]]

    # Exact same origin formula as build_terravln_assets.py so clouds overlay to the millimeter
    origin_xy = (np.quantile(traj_pts[:, :2], 0.02, axis=0) + np.quantile(traj_pts[:, :2], 0.98, axis=0)) / 2.0
    origin_z = float(np.median(traj_pts[:, 2]))
    origin = np.array([origin_xy[0], origin_xy[1], origin_z], dtype=np.float32)

    obj_npz = np.load(COMPONENT_DIR / "instance_semantic_map.npz", allow_pickle=False)
    obj_pts = np.asarray(obj_npz["semantic_points"], dtype=np.float32)
    obj_ids = np.asarray(obj_npz["semantic_class_ids"], dtype=np.int16)
    obj_names = [str(v) for v in obj_npz["class_names"]]

    # Count detected instances per class across the 28 component sessions
    inst_counts = {name: 0 for name in obj_names}
    per_session_instances: dict[str, int] = {}
    for s in session_names:
        ip = VLNCHULI_ROOT / "static_instance_maps" / s / "instances.json"
        if ip.exists():
            rows = json.loads(ip.read_text(encoding="utf-8"))
            per_session_instances[s] = len(rows)
            for row in rows:
                cn = row.get("class_name", "")
                if cn in inst_counts:
                    inst_counts[cn] += 1
        else:
            per_session_instances[s] = 0

    rng = np.random.default_rng(20261230)
    # Allocate up to 80,000 points cleanly, preserving 100% of rare classes and dense samples of common ones
    chunks = []
    class_meta = []
    total_target = 80_000
    counts = [int(np.sum(obj_ids == cid)) for cid in range(len(obj_names))]
    # Guarantee every class gets at least min(count, 4500), split remainder proportionally
    base_alloc = [min(c, 4500) for c in counts]
    rem = max(0, total_target - sum(base_alloc))
    surplus = [max(0, c - b) for c, b in zip(counts, base_alloc)]
    surplus_sum = max(1, sum(surplus))

    for cid, cname in enumerate(obj_names):
        rows = np.flatnonzero(obj_ids == cid)
        extra = int(round(rem * (surplus[cid] / surplus_sum)))
        take = min(len(rows), base_alloc[cid] + extra)
        picked = np.sort(rng.choice(rows, take, replace=False)) if take < len(rows) else rows
        xyz = obj_pts[picked] - origin
        chunks.append(np.column_stack((xyz, np.full(len(picked), cid, dtype=np.float32))))
        class_meta.append(
            {
                "id": cid,
                "name": cname,
                "nameZh": CLASS_ZH_NAMES.get(cname, cname),
                "color": CLASS_COLORS_HEX[cid % len(CLASS_COLORS_HEX)],
                "fusedVoxels": int(len(rows)),
                "sampledPoints": int(len(picked)),
                "sessionInstances": int(inst_counts.get(cname, 0)),
            }
        )

    out_arr = np.concatenate(chunks, axis=0).astype("<f4", copy=False)
    out_arr.tofile(data_dir / "yolo-objects.bin")
    print(f"YOLO 3D cloud exported: {len(out_arr):,} pts across {len(class_meta)} classes ({out_arr.nbytes/1e6:.2f} MB)")

    return {
        "file": "data/yolo-objects.bin",
        "sampledPointCount": int(len(out_arr)),
        "fusedVoxelCount": int(len(obj_pts)),
        "totalSessionInstances": int(sum(inst_counts.values())),
        "classes": class_meta,
        "perSessionInstances": per_session_instances,
    }


def build_perception_pairs(out_dir: Path) -> list[dict[str, object]]:
    """Curate 12 exact same-frame YOLO+SAM+LiDAR vs SegFormer overlay pairs across all 4 seasons."""
    out_dir.mkdir(parents=True, exist_ok=True)
    # Hand-picked diverse sessions covering Winter (Nov, Jan), Spring (Apr), Late Spring (May), Summer (Aug)
    target_sessions = [
        ("2025-11-25-12-01-06", "winter"),
        ("2026-01-14-15-16-36", "winter"),
        ("2026-01-14-15-39-56", "winter"),
        ("2026-04-17-19-14-56", "spring"),
        ("2026-04-17-19-26-52", "spring"),
        ("2026-04-21-20-09-23-001", "spring"),
        ("2026-04-24-19-20-33-001", "spring"),
        ("2026-05-06-20-07-15", "late_spring"),
        ("2026-05-06-20-23-55", "late_spring"),
        ("2026-08-18-19-08-12", "summer"),
        ("2026-08-18-19-24-37", "summer"),
        ("2026-08-22-17-15-17", "summer"),
    ]

    pairs = []
    for idx, (sname, season) in enumerate(target_sessions, start=1):
        inst_dir = VLNCHULI_ROOT / "static_instance_maps" / sname / "previews"
        nav_dir = VLNCHULI_ROOT / "navigation_semantic_maps" / sname / "previews"
        common = sorted({p.name for p in inst_dir.glob("*.jpg")} & {p.name for p in nav_dir.glob("*.jpg")})
        if not common:
            continue
        # Prefer the largest JPEG among exact pairs (usually richest scene/detections!)
        best_fn = max(common, key=lambda fn: (inst_dir / fn).stat().st_size)
        dst_yolo = f"pair-{idx:02d}-yolo.jpg"
        dst_seg = f"pair-{idx:02d}-seg.jpg"
        shutil.copy2(inst_dir / best_fn, out_dir / dst_yolo)
        shutil.copy2(nav_dir / best_fn, out_dir / dst_seg)

        # Look up exact detected labels on that frame from detections.jsonl if available
        det_path = VLNCHULI_ROOT / "static_instance_maps" / sname / "detections.jsonl"
        frame_num = int(best_fn.replace("frame_", "").replace(".jpg", ""))
        detected_labels: list[str] = []
        if det_path.exists():
            for line in det_path.read_text(encoding="utf-8").splitlines():
                if not line.strip():
                    continue
                row = json.loads(line)
                if int(row.get("frame_index", row.get("sample_index", -1))) == frame_num:
                    dets = row.get("detections", [])
                    for d in dets:
                        lbl = str(d.get("class_name", d.get("label", "")))
                        if lbl and lbl not in detected_labels:
                            detected_labels.append(lbl)
                    break

        s_en, s_zh = season_labels(season)
        pairs.append(
            {
                "id": f"pair-{idx:02d}",
                "session": sname,
                "date": sname[:10],
                "season": season,
                "seasonEn": s_en,
                "seasonZh": s_zh,
                "frameName": best_fn.replace(".jpg", ""),
                "yoloImage": f"assets/showcase/perception/{dst_yolo}",
                "segImage": f"assets/showcase/perception/{dst_seg}",
                "detectedClasses": detected_labels[:6],
            }
        )
    print(f"Perception pairs exported: {len(pairs)} exact same-frame YOLO+LiDAR <-> SegFormer pairs")
    return pairs


def build_showcase_videos(videos_dir: Path) -> list[dict[str, object]]:
    videos_dir.mkdir(parents=True, exist_ok=True)
    records = []
    for spec in SHOWCASE_VIDEOS:
        src = spec["source"]
        out_mp4 = videos_dir / f"{spec['id']}.mp4"
        out_poster = videos_dir / f"{spec['id']}-poster.jpg"

        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(src),
            "-an",
        ]
        if spec["scale"]:
            cmd += ["-vf", f"scale={spec['scale']}"]
        cmd += [
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", spec["crf"],
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            str(out_mp4),
        ]
        subprocess.run(cmd, check=True)

        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-ss", spec["posterTime"],
                "-i", str(out_mp4),
                "-frames:v", "1",
                "-q:v", "3",
                str(out_poster),
            ],
            check=True,
        )
        dur = float(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", str(out_mp4)],
                text=True,
            ).strip()
        )
        sz_mb = out_mp4.stat().st_size / (1024 * 1024)
        print(f"  Video {spec['id']}.mp4: {sz_mb:.2f} MB ({dur:.1f}s)")
        records.append(
            {
                "id": spec["id"],
                "category": spec["category"],
                "titleEn": spec["titleEn"],
                "titleZh": spec["titleZh"],
                "subtitleEn": spec["subtitleEn"],
                "subtitleZh": spec["subtitleZh"],
                "session": spec["session"],
                "seasonEn": spec["seasonEn"],
                "seasonZh": spec["seasonZh"],
                "durationS": round(dur, 1),
                "video": f"assets/showcase/videos/{spec['id']}.mp4",
                "poster": f"assets/showcase/videos/{spec['id']}-poster.jpg",
            }
        )
    return records


def build_extended_gallery(gal_dir: Path) -> list[dict[str, object]]:
    """Select 24 balanced multi-season Left/Straight/Right GT navigation examples."""
    gal_dir.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((MEDIAKIT_ROOT / "03_DATASET_EXAMPLES/selection_manifest.json").read_text(encoding="utf-8"))

    # Group by (month, maneuver) and pick evenly across all 9 buckets -> 24 total
    buckets: dict[tuple[str, str], list[dict]] = {}
    for item in manifest:
        month = item["session"].replace("dataset_", "")[:7].replace("_", "-")
        man = item["maneuver"]
        buckets.setdefault((month, man), []).append(item)

    chosen = []
    # 3 months x 3 maneuvers -> pick up to 3 from each bucket until 24
    months = ["2026-04", "2026-05", "2026-08"]
    maneuvers = ["left", "straight", "right"]
    quotas = {
        ("2026-04", "left"): 3, ("2026-04", "straight"): 3, ("2026-04", "right"): 3,
        ("2026-05", "left"): 2, ("2026-05", "straight"): 3, ("2026-05", "right"): 2,
        ("2026-08", "left"): 3, ("2026-08", "straight"): 2, ("2026-08", "right"): 3,
    }
    for m in months:
        for man in maneuvers:
            pool = buckets.get((m, man), [])
            q = quotas[(m, man)]
            if len(pool) <= q:
                picked = pool
            else:
                idxs = np.linspace(0, len(pool) - 1, q).round().astype(int)
                picked = [pool[i] for i in idxs]
            chosen.extend(picked)

    records = []
    for idx, item in enumerate(chosen, start=1):
        ex_dir = MEDIAKIT_ROOT / item["folder"]
        src_img = ex_dir / "frame_4.jpg"
        dst_name = f"ex-{idx:02d}.jpg"
        shutil.copy2(src_img, gal_dir / dst_name)
        gt_raw = json.loads((ex_dir / "five_waypoints_gt.json").read_text(encoding="utf-8"))
        waypoints = [[int(p["point_2d"][0]), int(p["point_2d"][1])] for p in gt_raw]
        s_date = item["session"].replace("dataset_", "")[:10].replace("_", "-")
        season = season_of(s_date)
        s_en, s_zh = season_labels(season)
        records.append(
            {
                "id": f"ex-{idx:02d}",
                "date": s_date,
                "season": season,
                "seasonEn": s_en,
                "seasonZh": s_zh,
                "session": item["session"].replace("dataset_", ""),
                "trajectory": item["trajectory"],
                "anchorFrame": int(item["anchor"]),
                "maneuver": item["maneuver"],
                "instruction": item["instruction"],
                "waypoints": waypoints,
                "image": f"assets/showcase/gallery/{dst_name}",
            }
        )
    print(f"Extended gallery exported: {len(records)} balanced multi-season GT samples")
    return records


def build_diagnostics_and_ledger(showcase_dir: Path, per_sess_inst: dict[str, int]) -> tuple[dict[str, object], list[dict[str, object]]]:
    # Export crisp web JPEG of the 6-DoF Pose-Graph Before/After diagnostic comparison
    src_diag = POSEGRAPH_DIR / "diagnostics/before_after_elevation_comparison.png"
    im = Image.open(src_diag).convert("RGB")
    im.thumbnail((2000, 1500), Image.Resampling.LANCZOS)
    im.save(showcase_dir / "posegraph-before-after.jpg", quality=90, optimize=True)

    rep = json.loads((POSEGRAPH_DIR / "diagnostics/evaluation_report.json").read_text(encoding="utf-8"))
    terravln = json.loads((OUTPUT_ROOT / "data/terravln.json").read_text(encoding="utf-8"))
    dist_map = {s["id"]: s["distanceM"] for s in terravln["campusAtlas"]["sessions"]}

    b_ps = rep["before_4dof_rigid"]["per_session"]
    a_ps = rep["after_6dof_posegraph"]["per_session"]
    ledger = []
    for s in sorted(b_ps.keys()):
        b, a = b_ps[s], a_ps[s]
        season = season_of(s)
        s_en, s_zh = season_labels(season)
        ledger.append(
            {
                "session": s,
                "date": s[:10],
                "season": season,
                "seasonEn": s_en,
                "seasonZh": s_zh,
                "distanceM": dist_map.get(s, 0.0),
                "beforeMedDz": b["cross_med_dz"],
                "beforeMaxDz": b["cross_max_dz"],
                "afterMedDz": a["cross_med_dz"],
                "afterMaxDz": a["cross_max_dz"],
                "zMin": a["z_min"],
                "zMax": a["z_max"],
                "yoloInstances": per_sess_inst.get(s, 0),
            }
        )

    diag_summary = {
        "image": "assets/showcase/posegraph-before-after.jpg",
        "submapNodes": rep["submap_nodes"],
        "verifiedEdges": rep["stage2_edges"]["total"],
        "medianIcpRmseM": rep["stage2_edges"]["median_rmse_m"],
        "beforeCross": rep["before_4dof_rigid"]["cross_session_abs_dz"],
        "afterCross": rep["after_6dof_posegraph"]["cross_session_abs_dz"],
        "topographyCorrR": rep["topography_preservation_pearson_r"],
    }
    return diag_summary, ledger


def main() -> int:
    data_dir = OUTPUT_ROOT / "data"
    showcase_dir = OUTPUT_ROOT / "assets/showcase"
    showcase_dir.mkdir(parents=True, exist_ok=True)

    yolo_cloud = build_yolo_objects_cloud(data_dir)
    perception_pairs = build_perception_pairs(showcase_dir / "perception")
    videos = build_showcase_videos(showcase_dir / "videos")
    extended_gallery = build_extended_gallery(showcase_dir / "gallery")
    diag_summary, session_ledger = build_diagnostics_and_ledger(showcase_dir, yolo_cloud.pop("perSessionInstances"))

    payload = {
        "version": "V0.1",
        "name": "TerraVLN Deep Showcase",
        "yoloCloud": yolo_cloud,
        "perceptionPairs": perception_pairs,
        "videos": videos,
        "extendedGallery": extended_gallery,
        "poseGraphDiagnostics": diag_summary,
        "sessionLedger": session_ledger,
    }
    out_json = data_dir / "showcase.json"
    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Wrote", out_json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
