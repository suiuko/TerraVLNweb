# TerraVLN (V0.1) — GitHub Project Showcase

Interactive GitHub Pages showcase for **TerraVLN V0.1**, a multi-season real-world outdoor vision-language navigation dataset collected on a wheeled robot.

**Live showcase:** https://suiuko.github.io/TerraVLNweb/

## Audited Corpus Scope (V0.1)

Metrics on this preview summarize the **audited on-disk subset** (`36` reviewed ROS bags, `1.73 TB`, spanning Nov 2025 – Aug 2026, including `31` canonical Z-up Point-LIO sessions covering `25.3 km`, `1,833` episodes, and `12,000` grounded VLM task rows). An additional unreviewed batch of raw captures is currently undergoing audit and curation.

## What the Showcase Includes

Only compact, checkpoint-free derived preview assets are committed so GitHub Pages serves the full interactive experience directly:

- **Live 3D Stitched Campus Hero + 28-Session 3D Atlas (`component_000`)**: 180,000 displayed points sampled from 20.58M fused LiDAR points (65 verified registration edges), with Surface Semantics (`Traversable`, `Grass`, `Buildings`, `Structure`) vs. Elevation coloring, a toggleable 10-class 3D static object landmark layer (26,000 sampled / 254k fused points), and all 28 seasonal robot trajectories (`22.43 km`).
- **Stitched Campus Big Map**: Georeferenced 28-session satellite overlay, metric global top-down atlas, and navigation surface semantic top-down map with fullscreen lightbox inspection.
- **Continuous Driving Reels & RGB-D Playback**: Web-optimized H.264 synchronized RGB + Depth pseudocolor playback alongside 4 continuous multi-season outdoor driving clips.
- **Synchronized 5 cm Local Episode Explorer**: 4 motion-compensated 5 cm voxel episodes (60,000 points each) with a 3D `base_link` triad, `Driver POV` / `3D Iso` / `Top BEV` camera presets, and interactive RGB pixel waypoint highlighting.
- **Multi-Season Maneuver Gallery & Training Unit**: 6 diverse Left / Straight / Right samples across April, May, and August, plus a 4-frame chronological sequence player, tensor schema, and live JSON / asset-tree inspector.

No raw ROS bags, uncompressed depth sequences, model weights, adapters, or checkpoints are included.

## Customizing Links, Authors & BibTeX

Edit [`src/site-config.js`](src/site-config.js) to update authors, affiliations, Paper / Toolkit / Dataset URLs, roadmap items, or BibTeX. Empty URLs render cleanly as `Soon` pills and automatically become live links once populated.

## Run Locally

```bash
npm ci
npm run dev
```

Build the production bundle with `npm run build`. On exFAT or non-symlink mounts, install with `npm ci --no-bin-links` and invoke `node ./node_modules/vite/bin/vite.js` (or `vite.js build` / `vite.js preview`).

Pushes to `main` deploy automatically to GitHub Pages via [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Rebuild Preview Assets

On the local workstation with the audited VLN directories mounted:

```bash
# 1. Export stitched 28-session 3D campus cloud, big maps, web videos, and gallery
python3 scripts/build_terravln_assets.py

# 2. Optional: rebuild 5 cm dense local episode point clouds (requires rosbags)
export VLN_SOURCE_ROOT=/media/zgj/data16T/VLN
python3 scripts/build_dense_lidar_preview.py
python3 scripts/build_demo_assets.py
```

## Coordinate Calibration

The Livox MID-360 is physically mounted upside down (`X` forward, `Y` right, `Z` down). The calibrated extrinsic converts sensor coordinates to the D435i RGB `base_link` frame (`X` forward, `Y` left, `Z` up) while retaining Point-LIO's gravity-aligned Z-up world without applying a second world rotation:

```text
source_to_child_xyz = [-0.009018516333866543, -0.04556812003983307, -0.03450206556781347] m
source_to_child_rpy = [180.0, 0.0, 0.0] deg
```
