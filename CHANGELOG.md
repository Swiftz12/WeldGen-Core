# Changelog

## 0.3.0

- Reuse the original WeldGen CAD geometry engine for STEP/IGES imports, surface reconstruction and weld candidate detection.
- Add a local 3D studio, orbit-to-surface camera, weld selection and selected-candidate JSON export.
- Preserve the existing OBJ/JSON detector, add regression coverage for CAD import and selection, and restrict the studio server to local static assets.
- Introduce pinned OpenCascade WASM and Three.js dependencies; no private industrial geometry or calibration data is included.

## 0.2.0

- Import triangulated Wavefront OBJ with explicit unit conversion and object/group separation.
- Inspect mesh topology for open boundaries, non-manifold edges, inconsistent face winding, duplicate positions and degenerate triangles.
- Add a synthetic OBJ fixture and regression coverage for import, diagnostics and the CLI.
- Preserve the existing indexed JSON format and geometric candidate API.

## 0.1.0

- Initial dependency-free geometric fillet-seam candidate detector and JSON CLI.
