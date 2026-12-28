/**
 * Centralized project showcase configuration for VLNdata GitHub Pages.
 * Update URLs, authors, affiliations, and BibTeX here when releasing the paper,
 * toolkit, or full dataset.
 */

export const SITE_CONFIG = {
  project: {
    name: "VLNdata",
    badge: "Continuous Real-World VLN · Dataset Preview",
    title: "VLNdata",
    subtitle:
      "Language-grounded trajectories across long, continuous outdoor campus routes.",
    metaLine: "Wheeled Robot Corpus · RGB-D, Calibrated Livox MID-360 LiDAR & Point-LIO · 2026",
    repoOwner: "suiuko",
    repoName: "VLNdataweb",
    repoUrl: "https://github.com/suiuko/VLNdataweb",
    pagesUrl: "https://suiuko.github.io/VLNdataweb/",
    authors: [
      {
        name: "VLNdata Project Contributors",
        affiliation: "1",
        url: "https://github.com/suiuko/VLNdataweb",
      },
    ],
    affiliations: [
      {
        id: "1",
        label: "Continuous Outdoor Vision-Language Navigation Project · Public Preview (2026)",
      },
    ],
  },

  links: {
    github: {
      label: "GitHub",
      icon: "github",
      url: "https://github.com/suiuko/VLNdataweb",
      status: "live",
    },
    paper: {
      label: "Paper",
      icon: "file-text",
      url: "",
      status: "coming-soon",
      note: "Coming soon",
    },
    code: {
      label: "Code",
      icon: "code-2",
      url: "",
      status: "coming-soon",
      note: "Coming soon",
    },
    dataset: {
      label: "Dataset",
      icon: "database",
      url: "",
      status: "coming-soon",
      note: "Coming soon",
    },
  },

  stats: [
    { value: 24.44, decimals: 2, label: "hours", detail: "continuous runs" },
    { value: 97.5, decimals: 1, label: "kilometres", detail: "outdoor traversal" },
    { value: 104, decimals: 0, label: "ROS bags", detail: "raw captures" },
    { value: 4.4, decimals: 1, label: "TB raw", detail: "sensor streams" },
    { value: 5608, decimals: 0, label: "bank episodes", detail: "route segments" },
    { value: 90400, decimals: 0, label: "trajectory samples", detail: "grounded units" },
  ],

  releaseRoadmap: [
    {
      title: "Interactive GitHub Showcase",
      status: "live",
      badge: "Live now",
      description:
        "Browser-based 3D Point-LIO full-day atlas (2026-04-23), four dense 5 cm motion-compensated episode maps, RGB waypoint overlays, and a minimum 4-frame sample.",
      actionLabel: "View on GitHub",
      actionUrl: "https://github.com/suiuko/VLNdataweb",
    },
    {
      title: "Paper & Technical Report",
      status: "upcoming",
      badge: "Coming soon",
      description:
        "Complete dataset characterization, hardware & calibration specification, language annotation protocol, and continuous outdoor VLN evaluations.",
    },
    {
      title: "Processing & Benchmark Toolkit",
      status: "upcoming",
      badge: "Coming soon",
      description:
        "Synchronization scripts, extrinsic calibration utilities, trajectory bank builders, and reproducible data-loading & evaluation code.",
    },
    {
      title: "Full Dataset & Split Manifests",
      status: "upcoming",
      badge: "Coming soon",
      description:
        "Public download instructions, verified split manifests, multi-modal observation archives, and natural-language instruction annotations.",
    },
  ],

  commands: {
    local: `git clone https://github.com/suiuko/VLNdataweb.git
cd VLNdataweb
npm ci
npm run dev`,
    rebuild: `export VLN_SOURCE_ROOT=/path/to/VLN
python3 scripts/build_dense_lidar_preview.py
python3 scripts/build_demo_assets.py
npm run build`,
  },

  assetTree: `public/
├── data/
│   ├── demo.json            # Calibrated metadata, sessions & 4 episodes
│   ├── day-points.bin       # 198,197 float32 [x, y, z, session_id] pts
│   ├── day-paths.bin        # 4,672 float32 Point-LIO path poses
│   ├── episode-points.bin   # 4 × 60,000 dense motion-compensated pts
│   └── episode-paths.bin    # Local anchor-frame future trajectories
└── assets/
    ├── hero.jpg             # Episode 09 outdoor POV (640 × 480)
    ├── episodes/            # 4 current RGB frames (E10, E16, E44, E36)
    └── sample/              # 4 chronological frames (frame-0..3.jpg)`,

  bibtex: `@misc{vlndata2026,
  title        = {VLNdata: Continuous Real-World Vision-Language Navigation Dataset},
  author       = {VLNdata Project Contributors},
  year         = {2026},
  howpublished = {\\url{https://suiuko.github.io/VLNdataweb/}},
  note         = {Public GitHub showcase preview; paper, code, and dataset release coming soon}
}`,
};
