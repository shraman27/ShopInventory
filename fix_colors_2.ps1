$colorMap = @{
    '#ff0000' = 'var(--custom-color-danger)'
    '#ff4d4d' = 'var(--custom-color-danger)'
    '#2e7d32' = 'var(--custom-color-success)'
    '#28a745' = 'var(--custom-color-success)'
    '#34a853' = 'var(--custom-color-success)'
    '#25d366' = 'var(--custom-color-success)'
    '#1a73e8' = 'var(--custom-color-info)'
    '#1976d2' = 'var(--custom-color-info)'
    '#0d47a1' = 'var(--custom-color-info)'
    '#f9ab00' = 'var(--custom-color-warning)'
    '#ffc107' = 'var(--custom-color-warning)'
    '#ffcc80' = 'var(--custom-color-warning-container)'
    '#ffcdd2' = 'var(--custom-color-danger-container)'
    '#c8e6c9' = 'var(--custom-color-success-container)'
    '#f8fff8' = 'var(--custom-color-success-container)'
    '#f8f9fa' = 'var(--md-sys-color-surface-container)'
    '#f5f5f5' = 'var(--md-sys-color-surface-container)'
    '#f0f4f8' = 'var(--md-sys-color-surface-container)'
    '#f3e5f5' = 'var(--md-sys-color-surface-container)'
    '#f8fbff' = 'var(--md-sys-color-surface-container)'
    '#fdfdfd' = 'var(--md-sys-color-surface)'
    '#fff8f8' = 'var(--md-sys-color-surface-container)'
    '#f9f9f9' = 'var(--md-sys-color-surface-container)'
    '#1a1a1a' = 'var(--md-sys-color-on-surface)'
    '#111'    = 'var(--md-sys-color-on-surface)'
}

$files = Get-ChildItem -Recurse -Include *.js,*.html,*.css -Exclude "fix_colors*.ps1"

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

    $canvasRegex1 = [regex]"(?i)(fillStyle|strokeStyle)\s*=\s*['`"](white|black|#fff|#ffffff|#000|#000000)['`"]"
    $content = $canvasRegex1.Replace($content, $matchEvaluator)
    
    $canvasRegex2 = [regex]"(?i)ctx\.fillStyle\s*=\s*['`"]#fff['`"]"
    $content = $canvasRegex2.Replace($content, $matchEvaluator)

    $canvasRegex3 = [regex]"(?i)id=['`"]drawingCanvas['`"][^>]*?style=['`"][^'`"]*?(white|#fff|#ffffff)[^'`"]*?['`"]"
    $content = $canvasRegex3.Replace($content, $matchEvaluator)
    
    $canvasRegex4 = [regex]"(?i)id=['`"]shadeCanvas['`"][^>]*?style=['`"][^'`"]*?(white|#fff|#ffffff)[^'`"]*?['`"]"
    $content = $canvasRegex4.Replace($content, $matchEvaluator)

    $keys = $colorMap.Keys | Sort-Object Length -Descending

    foreach ($key in $keys) {
        $val = $colorMap[$key]
        
        if ($key -match '^#') {
            $pattern = "(?i)$key(?![0-9a-fA-F])"
        } else {
            $pattern = "(?i)\b$key\b"
        }
        
        $safePattern = "(?<!var\([^)]*)(?<!var\(\s*)$pattern"
        
        $content = [System.Text.RegularExpressions.Regex]::Replace($content, $safePattern, $val)
    }

    for ($i = 0; $i -lt $masks.Count; $i++) {
        $content = $content -replace "___CANVAS_MASK_$i___", $masks[$i]
    }

    if ($content -cne $original) {
        [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
        Write-Host "Updated: $($file.FullName)"
    }
}
Write-Host "Done"
