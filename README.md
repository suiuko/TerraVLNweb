# VLNdata Website

Static project and dataset preview for continuous real-world vision-language
navigation. The public site intentionally includes only a small derived demo:

- one full-day atlas built from four processed Point-LIO sessions;
- four cropped 15-second episode maps;
- four RGB frames for one minimum sample;
- one current frame and five pixel waypoints per comparison episode.

No ROS bags, depth sequences, complete trajectories, training predictions,
base models, adapters, or checkpoints are included.

## Build the preview assets

The generated preview files are committed so GitHub Pages does not need access
to the private dataset. Rebuild them only on a machine with the organized VLN
workspace:

```bash
export VLN_SOURCE_ROOT=/media/zgj/data16T/VLN
python3 scripts/build_dense_lidar_preview.py
python3 scripts/build_demo_assets.py
```

The dense rebuild requires the Python `rosbags` package. It reads only the
selected 15-second windows from the four filtered Livox bags, applies the
calibrated inverse `body_to_lidar` transform, and motion-compensates each point
with its Livox `offset_time` and interpolated Point-LIO pose. Private 5 cm voxel
caches are written to `VLNDATA/web_preview_cache`; they are not committed. The
public build keeps at most 60,000 real points per comparison episode and does
not synthesize or interpolate geometry.

The source day is 2026-04-23. All four bags from that date have processed
Point-LIO map caches. Session maps retain their metric scale but are arranged as
an atlas because each Point-LIO process initializes its own local frame.

## Coordinate calibration

The MID360 is mounted upside down. DATAMAKE converts its FAST-LIO source/body
frame to the vehicle frame whose origin is the D435i RGB camera and whose axes
are `x=forward`, `y=left`, `z=up`:

```text
source_to_child_xyz = [-0.009018516333866543, -0.04556812003983307, -0.03450206556781347] m
source_to_child_rpy = [180.0, 0.0, 0.0] deg
rotate_output_world_with_child_axes = true
```

`build_demo_assets.py` refuses caches without this exact calibration metadata.
The cached cloud is not rotated by the fixed extrinsic a second time. Instead,
each day map is expressed in its first corrected `base_link` pose and each local
episode uses `R_world_base.T @ (p_world - t_world_base)` from the corrected
trajectory quaternion (`wxyz`). Episode maps use the annotation's current RGB
anchor rather than the start of the 15-second segment. The browser renders all
three axes at a metric 1:1 scale; it does not exaggerate elevation.

## Run locally

```bash
npm install
npm run dev
```

Build the production site with `npm run build`. Pushes to `main` deploy through
the GitHub Pages workflow in `.github/workflows/pages.yml`.
