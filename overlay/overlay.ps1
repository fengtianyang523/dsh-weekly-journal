param(
  [Parameter(Mandatory = $true)][string]$DataHome,
  [int]$ParentPid = 0,
  [string]$RenderTo = ''
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class WjWin32 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
}
'@ -ErrorAction SilentlyContinue

$statePath = Join-Path $DataHome 'storages\weekly-journal\overlay.json'
$collapsedWidth = 14.0
$expandedWidth = 320.0
$collapsedHeight = 96.0
$minHeight = 76.0
$maxPanelHeight = 420.0

$script:expanded = $false
$script:visible = $false
$script:enabled = $false
$script:items = @()
$script:collapsing = $null
$script:swapTimer = $null
$script:notify = $null
$script:geom = @{ w = 14.0; h = 96.0; l = 0.0; t = 0.0 }
$script:opacity = 0.0

function Get-Palette {
  $light = $true
  try {
    $value = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -Name AppsUseLightTheme -ErrorAction Stop
    $light = $value.AppsUseLightTheme -ne 0
  } catch { }
  if ($light) {
    return @{ Fill = '#FFFFFF'; Stroke = '#E3E6EB'; Text = '#3C4149'; Muted = '#9AA0A8' }
  }
  return @{ Fill = '#1F2022'; Stroke = '#33353A'; Text = '#DDDFE3'; Muted = '#8B929C' }
}

function Read-State {
  if (-not (Test-Path -LiteralPath $statePath)) { return @{ enabled = $false; items = @() } }
  try {
    $raw = Get-Content -LiteralPath $statePath -Raw -Encoding UTF8
    $value = $raw | ConvertFrom-Json
    $items = @()
    if ($null -ne $value.items) {
      foreach ($item in $value.items) {
        $text = [string]$item.text
        if ($text.Trim().Length -gt 0) { $items += $text }
      }
    }
    return @{ enabled = [bool]$value.enabled; items = $items }
  } catch {
    return @{ enabled = $false; items = @() }
  }
}

function Write-Enabled([bool]$enabled) {
  $current = Read-State
  $payload = [ordered]@{
    enabled = $enabled
    updatedAt = (Get-Date).ToUniversalTime().ToString('o')
    items = @($current.items | ForEach-Object { @{ text = $_ } })
  }
  $json = $payload | ConvertTo-Json -Depth 4
  $temp = "$statePath.tmp"
  try {
    [System.IO.File]::WriteAllText($temp, $json, (New-Object System.Text.UTF8Encoding($false)))
    Move-Item -LiteralPath $temp -Destination $statePath -Force
  } catch { }
}

function New-Brush([string]$hex) {
  return (New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($hex)))
}

# Work area of the screen the DSH window is on, in WPF device-independent units.
# Recomputed on every use: the helper may outlive a monitor or scaling change.
function Get-TargetArea {
  $fallback = [System.Windows.SystemParameters]::WorkArea
  try {
    $screen = $null
    $proc = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like '*DeepSeek*' -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($null -ne $proc) {
      $rect = New-Object 'WjWin32+RECT'
      if ([WjWin32]::GetWindowRect($proc.MainWindowHandle, [ref]$rect)) {
        $bounds = New-Object System.Drawing.Rectangle($rect.Left, $rect.Top, ($rect.Right - $rect.Left), ($rect.Bottom - $rect.Top))
        $screen = [System.Windows.Forms.Screen]::FromRectangle($bounds)
      }
    }
    if ($null -eq $screen) {
      $screen = [System.Windows.Forms.Screen]::FromPoint([System.Windows.Forms.Cursor]::Position)
    }
    if ($null -eq $screen) { return $fallback }
    $work = $screen.WorkingArea
    $scaleX = 1.0
    $scaleY = 1.0
    try {
      $dpi = [System.Windows.Media.VisualTreeHelper]::GetDpi($window)
      if ($dpi.DpiScaleX -gt 0) { $scaleX = $dpi.DpiScaleX }
      if ($dpi.DpiScaleY -gt 0) { $scaleY = $dpi.DpiScaleY }
    } catch { }
    return @{
      Left = $work.Left / $scaleX
      Top = $work.Top / $scaleY
      Right = $work.Right / $scaleX
      Bottom = $work.Bottom / $scaleY
      Width = $work.Width / $scaleX
      Height = $work.Height / $scaleY
    }
  } catch {
    return $fallback
  }
}

