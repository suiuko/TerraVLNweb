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
python3 scripts/build_demo_assets.py
```

The source day is 2026-04-23. All four bags from that date have processed
Point-LIO map caches. Session maps retain their metric scale but are arranged as
an atlas because each Point-LIO process initializes its own local frame.

## Run locally

```bash
npm install
npm run dev
```

Build the production site with `npm run build`. Pushes to `main` deploy through
the GitHub Pages workflow in `.github/workflows/pages.yml`.
