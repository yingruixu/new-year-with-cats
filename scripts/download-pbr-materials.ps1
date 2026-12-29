# Download the CC0 PBR maps used by the Kyoto room.
# Run from PowerShell: .\scripts\download-pbr-materials.ps1

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$target = Join-Path $repoRoot "assets\materials"
$temp = Join-Path ([System.IO.Path]::GetTempPath()) ("kyoto-pbr-" + [guid]::NewGuid().ToString("N"))

New-Item -ItemType Directory -Force -Path $target, $temp | Out-Null

function Install-AmbientCgMaterial {
    param(
        [Parameter(Mandatory=$true)][string]$AssetId
    )

    $archive = Join-Path $temp "${AssetId}_2K-JPG.zip"
    $extract = Join-Path $temp $AssetId
    $url = "https://ambientcg.com/get?file=${AssetId}_2K-JPG.zip"

    Write-Host "Downloading $AssetId 2K JPG maps..."
    Invoke-WebRequest -Uri $url -OutFile $archive
    Expand-Archive -Path $archive -DestinationPath $extract -Force

    $prefix = "${AssetId}_2K-JPG"
    foreach ($channel in @("Color", "NormalGL", "Roughness")) {
        $filename = "${prefix}_${channel}.jpg"
        $source = Join-Path $extract $filename
        if (!(Test-Path $source)) {
            throw "Missing expected texture map: $filename"
        }
        Copy-Item -Path $source -Destination (Join-Path $target $filename) -Force
    }
}

try {
    Install-AmbientCgMaterial -AssetId "WoodFloor070"
    Install-AmbientCgMaterial -AssetId "Fabric033"

    Write-Host ""
    Write-Host "PBR maps installed in assets/materials."
    Write-Host "Commit these JPG files to GitHub so GitHub Pages can serve them."
}
finally {
    if (Test-Path $temp) {
        Remove-Item $temp -Recurse -Force
    }
}
