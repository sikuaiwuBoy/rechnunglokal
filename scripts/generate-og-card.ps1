Add-Type -AssemblyName System.Drawing

$outPath = "e:\赚钱\rechnunglokal\public\og-rechnunglokal.png"
$w = 1200
$h = 630

$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

# Background gradient (deep slate -> crisp dark emerald slate)
$rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
$bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  $rect,
  [System.Drawing.Color]::FromArgb(15, 23, 42),
  [System.Drawing.Color]::FromArgb(6, 46, 39),
  35.0
)
$g.FillRectangle($bgBrush, $rect)

# Subtle grid lines
$gridPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(24, 148, 163, 184), 1)
for ($x = 0; $x -lt $w; $x += 40) { $g.DrawLine($gridPen, $x, 0, $x, $h) }
for ($y = 0; $y -lt $h; $y += 40) { $g.DrawLine($gridPen, 0, $y, $w, $y) }

function Fill-RoundedRect($graphics, $brush, $x, $y, $rw, $rh, $r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $rw - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $rw - $d, $y + $rh - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $rh - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  $graphics.FillPath($brush, $path)
  $path.Dispose()
}

function Draw-RoundedRect($graphics, $pen, $x, $y, $rw, $rh, $r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $rw - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $rw - $d, $y + $rh - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $rh - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  $graphics.DrawPath($pen, $path)
  $path.Dispose()
}

$white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$emeraldLight = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(52, 211, 153))
$emeraldDark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(4, 120, 87))
$emeraldPillBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(42, 16, 185, 129))
$emeraldBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 52, 211, 153), 1.5)
$slateText = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(203, 213, 225))
$cardBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 30, 41, 59))
$cardBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 71, 85, 105), 1.5)

$fLogo = New-Object System.Drawing.Font("Segoe UI", 22, [System.Drawing.FontStyle]::Bold)
$fBadge = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
$fH1 = New-Object System.Drawing.Font("Segoe UI", 40, [System.Drawing.FontStyle]::Bold)
$fSub = New-Object System.Drawing.Font("Segoe UI", 18, [System.Drawing.FontStyle]::Regular)
$fCardTitle = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)
$fMono = New-Object System.Drawing.Font("Consolas", 11, [System.Drawing.FontStyle]::Regular)
$fFoot = New-Object System.Drawing.Font("Segoe UI", 14, [System.Drawing.FontStyle]::Bold)

# Brand badge top-left
Fill-RoundedRect $g $emeraldDark 64 52 46 46 10
$g.DrawString("RL", $fLogo, $white, 70, 56)
$g.DrawString("RechnungLokal", $fLogo, $white, 124, 57)

# Top-right DSGVO pill (measured dynamically so zero overflow!)
$pillText = "100% LOKAL  |  KEIN CLOUD-UPLOAD  |  DSGVO & RGPD"
$pillSize = $g.MeasureString($pillText, $fBadge)
$pillW = [int][Math]::Ceiling($pillSize.Width) + 34
$pillX = $w - 64 - $pillW
Fill-RoundedRect $g $emeraldPillBg $pillX 56 $pillW 38 19
Draw-RoundedRect $g $emeraldBorder $pillX 56 $pillW 38 19
$g.DrawString($pillText, $fBadge, $emeraldLight, $pillX + 17, 63)

$u = [char]0x00FC
$eur = [char]0x20AC

# Main headline
$g.DrawString("E-Rechnung 2027 lokal pr${u}fen,", $fH1, $white, 64, 134)
$g.DrawString("als A4-PDF drucken & DATEV CSV", $fH1, $emeraldLight, 64, 198)

# Subheadline
$g.DrawString("ZUGFeRD 2.x  |  XRechnung 3.0  |  Factur-X  |  Peppol BIS 3.0 (UBL 2.1)", $fSub, $slateText, 64, 276)

# 3 Feature Proof Cards
$cards = @(
  @{ title = "1. XRechnung XML -> A4 PDF"; line1 = "1-Klick Vektor-PDF inkl. BT-Codes"; line2 = "Win / macOS / Linux (kein Install)" },
  @{ title = "2. DATEV EXTF Buchungsstapel"; line1 = "SKR03 / SKR04 + BU-Schl${u}ssel"; line2 = "UTF-8 BOM, Semikolon & Komma" },
  @{ title = "3. Stapelpr${u}fung (50-500+)"; line1 = "EN 16931 & Vorsteuer-Check"; line2 = "Einmalig ${eur}39 / Kanzlei ${eur}99" }
)

$cx = 64
$cw = 342
$gap = 23
foreach ($c in $cards) {
  Fill-RoundedRect $g $cardBg $cx 344 $cw 158 16
  Draw-RoundedRect $g $cardBorder $cx 344 $cw 158 16
  $g.DrawString($c.title, $fCardTitle, $emeraldLight, $cx + 20, 368)
  $g.DrawString($c.line1, $fMono, $white, $cx + 20, 412)
  $g.DrawString($c.line2, $fMono, $slateText, $cx + 20, 444)
  $cx += $cw + $gap
}

# Bottom trust strip
$g.DrawString("DE / FR / EN  |  Einzelbelege ${eur}0 dauerhaft  |  Pro ${eur}39 einmalig (kein Abo)  |  Inkl. Offline-HTML", $fFoot, $white, 64, 548)

$bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Output "OG_CARD_OK path=$outPath size=$((Get-Item $outPath).Length)B"
