# Scene material assets

The wooden floor uses `wood-floor-reference.svg`, a texture sampled from the user's room photo. It is loaded automatically and does not need a separate download.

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

The scene also keeps procedural fallback maps, so it can render if the optional rug maps are absent. ambientCG publishes Fabric 033 under CC0. The Color map is loaded as sRGB; NormalGL and Roughness are loaded as non-color data.
