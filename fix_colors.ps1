$colorMap = @{
    '#388e3c' = 'var(--custom-color-success)'
    '#e8f5e9' = 'var(--custom-color-success-container)'
    '#137333' = 'var(--custom-color-success)'
    '#e6f4ea' = 'var(--custom-color-success-container)'
    '#1565c0' = 'var(--custom-color-info)'
    '#e3f2fd' = 'var(--custom-color-info-container)'
    '#90caf9' = 'var(--md-sys-color-outline-variant)'
    '#bbdefb' = 'var(--custom-color-info-container)'
    '#f57c00' = 'var(--custom-color-warning)'
    '#fff3e0' = 'var(--custom-color-warning-container)'
    '#b06000' = 'var(--custom-color-warning)'
    '#fef7e0' = 'var(--custom-color-warning-container)'
    '#d32f2f' = 'var(--custom-color-danger)'
    '#c62828' = 'var(--custom-color-danger)'
    '#dc3545' = 'var(--custom-color-danger)'
    '#ffebee' = 'var(--custom-color-danger-container)'
    '#fce8e6' = 'var(--custom-color-danger-container)'
    '#c5221f' = 'var(--custom-color-danger)'
    '#000000' = 'var(--md-sys-color-on-surface)'
    '#000'    = 'var(--md-sys-color-on-surface)'
    '#333333' = 'var(--md-sys-color-on-surface)'
    '#333'    = 'var(--md-sys-color-on-surface)'
    '#444444' = 'var(--md-sys-color-on-surface)'
    '#444'    = 'var(--md-sys-color-on-surface)'
    '#555555' = 'var(--md-sys-color-on-surface-variant)'
    '#555'    = 'var(--md-sys-color-on-surface-variant)'
    '#666666' = 'var(--md-sys-color-on-surface-variant)'
    '#666'    = 'var(--md-sys-color-on-surface-variant)'
    '#777777' = 'var(--md-sys-color-outline)'
    '#777'    = 'var(--md-sys-color-outline)'
    '#888888' = 'var(--md-sys-color-outline)'
    '#888'    = 'var(--md-sys-color-outline)'
    '#999999' = 'var(--md-sys-color-outline)'
    '#999'    = 'var(--md-sys-color-outline)'
    '#aaaaaa' = 'var(--md-sys-color-outline)'
    '#aaa'    = 'var(--md-sys-color-outline)'
    '#cccccc' = 'var(--md-sys-color-outline-variant)'
    '#ccc'    = 'var(--md-sys-color-outline-variant)'
    '#dddddd' = 'var(--md-sys-color-outline-variant)'
    '#ddd'    = 'var(--md-sys-color-outline-variant)'
    '#eeeeee' = 'var(--md-sys-color-surface-variant)'
    '#eee'    = 'var(--md-sys-color-surface-variant)'
    '#f0f0f0' = 'var(--md-sys-color-surface-variant)'
    '#f4f4f4' = 'var(--md-sys-color-surface-variant)'
    '#fafafa' = 'var(--md-sys-color-surface-container)'
    '#fcfaff' = 'var(--md-sys-color-surface)'
    '#f4f0ff' = 'var(--md-sys-color-surface-variant)'
    '#ffffff' = 'var(--md-sys-color-surface)'
    '#fff'    = 'var(--md-sys-color-surface)'
    'white'   = 'var(--md-sys-color-surface)'
    'black'   = 'var(--md-sys-color-on-surface)'
}

$files = Get-ChildItem -Recurse -Include *.js,*.html,*.css -Exclude "fix_colors.js","fix_colors.ps1"

foreach ($file in $files) {
    if ($file.FullName -match "node_modules|\.git") { continue }
    
    $content = [System.IO.File]::ReadAllText($file.FullName)
    $original = $content

    $masks = @()
    
    $matchEvaluator = [System.Text.RegularExpressions.MatchEvaluator] {
        param($m)
        $masks += $m.Value
        return "___CANVAS_MASK_$(($masks.Count - 1))___"
    }

    # Mask canvas logic
    $canvasRegex1 = [regex]"(?i)(fillStyle|strokeStyle)\s*=\s*['`"](white|black|#fff|#ffffff|#000|#000000)['`"]"
    $content = $canvasRegex1.Replace($content, $matchEvaluator)
    
    $canvasRegex2 = [regex]"(?i)ctx\.fillStyle\s*=\s*['`"]#fff['`"]"
    $content = $canvasRegex2.Replace($content, $matchEvaluator)

    $canvasRegex3 = [regex]"(?i)id=['`"]drawingCanvas['`"][^>]*?style=['`"][^'`"]*?(white|#fff|#ffffff)[^'`"]*?['`"]"
    $content = $canvasRegex3.Replace($content, $matchEvaluator)
    
    $canvasRegex4 = [regex]"(?i)id=['`"]shadeCanvas['`"][^>]*?style=['`"][^'`"]*?(white|#fff|#ffffff)[^'`"]*?['`"]"
    $content = $canvasRegex4.Replace($content, $matchEvaluator)

    # Order keys by length descending to prevent replacing '#fff' inside '#ffffff' incorrectly
    $keys = $colorMap.Keys | Sort-Object Length -Descending

    foreach ($key in $keys) {
        $val = $colorMap[$key]
        
        if ($key -match '^#') {
            $pattern = "(?i)$key(?![0-9a-fA-F])"
        } else {
            $pattern = "(?i)\b$key\b"
        }
        
        # Don't replace if already inside var() or custom-canvas-bg
        $safePattern = "(?<!var\([^)]*)(?<!var\(\s*)$pattern"
        
        $content = [System.Text.RegularExpressions.Regex]::Replace($content, $safePattern, $val)
    }

    # Replace 'background-color: var(--md-sys-color-surface)' inside .color-swatch with custom-canvas-bg if any exists
    # Actually, we don't know if .color-swatch exists, let's just do a generic check if needed, but the user said "The canvas editor background remains perfectly neutral". We masked the canvas elements.
    # What about the fabric shade previews? They shouldn't invert. They are usually drawn on canvas.

    for ($i = 0; $i -lt $masks.Count; $i++) {
        $content = $content -replace "___CANVAS_MASK_$i___", $masks[$i]
    }

    if ($content -cne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        Write-Host "Updated: $($file.FullName)"
    }
}
Write-Host "Done"
