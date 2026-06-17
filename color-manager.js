// ═════════════════════════════════════════════════════════════════════
// COLOR MANAGER - Centralized color extraction and processing logic
// ═════════════════════════════════════════════════════════════════════

/**
 * Setup real-time color sync for color pickers
 * Keeps color picker, hex input, and preview circle in sync
 * @param {HTMLElement} colorPicker - Color input element
 * @param {HTMLElement} hexInput - Hex text input element
 * @param {HTMLElement} preview - Preview circle element
 */
function setupColorSync(colorPicker, hexInput, preview) {
    if (!colorPicker || !hexInput || !preview) return;

    // Initialize hex input from color picker
    hexInput.value = colorPicker.value.toUpperCase();
    preview.style.backgroundColor = colorPicker.value;

    // When color picker changes, update hex input and preview
    colorPicker.addEventListener('input', (e) => {
        const hexValue = e.target.value.toUpperCase();
        hexInput.value = hexValue;
        preview.style.backgroundColor = hexValue;
    });

    // When hex input changes, validate and update color picker and preview
    hexInput.addEventListener('input', (e) => {
        let hexValue = e.target.value.trim().toUpperCase();

        // Ensure it starts with #
        if (!hexValue.startsWith('#')) {
            hexValue = '#' + hexValue;
        }

        // Validate hex format (must be #XXXXXX or #XXX)
        const hexPattern = /^#([A-F0-9]{6}|[A-F0-9]{3})$/i;
        if (hexPattern.test(hexValue)) {
            // Expand shorthand (#RGB to #RRGGBB)
            if (hexValue.length === 4) {
                const shorthand = hexValue.slice(1);
                hexValue = '#' + shorthand.split('').map(c => c + c).join('');
            }

            hexInput.value = hexValue;
            colorPicker.value = hexValue;
            preview.style.backgroundColor = hexValue;
        } else if (hexValue === '#') {
            // Allow clearing to reenter
            hexInput.value = hexValue;
        }
        // Invalid format - don't update the color picker
    });

    // Update hex display when losing focus (cleanup)
    hexInput.addEventListener('blur', (e) => {
        const currentValue = e.target.value.trim().toUpperCase();
        if (!currentValue.startsWith('#')) {
            e.target.value = '#' + currentValue;
        }
    });
}

/**
 * Extract dominant color from an image using canvas pixel analysis
 * @param {Blob|string} imageData - Image file or data URL
 * @returns {Promise<string>} Hex color code of the dominant color
 */
function extractDominantColor(imageData) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = () => {
            // Create canvas and draw image
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            // Set canvas size to image dimensions
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;

            // Draw image on canvas
            ctx.drawImage(img, 0, 0);

            // Get image data
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imgData.data;

            // Count color frequencies (using quantization for performance)
            const colorMap = {};
            let maxCount = 0;
            let dominantColor = 'var(--custom-color-danger)'; // fallback

            // Sample every 4th pixel to improve performance (1/16th of pixels)
            for (let i = 0; i < data.length; i += 16) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const a = data[i + 3];

                // Skip transparent or near-transparent pixels
                if (a < 128) continue;

                // Convert to hex
                const hex = '#' + [r, g, b].map(x => {
                    const hex = x.toString(16);
                    return hex.length === 1 ? '0' + hex : hex;
                }).join('').toUpperCase();

                // Count occurrences
                colorMap[hex] = (colorMap[hex] || 0) + 1;

                // Track most frequent color
                if (colorMap[hex] > maxCount) {
                    maxCount = colorMap[hex];
                    dominantColor = hex;
                }
            }

            resolve(dominantColor);
        };

        img.onerror = () => {
            reject(new Error('Failed to load image'));
        };

        // Handle blob or data URL
        if (imageData instanceof Blob) {
            const reader = new FileReader();
            reader.onload = (e) => {
                img.src = e.target.result;
            };
            reader.onerror = () => {
                reject(new Error('Failed to read file'));
            };
            reader.readAsDataURL(imageData);
        } else if (typeof imageData === 'string') {
            img.src = imageData; // data URL
        } else {
            reject(new Error('Invalid image data'));
        }
    });
}

