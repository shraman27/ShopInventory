/**
 * Image Utilities and Logic
 * Handles client-side image compression, file reading, and photo viewing.
 */

/**
 * Opens the modern media viewer for either a photo or a color swatch.
 */
function openMediaViewer(event, itemId, mode = 'photo', overrideItem = null) {
    if (event) event.stopPropagation();

    const dbItem = InventoryService.getInventory().find(i => i.id === itemId);
    const item = overrideItem || dbItem;
    if (!item) return;

    const modal = document.getElementById('photo-viewer-modal');
    const viewerImage = document.getElementById('viewer-image');
    const viewerColorSwatch = document.getElementById('viewer-color-swatch');

    if (!modal) return;

    if (mode === 'color') {
        if (viewerImage) viewerImage.style.display = 'none';
        if (viewerColorSwatch) {
            viewerColorSwatch.style.display = 'flex';
            viewerColorSwatch.style.backgroundColor = item.Hex_Code || 'var(--md-sys-color-outline-variant)';
        }
    } else {
        const photoSrc = item.Photo;
        if (photoSrc) {
            if (viewerImage) {
                viewerImage.src = photoSrc;
                viewerImage.style.display = 'block';
            }
            if (viewerColorSwatch) viewerColorSwatch.style.display = 'none';
        } else {
            if (viewerImage) viewerImage.style.display = 'none';
            if (viewerColorSwatch) {
                viewerColorSwatch.style.display = 'flex';
                viewerColorSwatch.style.backgroundColor = item.Hex_Code || 'var(--md-sys-color-outline-variant)';
            }
        }
    }

    const infoBox = modal.querySelector('.viewer-info-box');
    if (infoBox) {
        infoBox.innerHTML = `
            <div style="font-size: 14px; font-weight: 500;">${item.Color_Name || 'Unnamed'}</div>
            <div style="font-size: 12px; opacity: 0.8;">${item.Manual_Code || item.id}</div>
        `;
    }

    modal.classList.add('active');
    document.body.classList.add('modal-open');
}

/**
 * Compresses an image to fit within specified dimensions using a canvas.
 * @param {string} base64Str - The original image as a base64 string.
 * @param {number} maxWidth - Maximum width.
 * @param {number} maxHeight - Maximum height.
 * @param {Function} callback - Callback with the compressed base64 string.
 */
function compressImage(base64Str, maxWidth, maxHeight, callback) {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
            if (width > maxWidth) {
                height *= maxWidth / width;
                width = maxWidth;
            }
        } else {
            if (height > maxHeight) {
                width *= maxHeight / height;
                height = maxHeight;
            }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL('image/jpeg', 0.7));
    };
}

/**
 * Reads a File object and calls a callback with its data URL.
 * @param {File} file - The file to read.
 * @param {Function} callback - Callback with the data URL.
 */
function handleFileRead(file, callback) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showSnackbar('Please select an image file.');
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => callback(e.target.result);
    reader.onerror = () => showSnackbar('Error reading file.');
    reader.readAsDataURL(file);
}

/**
 * Opens the photo viewer modal to display a full-sized image.
 * @param {string} src - The image source URL or base64.
 * @param {string} title - The title to display in the viewer.
 */
function openPhotoViewer(src, title = '') {
    if (!Elements.photoViewerModal || !Elements.viewerImage) return;

    // Ensure image is shown and color swatch is hidden
    const viewerColorSwatch = document.getElementById('viewer-color-swatch');
    if (viewerColorSwatch) viewerColorSwatch.style.display = 'none';
    Elements.viewerImage.style.display = 'block';
    Elements.viewerImage.src = src;

    const titleEl = Elements.photoViewerModal.querySelector('.viewer-title');
    if (titleEl) titleEl.textContent = title;
    Elements.photoViewerModal.classList.add('active');
    document.body.classList.add('modal-open');
}

/**
 * Hides the photo viewer modal.
 */
function hidePhotoViewer() {
    if (Elements.photoViewerModal) {
        Elements.photoViewerModal.classList.remove('active');
        document.body.classList.remove('modal-open');
        if (Elements.viewerImage) Elements.viewerImage.src = '';
    }
}

/**
 * Specific handler for media slot file uploads (main item photo or shade photo).
 * This usually bridges between file input and cropper/state management.
 */
function handleMediaSlotFileUpload(event, type, itemId, callbacks = {}) {
    const file = event.target.files[0];
    if (!file) return;

    handleFileRead(file, (dataUrl) => {
        compressImage(dataUrl, 1024, 1024, (compressed) => {
            if (callbacks.onSuccess) {
                callbacks.onSuccess(compressed, type, itemId);
            }
        });
    });
}
/**
 * Universal Image Editor Logic
 * Reuses the cropper structure for any gallery photo.
 */
let _global_editor_cropper = null;

function openImageEditor(src, onSaveCallback) {
    const modal = document.getElementById('image-editor-modal');
    const imgElement = document.getElementById('editor-image-element');
    const btnSave = document.getElementById('btn-save-editor');
    const btnRotate = document.getElementById('btn-rotate-editor');
    const btnClose = document.getElementById('close-editor-modal');

    if (!modal || !imgElement) return;

    // Reset previous instance
    if (_global_editor_cropper) {
        _global_editor_cropper.destroy();
        _global_editor_cropper = null;
    }

    imgElement.src = src;
    modal.classList.add('active');
    document.body.classList.add('modal-open');

    // Initialize Cropper
    _global_editor_cropper = new Cropper(imgElement, {
        aspectRatio: 1,
        viewMode: 2,
        dragMode: 'move',
        responsive: true,
        background: false
    });

    // Bind Controls
    btnRotate.onclick = () => {
        if (_global_editor_cropper) _global_editor_cropper.rotate(90);
    };

    btnSave.onclick = () => {
        if (!_global_editor_cropper) return;
        const canvas = _global_editor_cropper.getCroppedCanvas({ width: 800, height: 800 });
        const croppedData = canvas.toDataURL('image/jpeg', 0.9);
        
        if (onSaveCallback) onSaveCallback(croppedData);
        
        closeImageEditor();
    };

    btnClose.onclick = () => closeImageEditor();
}

function closeImageEditor() {
    const modal = document.getElementById('image-editor-modal');
    if (modal) modal.classList.remove('active');
    document.body.classList.remove('modal-open');

    if (_global_editor_cropper) {
        _global_editor_cropper.destroy();
        _global_editor_cropper = null;
    }
}

window.openImageEditor = openImageEditor;
