#!/usr/bin/env python3
"""Build a small, checkpoint-free public preview from the local VLN dataset."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
from pathlib import Path

import numpy as np


DAY = "2026_04_23"
SESSIONS = (
    ("dataset_2026_04_23_184919_002", "18:49:19", 10),
    ("dataset_2026_04_23_185754_003", "18:57:54", 16),
    ("dataset_2026_04_23_190818_001", "19:08:18", 44),
    ("dataset_2026_04_23_192032_004", "19:20:32", 36),
)
ATLAS_OFFSETS = ((-320.0, 320.0), (320.0, 320.0), (-320.0, -320.0), (320.0, -320.0))
MAX_DAY_POINTS_PER_SESSION = 75_000
MAX_EPISODE_POINTS = 60_000
DENSE_EPISODE_VOXEL_SIZE_M = 0.05
DENSE_EPISODE_MIN_VOXEL_COUNT = 2
HERO_SESSION = "dataset_2026_04_23_184919_002"
HERO_EPISODE = 9
EXPECTED_SOURCE_TO_CHILD_XYZ = np.array(
    [-0.009018516333866543, -0.04556812003983307, -0.03450206556781347],
    dtype=np.float64,
)
EXPECTED_SOURCE_TO_CHILD_RPY_DEG = np.array([180.0, 0.0, 0.0], dtype=np.float64)


def parse_args() -> argparse.Namespace:
    default_source = Path(os.environ.get("VLN_SOURCE_ROOT", "/media/zgj/data16T/VLN"))
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=default_source)
    parser.add_argument(
        "--output-root",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "public",
    )
    parser.add_argument("--dense-cache-root", type=Path)
    return parser.parse_args()


def deterministic_sample(points: np.ndarray, limit: int) -> np.ndarray:
    if len(points) <= limit:
        return points
    indices = np.linspace(0, len(points) - 1, limit, dtype=np.int64)
    return points[indices]


def bounds(points: np.ndarray) -> dict[str, object]:
    xyz = points[:, :3]
    minimum = xyz.min(axis=0)
    maximum = xyz.max(axis=0)
    center = (minimum + maximum) / 2
    radius = float(np.linalg.norm(maximum - minimum) / 2)
    return {"center": center.round(4).tolist(), "radius": round(radius, 4)}


def load_annotation(session_dir: Path, episode_id: int) -> dict:
    annotation_path = session_dir / "qwen/system2_waypoints5_ground065.jsonl"
    with annotation_path.open(encoding="utf-8") as handle:
        for line in handle:
            record = json.loads(line)
            match = re.search(r"trajectory_(\d+)", record["meta"]["trajectory"])
            if match and int(match.group(1)) == episode_id:
                return record
    raise ValueError(f"episode {episode_id} not found in {annotation_path}")


def resolve_anchor_raw_index(
    aligned_traj_indices: np.ndarray,
    episode: dict,
    annotation: dict,
) -> int:
    start_index = int(episode["start_idx"])
    end_index = int(episode["end_idx"])
    frame_indices = np.sort(
        aligned_traj_indices[
            (aligned_traj_indices >= start_index) & (aligned_traj_indices <= end_index)
        ]
    )
    anchor_frame = int(annotation["meta"]["anchor_frame"])
    if anchor_frame < 0 or anchor_frame >= len(frame_indices):
        raise ValueError(
            f"anchor frame {anchor_frame} is outside the episode's {len(frame_indices)} RGB-D frames"
        )
    return int(frame_indices[anchor_frame])


def validate_cloud_calibration(archive: np.lib.npyio.NpzFile, session_id: str) -> None:
    required = (
        "source_to_child_xyz",
        "source_to_child_rpy_deg",
        "rotate_output_world_with_child_axes",
    )
    missing = [key for key in required if key not in archive.files]
    if missing:
        raise ValueError(f"{session_id}: point-cloud cache lacks calibration metadata: {missing}")

    xyz = np.asarray(archive["source_to_child_xyz"], dtype=np.float64)
    rpy = np.asarray(archive["source_to_child_rpy_deg"], dtype=np.float64)
    rotates_world = bool(np.asarray(archive["rotate_output_world_with_child_axes"]).item())
    if not np.allclose(xyz, EXPECTED_SOURCE_TO_CHILD_XYZ, atol=1e-6):
        raise ValueError(f"{session_id}: unexpected source_to_child_xyz: {xyz.tolist()}")
    if not np.allclose(rpy, EXPECTED_SOURCE_TO_CHILD_RPY_DEG, atol=1e-6):
        raise ValueError(f"{session_id}: unexpected source_to_child_rpy_deg: {rpy.tolist()}")
    if not rotates_world:
        raise ValueError(f"{session_id}: point-cloud cache was not rotated into body-world axes")


def quaternion_wxyz_to_matrix(quaternion: np.ndarray) -> np.ndarray:
    quaternion = np.asarray(quaternion, dtype=np.float64)
    norm = float(np.linalg.norm(quaternion))
    if not np.isfinite(norm) or norm < 1e-8:
        raise ValueError(f"invalid trajectory quaternion: {quaternion.tolist()}")
    w, x, y, z = quaternion / norm
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
            [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
            [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
        ],
        dtype=np.float64,
    )


def world_to_base(
    values: np.ndarray,
    origin_world: np.ndarray,
    orientation_world_base_wxyz: np.ndarray,
) -> np.ndarray:
    rotation_world_base = quaternion_wxyz_to_matrix(orientation_world_base_wxyz)
    return ((values - origin_world) @ rotation_world_base).astype(np.float32)


def load_dense_episode_cache(
    cache_root: Path,
    session_id: str,
    episode_id: int,
    anchor_raw_index: int,
) -> np.ndarray:
    path = cache_root / f"{session_id}_episode_{episode_id:03d}.npz"
    if not path.is_file():
        raise FileNotFoundError(
            f"Dense episode cache is missing: {path}\n"
            "Run: python3 scripts/build_dense_lidar_preview.py"
        )
    with np.load(path) as archive:
        required = (
            "points",
            "session_id",
            "episode_id",
            "anchor_raw_index",
            "coordinate_frame",
            "voxel_size_m",
            "min_voxel_count",
            "source_to_child_xyz",
            "source_to_child_rpy_deg",
            "motion_compensation",
        )
        missing = [key for key in required if key not in archive.files]
        if missing:
            raise ValueError(f"{path}: missing metadata {missing}")
        checks = (
            (str(archive["session_id"].item()) == session_id, "session_id"),
            (int(archive["episode_id"].item()) == episode_id, "episode_id"),
            (int(archive["anchor_raw_index"].item()) == anchor_raw_index, "anchor_raw_index"),
            (
                str(archive["coordinate_frame"].item())
                == "selected annotation anchor/current-frame base_link",
                "coordinate_frame",
            ),
            (
                np.isclose(float(archive["voxel_size_m"].item()), DENSE_EPISODE_VOXEL_SIZE_M),
                "voxel_size_m",
            ),
            (
                int(archive["min_voxel_count"].item()) == DENSE_EPISODE_MIN_VOXEL_COUNT,
                "min_voxel_count",
            ),
            (
                np.allclose(
                    archive["source_to_child_xyz"], EXPECTED_SOURCE_TO_CHILD_XYZ, atol=1e-8
                ),
                "source_to_child_xyz",
            ),
            (
                np.allclose(
                    archive["source_to_child_rpy_deg"], EXPECTED_SOURCE_TO_CHILD_RPY_DEG, atol=1e-8
                ),
                "source_to_child_rpy_deg",
            ),
        )
        failed = [name for passed, name in checks if not passed]
        if failed:
            raise ValueError(f"{path}: incompatible dense cache metadata: {failed}")
        points = archive["points"].astype(np.float32)
    if points.ndim != 2 or points.shape[1] != 3 or not np.isfinite(points).all():
        raise ValueError(f"{path}: expected finite [N,3] points, got {points.shape}")
    return points


def write_float32(path: Path, arrays: list[np.ndarray]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    np.concatenate(arrays, axis=0).astype("<f4", copy=False).tofile(path)


def main() -> int:
    args = parse_args()
    dataset_root = args.source_root / "VLNDATA/output_4frames"
    dense_cache_root = args.dense_cache_root or args.source_root / "VLNDATA/web_preview_cache"
    output = args.output_root
    data_dir = output / "data"
    episode_asset_dir = output / "assets/episodes"
    sample_asset_dir = output / "assets/sample"
    for directory in (data_dir, episode_asset_dir, sample_asset_dir):
        directory.mkdir(parents=True, exist_ok=True)

    day_points: list[np.ndarray] = []
    day_paths: list[np.ndarray] = []
    day_sessions: list[dict] = []
    episode_points: list[np.ndarray] = []
    episode_paths: list[np.ndarray] = []
    episode_records: list[dict] = []
    point_offset = path_offset = episode_point_offset = episode_path_offset = 0
    total_raw_points = total_episodes = 0
    total_distance = total_duration = 0.0

    for group_id, ((session_id, label, selected_episode), atlas_offset) in enumerate(zip(SESSIONS, ATLAS_OFFSETS)):
        session_dir = dataset_root / session_id
        if not session_dir.is_dir():
            raise FileNotFoundError(session_dir)
        with np.load(session_dir / "cache/obstacles_global.npz") as archive:
            validate_cloud_calibration(archive, session_id)
            raw_cloud = archive["points"].astype(np.float32)
        with np.load(session_dir / "cache/trajectory_test.npz") as archive:
            raw_path = archive["positions"].astype(np.float32)
            raw_quaternions = archive["quaternions"].astype(np.float64)
            timestamps = archive["timestamps"].astype(np.float64)
        with np.load(session_dir / "cache/episodes.npz", allow_pickle=True) as archive:
            episodes = list(archive["episodes"])
        with np.load(session_dir / "cache/aligned.npz", allow_pickle=True) as archive:
            aligned_traj_indices = archive["traj_indices"].astype(np.int64)

        session_cloud = world_to_base(raw_cloud, raw_path[0], raw_quaternions[0])
        session_path = world_to_base(raw_path, raw_path[0], raw_quaternions[0])
        center_xy = (
            np.quantile(session_cloud[:, :2], 0.01, axis=0)
            + np.quantile(session_cloud[:, :2], 0.99, axis=0)
        ) / 2
        base_z = float(np.median(session_path[:, 2]))
        cloud = deterministic_sample(session_cloud, MAX_DAY_POINTS_PER_SESSION).copy()
        path = session_path[::5].copy()
        for values in (cloud, path):
            values[:, :2] -= center_xy
            values[:, 0] += atlas_offset[0]
            values[:, 1] += atlas_offset[1]
            values[:, 2] -= base_z
        cloud_with_group = np.column_stack((cloud, np.full(len(cloud), group_id, dtype=np.float32)))
        path_with_group = np.column_stack((path, np.full(len(path), group_id, dtype=np.float32)))
        day_points.append(cloud_with_group)
        day_paths.append(path_with_group)

        distance = float(np.linalg.norm(np.diff(raw_path[:, :2], axis=0), axis=1).sum())
        duration = float(timestamps[-1] - timestamps[0])
        session_bounds = bounds(np.concatenate((cloud, path), axis=0))
        day_sessions.append(
            {
                "id": f"session-{group_id + 1}",
                "label": label,
                "pointOffset": point_offset,
                "pointCount": len(cloud),
                "pathOffset": path_offset,
                "pathCount": len(path),
                "rawPointCount": len(raw_cloud),
                "episodes": len(episodes),
                "pathDistanceM": round(distance, 3),
                "durationS": round(duration, 3),
                "bounds": session_bounds,
            }
        )
        point_offset += len(cloud)
        path_offset += len(path)
        total_raw_points += len(raw_cloud)
        total_episodes += len(episodes)
        total_distance += distance
        total_duration += duration

        episode = episodes[selected_episode]
        annotation = load_annotation(session_dir, selected_episode)
        episode_start = resolve_anchor_raw_index(aligned_traj_indices, episode, annotation)
        episode_end = int(episode["end_idx"])
        episode_path = raw_path[episode_start : episode_end + 1]
        local_cloud = load_dense_episode_cache(
            dense_cache_root,
            session_id,
            selected_episode,
            episode_start,
        )
        dense_point_count = len(local_cloud)
        local_path = world_to_base(
            episode_path,
            episode_path[0],
            raw_quaternions[episode_start],
        )
        local_cloud = deterministic_sample(local_cloud, MAX_EPISODE_POINTS)
        local_path = local_path[::2]
        episode_id = f"episode-{group_id + 1}"
        local_cloud_with_group = np.column_stack(
            (local_cloud, np.full(len(local_cloud), group_id, dtype=np.float32))
        )
        local_path_with_group = np.column_stack(
            (local_path, np.full(len(local_path), group_id, dtype=np.float32))
        )
        episode_points.append(local_cloud_with_group)
        episode_paths.append(local_path_with_group)

        current_source = (session_dir / "qwen" / annotation["image"][-1]).resolve()
        image_name = f"{label.replace(':', '')}-e{selected_episode:02d}.jpg"
        shutil.copy2(current_source, episode_asset_dir / image_name)
        episode_bounds = bounds(np.concatenate((local_cloud, local_path), axis=0))
        remaining_distance = float(np.linalg.norm(np.diff(episode_path, axis=0), axis=1).sum())
        remaining_duration = float(timestamps[episode_end] - timestamps[episode_start])
        episode_records.append(
            {
                "id": episode_id,
                "sessionLabel": label,
                "episode": selected_episode,
                "pointOffset": episode_point_offset,
                "pointCount": len(local_cloud),
                "densePointCount": dense_point_count,
                "pathOffset": episode_path_offset,
                "pathCount": len(local_path),
                "distanceM": round(remaining_distance, 3),
                "durationS": round(remaining_duration, 3),
                "anchorFrame": int(annotation["meta"]["anchor_frame"]),
                "anchorRawIndex": episode_start,
                "instruction": annotation["meta"]["instruction"],
                "waypoints": annotation["meta"]["waypoints_px"],
                "image": f"assets/episodes/{image_name}",
                "bounds": episode_bounds,
            }
        )
        episode_point_offset += len(local_cloud)
        episode_path_offset += len(local_path)

    all_day_points = np.concatenate(day_points, axis=0)
    all_day_paths = np.concatenate(day_paths, axis=0)
    write_float32(data_dir / "day-points.bin", day_points)
    write_float32(data_dir / "day-paths.bin", day_paths)
    write_float32(data_dir / "episode-points.bin", episode_points)
    write_float32(data_dir / "episode-paths.bin", episode_paths)

    primary_index = len(episode_records) - 1
    primary_session_id, _, primary_episode_number = SESSIONS[primary_index]
    primary_session = dataset_root / primary_session_id
    primary_annotation = load_annotation(primary_session, primary_episode_number)
    primary_frames = []
    for index, relative_path in enumerate(primary_annotation["image"]):
        source = (primary_session / "qwen" / relative_path).resolve()
        destination = sample_asset_dir / f"frame-{index}.jpg"
        shutil.copy2(source, destination)
        primary_frames.append(f"assets/sample/frame-{index}.jpg")

    hero_session = dataset_root / HERO_SESSION
    hero_annotation = load_annotation(hero_session, HERO_EPISODE)
    hero_source = (hero_session / "qwen" / hero_annotation["image"][-1]).resolve()
    hero_destination = output / "assets/hero.jpg"
    hero_destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(hero_source, hero_destination)

    metadata = {
        "generatedFrom": DAY,
        "coordinateFrame": {
            "source": "FAST-LIO body / inverted MID360 IMU",
            "output": "vehicle base_link at D435i RGB origin",
            "axes": "x=forward, y=left, z=up",
            "sourceToChildXyzM": EXPECTED_SOURCE_TO_CHILD_XYZ.tolist(),
            "sourceToChildRpyDeg": EXPECTED_SOURCE_TO_CHILD_RPY_DEG.tolist(),
            "rotateOutputWorldWithChildAxes": True,
            "trajectoryQuaternionOrder": "wxyz",
            "dayFrame": "each session expressed in its first corrected base_link pose",
            "episodeFrame": "selected annotation anchor/current-frame base_link",
            "displayScale": "metric 1:1 on x, y, and z",
            "episodeCloud": "motion-compensated raw Livox, 0.05 m voxel, minimum 2 returns",
        },
        "primaryEpisode": episode_records[primary_index]["id"],
        "primaryFrames": primary_frames,
        "hero": {
            "episode": HERO_EPISODE,
            "instruction": hero_annotation["meta"]["instruction"],
            "waypoints": hero_annotation["meta"]["waypoints_px"],
            "image": "assets/hero.jpg",
        },
        "day": {
            "pointsFile": "data/day-points.bin",
            "pathsFile": "data/day-paths.bin",
            "rawPointCount": total_raw_points,
            "sampledPointCount": len(all_day_points),
            "episodes": total_episodes,
            "pathDistanceM": round(total_distance, 3),
            "durationS": round(total_duration, 3),
            "bounds": bounds(np.concatenate((all_day_points[:, :3], all_day_paths[:, :3]), axis=0)),
            "sessions": day_sessions,
        },
        "episodePointsFile": "data/episode-points.bin",
        "episodePathsFile": "data/episode-paths.bin",
        "episodes": episode_records,
    }
    (data_dir / "demo.json").write_text(
        json.dumps(metadata, indent=2, ensure_ascii=True) + "\n", encoding="utf-8"
    )
    print(
        f"Built preview: {total_raw_points} day-map points, "
        f"{total_episodes} episodes, {total_distance:.1f} m"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
