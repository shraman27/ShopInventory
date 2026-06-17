/**
 * Shade and Variant Management Logic
 * Handles shade modals, color extraction, and multi-selection behavior.
 */

let shadeModalContext = {
    mode: 'add',
    targetList: null,
    editingRow: null,
    photos: [],
    photo: '' // Current iconic photo
};

// Internal reference to renderDashboard needed for refreshing UI
let _dashboardRenderer = null;
function setDashboardRenderer(renderer) {
    _dashboardRenderer = renderer;
}

function openShadeModal(targetListElement = null, mode = 'add', itemId = null, shadeIndex = null) {
    const modal = document.getElementById('shade-details-modal');
    const form = document.getElementById('shade-details-form');
    if (!modal || !form) return;

    shadeModalContext.targetList = targetListElement || document.getElementById('shades-list');
    shadeModalContext.mode = mode;
    shadeModalContext.editingRow = null;

    form.reset();
    document.getElementById('shade-color-picker').value = '#e57373';
    document.getElementById('shade-hex-input').value = '#e57373';

    const imageToggle = document.getElementById('shade-image-toggle');
    if (imageToggle) imageToggle.checked = false;
    const imageGroup = document.getElementById('shade-image-group');
    if (imageGroup) imageGroup.style.display = 'none';

    if (document.getElementById('shade-item-image')) document.getElementById('shade-item-image').value = '';
    if (document.getElementById('shade-chart-upload')) document.getElementById('shade-chart-upload').value = '';
    if (document.getElementById('shade-image-preview')) document.getElementById('shade-image-preview').style.display = 'none';
    if (document.getElementById('shade-extracted-colors')) document.getElementById('shade-extracted-colors').style.display = 'none';

    // Reset Integrated Extraction UI
    state.tempExtractedColors = [];
    const chartContainer = document.getElementById('shade-chart-preview-container');
    const chartUploadArea = document.getElementById('shade-color-upload-area');
    if (chartContainer) chartContainer.style.display = 'none';
    if (chartUploadArea) chartUploadArea.style.display = 'none'; // Hidden until triggered

    const chartCanvas = document.getElementById('shade-chart-canvas');
    if (chartCanvas) {
        const ctx = chartCanvas.getContext('2d');
        ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
    }

    // Initialize Gallery
    shadeModalContext.photos = [];
    shadeModalContext.photo = '';

    modal.classList.add('active');
    modal.setAttribute('data-mode', mode);

    if (itemId) {
        modal.setAttribute('data-id', itemId);
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item && shadeIndex !== null && item.subItems && item.subItems[shadeIndex]) {
            const si = item.subItems[shadeIndex];
            shadeModalContext.photos = Array.isArray(si.photos) ? [...si.photos] : (si.photo ? [si.photo] : []);
            shadeModalContext.photo = si.photo || (shadeModalContext.photos[0] || '');
        }
    }

    if (shadeIndex !== null) modal.setAttribute('data-index', shadeIndex);

    renderShadeGallery();
    attachShadeGalleryListeners();
    refreshShadeModalUI();
}

function closeShadeModal() {
    const modal = document.getElementById('shade-details-modal');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = '';
        modal.removeAttribute('data-mode');
        modal.removeAttribute('data-id');
        modal.removeAttribute('data-index');
    }
    state.tempExtractedColors = [];
    document.body.classList.remove('modal-open');
}

// switchShadeColorMode removed for Unified UI

