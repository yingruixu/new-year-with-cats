# Five Cats · 2027 — Cinematic Storybook Edition

A three-scene single-page greeting website with cinematic storybook lighting, layered illustrated backgrounds and placeholders for your own cat illustrations.

## Run locally
1. Extract the project folder.
2. Open it in VS Code.
3. Run `index.html` with Live Server (or any local static server).

## Add your cat illustrations
Place transparent PNG or WebP images in `assets/cats/` using these exact names:
- `xiaodeng.png`
- `nuannuan.png`
- `yeye.png`
- `tuantuan.png`
- `huahua.png`

Transparent full-body illustrations work best. The keepsake card composes the individual portraits automatically.

Optional music: place an MP3 at `assets/audio/bgm.mp3`.

## Files
- `index.html`: page structure and image slots
- `css/style.css`: base layout and components
- `css/storybook.css`: illustrated storybook styling
- `css/cinematic.css`: cinematic lighting, depth, vignette and presentation overrides
- `css/animation.css`: animation primitives
- `js/main.js`: scene and interaction behavior
- `js/greeting.js`: greeting-card export and copy behavior
- `assets/backgrounds/`: editable illustrated SVG scene backgrounds

The cinematic treatment is atmospheric rather than photorealistic: it combines illustrated backgrounds, restrained film lighting, depth, warm highlights and paper-like card styling. Replace the SVG background files with your own artwork at the same paths if you later create custom painted scene plates.

## Photorealistic Kyoto floor and rug

The Kyoto room now supports scanned 2K PBR maps for the wooden floor and green rug, plus instanced 3D pile fibers. To install the optional CC0 maps on Windows, run:

```powershell
.\scripts\download-pbr-materials.ps1
```

The photo-derived floor texture is included in `assets/materials/wood-floor-reference.svg`. See [assets/materials/README.md](assets/materials/README.md) for all optional PBR map installers.

The cat tree uses one small centered arch (0.40 × 0.82 scene units) and avoids misaligned extra doorways. Its cream and moss-green upholstery uses scanned Curly Teddy Natural PBR maps plus short tapered instanced pile fibers placed directly on visible mesh surfaces. The texture scale is enlarged for the scene camera so the scanned curls remain visible at normal viewing size. Install the maps on Windows with:

```powershell
.\scripts\download-curly-teddy-materials.ps1
```