/**
 * Use the browser's EyeDropper API to pick a color from screen
 * @param {HTMLElement} colorPicker - Color picker input
 * @param {HTMLElement} hexInput - Hex input field
 * @param {HTMLElement} preview - Color preview element
 */
async function useEyeDropper(colorPicker, hexInput, preview) {
    try {
        // Check if EyeDropper API is supported
        if (!window.EyeDropper) {
            showSnackbar('EyeDropper not supported in this browser. Try Chrome, Edge, or Opera.');
            return;
        }

        const eyeDropper = new window.EyeDropper();
        const result = await eyeDropper.open();

        // Extract hex from the picked color
        const hex = result.sRGBHex.toUpperCase();

        // Update all three elements
        colorPicker.value = hex;
        hexInput.value = hex;
        preview.style.backgroundColor = hex;
    } catch (e) {
        if (e.name === 'NotAllowedError') {
            console.log('Color picker cancelled');
        } else {
            showSnackbar('Error using color picker: ' + e.message);
            console.error('EyeDropper error:', e);
        }
    }
}

/**
 * Process a color chart image to detect multiple color blocks
 * Detects contiguous color regions in an image and returns distinct colors
 * Perfect for uploading swatch/palette images to auto-create multiple shades
 * @param {Blob|string} imageData - Image file or data URL
 * @returns {Promise<Array>} Array of detected color objects {hex, count}
 */
async function processColorChart(imageData) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';

        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                ctx.drawImage(img, 0, 0);

                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imgData.data;

                // Detect color regions using a simple clustering approach
                const colorRegions = new Map(); // hex -> pixel count
                const processedPixels = new Set();

                // Sample pixels to find distinct color blocks
                const sampleSize = Math.max(1, Math.floor(Math.sqrt(data.length / 16)));

                for (let i = 0; i < data.length; i += sampleSize * 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const a = data[i + 3];

                    // Skip transparent pixels
                    if (a < 128) continue;

                    // Quantize color to nearest 8 levels to group similar colors (Improved Accuracy)
                    const rQuant = Math.round(r / 8) * 8;
                    const gQuant = Math.round(g / 8) * 8;
                    const bQuant = Math.round(b / 8) * 8;

                    const hex = '#' + [rQuant, gQuant, bQuant].map(x => {
                        const hex = Math.min(255, x).toString(16);
                        return hex.length === 1 ? '0' + hex : hex;
                    }).join('').toUpperCase();

                    colorRegions.set(hex, (colorRegions.get(hex) || 0) + 1);
                }

                // Convert to sorted array (by frequency)
                const colors = Array.from(colorRegions.entries())
                    .map(([hex, count]) => ({ hex, count }))
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 20); // Limit to top 20 colors

                resolve(colors);
            } catch (err) {
                reject(new Error('Failed to process color chart: ' + err.message));
            }
        };

        img.onerror = () => {
            reject(new Error('Failed to load chart image'));
        };

        // Handle blob or data URL
        if (imageData instanceof Blob) {
            const reader = new FileReader();
            reader.onload = (e) => {
                img.src = e.target.result;
            };
            reader.onerror = () => {
                reject(new Error('Failed to read file'));
            };
            reader.readAsDataURL(imageData);
        } else if (typeof imageData === 'string') {
            img.src = imageData;
        } else {
            reject(new Error('Invalid image data'));
        }
    });
}

/**
 * Get contrasting text color (var(--md-sys-color-on-surface) or var(--md-sys-color-surface)) for a background color
 * Useful for displaying text over color swatches
 * @param {string} hexColor - Hex color code
 * @returns {string} Either 'var(--md-sys-color-on-surface)' or 'var(--md-sys-color-surface)'
 */