// Extraction & Bulk Management
async function handleShadeColorImageUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const imageData = e.target.result;
            const img = new Image();
            img.onload = async () => {
                const canvas = document.getElementById('shade-chart-canvas');
                const ctx = canvas.getContext('2d');
                const container = document.getElementById('shade-chart-preview-container');
                const uploadArea = document.getElementById('shade-color-upload-area');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                ctx.drawImage(img, 0, 0);
                if (container) container.style.display = 'flex';
                if (uploadArea) uploadArea.style.display = 'none';

                canvas.onclick = (event) => {
                    const rect = canvas.getBoundingClientRect();

                    // Precise Coordinate Mapping
                    const scaleX = canvas.width / rect.width;
                    const scaleY = canvas.height / rect.height;

                    const x = (event.clientX - rect.left) * scaleX;
                    const y = (event.clientY - rect.top) * scaleY;

                    const clampedX = Math.max(0, Math.min(canvas.width - 1, Math.floor(x)));
                    const clampedY = Math.max(0, Math.min(canvas.height - 1, Math.floor(y)));

                    const pixel = ctx.getImageData(clampedX, clampedY, 1, 1).data;
                    const hex = '#' + [pixel[0], pixel[1], pixel[2]].map(val => val.toString(16).padStart(2, '0')).join('').toUpperCase();

                    // 1. Update Preview
                    updateManualPickPreview(hex);

                    // 2. Add to list immediately (Manual Selection)
                    if (typeof state !== 'undefined' && state.tempExtractedColors) {
                        state.tempExtractedColors.push({ hex: hex, id: Date.now() + Math.random() });
                        renderExtractedColorManagement();
                    }
                };

                showSnackbar('Image loaded. Tap on the image to select shades.');
            };
            img.src = imageData;
        } catch (error) {
            showSnackbar('Error processing image');
        }
    };
    reader.readAsDataURL(file);
}

function updateManualPickPreview(hex) {
    const preview = document.getElementById('shade-manual-pick-preview');
    const hexText = document.getElementById('shade-manual-pick-hex');
    const picker = document.getElementById('shade-color-picker');
    const hexInput = document.getElementById('shade-hex-input');
    const nameInput = document.getElementById('shade-name');
    if (preview) preview.style.backgroundColor = hex;
    if (hexText) hexText.innerText = hex;
    if (picker) picker.value = hex;
    if (hexInput) hexInput.value = hex;

    // Auto-sync shade name if it's empty or still has an auto-generated pattern
    if (nameInput) {
        const currentName = nameInput.value.trim();
        if (!currentName || currentName.startsWith('Shade #') || currentName.startsWith('#')) {
            nameInput.value = `Shade ${hex}`;
        }
    }
}

function renderExtractedColorManagement() {
    const colorList = document.getElementById('shade-color-list');
    const extractedDiv = document.getElementById('shade-extracted-colors');
    if (!colorList || !extractedDiv) return;
    if (state.tempExtractedColors.length === 0) {
        extractedDiv.style.display = 'none';
        refreshShadeModalUI();
        return;
    }
    extractedDiv.style.display = 'block';
    refreshShadeModalUI();
    colorList.innerHTML = state.tempExtractedColors.map((item, index) => `
        <div class="extracted-swatch-card" data-index="${index}">
            <div class="extracted-swatch-preview" style="background-color: ${item.hex}" title="Click to select"></div>
            <input type="text" class="extracted-swatch-hex" value="${item.hex}" maxlength="7">
            <div class="btn-remove-extracted"><span class="material-icons-round">close</span></div>
        </div>
    `).join('');
    colorList.querySelectorAll('.extracted-swatch-card').forEach(card => {
        const idx = parseInt(card.dataset.index);
        card.querySelector('.extracted-swatch-preview').onclick = () => updateManualPickPreview(state.tempExtractedColors[idx].hex);
        card.querySelector('.btn-remove-extracted').onclick = () => {
            state.tempExtractedColors.splice(idx, 1);
            renderExtractedColorManagement();
        };
    });
}

async function handleBulkShadeAdd() {
    if (state.tempExtractedColors.length === 0) return;
    const modal = document.getElementById('shade-details-modal');
    const itemId = modal.getAttribute('data-id');
    const mode = modal.getAttribute('data-mode') || 'add';

    if (!confirm(`Add ${state.tempExtractedColors.length} colors as new shades?`)) return;

    if (itemId) {
        // We have an itemId, so we should persist to DB regardless of "mode" 
        // if we are coming from the "Edit Item" context
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item) {
            if (!item.subItems) item.subItems = [];
            state.tempExtractedColors.forEach(c => {
                item.subItems.push({
                    name: `Shade ${c.hex}`,
                    hex_code: c.hex,
                    stock: 0,
                    photo: '',
                    photos: [],
                    shade_id: Date.now() + Math.random()
                });
            });
            InventoryService.saveInventory(inventory);
            if (typeof renderEditShadesList === 'function') renderEditShadesList(item);
            if (_dashboardRenderer) _dashboardRenderer();
            showSnackbar(`Added ${state.tempExtractedColors.length} shades`);
            state.tempExtractedColors = [];
            closeShadeModal();
        }
    } else {
        // New item mode (Add Item modal)
        const targetList = shadeModalContext.targetList || document.getElementById('shades-list');
        state.tempExtractedColors.forEach(c => {
            addShadeRow({
                name: `Shade ${c.hex}`,
                hex_code: c.hex,
                stock: 0,
                photo: '',
                photos: [],
                shade_id: Date.now() + Math.random()
            }, targetList);
        });
        showSnackbar(`Added ${state.tempExtractedColors.length} shades`);
        state.tempExtractedColors = [];
        closeShadeModal();
    }
}

