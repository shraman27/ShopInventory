/**
 * Gallery Management Logic
 * Handles image galleries within the Add and Edit item modals.
 */

/**
 * Renders the image gallery in the Edit Modal.
 */
function renderEditGallery(item, renderDashboard) {
    const galleryGrid = document.getElementById('edit-gallery-grid');
    const galleryCountText = document.getElementById('gallery-count');
    const btnAddPhoto = document.getElementById('btn-add-gallery-photo');
    const fileInput = document.getElementById('edit-photo-gallery');

    if (!galleryGrid) return;

    galleryGrid.innerHTML = '';
    const photos = item.photos || [];
    if (galleryCountText) galleryCountText.textContent = `${photos.length}/6`;

    photos.forEach((p, index) => {
        const isIcon = (p === item.originalPhoto);
        const el = document.createElement('div');
        el.className = `gallery-item ${isIcon ? 'is-icon' : ''}`;
        el.innerHTML = `
            <img src="${p}" alt="Gallery Photo">
            <button type="button" class="gallery-zoom-btn" onclick="window.zoomGalleryPhoto(${index})" title="Zoom View">
                <span class="material-icons-round">search</span>
            </button>
            <button type="button" class="gallery-more-btn" onclick="window.toggleGalleryMenu(event, ${index})" title="Options">
                <span class="material-icons-round">more_vert</span>
            </button>
            <div id="gallery-menu-${index}" class="gallery-action-menu">
                <button type="button" class="menu-item" onclick="window.editGalleryPhoto(${index})">
                    <span class="material-icons-round">crop</span>
                    <span>Crop & Edit</span>
                </button>
                <button type="button" class="menu-item ${isIcon ? 'active-icon' : ''}" onclick="window.setAsDashboardIcon(${index})">
                    <span class="material-icons-round">${isIcon ? 'check_circle' : 'check'}</span>
                    <span>${isIcon ? 'Current Icon' : 'Set as Icon'}</span>
                </button>
                <button type="button" class="menu-item delete-photo" onclick="window.deleteGalleryPhoto(${index})">
                    <span class="material-icons-round">delete_outline</span>
                    <span>Delete Photo</span>
                </button>
            </div>
        `;
        galleryGrid.appendChild(el);
    });

    if (btnAddPhoto) btnAddPhoto.style.display = photos.length >= 6 ? 'none' : 'block';

    // Assign global window functions for HTML onclick handlers
    window.toggleGalleryMenu = (event, index) => {
        event.stopPropagation();
        document.querySelectorAll('.gallery-action-menu').forEach(m => {
            if (m.id !== `gallery-menu-${index}`) m.classList.remove('active');
        });
        const menu = document.getElementById(`gallery-menu-${index}`);
        if (menu) menu.classList.toggle('active');
    };

    window.zoomGalleryPhoto = (index) => {
        const photos = item.photos || [];
        if (photos[index]) {
            openPhotoViewer(photos[index], item.Color_Name);
        }
    };

    window.editGalleryPhoto = (index) => {
        const photos = item.photos || [];
        if (photos[index]) {
            openImageEditor(photos[index], (croppedData) => {
                const wasIcon = (photos[index] === item.originalPhoto || photos[index] === item.Photo);
                photos[index] = croppedData;
                if (wasIcon) {
                    item.originalPhoto = croppedData;
                    item.Photo = croppedData;
                }
                item.photos = photos;
                InventoryService.updateItem(item);
                renderEditGallery(item, renderDashboard);
                if (renderDashboard) renderDashboard();
                showSnackbar('Photo updated');
            });
        }
    };

    window.setAsDashboardIcon = (index) => {
        const photos = item.photos || [];
        if (photos[index]) {
            item.originalPhoto = photos[index];
            item.Photo = photos[index];
            showSnackbar('Dashboard Icon updated!');
            InventoryService.updateItem(item);
            renderEditGallery(item, renderDashboard);
            if (renderDashboard) renderDashboard();
        }
    };

    window.deleteGalleryPhoto = (index) => {
        if (confirm('Delete this photo from gallery?')) {
            const deletedPhoto = item.photos[index];
            item.photos.splice(index, 1);
            if (deletedPhoto === item.originalPhoto || deletedPhoto === item.Photo) {
                item.originalPhoto = null;
                item.Photo = null;
                showSnackbar('Dashboard icon reset.');
            }
            InventoryService.updateItem(item);
            renderEditGallery(item, renderDashboard);
            if (renderDashboard) renderDashboard();
        }
    };
}

/**
 * Attaches listeners for adding new photos to the edit gallery.
 */
function attachEditGalleryListeners(item, renderDashboard) {
    const btnAddPhoto = document.getElementById('btn-add-gallery-photo');
    const fileInput = document.getElementById('edit-photo-gallery');

    if (btnAddPhoto && fileInput) {
        btnAddPhoto.onclick = () => fileInput.click();
        fileInput.onchange = (e) => {
            const files = Array.from(e.target.files);
            const remaining = 6 - (item.photos ? item.photos.length : 0);
            files.slice(0, remaining).forEach(file => {
                const reader = new FileReader();
                reader.onload = (re) => {
                    compressImage(re.target.result, 800, 800, (compressed) => {
                        if (!item.photos) item.photos = [];
                        item.photos.push(compressed);
                        if (!item.originalPhoto) {
                            item.originalPhoto = compressed;
                            item.Photo = compressed;
                        }
                        InventoryService.updateItem(item);
                        renderEditGallery(item, renderDashboard);
                        if (renderDashboard) renderDashboard();
                    });
                };
                reader.readAsDataURL(file);
            });
            fileInput.value = '';
        };
    }
}

