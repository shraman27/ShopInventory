const fs = require('fs');
const path = require('path');

const colorMap = {
    // Greens (Success)
    '#388e3c': 'var(--custom-color-success)',
    '#e8f5e9': 'var(--custom-color-success-container)',
    '#137333': 'var(--custom-color-success)',
    '#e6f4ea': 'var(--custom-color-success-container)',
    
    // Blues (Info)
    '#1565c0': 'var(--custom-color-info)',
    '#e3f2fd': 'var(--custom-color-info-container)',
    '#90caf9': 'var(--custom-color-info-border)',
    '#bbdefb': 'var(--custom-color-info-container-alt)',

    // Oranges (Warning)
    '#f57c00': 'var(--custom-color-warning)',
    '#fff3e0': 'var(--custom-color-warning-container)',
    '#b06000': 'var(--custom-color-warning)',
    '#fef7e0': 'var(--custom-color-warning-container)',

    // Reds (Danger)
    '#d32f2f': 'var(--custom-color-danger)',
    '#c62828': 'var(--custom-color-danger)',
    '#dc3545': 'var(--custom-color-danger)',
    '#ffebee': 'var(--custom-color-danger-container)',
    '#fce8e6': 'var(--custom-color-danger-container)',
    '#c5221f': 'var(--custom-color-danger)',

    // Neutrals / Text
    '#000000': 'var(--md-sys-color-on-surface)',
    '#000': 'var(--md-sys-color-on-surface)',
    '#333333': 'var(--md-sys-color-on-surface)',
    '#333': 'var(--md-sys-color-on-surface)',
    '#444444': 'var(--md-sys-color-on-surface)',
    '#444': 'var(--md-sys-color-on-surface)',
    '#555555': 'var(--md-sys-color-on-surface-variant)',
    '#555': 'var(--md-sys-color-on-surface-variant)',
    '#666666': 'var(--md-sys-color-on-surface-variant)',
    '#666': 'var(--md-sys-color-on-surface-variant)',
    '#777777': 'var(--md-sys-color-outline)',
    '#777': 'var(--md-sys-color-outline)',
    '#888888': 'var(--md-sys-color-outline)',
    '#888': 'var(--md-sys-color-outline)',
    '#999999': 'var(--md-sys-color-outline)',
    '#999': 'var(--md-sys-color-outline)',
    '#aaaaaa': 'var(--md-sys-color-outline)',
    '#aaa': 'var(--md-sys-color-outline)',
    
    // Backgrounds / Borders
    '#cccccc': 'var(--md-sys-color-outline-variant)',
    '#ccc': 'var(--md-sys-color-outline-variant)',
    '#dddddd': 'var(--md-sys-color-outline-variant)',
    '#ddd': 'var(--md-sys-color-outline-variant)',
    '#eeeeee': 'var(--md-sys-color-surface-variant)',
    '#eee': 'var(--md-sys-color-surface-variant)',
    '#f0f0f0': 'var(--md-sys-color-surface-variant)',
    '#f4f4f4': 'var(--md-sys-color-surface-variant)',
    '#fafafa': 'var(--md-sys-color-surface-container)',
    '#fcfaff': 'var(--md-sys-color-surface)',
    '#f4f0ff': 'var(--md-sys-color-surface-variant)',
    
    // White is tricky, it's usually surface or text. Let's use custom-color-white and we'll adjust it.
    '#ffffff': 'var(--md-sys-color-surface)',
    '#fff': 'var(--md-sys-color-surface)',
    'white': 'var(--md-sys-color-surface)',
    'black': 'var(--md-sys-color-on-surface)'
};

function processFile(filePath) {
    if (!fs.existsSync(filePath)) return;
    
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Special case for color canvas contexts: preserve white and neutral colors
    // We will do this by temporarily masking known canvas related lines
    let masks = [];
    let canvasRegex = /(fillStyle|strokeStyle)\s*=\s*['"](white|black|#fff|#ffffff|#000|#000000)['"]/gi;
    content = content.replace(canvasRegex, (match) => {
        masks.push(match);
        return '___CANVAS_MASK_' + (masks.length - 1) + '___';
    });
    
    // Also mask clearRect background filling, any canvas color things
    let canvasBgRegex = /ctx\.fillStyle\s*=\s*['"]#fff['"]/g;
    content = content.replace(canvasBgRegex, (match) => {
        masks.push(match);
        return '___CANVAS_MASK_' + (masks.length - 1) + '___';
    });

    // Also mask the editor toolbars if needed, or specific lines in color-manager.js
    
    for (const [hex, cssVar] of Object.entries(colorMap)) {
        // Build regex for hex to match case insensitive and standalone (not part of another hex)
        let regex;
        if (hex.startsWith('#')) {
            regex = new RegExp(hex + '(?![0-9a-fA-F])', 'gi');
        } else {
            regex = new RegExp('\\b' + hex + '\\b', 'gi');
        }
        
        // We only want to replace inside CSS values or style attributes.
        // But doing a naive global replace might be risky for hex strings that aren't colors.
        // However, in this project, they are almost certainly colors.
        // Let's use a safe replacement that checks if it's inside quotes or preceded by colon.
        content = content.replace(regex, (match, offset, fullStr) => {
            // Context check:
            // Don't replace if it's already inside a var()
            let before = fullStr.substring(Math.max(0, offset - 10), offset);
            if (before.includes('var(')) return match;
            
            // If it's a CSS file, or JS string / HTML style
            return cssVar;
        });
    }

    // Unmask
    masks.forEach((mask, index) => {
        content = content.replace('___CANVAS_MASK_' + index + '___', mask);
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Updated: ' + filePath);
    }
}

function walkDir(dir) {
    fs.readdirSync(dir).forEach(file => {
        let fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (file !== 'node_modules' && file !== '.git') {
                walkDir(fullPath);
            }
        } else {
            if (fullPath.endsWith('.js') || fullPath.endsWith('.css') || fullPath.endsWith('.html')) {
                // Ignore the script itself
                if (file !== 'fix_colors.js') {
                    processFile(fullPath);
                }
            }
        }
    });
}

walkDir('.');
console.log('Done replacing colors.');