function addShadeRow(data, targetList) {
    if (!targetList) return;
    const row = document.createElement('div');
    row.className = 'shade-input-row';
    const photos = Array.isArray(data.photos) ? data.photos : (data.photo ? [data.photo] : []);
    const photo = data.photo || (photos[0] || '');
    row.setAttribute('data-photo', photo);
    row.setAttribute('data-photos', JSON.stringify(photos));

    row.innerHTML = `
        <div class="shade-edit-info">
            <label class="shade-edit-swatch" style="cursor: pointer; border: 1px solid var(--md-sys-color-on-surface); box-shadow: 0 3px 8px rgba(0,0,0,0.1); border-radius: 50%; overflow: hidden; position: relative; display: block; margin: 0;">
                <input type="color" class="shade-color-picker" value="${data.hex_code || '#e57373'}" style="opacity: 0; position: absolute; width:100%; height:100%; left:0; top:0; cursor:pointer;" onchange="this.nextElementSibling.style.backgroundColor = this.value">
                <div class="color-display" style="width: 100%; height: 100%; background-color: ${data.hex_code || '#e57373'};"></div>
                ${photo ? `<img src="${photo}" style="position: absolute; width:100%; height:100%; top:0; left:0; pointer-events:none; object-fit: cover;">` : ''}
            </label>
            <div class="shade-edit-name-container">
                <input type="text" class="shade-name" value="${data.name || 'New Shade'}" style="border:none; background:transparent; font-size:14px; font-weight:500; font-family:inherit; padding:0; height:auto; width:120px;" placeholder="Name">
            </div>
        </div>
        <div class="shade-qty-wrapper">
            <button type="button" class="minus"><span class="material-icons-round">remove</span></button>
            <input type="number" class="shade-stock" value="${data.stock || 0}" min="0">
            <button type="button" class="plus"><span class="material-icons-round">add</span></button>
        </div>
        <div class="shade-action-group">
            <button type="button" class="shade-action-btn btn-edit-shade"><span class="material-icons-round">edit</span></button>
            <button type="button" class="shade-action-btn btn-remove-shade"><span class="material-icons-round">delete_outline</span></button>
        </div>
    `;
    const stockInput = row.querySelector('.shade-stock');

    row.querySelector('.minus').onclick = (e) => {
        e.stopPropagation();
        const currentVal = parseFloat(stockInput.value) || 0;
        if (currentVal >= 1) {
            stockInput.value = (currentVal - 1).toFixed(2).replace(/\.00$/, '');
        } else {
            stockInput.value = 0;
        }
        stockInput.dispatchEvent(new Event('change', { bubbles: true }));
    };

    row.querySelector('.plus').onclick = (e) => {
        e.stopPropagation();
        const currentVal = parseFloat(stockInput.value) || 0;
        stockInput.value = (currentVal + 1).toFixed(2).replace(/\.00$/, '');
        stockInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    row.querySelector('.btn-remove-shade').onclick = () => row.remove();
    row.querySelector('.btn-edit-shade').onclick = () => openShadeRowEditModal(row);
    targetList.appendChild(row);
}

function handleBulkShadeDeletionByForce(itemId, index) {
    if (confirm('Are you sure you want to delete this shade?')) {
        InventoryService.bulkDeleteSubItems(itemId, [index]);
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item) renderEditShadesList(item);
        if (typeof renderDashboard === 'function') renderDashboard();
        showSnackbar('Shade removed');
    }
}

