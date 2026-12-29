/**
 * Centralized project showcase configuration for TerraVLN (V0.1).
 * Update authors, affiliations, Paper / Code / Dataset URLs, and BibTeX here
 * as upcoming releases go public.
 */

export const SITE_CONFIG = {
  project: {
    name: "TerraVLN",
    version: "V0.1",
    badge: "Continuous Outdoor Vision-Language Navigation · V0.1",
    title: "TerraVLN",
    subtitle:
      "Multi-season real-world outdoor navigation unifying calibrated 3D LiDAR maps, continuous RGB-D traversal, and language-grounded waypoint supervision.",
    auditNote:
      "Metrics below summarize the audited on-disk subset (36 reviewed ROS bags, Nov 2025 – Aug 2026); an additional unreviewed batch of raw captures is currently undergoing curation.",
    repoUrl: "https://github.com/suiuko/TerraVLNweb",
    pagesUrl: "https://suiuko.github.io/TerraVLNweb/",
    authors: [
      {
        name: "TerraVLN Contributors",
        affiliation: "1",
        url: "https://github.com/suiuko/TerraVLNweb",
      },
    ],
    affiliations: [
      {
        id: "1",
        label: "Real-World Wheeled-Robot Navigation Corpus · Public Preview V0.1",
      },
    ],
  },

  links: {
    github: {
      label: "GitHub",
      icon: "github",
      url: "https://github.com/suiuko/TerraVLNweb",
    },
    paper: {
      label: "Paper",
      icon: "file-text",
      url: "",
      note: "Soon",
    },
    code: {
      label: "Toolkit",
      icon: "code-2",
      url: "",
      note: "Soon",
    },
    dataset: {
      label: "Dataset",
      icon: "database",
      url: "",
      note: "Soon",
    },
  },

  stats: [
    { value: 28, decimals: 0, suffix: "", label: "Fused sessions", detail: "Unified 3D campus atlas" },
    { value: 20.6, decimals: 1, suffix: "M", label: "Stitched points", detail: "0.2 m voxel global cloud" },
    { value: 36, decimals: 0, suffix: "", label: "Audited bags", detail: "1.73 TB verified on disk" },
    { value: 25.3, decimals: 1, suffix: " km", label: "Mapped routes", detail: "31 canonical Z-up runs" },
    { value: 1833, decimals: 0, suffix: "", label: "Episodes", detail: "215k continuous frames" },
    { value: 12000, decimals: 0, suffix: "", label: "VLM task rows", detail: "6,000 multi-frame windows" },
  ],

  releaseRoadmap: [
    {
      title: "TerraVLN V0.1 Showcase",
      status: "live",
      badge: "Live now",
      description:
        "Interactive 28-session stitched 3D campus atlas (geometry + surface semantics + 10-class landmarks), georeferenced satellite map, continuous RGB-D & RGB driving reels, and 5 cm dense local episodes.",
      actionLabel: "GitHub repository",
      actionUrl: "https://github.com/suiuko/TerraVLNweb",
    },
    {
      title: "Full Audited Corpus & Manifests",
      status: "upcoming",
      badge: "In curation",
      description:
        "Complete split manifests, verified Z-up LeRobot & NavDP training views, and integration of remaining unreviewed captures after audit.",
    },
    {
      title: "Paper & Benchmark Suite",
      status: "upcoming",
      badge: "Coming soon",
      description:
        "Technical specification, multi-session mapping & calibration details, and continuous outdoor VLN evaluation protocols.",
    },
    {
      title: "Processing & Loader Toolkit",
      status: "upcoming",
      badge: "Coming soon",
      description:
        "Open-source ROS bag synchronization, extrinsic verification, multi-session registration, and dual-level training loaders.",
    },
  ],

  commands: {
    local: `git clone https://github.com/suiuko/TerraVLNweb.git
cd TerraVLNweb
npm ci
npm run dev`,
    rebuild: `# Rebuild stitched 28-session atlas, maps, videos & gallery
python3 scripts/build_terravln_assets.py

# Rebuild 5 cm dense local episode point clouds (requires rosbags)
export VLN_SOURCE_ROOT=/path/to/VLN
python3 scripts/build_dense_lidar_preview.py
python3 scripts/build_demo_assets.py
npm run build`,
  },

  assetTree: `public/
├── data/
│   ├── terravln.json          # 28-session atlas, maps, videos & gallery metadata
│   ├── campus-points.bin      # 180,000 float32 [x, y, z, surface_class] pts
│   ├── campus-objects.bin     # 26,000 float32 10-class 3D landmark pts
│   ├── campus-paths.bin       # 28 multi-session fused trajectories (22.4 km)
│   ├── demo.json              # 5 cm dense local episode metadata & extrinsics
│   ├── episode-points.bin     # 4 × 60,000 motion-compensated local LiDAR pts
│   └── episode-paths.bin      # Anchor-frame future robot trajectories
└── assets/
    ├── maps/                  # Stitched satellite, top-down & semantic big maps
    ├── videos/                # Continuous RGB-D + 4 multi-season driving reels
    ├── gallery/               # 6 multi-season Left / Straight / Right frames
    ├── episodes/              # 4 local episode anchor RGB frames (640 × 480)
    └── sample/                # 4 chronological history frames (t-3 … t0)`,

  bibtex: `@misc{terravln2026,
  title        = {TerraVLN: Multi-Season Real-World Outdoor Vision-Language Navigation Dataset},
  author       = {TerraVLN Contributors},
  year         = {2026},
  howpublished = {\\url{https://suiuko.github.io/TerraVLNweb/}},
  note         = {Version 0.1 public preview; audited on-disk subset with full release forthcoming}
}`,
};
