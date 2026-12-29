# Kyoto room PBR materials

The room loads the following optional ambientCG CC0 texture maps from this directory:

| Material | Asset | Maps expected by Three.js |
|---|---|---|
| Wooden floor | [Wood Floor 070](https://ambientcg.com/view?id=WoodFloor070) | `WoodFloor070_2K-JPG_Color.jpg`, `WoodFloor070_2K-JPG_NormalGL.jpg`, `WoodFloor070_2K-JPG_Roughness.jpg` |
| Green woven rug | [Fabric 033](https://ambientcg.com/view?id=Fabric033) | `Fabric033_2K-JPG_Color.jpg`, `Fabric033_2K-JPG_NormalGL.jpg`, `Fabric033_2K-JPG_Roughness.jpg` |

## Install on Windows

From the repository root, run:

```powershell
.\scripts\download-pbr-materials.ps1
```

The script downloads the 2K JPG archives, extracts only the three maps used by the scene, and copies them here.

**Important:** the Three.js scene has procedural fallback maps, so it still renders before these files are installed. To publish the improved scanned materials on GitHub Pages, commit the six downloaded JPG files in this directory.

ambientCG publishes these assets under CC0. The scene uses the Color map as sRGB and the NormalGL/Roughness maps as non-color data.