function openShadeRowEditModal(row) {
    const name = row.querySelector('.shade-name').value;
    const stock = row.querySelector('.shade-stock').value;
    const hex = row.querySelector('.shade-color-picker').value;
    const photo = row.getAttribute('data-photo');
    const photosRaw = row.getAttribute('data-photos');
    let photos = [];
    try { if (photosRaw) photos = JSON.parse(photosRaw); } catch (e) { photos = photo ? [photo] : []; }

    openShadeModal();
    shadeModalContext.mode = 'edit';
    shadeModalContext.editingRow = row;
    shadeModalContext.photos = Array.isArray(photos) ? photos : (photo ? [photo] : []);
    shadeModalContext.photo = photo || (shadeModalContext.photos[0] || '');

    document.getElementById('shade-name').value = name;
    document.getElementById('shade-stock').value = stock;
    document.getElementById('shade-hex-input').value = hex;
    document.getElementById('shade-color-picker').value = hex;

    // Switch to gallery view if there are photos
    if (shadeModalContext.photos.length > 0) {
        document.getElementById('shade-image-toggle').checked = true;
        document.getElementById('shade-photo-group').style.display = 'block';
        renderShadeGallery();
    }
}

function renderShadeGallery() {
    const grid = document.getElementById('shade-gallery-grid');
    const count = document.getElementById('shade-gallery-count');
    const btnAdd = document.getElementById('btn-add-shade-gallery-photo');
    if (!grid) return;

    grid.innerHTML = '';
    const photos = shadeModalContext.photos || [];
    if (count) count.textContent = `${photos.length}/3`;

    photos.forEach((p, index) => {
        const isIcon = (p === shadeModalContext.photo);
        const item = document.createElement('div');
        item.className = `gallery-item ${isIcon ? 'is-icon' : ''}`;
        item.innerHTML = `
            <img src="${p}" alt="Shade Photo">
            <button type="button" class="gallery-zoom-btn" onclick="window.zoomShadePhoto(${index})">
                <span class="material-icons-round">search</span>
            </button>
            <button type="button" class="gallery-more-btn" onclick="window.toggleShadeGalleryMenu(event, ${index})">
                <span class="material-icons-round">more_vert</span>
            </button>
            <div id="shade-gallery-menu-${index}" class="gallery-action-menu">
                <button type="button" class="menu-item" onclick="window.editShadePhoto(${index})">
                    <span class="material-icons-round">crop</span>
                    <span>Crop & Edit</span>
                </button>
                <button type="button" class="menu-item ${isIcon ? 'active-icon' : ''}" onclick="window.setAsShadeIcon(${index})">
                    <span class="material-icons-round">${isIcon ? 'check_circle' : 'check'}</span>
                    <span>${isIcon ? 'Current Icon' : 'Set as Icon'}</span>
                </button>
                <button type="button" class="menu-item delete-photo" onclick="window.deleteShadePhoto(${index})">
                    <span class="material-icons-round">delete_outline</span>
                    <span>Delete Photo</span>
                </button>
            </div>
        `;
        grid.appendChild(item);
    });

    if (btnAdd) btnAdd.style.display = photos.length >= 3 ? 'none' : 'flex';

    // Window hooks
    window.toggleShadeGalleryMenu = (e, index) => {
        e.stopPropagation();
        document.querySelectorAll('.gallery-action-menu').forEach(m => {
            if (m.id !== `shade-gallery-menu-${index}`) m.classList.remove('active');
        });
        const m = document.getElementById(`shade-gallery-menu-${index}`);
        if (m) m.classList.toggle('active');
    };
    window.setAsShadeIcon = (index) => {
        shadeModalContext.photo = shadeModalContext.photos[index];
        renderShadeGallery();
        showSnackbar('Shade icon updated');
    };
    window.deleteShadePhoto = (index) => {
        if (confirm('Delete this photo from shade gallery?')) {
            const deleted = shadeModalContext.photos[index];
            shadeModalContext.photos.splice(index, 1);
            if (deleted === shadeModalContext.photo) {
                shadeModalContext.photo = shadeModalContext.photos[0] || '';
            }
            renderShadeGallery();
            showSnackbar('Photo deleted');
        }
    };
    window.zoomShadePhoto = (index) => {
        if (typeof openPhotoViewer === 'function') {
            openPhotoViewer(shadeModalContext.photos[index], 'Shade Preview');
        }
    };
    window.editShadePhoto = (index) => {
        if (shadeModalContext.photos[index]) {
            openImageEditor(shadeModalContext.photos[index], (croppedData) => {
                const wasIcon = (shadeModalContext.photos[index] === shadeModalContext.photo);
                shadeModalContext.photos[index] = croppedData;
                if (wasIcon) {
                    shadeModalContext.photo = croppedData;
                }
                showSnackbar('Photo updated');
                renderShadeGallery();
            });
        }
    };
}