/**
 * Renders the image gallery in the Add Item Modal.
 */
function renderAddGallery(tempState, renderCallback) {
    const galleryGrid = document.getElementById('add-gallery-grid');
    const galleryCountText = document.getElementById('add-gallery-count');
    const btnAddPhoto = document.getElementById('btn-add-gallery-photo-new');

    if (!galleryGrid) return;

    galleryGrid.innerHTML = '';
    const photos = tempState.photos || [];
    if (galleryCountText) galleryCountText.textContent = `${photos.length}/6`;

    photos.forEach((p, index) => {
        const isIcon = (p === tempState.originalPhoto);
        const el = document.createElement('div');
        el.className = `gallery-item ${isIcon ? 'is-icon' : ''}`;
        el.innerHTML = `
            <img src="${p}" alt="Gallery Photo">
            <button type="button" class="gallery-zoom-btn" onclick="window.zoomAddGalleryPhoto(${index})" title="Zoom View">
                <span class="material-icons-round">search</span>
            </button>
            <button type="button" class="gallery-more-btn" onclick="window.toggleAddGalleryMenu(event, ${index})" title="Options">
                <span class="material-icons-round">more_vert</span>
            </button>
            <div id="add-gallery-menu-${index}" class="gallery-action-menu">
                <button type="button" class="menu-item" onclick="window.editAddGalleryPhoto(${index})">
                    <span class="material-icons-round">crop</span>
                    <span>Crop & Edit</span>
                </button>
                <button type="button" class="menu-item ${isIcon ? 'active-icon' : ''}" onclick="window.setAsAddIcon(${index})">
                    <span class="material-icons-round">${isIcon ? 'check_circle' : 'check'}</span>
                    <span>${isIcon ? 'Current Icon' : 'Set as Icon'}</span>
                </button>
                <button type="button" class="menu-item delete-photo" onclick="window.deleteAddGalleryPhoto(${index})">
                    <span class="material-icons-round">delete_outline</span>
                    <span>Delete Photo</span>
                </button>
            </div>
        `;
        galleryGrid.appendChild(el);
    });

    if (btnAddPhoto) btnAddPhoto.style.display = photos.length >= 6 ? 'none' : 'block';

    // Global window functions for Add Modal
    window.toggleAddGalleryMenu = (event, index) => {
        event.stopPropagation();
        document.querySelectorAll('.gallery-action-menu').forEach(m => {
            if (m.id !== `add-gallery-menu-${index}`) m.classList.remove('active');
        });
        const menu = document.getElementById(`add-gallery-menu-${index}`);
        if (menu) menu.classList.toggle('active');
    };

    window.zoomAddGalleryPhoto = (index) => {
        if (tempState.photos[index]) {
            openPhotoViewer(tempState.photos[index], 'New Item');
        }
    };

    window.editAddGalleryPhoto = (index) => {
        if (tempState.photos[index]) {
            openImageEditor(tempState.photos[index], (croppedData) => {
                const wasIcon = (tempState.photos[index] === tempState.originalPhoto);
                tempState.photos[index] = croppedData;
                if (wasIcon) {
                    tempState.originalPhoto = croppedData;
                    tempState.Photo = croppedData;
                }
                showSnackbar('Photo updated');
                renderAddGallery(tempState, renderCallback);
            });
        }
    };

    window.setAsAddIcon = (index) => {
        if (tempState.photos[index]) {
            tempState.originalPhoto = tempState.photos[index];
            tempState.Photo = tempState.photos[index];
            showSnackbar('Icon selected!');
            renderAddGallery(tempState, renderCallback);
        }
    };

    window.deleteAddGalleryPhoto = (index) => {
        tempState.photos.splice(index, 1);
        if (tempState.photos.length === 0) {
            tempState.originalPhoto = null;
            tempState.Photo = null;
        }
        renderAddGallery(tempState, renderCallback);
    };
}

/**
 * Attaches listeners for adding new photos to the add gallery.
 */
function attachAddGalleryListeners(tempState, renderCallback) {
    const btnAddPhoto = document.getElementById('btn-add-gallery-photo-new');
    const fileInput = document.getElementById('add-photo-gallery-new');

    if (btnAddPhoto && fileInput) {
        btnAddPhoto.onclick = () => fileInput.click();
        fileInput.onchange = (e) => {
            const files = Array.from(e.target.files);
            const remaining = 6 - (tempState.photos ? tempState.photos.length : 0);
            files.slice(0, remaining).forEach(file => {
                const reader = new FileReader();
                reader.onload = (re) => {
                    compressImage(re.target.result, 800, 800, (compressed) => {
                        if (!tempState.photos) tempState.photos = [];
                        tempState.photos.push(compressed);
                        if (!tempState.originalPhoto) {
                            tempState.originalPhoto = compressed;
                            tempState.Photo = compressed;
                        }
                        renderAddGallery(tempState, renderCallback);
                    });
                };
                reader.readAsDataURL(file);
            });
            fileInput.value = '';
        };
    }
}

window.renderEditGallery = renderEditGallery;
window.attachEditGalleryListeners = attachEditGalleryListeners;
window.renderAddGallery = renderAddGallery;
window.attachAddGalleryListeners = attachAddGalleryListeners;
