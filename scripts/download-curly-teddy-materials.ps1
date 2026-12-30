$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$target = Join-Path $repoRoot "assets/materials"
New-Item -ItemType Directory -Force -Path $target | Out-Null

$base = "https://dl.polyhaven.org/file/ph-assets/Textures"
$files = @(
    @{
        Name = "curly_teddy_natural_diff_4k.jpg"
        Url  = "$base/jpg/4k/curly_teddy_natural/curly_teddy_natural_diff_4k.jpg"
    },
    @{
        Name = "curly_teddy_natural_nor_gl_4k.jpg"
        Url  = "$base/jpg/4k/curly_teddy_natural/curly_teddy_natural_nor_gl_4k.jpg"
    },
    @{
        Name = "curly_teddy_natural_rough_4k.jpg"
        Url  = "$base/jpg/4k/curly_teddy_natural/curly_teddy_natural_rough_4k.jpg"
    },
    @{
        Name = "curly_teddy_natural_disp_4k.jpg"
        Url  = "$base/jpg/4k/curly_teddy_natural/curly_teddy_natural_disp_4k.jpg"
    }
)

Write-Host "Installing Poly Haven Curly Teddy Natural 4K PBR maps..." -ForegroundColor Cyan
foreach ($file in $files) {
    $destination = Join-Path $target $file.Name
    Write-Host "Downloading $($file.Name)..."
    Invoke-WebRequest -Uri $file.Url -OutFile $destination -UseBasicParsing
    $downloaded = Get-Item $destination
    if ($downloaded.Length -lt 100KB) {
        throw "The downloaded file looks incomplete: $($file.Name)"
    }
    Write-Host ("  OK  {0:N1} MB" -f ($downloaded.Length / 1MB)) -ForegroundColor Green
}

Write-Host ""
Write-Host "All four maps are installed in assets/materials." -ForegroundColor Green
Write-Host "Next: git add assets/materials; git commit; git push your feature branch."