function attachShadeGalleryListeners() {
    const btn = document.getElementById('btn-add-shade-gallery-photo');
    const input = document.getElementById('shade-photo-gallery-input');
    const toggle = document.getElementById('shade-image-toggle');
    const group = document.getElementById('shade-photo-group');

    if (toggle && group) {
        toggle.onchange = (e) => {
            group.style.display = e.target.checked ? 'block' : 'none';
        };
    }

    if (btn && input) {
        btn.onclick = () => input.click();
        input.onchange = (e) => {
            const files = Array.from(e.target.files);
            const remaining = 3 - shadeModalContext.photos.length;
            files.slice(0, remaining).forEach(file => {
                const reader = new FileReader();
                reader.onload = (re) => {
                    if (typeof compressImage === 'function') {
                        compressImage(re.target.result, 800, 800, (compressed) => {
                            shadeModalContext.photos.push(compressed);
                            if (!shadeModalContext.photo) shadeModalContext.photo = compressed;
                            renderShadeGallery();
                        });
                    }
                };
                reader.readAsDataURL(file);
            });
            input.value = '';
        };
    }
}

// Action Sheets & Selection Mode
function showActionSheet(itemId, shadeIndex) {
    state.activeLongPressItem = { itemId, shadeIndex };
    const overlay = document.getElementById('action-sheet-overlay');
    if (overlay) overlay.classList.add('active');

    // Contextual Identification: Highlight the row in dashboard
    const row = document.querySelector(`.sub-item-row[data-id="${itemId}"][data-sub-index="${shadeIndex}"]`);
    if (row) row.classList.add('shade-active-highlight');

    // Update Title with Shade Details
    const title = document.getElementById('action-sheet-title');
    if (title) {
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item && item.subItems && item.subItems[shadeIndex]) {
            const si = item.subItems[shadeIndex];
            title.innerHTML = `
                <div class="shade-identity-badge">
                    <div class="badge-swatch" style="background-color: ${si.hex_code};"></div>
                    <span class="badge-text">${si.name.toUpperCase()}</span>
                </div>
            `;
        } else {
            title.textContent = 'SHADE OPTIONS';
        }
    }
}

function hideActionSheet() {
    const overlay = document.getElementById('action-sheet-overlay');
    if (overlay) overlay.classList.remove('active');

    // Remove all highlights
    document.querySelectorAll('.shade-active-highlight').forEach(el => el.classList.remove('shade-active-highlight'));

    state.activeLongPressItem = null;
}

function startSelectionMode(itemId, shadeIndex) {
    state.isSelectionMode = true;
    // state.activeSelectionItemId = itemId; // REMOVED: Allow global selection across items
    state.selectedShades.clear();
    if (itemId !== undefined && shadeIndex !== undefined) state.selectedShades.add(`${itemId}-${shadeIndex}`);
    if (_dashboardRenderer) _dashboardRenderer();
    _updateShadeSelectionBar();
}

function exitSelectionMode() {
    state.isSelectionMode = false;
    state.activeSelectionItemId = null;
    state.selectedShades.clear();
    _updateShadeSelectionBar();
    if (_dashboardRenderer) _dashboardRenderer();
}

function toggleShadeSelection(itemId, shadeIndex) {
    const key = `${itemId}-${shadeIndex}`;
    const row = document.querySelector(`.sub-item-row[data-id="${itemId}"][data-sub-index="${shadeIndex}"]`);

    if (state.selectedShades.has(key)) {
        state.selectedShades.delete(key);
        if (row) {
            row.classList.remove('selected');
            const cb = row.querySelector('.sub-item-checkbox');
            if (cb) cb.checked = false;
        }
    } else {
        state.selectedShades.add(key);
        if (row) {
            row.classList.add('selected');
            const cb = row.querySelector('.sub-item-checkbox');
            if (cb) cb.checked = true;
        }
    }

    if (state.selectedShades.size === 0) {
        exitSelectionMode();
    } else {
        _updateShadeSelectionBar();
        // NO MORE FULL RE-RENDER: Surgical DOM update above handles the visuals smoothly.
    }
}

