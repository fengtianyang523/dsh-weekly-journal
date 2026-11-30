param(
  [Parameter(Mandatory = $true)][string]$DataHome,
  [int]$ParentPid = 0,
  [string]$RenderTo = ''
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$statePath = Join-Path $DataHome 'storages\weekly-journal\overlay.json'
$script:expanded = $false
$script:enabled = $false
$script:items = @()
$script:collapsing = $null
$script:notify = $null

function Get-Palette {
  $light = $true
  try {
    $value = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -Name AppsUseLightTheme -ErrorAction Stop
    $light = $value.AppsUseLightTheme -ne 0
  } catch { }
  if ($light) {
    return @{
      Fill = '#FFFFFF'; Stroke = '#E3E6EB'; Text = '#0F1115'; Muted = '#9AA1AC'; Hover = '#F2F3F5'
    }
  }
  return @{
    Fill = '#1F2022'; Stroke = '#33353A'; Text = '#F2F3F5'; Muted = '#8B929C'; Hover = '#2A2C30'
  }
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

function Update-TrayText {
  if ($null -eq $script:notify) { return }
  try { $script:notify.Text = '周记 · 未完成 ' + $script:items.Count } catch { }
}

function Build-ListItem([int]$index, [string]$text, $palette) {
  $row = New-Object System.Windows.Controls.Grid
  $row.Margin = New-Object System.Windows.Thickness(0, 0, 0, 6)
  $colA = New-Object System.Windows.Controls.ColumnDefinition
  $colA.Width = New-Object System.Windows.GridLength(30)
  $colB = New-Object System.Windows.Controls.ColumnDefinition
  $colB.Width = New-Object System.Windows.GridLength(1, [System.Windows.GridUnitType]::Star)
  $row.ColumnDefinitions.Add($colA) | Out-Null
  $row.ColumnDefinitions.Add($colB) | Out-Null
  $num = New-Object System.Windows.Controls.TextBlock
  [System.Windows.Controls.Grid]::SetColumn($num, 0)
  $num.Text = [string]($index + 1)
  $num.Width = 30
  $num.FontFamily = 'Microsoft YaHei UI'
  $num.FontSize = 16
  $num.Foreground = (New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Muted)))
  $row.Children.Add($num) | Out-Null
  $label = New-Object System.Windows.Controls.TextBlock
  $label.Text = $text
  [System.Windows.Controls.Grid]::SetColumn($label, 1)
  $label.FontFamily = 'Microsoft YaHei UI'
  $label.FontSize = 16
  $label.LineHeight = 28
  $label.TextWrapping = 'Wrap'
  $label.Foreground = (New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Text)))
  $row.Children.Add($label) | Out-Null
  return $row
}

function New-Panel {
  $palette = Get-Palette
  $stack = New-Object System.Windows.Controls.StackPanel
  $stack.Margin = New-Object System.Windows.Thickness(20, 16, 16, 16)
  if ($script:items.Count -eq 0) {
    $empty = New-Object System.Windows.Controls.TextBlock
    $empty.Text = '没有未完成的事项'
    $empty.FontFamily = 'Microsoft YaHei UI'
    $empty.FontSize = 13
    $empty.Foreground = (New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Muted)))
    $stack.Children.Add($empty) | Out-Null
  } else {
    for ($i = 0; $i -lt $script:items.Count; $i++) {
      $stack.Children.Add((Build-ListItem $i $script:items[$i] $palette)) | Out-Null
    }
  }
  $scroll = New-Object System.Windows.Controls.ScrollViewer
  $scroll.VerticalScrollBarVisibility = 'Auto'
  $scroll.HorizontalScrollBarVisibility = 'Disabled'
  $scroll.Content = $stack
  return $scroll
}

$app = New-Object System.Windows.Application
$app.ShutdownMode = [System.Windows.ShutdownMode]::OnExplicitShutdown

$area = [System.Windows.SystemParameters]::WorkArea
$collapsedWidth = 14.0
$expandedWidth = 320.0
$expandedHeight = [Math]::Min(420.0, $area.Height - 96.0)
if ($expandedHeight -lt 160) { $expandedHeight = 160.0 }

$window = New-Object System.Windows.Window
$window.WindowStyle = 'None'
$window.AllowsTransparency = $true
$window.Background = [System.Windows.Media.Brushes]::Transparent
$window.Topmost = $true
$window.ShowInTaskbar = $false
$window.ShowActivated = $false
$window.ResizeMode = 'NoResize'
$window.SnapsToDevicePixels = $true