function Get-MaxPanelHeight($area) {
  $height = [Math]::Min($maxPanelHeight, $area.Height - 120.0)
  if ($height -lt $minHeight) { $height = $minHeight }
  return $height
}

function Build-ListItem([int]$index, [string]$text, $palette) {
  $row = New-Object System.Windows.Controls.Grid
  $row.Margin = New-Object System.Windows.Thickness(0, 0, 0, 8)
  $colA = New-Object System.Windows.Controls.ColumnDefinition
  $colA.Width = New-Object System.Windows.GridLength(30)
  $colB = New-Object System.Windows.Controls.ColumnDefinition
  $colB.Width = New-Object System.Windows.GridLength(1, [System.Windows.GridUnitType]::Star)
  $row.ColumnDefinitions.Add($colA) | Out-Null
  $row.ColumnDefinitions.Add($colB) | Out-Null

  $num = New-Object System.Windows.Controls.TextBlock
  [System.Windows.Controls.Grid]::SetColumn($num, 0)
  $num.Text = [string]($index + 1)
  $num.FontFamily = 'Microsoft YaHei UI'
  $num.FontSize = 16
  $num.LineHeight = 26
  $num.Foreground = (New-Brush $palette.Muted)
  $row.Children.Add($num) | Out-Null

  $label = New-Object System.Windows.Controls.TextBlock
  [System.Windows.Controls.Grid]::SetColumn($label, 1)
  $label.Text = $text
  $label.FontFamily = 'Microsoft YaHei UI'
  $label.FontSize = 16
  $label.LineHeight = 26
  $label.TextWrapping = 'Wrap'
  $label.Foreground = (New-Brush $palette.Text)
  $row.Children.Add($label) | Out-Null
  return $row
}

function New-Panel([bool]$showBar = $false) {
  $palette = Get-Palette
  $stack = New-Object System.Windows.Controls.StackPanel
  $stack.Margin = New-Object System.Windows.Thickness(20, 18, 18, 14)
  if ($script:items.Count -eq 0) {
    $empty = New-Object System.Windows.Controls.TextBlock
    $empty.Text = '没有未完成的事项'
    $empty.FontFamily = 'Microsoft YaHei UI'
    $empty.FontSize = 13
    $empty.Foreground = (New-Brush $palette.Muted)
    $stack.Children.Add($empty) | Out-Null
  } else {
    for ($i = 0; $i -lt $script:items.Count; $i++) {
      $stack.Children.Add((Build-ListItem $i $script:items[$i] $palette)) | Out-Null
    }
  }
  $scroll = New-Object System.Windows.Controls.ScrollViewer
  if ($showBar) { $scroll.VerticalScrollBarVisibility = 'Auto' } else { $scroll.VerticalScrollBarVisibility = 'Hidden' }
  $scroll.HorizontalScrollBarVisibility = 'Disabled'
  $scroll.Content = $stack
  return $scroll
}

function Build-Panel([double]$maxHeight) {
  $panel = New-Panel $false
  $panel.Measure([System.Windows.Size]::new($expandedWidth, [double]::PositiveInfinity))
  $height = $panel.DesiredSize.Height
  if ($height -lt $minHeight) { $height = $minHeight }
  if ($height -gt $maxHeight) {
    $panel = New-Panel $true
    $height = $maxHeight
  }
  return @{ panel = $panel; height = $height }
}

$app = New-Object System.Windows.Application
$app.ShutdownMode = [System.Windows.ShutdownMode]::OnExplicitShutdown

$window = New-Object System.Windows.Window
$window.WindowStyle = 'None'
$window.AllowsTransparency = $true
$window.Background = [System.Windows.Media.Brushes]::Transparent
$window.Topmost = $true
$window.ShowInTaskbar = $false
$window.ShowActivated = $false
$window.ResizeMode = 'NoResize'
$window.SnapsToDevicePixels = $true
$window.Opacity = 0