function _updateShadeSelectionBar() {
    const bar = document.getElementById('shade-selection-bar');
    if (bar) bar.style.display = state.isSelectionMode ? 'flex' : 'none';
    const countSpan = document.getElementById('selection-count');
    if (countSpan) countSpan.textContent = state.selectedShades.size;
}

function handleBulkShadeDeletion() {
    if (state.selectedShades.size === 0) return;
    if (!confirm(`Delete ${state.selectedShades.size} shades?`)) return;
    const byItem = {};
    state.selectedShades.forEach(key => {
        const lastDash = key.lastIndexOf('-');
        const itemId = key.substring(0, lastDash);
        const index = parseInt(key.substring(lastDash + 1));
        if (!byItem[itemId]) byItem[itemId] = [];
        byItem[itemId].push(index);
    });
    for (const itemId in byItem) InventoryService.bulkDeleteSubItems(itemId, byItem[itemId]);
    exitSelectionMode();
    showSnackbar(`${state.selectedShades.size} shades deleted`);
}
/**
 * Handles long press on a shade row to show action sheet.
 */
function handleShadeLongPress(itemId, shadeIndex) {
    if (state.isSelectionMode) return;
    showActionSheet(itemId, shadeIndex);
}

/**
 * Handles click on a shade row.
 */
function handleShadeClick(itemId, shadeIndex) {
    if (state.isSelectionMode) {
        toggleShadeSelection(itemId, shadeIndex);
        return;
    }
}

/**
 * Opens edit modal for an existing shade in the DB.
 */
function openShadeEditModal(itemId, shadeIndex) {
    const item = InventoryService.getInventory().find(i => i.id === itemId);
    if (!item || !item.subItems || !item.subItems[shadeIndex]) return;

    const shade = item.subItems[shadeIndex];
    openShadeModal(null, 'edit', itemId, shadeIndex);

    // Fetch MPR for consistency
    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.name === item.Category);
    const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);

    // Populate Modal
    document.getElementById('shade-name').value = shade.name || '';

    // Show Rolls if MPR > 1
    document.getElementById('shade-stock').value = (mpr > 1) ? Math.floor((shade.stock || 0) / mpr) : (shade.stock || 0);

    document.getElementById('shade-hex-input').value = shade.hex_code || '#e57373';
    document.getElementById('shade-color-picker').value = shade.hex_code || '#e57373';

    if (shade.photo) {
        document.getElementById('shade-image-toggle').checked = true;
        document.getElementById('shade-photo-group').style.display = 'block';
        renderShadeGallery();
    }
}

/**
 * Centralized Save Logic for a single shade (Add or Edit)
 */