function getContrastingTextColor(hexColor) {
    // Remove # if present
    const hex = hexColor.replace('#', '');

    // Convert to RGB
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    // Calculate luminance using relative luminance formula
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return var(--md-sys-color-on-surface) for light backgrounds, var(--md-sys-color-surface) for dark backgrounds
    return luminance > 0.5 ? 'var(--md-sys-color-on-surface)' : 'var(--md-sys-color-surface)';
}

/**
 * Convert hex color to RGB
 * @param {string} hex - Hex color code
 * @returns {object} Object with r, g, b properties
 */
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

/**
 * Convert RGB to hex color
 * @param {number} r - Red (0-255)
 * @param {number} g - Green (0-255)
 * @param {number} b - Blue (0-255)
 * @returns {string} Hex color code
 */
function rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

/**
 * Validate hex color format
 * @param {string} hex - Hex color code
 * @returns {boolean} True if valid hex color
 */
function isValidHexColor(hex) {
    return /^#([A-F0-9]{6}|[A-F0-9]{3})$/i.test(hex);
}

/**
 * Setup real-time color sync for color pickers (without preview element)
 * Keeps color picker and hex input in sync
 * Used for shade modal which displays color picker as a circle
 * @param {HTMLElement} colorPicker - Color input element
 * @param {HTMLElement} hexInput - Hex text input element
 */
function setupColorSyncNoPreview(colorPicker, hexInput) {
    if (!colorPicker || !hexInput) return;

    // Initialize hex input from color picker
    hexInput.value = colorPicker.value.toUpperCase();

    // When color picker changes, update hex input
    colorPicker.addEventListener('input', (e) => {
        const hexValue = e.target.value.toUpperCase();
        hexInput.value = hexValue;
    });

    // When hex input changes, validate and update color picker
    hexInput.addEventListener('input', (e) => {
        let hexValue = e.target.value.trim().toUpperCase();

        // Ensure it starts with #
        if (!hexValue.startsWith('#')) {
            hexValue = '#' + hexValue;
        }

        // Validate hex format (must be #XXXXXX or #XXX)
        const hexPattern = /^#([A-F0-9]{6}|[A-F0-9]{3})$/i;
        if (hexPattern.test(hexValue)) {
            // Expand shorthand (#RGB to #RRGGBB)
            if (hexValue.length === 4) {
                const shorthand = hexValue.slice(1);
                hexValue = '#' + shorthand.split('').map(c => c + c).join('');
            }

            hexInput.value = hexValue;
            colorPicker.value = hexValue;
        } else if (hexValue === '#') {
            // Allow clearing to reenter
            hexInput.value = hexValue;
        }
        // Invalid format - don't update the color picker
    });

    // Update hex display when losing focus (cleanup)
    hexInput.addEventListener('blur', (e) => {
        const currentValue = e.target.value.trim().toUpperCase();
        if (!currentValue.startsWith('#')) {
            e.target.value = '#' + currentValue;
        }
    });
}

/**
 * Use the browser's EyeDropper API to pick a color from screen (without preview)
 * @param {HTMLElement} colorPicker - Color picker input
 * @param {HTMLElement} hexInput - Hex input field
 */
async function useEyeDropperNoPreview(colorPicker, hexInput) {
    try {
        // Check if EyeDropper API is supported
        if (!window.EyeDropper) {
            showSnackbar('EyeDropper not supported in this browser. Try Chrome, Edge, or Opera.');
            return;
        }

        const eyeDropper = new window.EyeDropper();
        const result = await eyeDropper.open();

        // Extract hex from the picked color
        const hex = result.sRGBHex.toUpperCase();

        // Update both elements
        colorPicker.value = hex;
        hexInput.value = hex;
    } catch (e) {
        if (e.name === 'NotAllowedError') {
            console.log('Color picker cancelled');
        } else {
            showSnackbar('Error using color picker: ' + e.message);
            console.error('EyeDropper error:', e);
        }
    }
}
