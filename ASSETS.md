# Studio assets

KennyOS works with its built-in scene alone. The optional studio pack loads after the first overview frame. The desktop, monitor aperture and interaction anchors are part of the app. The asset pack can be served below any Vite base path.

## Original files

| File in `public/studio-assets/` | Source and provenance | Purpose |
|---|---|---|
| `c-prism.glb` | Original KennyOS artwork. Authored in `src/studio/prismModel.ts`, exported with the installed Three.js exporter. | Replace the matching built-in sculpture at `anchor:c-prism`. |
| `walnut-color.jpg` | Original KennyOS texture, baked by `tools/bake-walnut.py`. | 1024 × 1024 sRGB base color. |
| `walnut-roughness.jpg` | Same original bake. | 1024 × 1024 linear grayscale roughness. |
| `walnut-normal.png` | Same original bake. | 1024 × 1024 linear tangent-space normal, positive Y. |

The wall photo at `src/assets/studio-wall-photo.jpg` was supplied by the owner for the studio frame. The owner explicitly approved public display of the photograph and its “That's Me” caption in Phase 4B and confirmed usage rights. The 720 x 960 production JPEG preserves the original framing and contains only a JFIF header, with no EXIF, GPS, XMP or private application metadata. For later imports record the author, source URL, license, download date and any modifications here. Keep work sources in their authoring tools, and ship reviewed exports from `public/studio-assets/`.

## Phase 4A asset notes

- The PITWALL display model is an original illustrative design authored in `src/studio/raceModel.ts`. The nose, sidepods, wings, suspension and display typography are created locally. Opaque parts share batched geometry and the tire assemblies are instanced. The model has no external files or real team marks.
- The C-PRISM GLB is re-exported from the original `src/studio/prismModel.ts` with revised metal and glass parameters. It has the same named parts, dimensions and procedural fallback. The glass uses tinted alpha and clearcoat on the shared environment, without a transmission pass.
- The exterior uses original generated terrain profiles. No suitable matched day and night photography is installed. The hardware enclosure, keyboard and mouse still use the existing authored geometry and shared material maps.

### Optional assets for a future production pass

