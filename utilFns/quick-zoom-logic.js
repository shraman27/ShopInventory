/**
 * Quick Zoom and Icon Editing Logic
 * Handles the overlay for quick item previews and inline image cropping/editing.
 */

let _icon_cropper_instance = null;
let _current_quick_photos = [];
let _current_quick_index = 0;
let _current_quick_item = null;

/**
 * Displays the Quick Zoom overlay for a specific item.
 */
function showQuickZoom(item, callbacks = {}) {
    if (!item) return;
    _current_quick_item = item;

    const overlay = document.getElementById('quick-zoom-overlay');
    const imageWrapper = document.getElementById('quick-zoom-image-wrapper');
    const colorBadge = document.getElementById('quick-zoom-color-badge');
    const nameEl = document.getElementById('quick-zoom-name');
    const codeEl = document.getElementById('quick-zoom-code');
    const hexEl = document.getElementById('quick-zoom-hex');

    if (!overlay) return;

    // Gallery State Initialization - Start at the photo that is currently the 'Icon'
    _current_quick_photos = item.photos || (item.Photo ? [item.Photo] : []);

    // Find the index of the current iconic photo, default to 0
    const iconIndex = _current_quick_photos.findIndex(p => p === item.Photo || p === item.originalPhoto);
    _current_quick_index = iconIndex >= 0 ? iconIndex : 0;

    // Reset Editor State
    if (_icon_cropper_instance) {
        _icon_cropper_instance.destroy();
        _icon_cropper_instance = null;
    }

    // Populate Media
    updateQuickZoomDisplay(item);

    if (colorBadge) colorBadge.style.backgroundColor = item.Hex_Code || 'var(--md-sys-color-outline-variant)';
    if (nameEl) {
        nameEl.textContent = item.Color_Name || 'Unnamed';
        if (item.isSubItem) {
            nameEl.setAttribute('data-is-sub', 'true');
            nameEl.setAttribute('data-shade-index', item.shadeIndex);
        } else {
            nameEl.removeAttribute('data-is-sub');
            nameEl.removeAttribute('data-shade-index');
        }
    }
    if (codeEl) codeEl.textContent = item.Manual_Code || item.id;
    if (hexEl) hexEl.textContent = item.Hex_Code || 'var(--md-sys-color-outline-variant)';

    // Clicks - Dashboard Viewing Only (No Edit here anymore)
    if (imageWrapper) {
        imageWrapper.onclick = (e) => {
            if (e.target.closest('.quick-nav-btn')) return;

            // Fixed: Now zooms the CURRENTLY visible photo from the dashboard indicators
            const currentPhoto = _current_quick_photos[_current_quick_index];
            const tempPayload = { ...item, Photo: currentPhoto };
            openMediaViewer(e, item.id, 'photo', tempPayload);
        };
    }
    const colorSection = document.querySelector('.quick-zoom-color-section');
    if (colorSection) {
        colorSection.onclick = (e) => openMediaViewer(e, item.id, 'color', item.isSubItem ? item : null);
    }

    // Navigation Buttons
    const btnPrev = document.getElementById('btn-quick-prev');
    const btnNext = document.getElementById('btn-quick-next');

    if (btnPrev && btnNext) {
        btnPrev.onclick = (e) => {
            e.stopPropagation();
            _current_quick_index = (_current_quick_index - 1 + _current_quick_photos.length) % _current_quick_photos.length;
            updateQuickZoomDisplay(item);
        };
        btnNext.onclick = (e) => {
            e.stopPropagation();
            _current_quick_index = (_current_quick_index + 1) % _current_quick_photos.length;
            updateQuickZoomDisplay(item);
        };

        btnPrev.style.display = _current_quick_photos.length > 1 ? 'flex' : 'none';
        btnNext.style.display = _current_quick_photos.length > 1 ? 'flex' : 'none';
    }

    // Pref Toggles
    const radios = document.querySelectorAll('input[name="quick-icon-pref"]');
    radios.forEach(r => {
        r.checked = r.value === (item.iconPreference || 'photo');
        r.parentElement.style.display = item.isSubItem ? 'none' : 'flex';
        r.onchange = () => {
            if (item.isSubItem) return;
            const inventory = InventoryService.getInventory();
            const dbItem = inventory.find(i => i.id === item.id);
            if (dbItem) {
                dbItem.iconPreference = r.value;
                InventoryService.saveInventory(inventory);
                if (callbacks.renderDashboard) callbacks.renderDashboard();
                showSnackbar(`Dashboard: ${r.value === 'photo' ? 'Photo' : 'Color'}`);
            }
        };
    });

    overlay.classList.add('active');
    document.body.classList.add('modal-open');
}

function updateQuickZoomDisplay(item) {
    const wrapper = document.getElementById('quick-zoom-image-wrapper');
    const indicatorWrap = document.getElementById('quick-photo-indicators');
    const currentPhoto = _current_quick_photos[_current_quick_index];

    if (!currentPhoto) {
        wrapper.style.backgroundColor = item.Hex_Code || 'var(--md-sys-color-outline-variant)';
        wrapper.innerHTML = `
            <button id="btn-quick-prev" class="quick-nav-btn prev" style="display:none;"><span class="material-icons-round">chevron_left</span></button>
            <span class="material-icons-round" style="font-size: 80px; color: var(--md-sys-color-surface); opacity: 0.3;">palette</span>
            <button id="btn-quick-next" class="quick-nav-btn next" style="display:none;"><span class="material-icons-round">chevron_right</span></button>
            <div id="quick-photo-indicators" class="photo-indicators"></div>
        `;
    } else {
        wrapper.style.backgroundColor = 'var(--md-sys-color-on-surface)';
        let img = document.getElementById('quick-zoom-image');
        if (!img) {
            wrapper.innerHTML = `
                <button id="btn-quick-prev" class="quick-nav-btn prev"><span class="material-icons-round">chevron_left</span></button>
                <img id="quick-zoom-image" src="${currentPhoto}" alt="Photo">
                <button id="btn-quick-next" class="quick-nav-btn next"><span class="material-icons-round">chevron_right</span></button>
                <div id="quick-photo-indicators" class="photo-indicators"></div>
            `;
        } else {
            img.src = currentPhoto;
        }
    }

    // Refresh display of indicators
    if (indicatorWrap) {
        indicatorWrap.innerHTML = _current_quick_photos.map((_, i) => `<div class="photo-dot ${i === _current_quick_index ? 'active' : ''}"></div>`).join('');
    }
}

/**
 * Hides the Quick Zoom overlay.
 */
function hideQuickZoom() {
    const overlay = document.getElementById('quick-zoom-overlay');
    if (overlay) {
        overlay.classList.remove('active');
        document.body.classList.remove('modal-open');
    }
}

window.showQuickZoom = showQuickZoom;
window.hideQuickZoom = hideQuickZoom;
