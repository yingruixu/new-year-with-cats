# Scene material assets

The wooden floor uses `wood-floor-reference.svg`, which contains a crop from the user's reference photo showing only the actual wood planks. It is loaded automatically. The photo crop is repeated over the entire 10.2 × 6.45 scene floor, so there is no need for a generic wood download.

The green rug uses the following optional ambientCG CC0 maps:

| Material | Asset | Files |
|---|---|---|
| Green woven rug | [Fabric 033](https://ambientcg.com/view?id=Fabric033) | `Fabric033_2K-JPG_Color.jpg`, `Fabric033_2K-JPG_NormalGL.jpg`, `Fabric033_2K-JPG_Roughness.jpg` |

## Install the rug material on Windows

From the repository root, run:

```powershell
.\scripts\download-pbr-materials.ps1
```

The script downloads and installs only the three maps used by the rug. The floor texture is already in this directory.

The scene keeps procedural fallback maps, so it can render if the optional rug maps are absent. ambientCG publishes Fabric 033 under CC0. The Color map is loaded as sRGB; NormalGL and Roughness are loaded as non-color data.

## Cat-tree plush material: Curly Teddy Natural

The cat tree uses the photo-scanned [Curly Teddy Natural PBR material from Poly Haven](https://polyhaven.com/a/curly_teddy_natural) for its cream and moss-green fleece surfaces. The material includes Diffuse, Normal GL, Roughness and Displacement maps. It is CC0.

From the repository root on Windows, run:

```powershell
.\scripts\download-curly-teddy-materials.ps1
```

This downloads the four 4K maps into this directory:

- `curly_teddy_natural_diff_4k.jpg`
- `curly_teddy_natural_nor_gl_4k.png`
- `curly_teddy_natural_rough_4k.jpg`
- `curly_teddy_natural_disp_4k.jpg`

The cat-tree materials use the scanned maps directly. The diffuse image contains the real curled fleece detail; the normal and displacement-derived bump maps add surface relief. The experimental shell-fur shader was removed to avoid visible layering artifacts. If the files are missing, the scene falls back to plain matte upholstery colors.