$startArea = Get-TargetArea
$window.Width = $collapsedWidth
$window.Height = $collapsedHeight
$window.Left = $startArea.Right
$window.Top = $startArea.Top + ($startArea.Height - $collapsedHeight) / 2
$script:geom = @{ w = $collapsedWidth; h = $collapsedHeight; l = $startArea.Right; t = $window.Top }

$border = New-Object System.Windows.Controls.Border
$border.BorderThickness = New-Object System.Windows.Thickness(0.5, 0.5, 0, 0.5)
$border.CornerRadius = New-Object System.Windows.CornerRadius(8, 0, 0, 8)
$window.Content = $border

$arrow = New-Object System.Windows.Controls.TextBlock
$arrow.Text = [char]0x2039
$arrow.FontFamily = 'Microsoft YaHei UI'
$arrow.FontSize = 12
$arrow.HorizontalAlignment = 'Center'
$arrow.VerticalAlignment = 'Center'
$border.Child = $arrow

function Get-CollapsedGeometry($area) {
  return @{
    w = $collapsedWidth
    h = $collapsedHeight
    l = $area.Right - $collapsedWidth
    t = $area.Top + ($area.Height - $collapsedHeight) / 2
  }
}

function Get-ExpandedGeometry($area, [double]$height) {
  return @{
    w = $expandedWidth
    h = $height
    l = $area.Right - $expandedWidth
    t = $area.Top + ($area.Height - $height) / 2
  }
}

function Animate-To($target, [int]$milliseconds) {
  $from = $script:geom
  $ease = New-Object System.Windows.Media.Animation.CubicEase
  $ease.EasingMode = [System.Windows.Media.Animation.EasingMode]::EaseOut
  $duration = [System.Windows.Duration]::new([TimeSpan]::FromMilliseconds($milliseconds))

  $w = New-Object System.Windows.Media.Animation.DoubleAnimation -ArgumentList @([double]$from.w, [double]$target.w, $duration)
  $h = New-Object System.Windows.Media.Animation.DoubleAnimation -ArgumentList @([double]$from.h, [double]$target.h, $duration)
  $l = New-Object System.Windows.Media.Animation.DoubleAnimation -ArgumentList @([double]$from.l, [double]$target.l, $duration)
  $t = New-Object System.Windows.Media.Animation.DoubleAnimation -ArgumentList @([double]$from.t, [double]$target.t, $duration)
  foreach ($anim in @($w, $h, $l, $t)) { $anim.EasingFunction = $ease }

  $window.BeginAnimation([System.Windows.Window]::WidthProperty, $w)
  $window.BeginAnimation([System.Windows.Window]::HeightProperty, $h)
  $window.BeginAnimation([System.Windows.Window]::LeftProperty, $l)
  $window.BeginAnimation([System.Windows.Window]::TopProperty, $t)
  $script:geom = $target
}

function Animate-Opacity([double]$to, [int]$milliseconds) {
  $ease = New-Object System.Windows.Media.Animation.CubicEase
  $ease.EasingMode = [System.Windows.Media.Animation.EasingMode]::EaseInOut
  $duration = [System.Windows.Duration]::new([TimeSpan]::FromMilliseconds($milliseconds))
  $anim = New-Object System.Windows.Media.Animation.DoubleAnimation -ArgumentList @([double]$script:opacity, [double]$to, $duration)
  $anim.EasingFunction = $ease
  $window.BeginAnimation([System.Windows.Window]::OpacityProperty, $anim)
  $script:opacity = $to
}

function Apply-Skin {
  $palette = Get-Palette
  $border.Background = (New-Brush $palette.Fill)
  $border.BorderBrush = (New-Brush $palette.Stroke)
  $arrow.Foreground = (New-Brush $palette.Muted)
}

function Set-CollapsedContent {
  $border.CornerRadius = New-Object System.Windows.CornerRadius(8, 0, 0, 8)
  $border.Child = $arrow
}

function Expand {
  if ($script:expanded) { return }
  $script:expanded = $true
  $area = Get-TargetArea
  $built = Build-Panel (Get-MaxPanelHeight $area)
  $border.CornerRadius = New-Object System.Windows.CornerRadius(16, 0, 0, 16)
  $border.Child = $built.panel
  Animate-To (Get-ExpandedGeometry $area $built.height) 240
}

