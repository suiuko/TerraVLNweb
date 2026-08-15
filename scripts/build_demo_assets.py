#!/usr/bin/env python3
"""Build a small, checkpoint-free public preview from the local VLN dataset."""

from __future__ import annotations

import argparse
import json
import math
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
MAX_DAY_POINTS_PER_SESSION = 18_000
MAX_EPISODE_POINTS = 8_000
EPISODE_CROP_RADIUS_M = 18.0
HERO_SESSION = "dataset_2026_04_23_184919_002"
HERO_EPISODE = 9


def parse_args() -> argparse.Namespace:
    default_source = Path(os.environ.get("VLN_SOURCE_ROOT", "/media/zgj/data16T/VLN"))
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=default_source)
    parser.add_argument(
        "--output-root",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "public",
    )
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


def localize_episode(points: np.ndarray, path: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    origin = path[0].copy()
    tangent_index = min(20, len(path) - 1)
    tangent = path[tangent_index, :2] - path[0, :2]
    heading = math.atan2(float(tangent[1]), float(tangent[0]))
    cosine = math.cos(heading)
    sine = math.sin(heading)

    def transform(values: np.ndarray) -> np.ndarray:
        shifted = values - origin
        output = shifted.copy()
        output[:, 0] = cosine * shifted[:, 0] + sine * shifted[:, 1]
        output[:, 1] = -sine * shifted[:, 0] + cosine * shifted[:, 1]
        return output

    path_xy = path[:, :2]
    cloud_xy = points[:, :2]
    min_distance_sq = np.full(len(points), np.inf, dtype=np.float32)
    for path_point in path_xy[::4]:
        distance_sq = np.sum((cloud_xy - path_point) ** 2, axis=1)
        min_distance_sq = np.minimum(min_distance_sq, distance_sq)
    cropped = points[min_distance_sq <= EPISODE_CROP_RADIUS_M**2]
    return transform(cropped), transform(path)


def write_float32(path: Path, arrays: list[np.ndarray]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    np.concatenate(arrays, axis=0).astype("<f4", copy=False).tofile(path)


def main() -> int:
    args = parse_args()
    dataset_root = args.source_root / "VLNDATA/output_4frames"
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
            raw_cloud = archive["points"].astype(np.float32)
        with np.load(session_dir / "cache/trajectory_test.npz") as archive:
            raw_path = archive["positions"].astype(np.float32)
            timestamps = archive["timestamps"].astype(np.float64)
        with np.load(session_dir / "cache/episodes.npz", allow_pickle=True) as archive:
            episodes = list(archive["episodes"])

        center_xy = (np.quantile(raw_cloud[:, :2], 0.01, axis=0) + np.quantile(raw_cloud[:, :2], 0.99, axis=0)) / 2
        base_z = float(np.median(raw_path[:, 2]))
        cloud = deterministic_sample(raw_cloud, MAX_DAY_POINTS_PER_SESSION).copy()
        path = raw_path[::5].copy()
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
        episode_path = raw_path[int(episode["start_idx"]) : int(episode["end_idx"]) + 1]
        local_cloud, local_path = localize_episode(raw_cloud, episode_path)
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

        annotation = load_annotation(session_dir, selected_episode)
        current_source = (session_dir / "qwen" / annotation["image"][-1]).resolve()
        image_name = f"{label.replace(':', '')}-e{selected_episode:02d}.jpg"
        shutil.copy2(current_source, episode_asset_dir / image_name)
        episode_bounds = bounds(np.concatenate((local_cloud, local_path), axis=0))
        episode_records.append(
            {
                "id": episode_id,
                "sessionLabel": label,
                "episode": selected_episode,
                "pointOffset": episode_point_offset,
                "pointCount": len(local_cloud),
                "pathOffset": episode_path_offset,
                "pathCount": len(local_path),
                "distanceM": round(float(episode["distance"]), 3),
                "durationS": round(float(episode["duration"]), 3),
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
