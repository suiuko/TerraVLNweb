#!/usr/bin/env python3
"""Build web-optimized TerraVLN showcase assets from audited local VLN datasets.

Exports:
- Unified 28-session stitched campus 3D point cloud (geometry + surface semantics)
- 10-class static 3D object landmark overlay cloud
- All 28 multi-session fused trajectories
- Stitched satellite alignment & metric top-down big map images
- Web-optimized H.264 continuous RGB-D and multi-season driving videos + posters
- Curated 6-example multi-season maneuver gallery with verified 5-waypoint GT
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image


VLNCHULI_ROOT = Path("/media/zgj/2T/VLNchuli")
GLOBAL_MAP_DIR = VLNCHULI_ROOT / "global_map"
COMPONENT_DIR = GLOBAL_MAP_DIR / "component_000"
MEDIAKIT_ROOT = Path(
    "/media/zgj/2T/CampusNav24_ICRA_MediaKit_20260907_v3_corrected/CampusNav24_ICRA_MediaKit_20260906"
)
MVP_ASSETS_DIR = Path("/media/zgj/2T/CampusNav24_project_page_mvp/assets")
OUTPUT_ROOT = Path(__file__).resolve().parents[1] / "public"

MAX_CAMPUS_POINTS = 180_000
MAX_OBJECT_POINTS = 26_000
MAX_PATH_PTS_PER_SESSION = 180

GALLERY_INDICES = (0, 11, 44, 50, 55, 66)

VIDEO_SPECS = [
    {
        "id": "rgbd-continuous",
        "kind": "rgbd",
        "title": "Synchronized RGB + Depth Playback",
        "subtitle": "Continuous wheeled-robot traversal with live depth pseudocolor inspection",
        "session": "2026-08-22 · 16:47:38",
        "season": "Summer 2026",
        "maneuver": "Continuous RGB-D",
        "durationS": 15.0,
        "caption": "110 synchronized frames along a sunlit brick walkway toward Social Impact Coffee, pairing forward RGB with live depth visualization from /camera/depth/image_rect_raw.",
        "source": MVP_ASSETS_DIR / "episode.mp4",
        "crf": "25",
    },
    {
        "id": "route-underpass",
        "kind": "rgb",
        "title": "Pedestrian Underpass & Tree-Lined Path",
        "subtitle": "May 6, 2026 · Dynamic pedestrians & concrete footbridge transition",
        "session": "2026-05-06 · 20:07:15",
        "season": "Late Spring",
        "maneuver": "Left Turn",
        "durationS": 11.3,
        "caption": "Continuous sidewalk navigation past oncoming pedestrians under a concrete campus bridge.",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_12_dataset_2026_05_06_200715_trajectory_24_clean.mp4",
        "crf": "26",
    },
    {
        "id": "route-walkway",
        "kind": "rgb",
        "title": "Bicycle Shelter & Covered Archway",
        "subtitle": "Aug 18, 2026 · Shared plaza & narrow structural pass-through",
        "session": "2026-08-18 · 19:08:12",
        "season": "Summer 2026",
        "maneuver": "Left Turn",
        "durationS": 10.9,
        "caption": "Proceeding along tiled paving past a blue bicycle shelter toward the brick building archway.",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_15_dataset_2026_08_18_190812_trajectory_55_clean.mp4",
        "crf": "26",
    },
    {
        "id": "route-courtyard",
        "kind": "rgb",
        "title": "Sunlit Courtyard & Timber Barrier",
        "subtitle": "Aug 22, 2026 · High-contrast summer foliage shadows & bend",
        "session": "2026-08-22 · 16:25:19",
        "season": "Summer 2026",
        "maneuver": "Left Turn",
        "durationS": 11.4,
        "caption": "Steering around a curved campus cycleway framed by wooden railings, trees, and brick halls.",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_17_dataset_2026_08_22_162519_trajectory_41_clean.mp4",
        "crf": "26",
    },
    {
        "id": "route-intersection",
        "kind": "rgb",
        "title": "Golden-Hour Road Approach",
        "subtitle": "Apr 23, 2026 · Low-angle sun, metal railings & curb crossing",
        "session": "2026-04-23 · 18:49:19",
        "season": "Spring 2026",
        "maneuver": "Left Turn",
        "durationS": 11.8,
        "caption": "Approaching a campus roadway junction past stepped brick facades and metal guardrails.",
        "source": MEDIAKIT_ROOT / "05_VIDEO_CLIPS/01_recorded_rgb/replay_06_dataset_2026_04_23_184919_002_trajectory_4_clean.mp4",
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


def season_label(key: str) -> str:
    return {
        "winter": "Nov 2025 – Jan 2026",
        "spring": "Apr 2026",
        "late_spring": "May 2026",
        "summer": "Aug 2026",
    }[key]


def compute_bounds(xyz: np.ndarray) -> dict[str, object]:
    lo = np.quantile(xyz, 0.005, axis=0)
    hi = np.quantile(xyz, 0.995, axis=0)
    center = (lo + hi) / 2.0
    radius = float(np.linalg.norm(hi - lo) / 2.0)
    return {"center": [round(float(v), 3) for v in center], "radius": round(radius, 3)}


def build_campus_pointcloud(
    data_dir: Path,
    global_map_dir: Path = GLOBAL_MAP_DIR,
    exclude_sessions: set[str] | None = None,
) -> dict[str, object]:
    exclude_sessions = exclude_sessions or set()
    component_dir = global_map_dir / "component_000"
    manifest = json.loads((global_map_dir / "manifest.json").read_text(encoding="utf-8"))
    comp_meta = manifest["components"][0]

    if exclude_sessions:
        transforms = json.loads((global_map_dir / "session_transforms.json").read_text(encoding="utf-8"))
        all_members = [str(m) for m in comp_meta["members"]]
        kept_members = [m for m in all_members if m not in exclude_sessions]

        sem_pts_list, sem_ids_list = [], []
        obj_pts_list, obj_ids_list = [], []
        traj_pts_list, traj_offsets = [], [0]
        sem_names: list[str] = []
        obj_names: list[str] = []

        for sname in kept_members:
            T = np.asarray(transforms[sname]["T_global_local_session"], dtype=np.float64)
            R, t = T[:3, :3], T[:3, 3]

            nav_npz = np.load(
                VLNCHULI_ROOT / "navigation_semantic_maps" / sname / "navigation_semantic_map.npz",
                allow_pickle=False,
            )
            if not sem_names:
                sem_names = [str(v) for v in nav_npz["class_names"]]
            pts = np.asarray(nav_npz["points"], dtype=np.float64)
            cids = np.asarray(nav_npz["class_ids"], dtype=np.int16)
            sem_pts_list.append((pts @ R.T + t).astype(np.float32))
            sem_ids_list.append(cids)

            inst_npz = np.load(
                VLNCHULI_ROOT / "static_instance_maps" / sname / "semantic_map.npz",
                allow_pickle=False,
            )
            if not obj_names:
                obj_names = [str(v) for v in inst_npz["class_names"]]
            ipts = np.asarray(inst_npz["semantic_points"], dtype=np.float64)
            icids = np.asarray(inst_npz["semantic_class_ids"], dtype=np.int16)
            obj_pts_list.append((ipts @ R.T + t).astype(np.float32))
            obj_ids_list.append(icids)

            tr_npz = np.load(VLNCHULI_ROOT / "local_maps" / sname / "trajectory.npz", allow_pickle=False)
            tpts = np.asarray(tr_npz["positions"], dtype=np.float64)
            tpts_g = (tpts @ R.T + t).astype(np.float32)
            traj_pts_list.append(tpts_g)
            traj_offsets.append(traj_offsets[-1] + len(tpts_g))

        sem_pts = np.concatenate(sem_pts_list, axis=0)
        sem_ids = np.concatenate(sem_ids_list, axis=0)
        obj_pts = np.concatenate(obj_pts_list, axis=0)
        obj_ids = np.concatenate(obj_ids_list, axis=0)
        session_names = kept_members
        traj_offsets = np.asarray(traj_offsets, dtype=np.int64)
        traj_pts = np.concatenate(traj_pts_list, axis=0)
        # Count remaining registration edges cleanly
        edges_csv = global_map_dir / "accepted_edges.csv"
        kept_set = set(kept_members)
        reg_edges = 0
        if edges_csv.exists():
            import csv

            for row in csv.DictReader(edges_csv.open(encoding="utf-8")):
                if row["left"] in kept_set and row["right"] in kept_set:
                    reg_edges += 1
        fused_geom_count = int(len(sem_pts))
        fused_sem_count = int(len(sem_pts))
        fused_obj_count = int(len(obj_pts))
    else:
        sem_npz = np.load(component_dir / "semantic_map.npz", allow_pickle=False)
        sem_pts = np.asarray(sem_npz["semantic_points"], dtype=np.float32)
        sem_ids = np.asarray(sem_npz["semantic_class_ids"], dtype=np.int16)
        sem_names = [str(v) for v in sem_npz["class_names"]]

        obj_npz = np.load(component_dir / "instance_semantic_map.npz", allow_pickle=False)
        obj_pts = np.asarray(obj_npz["semantic_points"], dtype=np.float32)
        obj_ids = np.asarray(obj_npz["semantic_class_ids"], dtype=np.int16)
        obj_names = [str(v) for v in obj_npz["class_names"]]

        traj_npz = np.load(component_dir / "trajectories.npz", allow_pickle=False)
        session_names = [str(v) for v in traj_npz["session_names"]]
        traj_offsets = np.asarray(traj_npz["offsets"], dtype=np.int64)
        traj_pts = np.asarray(traj_npz["points"], dtype=np.float32)
        reg_edges = int(comp_meta["registration_edges"])
        fused_geom_count = int(comp_meta["points_after_fusion"])
        fused_sem_count = int(comp_meta["semantic_fusion"]["semantic_points_after_merge"])
        fused_obj_count = int(comp_meta["instance_semantic_fusion"]["semantic_points_after_merge"])

    # Center coordinates cleanly on the trajectory centroid XY & median ground Z
    origin_xy = (np.quantile(traj_pts[:, :2], 0.02, axis=0) + np.quantile(traj_pts[:, :2], 0.98, axis=0)) / 2.0
    origin_z = float(np.median(traj_pts[:, 2]))
    origin = np.array([origin_xy[0], origin_xy[1], origin_z], dtype=np.float32)

    # Stratified deterministic sample across the 4 surface semantic classes
    rng = np.random.default_rng(20260826)
    class_quotas = {0: 62_000, 1: 36_000, 2: 36_000, 3: 46_000}
    selected_chunks = []
    for cid, quota in class_quotas.items():
        rows = np.flatnonzero(sem_ids == cid)
        if not len(rows):
            continue
        take = min(len(rows), quota)
        picked = np.sort(rng.choice(rows, take, replace=False)) if take < len(rows) else rows
        xyz = sem_pts[picked] - origin
        chunk = np.column_stack((xyz, np.full(len(picked), cid, dtype=np.float32)))
        selected_chunks.append(chunk)

    campus_cloud = np.concatenate(selected_chunks, axis=0).astype("<f4", copy=False)
    rng.shuffle(campus_cloud)
    campus_cloud.tofile(data_dir / "campus-points.bin")

    # Sample static 10-class object landmarks (balanced per class)
    obj_chunks = []
    per_obj_cap = max(1, MAX_OBJECT_POINTS // max(1, len(obj_names)))
    obj_class_counts = {}
    for cid, cname in enumerate(obj_names):
        rows = np.flatnonzero(obj_ids == cid)
        obj_class_counts[cname] = int(len(rows))
        if not len(rows):
            continue
        take = min(len(rows), per_obj_cap)
        picked = np.sort(rng.choice(rows, take, replace=False)) if take < len(rows) else rows
        xyz = obj_pts[picked] - origin
        obj_chunks.append(np.column_stack((xyz, np.full(len(picked), cid, dtype=np.float32))))

    object_cloud = np.concatenate(obj_chunks, axis=0).astype("<f4", copy=False)
    object_cloud.tofile(data_dir / "campus-objects.bin")

    # Export all 28 multi-session trajectories
    path_chunks = []
    sessions_meta = []
    path_offset = 0
    total_distance_m = 0.0
    for idx, sname in enumerate(session_names):
        raw_seg = traj_pts[traj_offsets[idx] : traj_offsets[idx + 1]]
        dist_m = float(np.linalg.norm(np.diff(raw_seg, axis=0), axis=1).sum()) if len(raw_seg) > 1 else 0.0
        total_distance_m += dist_m
        if len(raw_seg) > MAX_PATH_PTS_PER_SESSION:
            pick = np.unique(np.linspace(0, len(raw_seg) - 1, MAX_PATH_PTS_PER_SESSION).round().astype(np.int64))
            seg = raw_seg[pick] - origin
        else:
            seg = raw_seg - origin
        path_chunks.append(np.column_stack((seg, np.full(len(seg), idx, dtype=np.float32))))
        season = season_of(sname)
        sessions_meta.append(
            {
                "id": sname,
                "date": sname[:10],
                "time": sname[11:19].replace("-", ":"),
                "season": season,
                "seasonLabel": season_label(season),
                "pathOffset": path_offset,
                "pathCount": int(len(seg)),
                "distanceM": round(dist_m, 1),
            }
        )
        path_offset += int(len(seg))

    all_paths = np.concatenate(path_chunks, axis=0).astype("<f4", copy=False)
    all_paths.tofile(data_dir / "campus-paths.bin")

    span_xyz = sem_pts.max(axis=0) - sem_pts.min(axis=0)
    print(
        f"Campus atlas exported: {len(campus_cloud):,} surface pts, "
        f"{len(object_cloud):,} object pts, {len(sessions_meta)} sessions ({total_distance_m/1000:.2f} km)"
    )

    return {
        "pointsFile": "data/campus-points.bin",
        "objectsFile": "data/campus-objects.bin",
        "pathsFile": "data/campus-paths.bin",
        "sampledPointCount": int(len(campus_cloud)),
        "sampledObjectCount": int(len(object_cloud)),
        "fusedGeometryPoints": fused_geom_count,
        "fusedSemanticPoints": fused_sem_count,
        "fusedObjectPoints": fused_obj_count,
        "sessionCount": int(len(session_names)),
        "registrationEdges": reg_edges,
        "voxelSizeM": float(comp_meta["voxel_size_m"]),
        "totalDistanceKm": round(total_distance_m / 1000.0, 2),
        "excludedSessions": sorted(exclude_sessions),
        "optimizationMode": comp_meta.get("optimization_mode", "rigid_4dof_filtered" if exclude_sessions else "rigid_4dof"),
        "footprintM": [round(float(span_xyz[0]), 0), round(float(span_xyz[1]), 0)],
        "dateSpan": f"{session_names[0][:10]} to {session_names[-1][:10]}",
        "bounds": compute_bounds(campus_cloud[:, :3]),
        "surfaceClasses": [
            {"id": 0, "name": "Traversable", "rawName": sem_names[0], "color": "#2f8cff"},
            {"id": 1, "name": "Grass / Foliage", "rawName": sem_names[1], "color": "#2cc373"},
            {"id": 2, "name": "Buildings", "rawName": sem_names[2], "color": "#ee593f"},
            {"id": 3, "name": "Structure / Other", "rawName": sem_names[3], "color": "#64767d"},
        ],
        "objectClasses": [
            {"id": cid, "name": cname, "count": obj_class_counts[cname]}
            for cid, cname in enumerate(obj_names)
        ],
        "sessions": sessions_meta,
    }


def build_stitched_maps(maps_dir: Path) -> list[dict[str, object]]:
    maps_dir.mkdir(parents=True, exist_ok=True)

    # 1. Clean UI-free aerial satellite overlay crop from 3840x2160 4K image
    sat_src = GLOBAL_MAP_DIR / "geographic_alignment/satellite_alignment_wide_4k.png"
    sat_im = Image.open(sat_src).convert("RGB")
    # Crop centered on campus (removes top-left Leaflet box and bottom-right attribution bar)
    sat_crop = sat_im.crop((680, 120, 3160, 1980)).resize((1800, 1350), Image.Resampling.LANCZOS)
    sat_crop.save(maps_dir / "campus-satellite-aligned.jpg", quality=88, optimize=True)

    # 2. Metric 28-session stitched top-down map
    top_src = COMPONENT_DIR / "topdown.png"
    top_im = Image.open(top_src).convert("RGB")
    top_im.thumbnail((1500, 1750), Image.Resampling.LANCZOS)
    top_im.save(maps_dir / "campus-topdown.jpg", quality=88, optimize=True)

    # 3. Navigation semantic surface map
    sem_src = MEDIAKIT_ROOT / "01_METHOD_AND_PAPER/current_paper_figures/navigation_semantic_topdown.png"
    sem_im = Image.open(sem_src).convert("RGB")
    sem_im.thumbnail((1500, 1500), Image.Resampling.LANCZOS)
    sem_im.save(maps_dir / "campus-semantics-topdown.jpg", quality=88, optimize=True)

    print("Stitched cartographic maps exported to", maps_dir)
    return [
        {
            "id": "satellite",
            "tab": "Satellite Overlay",
            "title": "Georeferenced 28-Session Campus Satellite Alignment",
            "caption": "20.58M fused Point-LIO geometry points (cyan) and 28 multi-session trajectories georeferenced onto high-resolution aerial campus imagery via 5 consensus GNSS anchors (~1–4 m planar alignment).",
            "image": "assets/maps/campus-satellite-aligned.jpg",
            "metrics": ["28 sessions", "5 GNSS anchors", "620 × 718 m footprint"],
        },
        {
            "id": "topdown",
            "tab": "Metric Top-Down",
            "title": "Unified Multi-Session Metric Top-Down Atlas",
            "caption": "Multi-session global registration (65 verified FPFH/ICP edges with cycle consistency) preserving 1:1 metric geometry and 22.43 km of multi-season robot paths.",
            "image": "assets/maps/campus-topdown.jpg",
            "metrics": ["20.58M pts", "65 verified edges", "0.20 m voxels"],
        },
        {
            "id": "semantics",
            "tab": "Surface Semantics",
            "title": "Navigation Surface Semantic Projection",
            "caption": "Multi-view SegFormer predictions projected onto calibrated Z-up LiDAR geometry distinguishing traversable paths (blue), grass/foliage (green), buildings (red), and structures.",
            "image": "assets/maps/campus-semantics-topdown.jpg",
            "metrics": ["15.28M surface pts", "4 surface classes", "254k object pts"],
        },
    ]


def build_videos(videos_dir: Path) -> list[dict[str, object]]:
    videos_dir.mkdir(parents=True, exist_ok=True)
    records = []
    for spec in VIDEO_SPECS:
        src = spec["source"]
        out_mp4 = videos_dir / f"{spec['id']}.mp4"
        out_poster = videos_dir / f"{spec['id']}-poster.jpg"

        # Web-optimized H.264 MP4 with faststart for instant streaming on GitHub Pages
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src),
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            spec["crf"],
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        subprocess.run(cmd, check=True)

        # Extract crisp poster frame at 1.0s
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-ss",
                "1.0",
                "-i",
                str(out_mp4),
                "-frames:v",
                "1",
                "-q:v",
                "3",
                str(out_poster),
            ],
            check=True,
        )
        size_mb = out_mp4.stat().st_size / (1024 * 1024)
        print(f"Video {spec['id']}.mp4: {size_mb:.2f} MB")
        records.append(
            {
                "id": spec["id"],
                "kind": spec["kind"],
                "title": spec["title"],
                "subtitle": spec["subtitle"],
                "session": spec["session"],
                "season": spec["season"],
                "maneuver": spec["maneuver"],
                "durationS": spec["durationS"],
                "caption": spec["caption"],
                "video": f"assets/videos/{spec['id']}.mp4",
                "poster": f"assets/videos/{spec['id']}-poster.jpg",
            }
        )
    return records


def build_gallery(gallery_dir: Path) -> list[dict[str, object]]:
    gallery_dir.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((MEDIAKIT_ROOT / "03_DATASET_EXAMPLES/selection_manifest.json").read_text(encoding="utf-8"))
    records = []
    for out_idx, m_idx in enumerate(GALLERY_INDICES, start=1):
        item = manifest[m_idx]
        ex_dir = MEDIAKIT_ROOT / item["folder"]
        src_img = ex_dir / "frame_4.jpg"
        dst_name = f"gallery-{out_idx:02d}.jpg"
        shutil.copy2(src_img, gallery_dir / dst_name)

        gt_raw = json.loads((ex_dir / "five_waypoints_gt.json").read_text(encoding="utf-8"))
        waypoints = [[int(p["point_2d"][0]), int(p["point_2d"][1])] for p in gt_raw]
        session_date = item["session"].replace("dataset_", "")[:10].replace("_", "-")
        records.append(
            {
                "id": f"gal-{out_idx:02d}",
                "date": session_date,
                "session": item["session"].replace("dataset_", ""),
                "trajectory": item["trajectory"],
                "anchorFrame": int(item["anchor"]),
                "maneuver": item["maneuver"],
                "instruction": item["instruction"],
                "contextNote": item.get("episode_teacher_provenance", ""),
                "waypoints": waypoints,
                "image": f"assets/gallery/{dst_name}",
            }
        )
    print(f"Gallery exported: {len(records)} multi-season maneuver frames")
    return records


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--global-map-dir", type=Path, default=GLOBAL_MAP_DIR)
    parser.add_argument("--exclude-sessions", type=str, default="")
    parser.add_argument("--atlas-only", action="store_true")
    parser.add_argument("--update-topdown-maps", action="store_true")
    args = parser.parse_args()

    exclude_set = {s.strip() for s in args.exclude_sessions.split(",") if s.strip()}
    data_dir = OUTPUT_ROOT / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    out_json = data_dir / "terravln.json"
    existing = json.loads(out_json.read_text(encoding="utf-8")) if out_json.exists() else {}

    campus_atlas = build_campus_pointcloud(
        data_dir, global_map_dir=args.global_map_dir, exclude_sessions=exclude_set
    )
    if args.atlas_only and existing:
        stitched_maps = existing["stitchedMaps"]
        videos = existing["videos"]
        gallery = existing["gallery"]
        if args.update_topdown_maps:
            comp_dir = args.global_map_dir / "component_000"
            if (comp_dir / "topdown.png").exists():
                im = Image.open(comp_dir / "topdown.png").convert("RGB")
                im.thumbnail((1500, 1750), Image.Resampling.LANCZOS)
                im.save(OUTPUT_ROOT / "assets/maps/campus-topdown.jpg", quality=88, optimize=True)
            if (comp_dir / "semantics_topdown.png").exists():
                im = Image.open(comp_dir / "semantics_topdown.png").convert("RGB")
                im.thumbnail((1500, 1500), Image.Resampling.LANCZOS)
                im.save(OUTPUT_ROOT / "assets/maps/campus-semantics-topdown.jpg", quality=88, optimize=True)
    else:
        stitched_maps = build_stitched_maps(OUTPUT_ROOT / "assets/maps")
        videos = build_videos(OUTPUT_ROOT / "assets/videos")
        gallery = build_gallery(OUTPUT_ROOT / "assets/gallery")

    payload = {
        "version": "V0.1",
        "name": "TerraVLN",
        "auditedCorpus": {
            "auditedRosBags": 36,
            "auditedRawTb": 1.73,
            "canonicalUniqueSessions": 31,
            "canonicalDurationH": 7.61,
            "canonicalDistanceKm": 25.32,
            "segmentedEpisodes": 1833,
            "continuousObservations": 215053,
            "vlmWindows": 6000,
            "vlmTaskRows": 12000,
            "fusedAtlasSessions": campus_atlas["sessionCount"],
            "fusedAtlasPoints": campus_atlas["fusedGeometryPoints"],
        },
        "campusAtlas": campus_atlas,
        "stitchedMaps": stitched_maps,
        "videos": videos,
        "gallery": gallery,
    }

    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
    print("Wrote", out_json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