function Collapse {
  if (-not $script:expanded) { return }
  $script:expanded = $false
  Animate-To (Get-CollapsedGeometry (Get-TargetArea)) 200
  if ($null -ne $script:swapTimer) { $script:swapTimer.Stop() }
  $script:swapTimer = New-Object System.Windows.Threading.DispatcherTimer
  $script:swapTimer.Interval = [TimeSpan]::FromMilliseconds(210)
  $script:swapTimer.Add_Tick({
    $script:swapTimer.Stop()
    if (-not $script:expanded) { Set-CollapsedContent }
  })
  $script:swapTimer.Start()
}

function Show-Overlay {
  if ($script:visible) { return }
  $script:visible = $true
  $script:expanded = $false
  $area = Get-TargetArea
  $script:geom = @{
    w = $collapsedWidth
    h = $collapsedHeight
    l = $area.Right
    t = $area.Top + ($area.Height - $collapsedHeight) / 2
  }
  $window.Width = $collapsedWidth
  $window.Height = $collapsedHeight
  $window.Left = $area.Right
  $window.Top = $script:geom.t
  $script:opacity = 0
  Set-CollapsedContent
  if (-not $window.IsVisible) { $window.Show() }
  Animate-To (Get-CollapsedGeometry $area) 320
  Animate-Opacity 1 300
}

function Hide-Overlay {
  if (-not $script:visible) { return }
  $script:visible = $false
  $script:expanded = $false
  $target = $script:geom.Clone()
  $target.l = (Get-TargetArea).Right
  Animate-To $target 260
  Animate-Opacity 0 220
  if ($null -ne $script:swapTimer) { $script:swapTimer.Stop() }
  $script:swapTimer = New-Object System.Windows.Threading.DispatcherTimer
  $script:swapTimer.Interval = [TimeSpan]::FromMilliseconds(300)
  $script:swapTimer.Add_Tick({
    $script:swapTimer.Stop()
    if (-not $script:visible -and $window.IsVisible) { $window.Hide() }
  })
  $script:swapTimer.Start()
}

function Refresh-Content {
  if (-not $script:visible) { return }
  if ($script:expanded) {
    $area = Get-TargetArea
    $built = Build-Panel (Get-MaxPanelHeight $area)
    $border.Child = $built.panel
    Animate-To (Get-ExpandedGeometry $area $built.height) 180
  } else {
    Set-CollapsedContent
  }
}

# Re-dock after a monitor, resolution, or scaling change while the overlay is open.
function Sync-Screen {
  if (-not $script:visible) { return }
  $area = Get-TargetArea
  $target = if ($script:expanded) { Get-ExpandedGeometry $area $script:geom.h } else { Get-CollapsedGeometry $area }
  if ([Math]::Abs($target.l - $script:geom.l) -gt 1 -or [Math]::Abs($target.t - $script:geom.t) -gt 1 -or [Math]::Abs($target.w - $script:geom.w) -gt 1) {
    Animate-To $target 240
  }
}

function Update-TrayText {
  if ($null -eq $script:notify) { return }
  try { $script:notify.Text = '周记 · 未完成 ' + $script:items.Count } catch { }
}

if ($RenderTo -ne '') {
  $script:items = @(
    '整理下周部署清单，标出灰度顺序',
    '和设计师对齐空状态文案',
    '把周报模板固化成自动化任务'
  )
  Apply-Skin
  $built = Build-Panel $maxPanelHeight
  $panel = $built.panel
  $panelHeight = $built.height

  $canvas = New-Object System.Windows.Controls.Canvas
  $canvas.Width = 380
  $canvas.Height = 470
  $canvas.Background = (New-Brush '#EDEFF3')

  $card = New-Object System.Windows.Controls.Border
  $card.Background = (New-Brush (Get-Palette).Fill)
  $card.BorderBrush = (New-Brush (Get-Palette).Stroke)
  $card.BorderThickness = New-Object System.Windows.Thickness(0.5)
  $card.CornerRadius = New-Object System.Windows.CornerRadius(16, 0, 0, 16)
  $card.Width = $expandedWidth
  $card.Height = $panelHeight
  $card.Child = $panel
  [System.Windows.Controls.Canvas]::SetLeft($card, 380 - $expandedWidth)
  [System.Windows.Controls.Canvas]::SetTop($card, (470 - $panelHeight) / 2)
  $canvas.Children.Add($card) | Out-Null

  $canvas.Measure([System.Windows.Size]::new(380, 470))
  $canvas.Arrange([System.Windows.Rect]::new(0, 0, 380, 470))
  $canvas.UpdateLayout()
  $bmp = New-Object System.Windows.Media.Imaging.RenderTargetBitmap 380, 470, 96, 96, ([System.Windows.Media.PixelFormats]::Pbgra32)
  $bmp.Render($canvas)
  $encoder = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
  $encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bmp))
  $stream = [System.IO.File]::Create($RenderTo)
  try { $encoder.Save($stream) } finally { $stream.Dispose() }
  Write-Output "rendered $RenderTo height=$panelHeight"
  exit 0
}

