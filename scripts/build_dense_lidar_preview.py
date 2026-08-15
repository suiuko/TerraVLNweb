#!/usr/bin/env python3
"""Build private, motion-compensated LiDAR caches for the public episode preview."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import numpy as np

if __package__:
    from .build_demo_assets import (
        EXPECTED_SOURCE_TO_CHILD_RPY_DEG,
        EXPECTED_SOURCE_TO_CHILD_XYZ,
        SESSIONS,
        load_annotation,
        quaternion_wxyz_to_matrix,
        resolve_anchor_raw_index,
    )
else:
    from build_demo_assets import (
        EXPECTED_SOURCE_TO_CHILD_RPY_DEG,
        EXPECTED_SOURCE_TO_CHILD_XYZ,
        SESSIONS,
        load_annotation,
        quaternion_wxyz_to_matrix,
        resolve_anchor_raw_index,
    )


VOXEL_SIZE_M = 0.05
MIN_VOXEL_COUNT = 2
MIN_RANGE_M = 0.5
MAX_RANGE_M = 35.0
LOCAL_BOUNDS_M = np.array([[-8.0, 40.0], [-22.0, 22.0], [-3.0, 8.0]])
SELF_BOX_M = np.array([[-0.5, 0.1], [-0.2, 0.2], [-0.7, 0.3]])
COORDINATE_FRAME = "selected annotation anchor/current-frame base_link"


def parse_args() -> argparse.Namespace:
    default_source = Path(os.environ.get("VLN_SOURCE_ROOT", "/media/zgj/data16T/VLN"))
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=default_source)
    parser.add_argument("--cache-root", type=Path)
    parser.add_argument(
        "--session",
        action="append",
        choices=[session_id for session_id, _, _ in SESSIONS],
        help="Rebuild one session; repeat to select more than one.",
    )
    return parser.parse_args()


def load_lidar_to_body(config_path: Path) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    config = json.loads(config_path.read_text(encoding="utf-8"))
    body_to_lidar = np.asarray(config["body_to_lidar"], dtype=np.float64)
    if body_to_lidar.shape != (4, 4):
        raise ValueError(f"invalid body_to_lidar shape: {body_to_lidar.shape}")

    rotation_body_to_lidar = body_to_lidar[:3, :3]
    translation_body_to_lidar = body_to_lidar[:3, 3]
    rotation_lidar_to_body = rotation_body_to_lidar.T
    translation_lidar_to_body = -rotation_lidar_to_body @ translation_body_to_lidar
    expected_rotation = np.diag([1.0, -1.0, -1.0])
    if not np.allclose(rotation_lidar_to_body, expected_rotation, atol=1e-8):
        raise ValueError("body_to_lidar does not contain the calibrated 180-degree X rotation")
    if not np.allclose(translation_lidar_to_body, EXPECTED_SOURCE_TO_CHILD_XYZ, atol=1e-8):
        raise ValueError(
            "body_to_lidar inverse translation does not match source_to_child_xyz: "
            f"{translation_lidar_to_body.tolist()}"
        )
    return rotation_lidar_to_body, translation_lidar_to_body, body_to_lidar


def unpack_points(message: object) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    packed = np.fromiter(
        (
            value
            for point in message.points
            for value in (point.x, point.y, point.z, point.offset_time, point.tag)
        ),
        dtype=np.float64,
        count=len(message.points) * 5,
    ).reshape(-1, 5)
    return packed[:, :3], packed[:, 3], packed[:, 4].astype(np.uint8)


def interpolate_poses(
    point_times: np.ndarray,
    trajectory_times: np.ndarray,
    positions: np.ndarray,
    quaternions: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    right = np.searchsorted(trajectory_times, point_times, side="right")
    right = np.clip(right, 1, len(trajectory_times) - 1)
    left = right - 1
    span = np.maximum(trajectory_times[right] - trajectory_times[left], 1e-9)
    alpha = ((point_times - trajectory_times[left]) / span)[:, None]

    interpolated_positions = positions[left] + alpha * (positions[right] - positions[left])
    q0 = quaternions[left]
    q1 = quaternions[right].copy()
    q1[np.sum(q0 * q1, axis=1) < 0.0] *= -1.0
    interpolated_quaternions = q0 + alpha * (q1 - q0)
    interpolated_quaternions /= np.linalg.norm(interpolated_quaternions, axis=1, keepdims=True)
    return interpolated_positions, interpolated_quaternions


def rotate_vectors_wxyz(quaternions: np.ndarray, vectors: np.ndarray) -> np.ndarray:
    vector_part = quaternions[:, 1:]
    uv = np.cross(vector_part, vectors)
    uuv = np.cross(vector_part, uv)
    return vectors + 2.0 * (quaternions[:, :1] * uv + uuv)


def voxelize(points: np.ndarray) -> tuple[np.ndarray, int]:
    keys = np.floor(points / VOXEL_SIZE_M).astype(np.int32)
    _, inverse, counts = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
    sums = np.column_stack(
        [np.bincount(inverse, weights=points[:, axis]) for axis in range(3)]
    )
    kept = counts >= MIN_VOXEL_COUNT
    centers = sums[kept] / counts[kept, None]
    return centers.astype(np.float32), int(np.count_nonzero(~kept))


def build_session_cache(
    source_root: Path,
    cache_root: Path,
    session_id: str,
    episode_id: int,
    rotation_lidar_to_body: np.ndarray,
    translation_lidar_to_body: np.ndarray,
    body_to_lidar: np.ndarray,
) -> None:
    try:
        from rosbags.rosbag1 import Reader
        from rosbags.typesys import Stores, get_typestore, get_types_from_msg
    except ImportError as error:
        raise RuntimeError(
            "Install the 'rosbags' Python package to build dense previews"
        ) from error

    session_dir = source_root / "VLNDATA/output_4frames" / session_id
    with np.load(session_dir / "cache/trajectory_test.npz") as archive:
        trajectory_times = archive["timestamps"].astype(np.float64)
        positions = archive["positions"].astype(np.float64)
        quaternions = archive["quaternions"].astype(np.float64)
    with np.load(session_dir / "cache/aligned.npz", allow_pickle=True) as archive:
        aligned_times = archive["timestamps"].astype(np.float64)
        aligned_indices = archive["traj_indices"].astype(np.int64)
    with np.load(session_dir / "cache/episodes.npz", allow_pickle=True) as archive:
        episode = list(archive["episodes"])[episode_id]

    annotation = load_annotation(session_dir, episode_id)
    anchor_index = resolve_anchor_raw_index(aligned_indices, episode, annotation)
    episode_end_index = int(episode["end_idx"])
    absolute_offset = float(np.median(aligned_times - trajectory_times[aligned_indices]))
    absolute_trajectory_times = trajectory_times + absolute_offset
    anchor_time = float(absolute_trajectory_times[anchor_index])
    episode_end_time = float(absolute_trajectory_times[episode_end_index])
    current_position = positions[anchor_index]
    current_rotation = quaternion_wxyz_to_matrix(quaternions[anchor_index])

    bag_paths = sorted((session_dir / "cache").glob("*.bag"))
    if len(bag_paths) != 1:
        raise ValueError(f"{session_id}: expected one filtered bag, found {len(bag_paths)}")
    bag_path = bag_paths[0]
    typestore = get_typestore(Stores.ROS1_NOETIC)
    chunks: list[np.ndarray] = []
    message_count = raw_point_count = filtered_point_count = 0

    with Reader(bag_path) as reader:
        connections = [
            connection
            for connection in reader.connections
            if connection.topic == "/livox/lidar"
        ]
        if len(connections) != 1:
            raise ValueError(f"{session_id}: expected one /livox/lidar connection")
        connection = connections[0]
        typestore.register(get_types_from_msg(connection.msgdef.data, connection.msgtype))
        start_ns = int((anchor_time - 0.2) * 1e9)
        stop_ns = int((episode_end_time + 0.3) * 1e9)
        for _, _, rawdata in reader.messages(
            connections=connections,
            start=start_ns,
            stop=stop_ns,
        ):
            message = typestore.deserialize_ros1(rawdata, connection.msgtype)
            lidar_points, offsets_ns, tags = unpack_points(message)
            message_count += 1
            raw_point_count += len(lidar_points)

            scan_start = float(message.header.stamp.sec) + (
                float(message.header.stamp.nanosec) * 1e-9
            )
            point_times = scan_start + offsets_ns * 1e-9
            ranges = np.linalg.norm(lidar_points, axis=1)
            valid = (
                np.isfinite(lidar_points).all(axis=1)
                & (point_times >= anchor_time)
                & (point_times <= episode_end_time)
                & (ranges >= MIN_RANGE_M)
                & (ranges <= MAX_RANGE_M)
                & np.isin(tags & 0x30, (0x00, 0x10))
            )
            if not np.any(valid):
                continue
            lidar_points = lidar_points[valid]
            point_times = point_times[valid]

            body_points = lidar_points @ rotation_lidar_to_body.T + translation_lidar_to_body
            inside_self = np.logical_and.reduce(
                (
                    body_points[:, 0] >= SELF_BOX_M[0, 0],
                    body_points[:, 0] <= SELF_BOX_M[0, 1],
                    body_points[:, 1] >= SELF_BOX_M[1, 0],
                    body_points[:, 1] <= SELF_BOX_M[1, 1],
                    body_points[:, 2] >= SELF_BOX_M[2, 0],
                    body_points[:, 2] <= SELF_BOX_M[2, 1],
                )
            )
            body_points = body_points[~inside_self]
            point_times = point_times[~inside_self]
            if not len(body_points):
                continue

            point_positions, point_quaternions = interpolate_poses(
                point_times,
                absolute_trajectory_times,
                positions,
                quaternions,
            )
            world_points = rotate_vectors_wxyz(point_quaternions, body_points) + point_positions
            local_points = (world_points - current_position) @ current_rotation
            in_bounds = np.logical_and.reduce(
                (
                    local_points[:, 0] >= LOCAL_BOUNDS_M[0, 0],
                    local_points[:, 0] <= LOCAL_BOUNDS_M[0, 1],
                    local_points[:, 1] >= LOCAL_BOUNDS_M[1, 0],
                    local_points[:, 1] <= LOCAL_BOUNDS_M[1, 1],
                    local_points[:, 2] >= LOCAL_BOUNDS_M[2, 0],
                    local_points[:, 2] <= LOCAL_BOUNDS_M[2, 1],
                )
            )
            local_points = local_points[in_bounds]
            filtered_point_count += len(local_points)
            if len(local_points):
                chunks.append(local_points.astype(np.float32))

    if not chunks:
        raise RuntimeError(f"{session_id}: no points survived filtering")
    dense_points, rejected_voxels = voxelize(np.concatenate(chunks, axis=0))
    cache_root.mkdir(parents=True, exist_ok=True)
    output_path = cache_root / f"{session_id}_episode_{episode_id:03d}.npz"
    np.savez_compressed(
        output_path,
        points=dense_points,
        session_id=np.array(session_id),
        episode_id=np.int64(episode_id),
        anchor_raw_index=np.int64(anchor_index),
        coordinate_frame=np.array(COORDINATE_FRAME),
        voxel_size_m=np.float64(VOXEL_SIZE_M),
        min_voxel_count=np.int64(MIN_VOXEL_COUNT),
        source_to_child_xyz=EXPECTED_SOURCE_TO_CHILD_XYZ,
        source_to_child_rpy_deg=EXPECTED_SOURCE_TO_CHILD_RPY_DEG,
        body_to_lidar=body_to_lidar,
        motion_compensation=np.array("per-point timestamp + interpolated Point-LIO pose"),
        source_bag=np.array(bag_path.name),
        source_messages=np.int64(message_count),
        source_raw_points=np.int64(raw_point_count),
        filtered_points=np.int64(filtered_point_count),
        rejected_voxels=np.int64(rejected_voxels),
        local_bounds_m=LOCAL_BOUNDS_M,
    )
    print(
        f"{session_id} episode {episode_id}: {message_count} scans, "
        f"{filtered_point_count:,} filtered points -> {len(dense_points):,} voxels"
    )


def main() -> int:
    args = parse_args()
    cache_root = args.cache_root or args.source_root / "VLNDATA/web_preview_cache"
    config_path = (
        args.source_root
        / "DATAMAKE/lowlevel/configs/camera_config_body_rgb_20260327.json"
    )
    rotation, translation, body_to_lidar = load_lidar_to_body(config_path)
    selected = set(args.session or [session_id for session_id, _, _ in SESSIONS])
    for session_id, _, episode_id in SESSIONS:
        if session_id in selected:
            build_session_cache(
                args.source_root,
                cache_root,
                session_id,
                episode_id,
                rotation,
                translation,
                body_to_lidar,
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