| Asset | Required format and placement | Source and rights |
|---|---|---|
| Day reflection lighting | Linear RGB 2048 x 1024 Radiance HDR, at most 1.5 MB, in `public/studio-assets/day.hdr`. Match light entering from the left window and enable the entry in `src/studio/assetManifest.ts` after review. | Candidate for lighting reference only: [Blaubeuren Hillside](https://polyhaven.com/a/blaubeuren_hillside), Andreas Mischok, [Poly Haven CC0 license](https://polyhaven.com/license). Not downloaded or installed. |
| Night reflection lighting | Linear RGB 2048 x 1024 Radiance HDR, at most 1.5 MB, in `public/studio-assets/night.hdr`. Keep the indoor practical lighting separate and enable the existing manifest entry after review. | Original matched plate or vetted CC0 source. No matching night asset has been selected. |
| Matched exterior plates | A day and a night 2048 x 1024 equirectangular WebP pair, aimed at the same skyline and horizon, max 500 KB each. Reserve `public/studio-assets/exterior-day.webp` and `public/studio-assets/exterior-night.webp` for a reviewed integration. | Original shoot or commissioned plates with public web rights. No suitable matched source has been selected. |
| Optional replacement hardware | Original CAD-style GLBs with no external URI, baked normal/roughness at 1K, and the existing objects' coordinate system. Preserve the 2.16 × 1.215 monitor aperture exactly. Suggested paths are `public/studio-assets/monitor-enclosure.glb`, `keyboard.glb` and `mouse.glb`. | Commission or model in house. No third-party model has been selected. |

## Rebuild locally

```powershell
node tools/export-prism.mjs
python tools/bake-walnut.py
```

Use Node 24 with native TypeScript stripping and the project's installed Three.js. The texture bake uses Python with Pillow. Both tools write their named outputs locally. The app uses the checked-in files at runtime.

Blender authoring requires a local Blender 4.5 LTS or newer executable that can run in background mode with its bundled Python and glTF 2.0 exporter. Verify the path for the installed release with:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' --background --factory-startup --python-expr 'import bpy; print(bpy.app.version_string)'
```

## Replacement contract

- Export a self-contained glTF 2.0 binary with a Y-up, floor-level origin, applied scale and no external image or buffer URIs. Use web-ready PBR materials. The sculpture envelope is about 0.56 × 0.66 × 0.28 world units and `src/studio/assets.ts` validates it at load time. Preserve `prism-plinth`, `prism-titanium-spine`, `prism-upper-assembly`, and `prism-lower-assembly` as separate named nodes with authored pivots. Avoid real-time transmission.
- Keep the screen plane and its 2.16 × 1.215 unit aperture app-owned. A future monitor enclosure export must fit that aperture without blocking it at the close-up pose.
- Save material maps at 1K or smaller. To add baked contact occlusion to walnut, put a linear grayscale `walnut-ao.jpg` alongside the current maps and enable the AO slot in `src/studio/assetManifest.ts`. It uses the same UV layout. Static desk and floor contact layers already run independently of the texture pack.
- The studio ships analytical HDR light rigs for Day and Night. To use an optional HDRI, save a 1K equirectangular Radiance file as `day.hdr` or `night.hdr` here and enable its preset slot in `src/studio/assetManifest.ts`. The selected file loads only after reaching the studio or after switching to its preset. A prefiltered environment lights the materials. The visible window exterior uses separate parallax layers.
- Per-file caps in the manifest total 4,756,000 bytes across every slot. Keep map dimensions and caps intact when adding assets. Missing, unreadable, oversize, and misfitting files leave the corresponding built-in content active.

## Optional manual HDRIs

| Preset | CC0 source | Download | Destination |
|---|---|---|---|
| Day | [Poly Haven Studio](https://polyhaven.com/a/poly_haven_studio) | 1K Radiance HDR | `public/studio-assets/day.hdr` |
| Night reflection test | [Studio Small 09](https://polyhaven.com/a/studio_small_09) | 1K Radiance HDR | `public/studio-assets/night.hdr` |

The night recommendation is a neutral reflection pass. Keep the preset's warm task lamp and cool backdrop. Confirm the grade and reflection exposure before adopting either optional file.

## SKYRIFT

The current official SKYRIFT release is independently hosted at https://skyrift.kennyos.com/. Kenny's previously imported backup snapshot runs on the same origin at `/skyrift/` (`/skyrift/index.html`). Run `node tools/import-skyrift.mjs path/to/SKYRIFT.html` from the project root to regenerate `public/skyrift/`. The importer separates scripts, styles, WebP textures and Barlow fonts for the existing same-origin policy, synchronizes bilingual UI and navigation back to KennyOS, and preserves the game's credits and license notices. The studio loads only a scale model based on the game's quadrotor, with stationary blades for the display. The importer also maintains the same-origin desktop bridge and compact game layout; the desktop can lazily load this backup export using `/skyrift/index.html?embedded=1`. The public online version is loaded from its own deployment, with no mirrored current release. The old backup is shared by its own standalone and native routes.

## Development gallery

The owner supplied the two development photographs of PITWALL and Atlas Research for the left wall. The 1280 × 960 JPEG exports in `src/assets/` retain the original framing and omit EXIF and location data. KennyOS draws the English captions on separate 3D surfaces below the photographs.

## Soundtrack and gallery

The included soundtrack is “Kids” by Kyle Dixon & Michael Stein, from “Stranger Things, Volume One.” The owner supplied the recording in public/audio/kids.mp3. Vite copies it to the production build. VITE_KENNYOS_SOUNDTRACK_URL can select a different same-origin path. KennyOS also ships original interface and spatial sound effects.

The Modding gallery uses owner-provided GTA V screenshots as optimized WebP files. The original uploads remain local. The README studio image is an actual KennyOS browser capture.