Apply-Skin

$window.Add_MouseEnter({
  if ($null -ne $script:collapsing) { $script:collapsing.Stop(); $script:collapsing = $null }
  if ($script:visible) { Expand }
})
$window.Add_MouseLeave({
  if ($null -ne $script:collapsing) { $script:collapsing.Stop() }
  $script:collapsing = New-Object System.Windows.Threading.DispatcherTimer
  $script:collapsing.Interval = [TimeSpan]::FromMilliseconds(240)
  $script:collapsing.Add_Tick({
    $script:collapsing.Stop()
    $script:collapsing = $null
    if (-not $window.IsMouseOver) { Collapse }
  })
  $script:collapsing.Start()
})

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$toggleItem = New-Object System.Windows.Forms.ToolStripMenuItem('显示悬浮窗')
$toggleItem.CheckOnClick = $false
$toggleItem.Add_Click({
  $script:enabled = -not $script:enabled
  Write-Enabled $script:enabled
  $toggleItem.Checked = $script:enabled
  if ($script:enabled) { Show-Overlay } else { Hide-Overlay }
})
$quitItem = New-Object System.Windows.Forms.ToolStripMenuItem('退出悬浮窗')
$quitItem.Add_Click({
  Write-Enabled $false
  if ($null -ne $script:notify) { $script:notify.Visible = $false; $script:notify.Dispose() }
  $app.Shutdown()
})
$menu.Items.Add($toggleItem) | Out-Null
$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)) | Out-Null
$menu.Items.Add($quitItem) | Out-Null

$script:notify = New-Object System.Windows.Forms.NotifyIcon
$script:notify.Icon = [System.Drawing.SystemIcons]::Application
$script:notify.Text = '周记'
$script:notify.ContextMenuStrip = $menu
$script:notify.Visible = $true
$script:notify.Add_MouseDoubleClick({
  $script:enabled = -not $script:enabled
  Write-Enabled $script:enabled
  $toggleItem.Checked = $script:enabled
  if ($script:enabled) { Show-Overlay } else { Hide-Overlay }
})

$state = Read-State
$script:enabled = $state.enabled
$script:items = $state.items
$toggleItem.Checked = $script:enabled
Update-TrayText

$poll = New-Object System.Windows.Threading.DispatcherTimer
$poll.Interval = [TimeSpan]::FromMilliseconds(1500)
$poll.Add_Tick({
  $next = Read-State
  $changed = ($next.items.Count -ne $script:items.Count)
  if (-not $changed) {
    for ($i = 0; $i -lt $next.items.Count; $i++) {
      if ($next.items[$i] -ne $script:items[$i]) { $changed = $true; break }
    }
  }
  if ($changed) {
    $script:items = $next.items
    Refresh-Content
    Update-TrayText
  }
  if ($next.enabled -ne $script:enabled) {
    $script:enabled = $next.enabled
    $toggleItem.Checked = $script:enabled
    if ($script:enabled) { Show-Overlay } else { Hide-Overlay }
  }
  Sync-Screen
  if ($ParentPid -gt 0) {
    $alive = $null -ne (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)
    if (-not $alive) {
      if ($null -ne $script:notify) { $script:notify.Visible = $false; $script:notify.Dispose() }
      $app.Shutdown()
    }
  }
})
$poll.Start()

if ($script:enabled) { Show-Overlay }
$app.Run() | Out-Null
