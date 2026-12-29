# WeldGen Core

**Offline 3D seam-candidate discovery for indexed meshes.** A compact, dependency-free research library for geometric inspection of assemblies. It is not a robot controller.

## Quick start

Requires Node.js 22 or newer. No runtime packages or CAD vendor SDKs are needed.

    npm test
    npm run demo
    node src/cli.mjs examples/t-joint.json

The synthetic T-joint example returns four fillet candidates: two 60 mm edges and two 10 mm edges.

## Import a Wavefront OBJ

Export your own geometry as triangulated OBJ from CAD or a mesh editor. Keep each physical part as a separate object (an OBJ o record), preserve shared position indices and use consistent outward normals. This offline import does not modify the source file.

    node src/cli.mjs examples/t-joint.obj --units mm
    node src/cli.mjs examples/t-joint.obj --units mm --inspect

OBJ has no standard unit convention, so choose mm, cm, m or in explicitly. Use --split group only when g records genuinely identify separate physical bodies. The diagnostic report identifies boundary edges, non-manifold edges, conflicting face winding, duplicate vertex positions, and degenerate triangles. Inspect mode reports issues without running detection. Diagnostic counts are not proof that the geometry is valid or safe.

The current OBJ importer accepts triangular faces only, including negative position indices and slash-form face references. Triangulate n-gons before export. Texture, material and normal declarations are ignored; geometry normals are calculated from face winding. The library does not automatically repair the mesh.

## API

    import { detectSeams } from "./src/index.mjs";
    const candidates = detectSeams(bodies, { maxGap: 0.5, minLength: 5 });

Each body has a unique string id, vertices as [x,y,z] millimetre triples, and triangles as indexes into the vertices. Neighboring faces must share vertex indexes, and triangles must consistently wind outward. See examples/t-joint.json for a complete generated assembly.

The package also exports parseOBJ and inspectMesh from weldgen-core/mesh-io (or ./src/mesh-io.mjs locally). parseOBJ returns the assembly in mm; inspectMesh returns one topology report per body.

Each result contains sourceBody, targetBody, start, end, length, gap, jointAngle, baseNormal, sideNormal and classification. Candidate coordinates are projected onto the target face.

## Method

1. Build topological edge adjacency for each mesh.
2. Select shared edges with a configurable sharpness angle.
3. Reject distant bodies and triangles using bounding boxes, then identify oriented opposing contact faces and compatible side angles across different bodies.
4. Analytically clip projected edges against each target triangle using linear half-plane constraints.
5. Union overlapping coplanar intervals. Preserve separated support regions and filter by length.

Unlike fixed-step point sampling, analytic clipping can detect short support intervals between sample points. Results are geometric hypotheses, not fabrication decisions.

## Configuration (millimetres, degrees)

| Option | Default | Description |
|---|---:|---|
| maxGap | 0.5 | Maximum nominal positive face separation |
| planeTolerance | 0.05 | Plane slack and maximum endpoint gap variation |
| minLength | 5 | Minimum clipped candidate length |
| minSharpAngle | 35 | Minimum source edge dihedral angle |
| minJointAngle | 45 | Minimum geometric interior joint angle |
| maxJointAngle | 135 | Maximum geometric interior joint angle |
| contactAngle | 15 | Maximum deviation from opposing normals |
| edgeTolerance | 0.000001 | Triangle clipping and interval union tolerance |

## Limitations and safety

- Handles straight fillet-like candidates on triangulated support surfaces, not curved seams, arbitrary butt joints, assembly semantics, occlusion, or physical weldability.
- Does not weld unwelded mesh vertices, heal nonmanifold topology, or merge across separate source edges. Consistent mesh winding is required.
- Bounding-box filtering reduces unnecessary narrow-phase work, but the initial implementation still iterates over target triangles; very large meshes need a spatial index and profiling.
- Numeric tolerances can produce ambiguous candidates. No claim is made about robot reach, collision clearance, torch orientation, welding parameters, structural integrity or certification.
- Output is for offline inspection only. Never execute it on industrial equipment. A qualified engineer must validate any downstream fabrication application separately.

## Contributing

See CONTRIBUTING.md. Issues describing reproducible geometric cases and synthetic fixtures are particularly useful.

## License

MIT. See LICENSE. No private customer files, robot programs, calibration, vendor code, or real production geometry are included.
