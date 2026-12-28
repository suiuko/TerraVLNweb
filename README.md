# VLNdata — GitHub Project Showcase

Interactive GitHub Pages showcase and dataset preview for **VLNdata**, a continuous real-world vision-language navigation dataset collected on a wheeled robot.

**Live showcase:** https://suiuko.github.io/VLNdataweb/

## What the showcase includes

The public site intentionally bundles only a compact, checkpoint-free derived preview so GitHub Pages can serve it directly without access to the private dataset:

- **Full-day 3D Point-LIO atlas (`2026-04-23`)**: 4 mapped sessions (198,197 metric points) with smooth camera fly-to, 3D / Top-Down / Oblique presets, Session vs. Elevation coloring, trajectory toggle, point-size scaling, and fullscreen mode.
- **Synchronized Episode Explorer**: 4 cropped 15-second episodes (`E10`, `E16`, `E44`, `E36`) pairing dense motion-compensated 5 cm LiDAR maps (with a 3D `base_link` robot triad, Driver POV / 3D Iso / Top BEV views, and Height / Range coloring) alongside current `640 × 480` RGB frames, natural-language instructions, and interactive pixel waypoints.
- **Minimum Training Unit**: 4 chronological RGB observations (`t-3` … `t0`) with sequence playback, tensor schema table, and live JSON / asset-tree inspector.
- **Calibration, Quick Start & Citation**: Verified MID-360 → D435i `base_link` extrinsic diagram, local run/rebuild snippets, release roadmap, and one-click BibTeX copy.

No ROS bags, depth sequences, complete trajectories, training predictions, base models, adapters, or checkpoints are included.

## Updating project links, authors, and BibTeX

All showcase metadata—authors, affiliations, Paper / Code / Dataset URLs, release roadmap items, and BibTeX citation—is centralized in [`src/site-config.js`](src/site-config.js). Once a paper, toolkit, or dataset URL is filled in, the corresponding hero pill automatically switches from `Coming soon` to a live link.

## Run locally

```bash
npm ci
npm run dev
```

Build the production site with:

```bash
npm run build
```

> **Note for exFAT / non-symlink mounts:** If developing on a filesystem that does not support symlinks, install with `npm ci --no-bin-links` and run `node ./node_modules/vite/bin/vite.js` (or `vite.js build`). GitHub Actions deploys automatically on pushes to `main` via [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Rebuild preview assets

The generated preview files in `public/data/` and `public/assets/` are committed so GitHub Pages does not need access to the private dataset. Rebuild them only on a machine with the organized VLN workspace:

```bash
export VLN_SOURCE_ROOT=/media/zgj/data16T/VLN
python3 scripts/build_dense_lidar_preview.py
python3 scripts/build_demo_assets.py
```

The dense rebuild requires the Python `rosbags` package. It reads only the selected 15-second windows from the four filtered Livox bags, applies the calibrated inverse `body_to_lidar` transform, and motion-compensates each point with its Livox `offset_time` and interpolated Point-LIO pose. Private 5 cm voxel caches are written to `VLNDATA/web_preview_cache`; they are not committed. The public build keeps at most 60,000 real points per comparison episode and does not synthesize or interpolate geometry.

The source day is `2026-04-23`. All four bags from that date have processed Point-LIO map caches. Session maps retain their metric scale and are arranged as an atlas because each Point-LIO process initializes its own local frame.

## Coordinate calibration

The MID-360 is mounted upside down. `DATAMAKE` converts its FAST-LIO source/body frame to the vehicle frame whose origin is the D435i RGB camera and whose axes are `x=forward`, `y=left`, `z=up`:

```text
source_to_child_xyz = [-0.009018516333866543, -0.04556812003983307, -0.03450206556781347] m
source_to_child_rpy = [180.0, 0.0, 0.0] deg
rotate_output_world_with_child_axes = true
```

`scripts/build_demo_assets.py` refuses caches without this exact calibration metadata. The cached cloud is not rotated by the fixed extrinsic a second time. Instead, each day map is expressed in its first corrected `base_link` pose and each local episode uses `R_world_base.T @ (p_world - t_world_base)` from the corrected trajectory quaternion (`wxyz`). Episode maps use the annotation's current RGB anchor rather than the start of the 15-second segment. The browser renders all three axes at a metric 1:1 scale; it does not exaggerate elevation.
