$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$brainDir = "C:\Users\danil\.gemini\antigravity\brain\cb29ac4f-2692-4a2a-9821-607c4a885496"
$upDir = Join-Path $brainDir ".user_uploaded"
$outDir = "C:\Projetos\mosaico-puro\public\artworks"
$rgbDir = "C:\Projetos\mosaico-puro\scripts\.tmp-rgb"

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
New-Item -ItemType Directory -Force -Path $rgbDir | Out-Null

$artworks = @(
  @{ id = "falesias-esmeralda"; src = (Join-Path $upDir "media_1798091447873_d465609a.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "farol-mare-dourada"; src = (Join-Path $brainDir "farol_mare_dourada_1798093476976.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "portal-lago-carmesim"; src = (Join-Path $brainDir "portal_lago_carmesim_1798093490534.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "dunas-lua-cheia"; src = (Join-Path $brainDir "dunas_lua_cheia_1798093473244.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "vale-sol-poente"; src = (Join-Path $upDir "media_1798091442191_3c8fcd75.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "expresso-baia-azul"; src = (Join-Path $brainDir "expresso_baia_azul_1798093482260.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "refugio-aurora"; src = (Join-Path $brainDir "refugio_aurora_boreal_1798093473107.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "santuario-cachoeiras"; src = (Join-Path $brainDir "santuario_das_cachoeiras_1798093483545.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "mirante-serra-dourada"; src = (Join-Path $upDir "media_1798091455603_2ce92a02.jpg"); w = 780; h = 520; rot = "270" },
  @{ id = "veleiro-nuvens-altas"; src = (Join-Path $brainDir "veleiro_das_nuvens_altas_1798093474455.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "vila-crepusculo"; src = (Join-Path $upDir "media_1798091394919_08d953db.jpg"); w = 520; h = 780; rot = "None" },
  @{ id = "cidadela-ceu-antigo"; src = (Join-Path $brainDir "cidadela_do_ceu_antigo_1798093485743.jpg"); w = 520; h = 780; rot = "None" }
)

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]82)

$totalBytes = 0

foreach ($a in $artworks) {
  $srcImg = [System.Drawing.Image]::FromFile($a.src)
  if ($a.rot -eq "270") {
    $srcImg.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)
  }

  $tw = [int]$a.w
  $th = [int]$a.h
  $targetRatio = $tw / [double]$th
  $srcRatio = $srcImg.Width / [double]$srcImg.Height

  if ($srcRatio -gt $targetRatio) {
    $cropH = $srcImg.Height
    $cropW = [int][Math]::Round($cropH * $targetRatio)
    $cropX = [int][Math]::Floor(($srcImg.Width - $cropW) / 2.0)
    $cropY = 0
  } else {
    $cropW = $srcImg.Width
    $cropH = [int][Math]::Round($cropW / $targetRatio)
    $cropX = 0
    $cropY = [int][Math]::Floor(($srcImg.Height - $cropH) / 2.0)
  }

  $bmp = New-Object System.Drawing.Bitmap($tw, $th, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $destRect = New-Object System.Drawing.Rectangle(0, 0, $tw, $th)
  $srcRect = New-Object System.Drawing.Rectangle($cropX, $cropY, $cropW, $cropH)
  $g.DrawImage($srcImg, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $srcImg.Dispose()

  $outJpg = Join-Path $outDir "$($a.id).jpg"
  $bmp.Save($outJpg, $jpegCodec, $encParams)
  $sz = (Get-Item $outJpg).Length
  $totalBytes += $sz

  # Export raw RGB buffer with 4-byte header (uint16 LE width, uint16 LE height) for fast Node OKLab quantization
  $rectAll = New-Object System.Drawing.Rectangle(0, 0, $tw, $th)
  $bdata = $bmp.LockBits($rectAll, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $stride = $bdata.Stride
  $rawBgr = New-Object byte[]($stride * $th)
  [System.Runtime.InteropServices.Marshal]::Copy($bdata.Scan0, $rawBgr, 0, $rawBgr.Length)
  $bmp.UnlockBits($bdata)
  $bmp.Dispose()

  $rgbOut = New-Object byte[](4 + $tw * $th * 3)
  $rgbOut[0] = [byte]($tw -band 255)
  $rgbOut[1] = [byte](($tw -shr 8) -band 255)
  $rgbOut[2] = [byte]($th -band 255)
  $rgbOut[3] = [byte](($th -shr 8) -band 255)

  $dstOff = 4
  for ($y = 0; $y -lt $th; $y++) {
    $rowStart = $y * $stride
    for ($x = 0; $x -lt $tw; $x++) {
      $p = $rowStart + $x * 3
      $rgbOut[$dstOff] = $rawBgr[$p + 2]     # R
      $rgbOut[$dstOff + 1] = $rawBgr[$p + 1] # G
      $rgbOut[$dstOff + 2] = $rawBgr[$p]     # B
      $dstOff += 3
    }
  }
  [System.IO.File]::WriteAllBytes((Join-Path $rgbDir "$($a.id).rgb"), $rgbOut)
  Write-Host ("Prepared {0} ({1}x{2}): {3:N1} KiB" -f $a.id, $tw, $th, ($sz / 1024.0))
}

Write-Host ("Total 12 HD artworks size: {0:N1} KiB" -f ($totalBytes / 1024.0))