$border = New-Object System.Windows.Controls.Border
$border.BorderThickness = New-Object System.Windows.Thickness(0.5, 0.5, 0, 0.5)
$window.Content = $border

$arrow = New-Object System.Windows.Controls.TextBlock
$arrow.Text = [char]0x2039
$arrow.FontFamily = 'Microsoft YaHei UI'
$arrow.FontSize = 12
$arrow.HorizontalAlignment = 'Center'
$arrow.VerticalAlignment = 'Center'

function Apply-Skin {
  $palette = Get-Palette
  $border.Background = New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Fill))
  $border.BorderBrush = New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Stroke))
  $arrow.Foreground = New-Object System.Windows.Media.SolidColorBrush ([System.Windows.Media.ColorConverter]::ConvertFromString($palette.Muted))
}

function Show-Collapsed {
  $script:expanded = $false
  $window.Width = $collapsedWidth
  $window.Height = 96
  $window.Left = $area.Right - $collapsedWidth
  $window.Top = $area.Top + ($area.Height - 96) / 2
  $border.CornerRadius = New-Object System.Windows.CornerRadius(8, 0, 0, 8)
  $border.Child = $arrow
}

function Show-Expanded {
  $script:expanded = $true
  $window.Width = $expandedWidth
  $window.Height = $expandedHeight
  $window.Left = $area.Right - $expandedWidth
  $window.Top = $area.Top + ($area.Height - $expandedHeight) / 2
  $border.CornerRadius = New-Object System.Windows.CornerRadius(16, 0, 0, 16)
  $border.Child = (New-Panel)
}

function Set-Visibility {
  if ($script:enabled) {
    if (-not $window.IsVisible) { $window.Show(); Show-Collapsed }
  } else {
    if ($window.IsVisible) { $window.Hide() }
  }
  Update-TrayText
}

if ($RenderTo -ne '') {
  # Offscreen render of the expanded panel, used to check the visual without a window.
  $script:items = @(
    '整理下周部署清单，标出灰度顺序',
    '和设计师对齐空状态文案',
    '把周报模板固化成自动化任务'
  )
  Apply-Skin
  $border.CornerRadius = New-Object System.Windows.CornerRadius(16, 0, 0, 16)
  $border.Child = (New-Panel)
  $border.Width = $expandedWidth
  $border.Height = $expandedHeight
  $border.Measure([System.Windows.Size]::new($expandedWidth, $expandedHeight))
  $border.Arrange([System.Windows.Rect]::new(0, 0, $expandedWidth, $expandedHeight))
  $border.UpdateLayout()
  $bmp = New-Object System.Windows.Media.Imaging.RenderTargetBitmap ([int]$expandedWidth), ([int]$expandedHeight), 96, 96, ([System.Windows.Media.PixelFormats]::Pbgra32)
  $bmp.Render($border)
  $encoder = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
  $encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bmp))
  $stream = [System.IO.File]::Create($RenderTo)
  try { $encoder.Save($stream) } finally { $stream.Dispose() }
  Write-Output "rendered $RenderTo"
  exit 0
}

Apply-Skin
Show-Collapsed

$window.Add_MouseEnter({
  if ($null -ne $script:collapsing) { $script:collapsing.Stop(); $script:collapsing = $null }
  if (-not $script:expanded) { Show-Expanded }
})
$window.Add_MouseLeave({
  if ($null -ne $script:collapsing) { $script:collapsing.Stop() }
  $script:collapsing = New-Object System.Windows.Threading.DispatcherTimer
  $script:collapsing.Interval = [TimeSpan]::FromMilliseconds(220)
  $script:collapsing.Add_Tick({
    $script:collapsing.Stop()
    $script:collapsing = $null
    if (-not $window.IsMouseOver) { Show-Collapsed }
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
  Set-Visibility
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
  Set-Visibility
})

$state = Read-State
$script:enabled = $state.enabled
$script:items = $state.items
$toggleItem.Checked = $script:enabled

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
  if ($changed -or $next.enabled -ne $script:enabled) {
    $script:items = $next.items
    $script:enabled = $next.enabled
    $toggleItem.Checked = $script:enabled
    if ($script:expanded) { $border.Child = (New-Panel) }
    Set-Visibility
  }
  if ($ParentPid -gt 0) {
    $alive = $null -ne (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)
    if (-not $alive) {
      if ($null -ne $script:notify) { $script:notify.Visible = $false; $script:notify.Dispose() }
      $app.Shutdown()
    }
  }
})
$poll.Start()

Set-Visibility
$app.Run() | Out-Null