function handleShadeSave(e) {
    if (e) e.preventDefault();

    const modal = document.getElementById('shade-details-modal');
    const mode = modal.getAttribute('data-mode') || 'add';
    const itemId = modal.getAttribute('data-id');
    const index = parseInt(modal.getAttribute('data-index'));

    const photos = [...(shadeModalContext.photos || [])];
    const photo = shadeModalContext.photo || (photos[0] || '');

    // Determine MPR for unit conversion
    let mpr = 1;
    if (itemId) {
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item) {
            const categories = CategoryService.getCategories();
            const cat = categories.find(c => c.name === item.Category);
            mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
        }
    } else {
        const mprInput = document.getElementById('add-modal-mpr') || document.getElementById('add-meters-per-roll');
        mpr = parseFloat(mprInput?.value) || 1;
    }

    const rawQty = parseFloat(document.getElementById('shade-stock').value) || 0;
    const hexVal = document.getElementById('shade-hex-input').value || '#e57373';
    const nameInput = document.getElementById('shade-name');
    const nameVal = nameInput.value.trim();

    const isBulk = state.tempExtractedColors && state.tempExtractedColors.length > 0;

    // 1. Prepare all shades to save
    let allShadesToSave = [];
    if (isBulk) {
        // Bulk path: ONLY the selected colors
        const finalStock = (mpr > 1) ? (rawQty * mpr) : rawQty;
        allShadesToSave = state.tempExtractedColors.map((c, i) => ({
            name: `Shade ${c.hex}`,
            stock: finalStock,
            hex_code: c.hex,
            photos: [],
            photo: '',
            shade_id: Date.now() + i
        }));
    } else {
        // Single path: The main inputs
        if (!nameVal) {
            showSnackbar('Please enter a shade name');
            nameInput.focus();
            return;
        }
        allShadesToSave = [{
            name: nameVal || `Shade ${hexVal}`,
            stock: (mpr > 1) ? (rawQty * mpr) : rawQty,
            hex_code: hexVal,
            photos: photos,
            photo: photo,
            shade_id: Date.now()
        }];
    }

    // 2. Persistence Scenarios
    if (mode === 'edit' && shadeModalContext.editingRow) {
        // SCENARIO A: Updating a row in the "Add Item" UI list
        const row = shadeModalContext.editingRow;
        const main = allShadesToSave[0];
        row.setAttribute('data-photo', main.photo);
        row.setAttribute('data-photos', JSON.stringify(main.photos));
        if (row.querySelector('.shade-name')) row.querySelector('.shade-name').value = main.name;
        if (row.querySelector('.shade-stock')) row.querySelector('.shade-stock').value = (mpr > 1) ? Math.floor(main.stock / mpr) : main.stock;
        if (row.querySelector('.shade-color-picker')) row.querySelector('.shade-color-picker').value = main.hex_code;
        if (row.querySelector('.color-display')) row.querySelector('.color-display').style.backgroundColor = main.hex_code;

        // If it was bulk, add the others as new rows
        if (allShadesToSave.length > 1) {
            allShadesToSave.slice(1).forEach(s => addShadeRow(s, shadeModalContext.targetList));
        }
    } else if (itemId) {
        // SCENARIO B: Existing Item in Database (Add or Update)
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item) {
            if (!item.subItems) item.subItems = [];
            if (mode === 'edit' && !isNaN(index) && item.subItems[index]) {
                // Update specific index
                item.subItems[index] = { ...item.subItems[index], ...allShadesToSave[0] };
                // If bulk, add others as new
                if (allShadesToSave.length > 1) allShadesToSave.slice(1).forEach(s => item.subItems.push(s));
            } else {
                // Add all as new
                allShadesToSave.forEach(s => item.subItems.push(s));
            }

            // Sync total stock from subItems
            item.Stock_Quantity = Number((item.subItems.reduce((sum, si) => sum + (parseFloat(si.stock) || 0), 0)).toFixed(4));

            InventoryService.saveInventory(inventory);
            if (typeof renderEditShadesList === 'function') renderEditShadesList(item);
            if (_dashboardRenderer) _dashboardRenderer();
        }
    } else {
        // SCENARIO C: Adding new shades to the "Add Item" UI list
        allShadesToSave.forEach(s => addShadeRow(s, shadeModalContext.targetList));
    }

    // 3. Finalize
    state.tempExtractedColors = [];
    closeShadeModal();
    showSnackbar(`Saved ${allShadesToSave.length} shade(s)`);
}

window.setDashboardRenderer = setDashboardRenderer;
window.openShadeModal = openShadeModal;
window.closeShadeModal = closeShadeModal;
window.handleShadeColorImageUpload = handleShadeColorImageUpload;
window.handleBulkShadeAdd = handleBulkShadeAdd;
window.hideActionSheet = hideActionSheet;
window.startSelectionMode = startSelectionMode;
window.exitSelectionMode = exitSelectionMode;
window.handleBulkShadeDeletion = handleBulkShadeDeletion;
window.handleShadeLongPress = handleShadeLongPress;
window.handleShadeClick = handleShadeClick;
window.openShadeEditModal = openShadeEditModal;
window.handleShadeSave = handleShadeSave;
window.updateManualPickPreview = updateManualPickPreview;

/**
 * Updates Modal UI (Button text and Input requirement) based on selection state.
 */
function refreshShadeModalUI() {
    const saveBtn = document.getElementById('btn-shade-save');
    const nameInput = document.getElementById('shade-name');
    const selectionCount = (state.tempExtractedColors || []).length;

    if (!saveBtn || !nameInput) return;

    if (selectionCount > 0) {
        // BULK MODE
        saveBtn.innerText = selectionCount === 1 ? "Save All (1) Shade" : `Save All (${selectionCount}) Shades`;
        nameInput.required = false;
        nameInput.placeholder = "Name (Optional for bulk)";
    } else {
        // SINGLE MODE
        saveBtn.innerText = "Save Shade";
        nameInput.required = true;
        nameInput.placeholder = "e.g., Deep Red";
    }
}
