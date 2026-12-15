# R1 cohesive game art overhaul — implementation candidate
Approved source: original exact R1 stocker, public base ff44127a9775d1ce47c8231baae5a32207dc8c8e.
## Implementation checklist
- [x] Stocking robots: extra curled cyan mustache conformed to actual visor mesh; original R1 GLB bytes retained.
- [x] Mike: actual R1 helmet, arms and mustache, Blender-authored stationary pedestal/torso.
- [x] Broken/wrecked robots: reused actual R1 torso, base, helmet, mustache; existing recoil spring and gameplay unchanged.
- [x] Crab: smoother organic chitin, shell relief and tint; no mechanical components, original rig retained.
- [x] Portraits: matching rounded silhouette, cyan face and additional mustache.
- [x] Shelving: continuous molded board and rail, rounded uprights/endcaps, white enamel and orange accents, original instance placement and distant LOD.
- [x] Stocked products: rounded cereal carton, smoother bottles/cans, original brand labels and dimensions.
- [x] Shipping and unstocked inventory: R1 carton finish, softened square kraft geometry, tape and receiving labels; pallet edges.
- [x] Equipment: full-three-axis round-over on casings, conveyor frames, transfer bridges, claws, ladders, platforms, carts, pallet jack, checkout and receiving; functional geometry and pivots maintained in code.
- [x] Environment: walls, floors, window and door frames, ceiling trim and ducts, kiosks, service and travel fixtures, warehouse utility fixtures.
- [x] Bathroom: rounded fixture housings, recessed basin bevel, partitions, tiles, door material, existing graffiti and sign retained.
- [x] Final material/lighting and UI palette: enamel, graphite, tangerine, cyan; warm probe and clean flooring; safety colors and readable text remain.
- [x] Watermark investigation: no Blender Bridge watermark or embedded Bridge viewer found in index.html or game source/search. Bridge viewport capture itself includes branding. No third-party watermark bypass or blanket element hiding added. Standalone public game should not include it; verify in actual browser later.
- [x] Saved complete Blender source kit MM_R1_World_Style_Complete_Kit.blend, including 409 source meshes and separate stocker detail scene. Original source scenes retained. Game uses exact R1 GLB plus actual Blender tangent-normal shared mesh, adapted to existing dimensions, and previous authored model recipes; not a separate full GLB for every individual prop.
- [x] Prepared updated browser visual assertions and tests/r1-world-style.qa.mjs.
## Explicit release gates — NOT EXECUTED
- [ ] User authorizes 30 combined gameplay tests and full Chromium regression.
- [ ] Fix any failures, review screenshots and performance, verify saves and all 144000 positions.
- [ ] Merge exact verified build into public hosting branch and confirm deployment.
No test results or visual quality claims beyond Blender source inspection. No workflow trigger added for this branch during implementation. Keep approved public R1 release and V7 backup unchanged until user authorizes testing and release.
