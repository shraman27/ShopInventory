/**
 * Category Management UI Logic
 * Handles rendering category lists, filters, settings, and drag-and-drop reordering.
 */

/**
 * Renders the full list of categories in the Settings panel.
 */
function renderCategoriesList() {
    const allCategories = CategoryService.getCategories();
    const categories = state.currentCategorySearch
        ? allCategories.filter(c => c.name.toLowerCase().includes(state.currentCategorySearch))
        : allCategories;
    if (!Elements.categoriesList) return;

    Elements.categoriesList.innerHTML = categories.map(c => {
        const isSelected = state.selectedCategoryIds.has(c.id);
        if (state.isCategorySelectionMode) {
            return `
            <div class="category-item${isSelected ? ' cat-selected' : ''}" data-cat-id="${c.id}"
                 onclick="window.toggleCategorySelection('${c.id}', this)">
                <div class="cat-select-left">
                    <input type="checkbox" class="cat-checkbox" ${isSelected ? 'checked' : ''}
                           onclick="event.stopPropagation(); window.toggleCategorySelection('${c.id}', this.closest('.category-item'))">
                    <div style="display:flex; flex-direction:column;">
                        <span class="category-item-name">${c.name}</span>
                        <span class="category-meta">${c.unit}${c.unit === 'Meter' ? ` (${c.meters_per_roll}m)` : ''} &bull; &#8377;${c.default_price}</span>
                    </div>
                </div>
            </div>`;
        }
        return `
            <div class="category-item" data-cat-id="${c.id}"
                 onmousedown="window.startCategoryLongPress('${c.id}')"
                 onmouseup="window.cancelCategoryLongPress()"
                 onmouseleave="window.cancelCategoryLongPress()"
                 ontouchstart="window.startCategoryLongPress('${c.id}')"
                 ontouchend="window.cancelCategoryLongPress()">
                <div class="cat-select-left">
                    <span class="material-icons-round cat-drag-handle" title="Drag to reorder"
                          draggable="true" onmousedown="event.stopPropagation()">drag_indicator</span>
                    <div style="display:flex; flex-direction:column;">
                        <span class="category-item-name">${c.name}</span>
                        <span class="category-meta">${c.unit}${c.unit === 'Meter' ? ` (${c.meters_per_roll}m)` : ''} &bull; &#8377;${c.default_price}</span>
                    </div>
                </div>
            </div>`;
    }).join('');

    if (!state.isCategorySelectionMode) attachCategoryDragDrop(Elements.categoriesList);
}

/**
 * Renders category items in the sidebar.
 */
function renderSidebarCategories() {
    const categories = CategoryService.getCategories();
    const sidebarList = document.getElementById('sidebar-categories-list');
    if (sidebarList) {
        sidebarList.innerHTML =
            `<button class="sidebar-item" onclick="window.filterByCategoryFromSidebar('All')"><span class="material-icons-round">label</span> All</button>` +
            categories.map(c => `
            <button class="sidebar-item" onclick="window.filterByCategoryFromSidebar('${c.name}')">
                <span class="material-icons-round">label_important</span> ${c.name}
            </button>
        `).join('');
    }
}

/**
 * Renders dropdown options for category selection across various forms.
 */
function renderCategoryDropdowns() {
    const categories = CategoryService.getCategories();
    const inventory = InventoryService.getInventory();
    const hasOrphans = inventory.some(item => !item.Category || item.Category === 'Uncategorized');

    let genericHtml = `<option value="">Select Category...</option>` +
        categories.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
    if (hasOrphans) genericHtml += `<option value="Uncategorized">Uncategorized</option>`;

    if (document.getElementById('add-category')) {
        const addSelect = document.getElementById('add-category');
        addSelect.innerHTML = genericHtml.replace('Select Category...', 'Select Category...'); // logic simplified
        if (categories.length > 0) {
            addSelect.value = categories[0].name;
        }
    }

    if (document.getElementById('edit-category')) document.getElementById('edit-category').innerHTML = genericHtml;

    // Only update if it's a SELECT element
    if (Elements.billCategory && Elements.billCategory.tagName === 'SELECT') {
        Elements.billCategory.innerHTML = genericHtml.replace('Select Category...', 'Choose Category...');
    }
}

/**
 * Renders the horizontal category filter chips on the dashboard.
 */
function renderCategoryFilters() {
    const categories = CategoryService.getCategories();
    const inventory = InventoryService.getInventory();
    const hasUncategorized = inventory.some(item => item.Category === 'Uncategorized' || !item.Category);

    let html = `<button class="chip ${state.currentCategoryFilter === 'All' ? 'active' : ''}" data-category="All">All</button>`;
    if (hasUncategorized) {
        html += `<button class="chip ${state.currentCategoryFilter === 'Uncategorized' ? 'active' : ''}" data-category="Uncategorized">Uncategorized</button>`;
    }
    html += categories.map(c => `<button class="chip ${state.currentCategoryFilter === c.name ? 'active' : ''}" data-category="${c.name}">${c.name}</button>`).join('');
    html += `<button id="quick-add-btn" class="chip add-chip-style"><span class="material-icons-round">add</span></button>`;

    const filtersEl = document.getElementById('category-filters');
    if (filtersEl) filtersEl.innerHTML = html;
}

/**
 * Manages the transition between different settings sections (Category, Bill, Backup, etc.).
 */
function showSettingsSection(section, isBack = false) {
    if (!isBack && section !== 'home') {
        window.history.pushState({ settingsPanel: section }, '', '#settings-' + section);
    }
    state.currentSettingsSection = section;

    const titleEl = document.getElementById('settings-title');
    const homeEl = document.getElementById('settings-home');
    const sections = {
        category: document.getElementById('settings-category-panel'),
        bill: document.getElementById('settings-bill-panel'),
        stock: document.getElementById('settings-stock-panel'),
        backup: document.getElementById('settings-backup-panel'),
        services: document.getElementById('settings-services-panel')
    };

    if (!titleEl) return;

    if (homeEl) homeEl.style.display = section === 'home' ? 'block' : 'none';
    Object.keys(sections).forEach(key => {
        if (sections[key]) {
            if (section === key) {
                sections[key].style.display = key === 'services' ? 'flex' : 'block';
            } else {
                sections[key].style.display = 'none';
            }
        }
    });

    switch (section) {
        case 'category':
            state.currentScreen = 'categorySettings';
            titleEl.textContent = 'Category Settings';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'flex';
            _ensureCategorySelectionBar();
            exitCategorySelectionMode();
            renderCategoriesList();
            break;
        case 'services':
            state.currentScreen = 'servicesSettings';
            titleEl.textContent = 'Tailoring Services';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'none';

            const srvSearch = document.getElementById('catalog-search-input');
            if (srvSearch) srvSearch.value = '';

            if (typeof window.renderServiceCatalog === 'function') {
                window.renderServiceCatalog();
            }
            break;
        case 'bill':
            state.currentScreen = 'billSettings';
            titleEl.textContent = 'Bill Settings';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'none';
            break;
        case 'stock':
            state.currentScreen = 'stockSettings';
            titleEl.textContent = 'Stock Settings';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'none';
            break;
        case 'backup':
            state.currentScreen = 'backupSettings';
            titleEl.textContent = 'Backup Settings';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'none';
            break;
        default:
            state.currentScreen = 'settings';
            titleEl.textContent = section === 'home' ? 'Settings' : section.charAt(0).toUpperCase() + section.slice(1) + ' Settings';
            if (Elements.btnAddCategoryHeader) Elements.btnAddCategoryHeader.style.display = 'none';
            break;
    }

    // Dynamic Back Button Logic
    const backBtnIcon = document.querySelector('#btn-back .material-icons-round');
    if (backBtnIcon) {
        backBtnIcon.textContent = section === 'home' ? 'home' : 'arrow_back';
    }
}

// Selection Mode Logic
function enterCategorySelectionMode() {
    state.isCategorySelectionMode = true;
    state.selectedCategoryIds.clear();
    state.currentScreen = 'categoryManage';
    renderCategoriesList();
    _updateSelectionToolbar();
}

function exitCategorySelectionMode() {
    state.isCategorySelectionMode = false;
    state.selectedCategoryIds.clear();
    state.currentScreen = 'categorySettings';
    renderCategoriesList();
    _updateSelectionToolbar();
}

function _updateSelectionToolbar() {
    const bar = document.getElementById('cat-selection-bar');
    if (!bar) return;
    const count = state.selectedCategoryIds.size;
    if (state.isCategorySelectionMode) {
        bar.style.display = 'flex';
        const deleteBtn = bar.querySelector('#btn-delete-selected');
        if (deleteBtn) deleteBtn.innerHTML = `<span class="material-icons-round">delete_sweep</span> Delete${count > 0 ? ` (${count})` : ''}`;
    } else {
        bar.style.display = 'none';
    }
}

function _ensureCategorySelectionBar() {
    if (!document.getElementById('cat-selection-bar')) {
        const bar = document.createElement('div');
        bar.id = 'cat-selection-bar';
        bar.className = 'multi-delete-bar';
        bar.style.display = 'none';
        bar.innerHTML = `
            <button class="btn-icon cat-sel-cancel-btn" onclick="window.exitCategorySelectionMode()">
                <span class="material-icons-round">close</span> Cancel
            </button>
            <button id="btn-delete-selected" class="btn-danger cat-sel-delete-btn" onclick="window.handleBulkCategoryDeletion()">
                <span class="material-icons-round">delete_sweep</span> Delete
            </button>`;
        const viewSettings = document.getElementById('view-settings');
        if (viewSettings) viewSettings.appendChild(bar);
    }
}

// Drag and Drop Logic (Internal helpers)
let _dragSrcId = null;
let _dragSrcEl = null;
let _placeholder = null;
let _dragListenersAttached = false;
let _lastDragY = 0;
let _dragThresholdPx = 4;

let catLongPressTimer = null;

window.startCategoryLongPress = function (id) {
    if (state.isCategorySelectionMode) return;
    catLongPressTimer = setTimeout(() => {
        window.showCategoryActionSheet(id);
    }, 600);
};

window.cancelCategoryLongPress = function () {
    clearTimeout(catLongPressTimer);
};

window.showCategoryActionSheet = function (id) {
    window.openModal('category-action-sheet-overlay');

    document.getElementById('category-action-edit').onclick = () => {
        window.hideCategoryActionSheet();
        window.openCategorySettings(id);
    };

    document.getElementById('category-action-multi').onclick = () => {
        window.hideCategoryActionSheet();
        enterCategorySelectionMode();
        state.selectedCategoryIds.add(id);
        renderCategoriesList();
        _updateSelectionToolbar();
    };

    document.getElementById('category-action-delete').onclick = () => {
        window.hideCategoryActionSheet();
        window.handleCategoryDeletion(null, id);
    };
};

window.hideCategoryActionSheet = function () {
    window.closeModal('category-action-sheet-overlay');
};

function attachCategoryDragDrop(listEl) {
    if (_dragListenersAttached) return;
    _dragListenersAttached = true;
    // Desktop drag events
    listEl.addEventListener('dragstart', _onCatDragStart);
    listEl.addEventListener('dragover', _onCatDragOver);
    listEl.addEventListener('drop', _onCatDrop);
    listEl.addEventListener('dragend', () => _cleanupDrag());

    // Mobile touch events
    listEl.addEventListener('touchstart', _onCatTouchStart, { passive: false });
}

// ── Mobile Touch Drag Support ──
let _touchDragActive = false;
let _touchDragClone = null;
let _touchStartY = 0;
let _touchDragThreshold = 8;
let _touchStarted = false;

function _onCatTouchStart(e) {
    const handle = e.target.closest('.cat-drag-handle');
    if (!handle) return;

    const row = handle.closest('[data-cat-id]');
    if (!row) return;

    // Cancel long press immediately — drag takes priority over long press
    window.cancelCategoryLongPress();

    _touchStartY = e.touches[0].clientY;
    _touchStarted = true;
    _touchDragActive = false;

    _dragSrcId = row.dataset.catId;
    _dragSrcEl = row;

    // Prevent page scroll while potentially dragging
    const onTouchMove = (ev) => {
        if (!_touchStarted && !_touchDragActive) return;

        const touchY = ev.touches[0].clientY;

        // Activate drag after threshold
        if (!_touchDragActive) {
            if (Math.abs(touchY - _touchStartY) < _touchDragThreshold) return;
            _touchDragActive = true;

            // Create placeholder
            const ph = document.createElement('div');
            ph.className = 'cat-drop-placeholder';
            _placeholder = ph;
            _dragSrcEl.parentNode.insertBefore(_placeholder, _dragSrcEl);
            _dragSrcEl.classList.add('cat-dragging');

            // Create floating clone for visual feedback
            _touchDragClone = _dragSrcEl.cloneNode(true);
            _touchDragClone.style.cssText = `
                position: fixed; left: 0; right: 0; z-index: 9999;
                pointer-events: none; opacity: 0.85;
                box-shadow: 0 8px 24px rgba(0,0,0,0.2);
                transform: scale(1.02);
                transition: none;
                width: ${_dragSrcEl.offsetWidth}px;
            `;
            document.body.appendChild(_touchDragClone);
        }

        ev.preventDefault(); // Prevent scroll

        // Position clone
        if (_touchDragClone) {
            const rect = _dragSrcEl.getBoundingClientRect();
            _touchDragClone.style.top = (touchY - 24) + 'px';
            _touchDragClone.style.left = rect.left + 'px';
        }

        // Move placeholder to correct position
        const container = Elements.categoriesList;
        if (!container || !_placeholder) return;

        const rows = [...container.querySelectorAll('[data-cat-id]')].filter(el => el !== _dragSrcEl);
        let closestRow = null;
        let closestMiddleY = 0;
        let minDistance = Number.POSITIVE_INFINITY;
        for (const r of rows) {
            const rRect = r.getBoundingClientRect();
            const middleY = rRect.top + rRect.height / 2;
            const distance = Math.abs(touchY - middleY);
            if (distance < minDistance) { minDistance = distance; closestRow = r; closestMiddleY = middleY; }
        }
        if (!closestRow) container.appendChild(_placeholder);
        else if (touchY < closestMiddleY) container.insertBefore(_placeholder, closestRow);
        else container.insertBefore(_placeholder, closestRow.nextSibling);
    };

    const onTouchEnd = () => {
        document.removeEventListener('touchmove', onTouchMove);
        document.removeEventListener('touchend', onTouchEnd);

        if (_touchDragActive && _dragSrcId && _placeholder) {
            // Finalize drop
            const listEl = Elements.categoriesList;
            const newOrderIds = [];
            for (const child of listEl.children) {
                if (child === _placeholder) newOrderIds.push(_dragSrcId);
                else if (child.dataset.catId && child !== _dragSrcEl) newOrderIds.push(child.dataset.catId);
            }
            const cats = CategoryService.getCategories();
            let newCats = newOrderIds.map(id => cats.find(c => c.id === id)).filter(Boolean);
            cats.forEach(c => { if (!newOrderIds.includes(c.id)) newCats.push(c); });
            CategoryService.saveCategories(newCats);
        }

        // Clean up
        if (_touchDragClone && _touchDragClone.parentNode) {
            _touchDragClone.parentNode.removeChild(_touchDragClone);
        }
        _touchDragClone = null;
        _touchDragActive = false;
        _touchStarted = false;

        _cleanupDrag();
        renderCategoriesList();
    };

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
}

function _onCatDragStart(e) {
    if (!e.target.closest('.cat-drag-handle')) { e.preventDefault(); return; }
    const row = e.target.closest('[data-cat-id]');
    if (!row) { e.preventDefault(); return; }
    _dragSrcId = row.dataset.catId;
    _dragSrcEl = row;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', _dragSrcId);
    _lastDragY = e.clientY;
    requestAnimationFrame(() => {
        const ph = document.createElement('div');
        ph.className = 'cat-drop-placeholder';
        _placeholder = ph;
        _dragSrcEl.parentNode.insertBefore(_placeholder, _dragSrcEl);
        _dragSrcEl.classList.add('cat-dragging');
    });
}

function _onCatDragOver(e) {
    e.preventDefault();
    if (!_placeholder || !_dragSrcEl) return;
    const clientY = e.clientY;
    const distanceMoved = Math.abs(clientY - _lastDragY);
    if (distanceMoved < _dragThresholdPx) return;
    _lastDragY = clientY;
    const container = e.currentTarget;
    const rows = [...container.querySelectorAll('[data-cat-id]')].filter(el => el !== _dragSrcEl);
    let closestRow = null;
    let closestMiddleY = 0;
    let minDistance = Number.POSITIVE_INFINITY;
    for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const middleY = rect.top + rect.height / 2;
        const distance = Math.abs(clientY - middleY);
        if (distance < minDistance) { minDistance = distance; closestRow = row; closestMiddleY = middleY; }
    }
    if (!closestRow) container.appendChild(_placeholder);
    else if (clientY < closestMiddleY) container.insertBefore(_placeholder, closestRow);
    else container.insertBefore(_placeholder, closestRow.nextSibling);
}

function _onCatDrop(e) {
    e.preventDefault();
    if (!_dragSrcId || !_placeholder) return;
    const listEl = Elements.categoriesList;
    const newOrderIds = [];
    for (const child of listEl.children) {
        if (child === _placeholder) newOrderIds.push(_dragSrcId);
        else if (child.dataset.catId && child !== _dragSrcEl) newOrderIds.push(child.dataset.catId);
    }
    const cats = CategoryService.getCategories();
    let newCats = newOrderIds.map(id => cats.find(c => c.id === id)).filter(Boolean);
    cats.forEach(c => { if (!newOrderIds.includes(c.id)) newCats.push(c); });
    CategoryService.saveCategories(newCats);
    _cleanupDrag();
    renderCategoriesList();
}

function _cleanupDrag() {
    if (_placeholder && _placeholder.parentNode) _placeholder.parentNode.removeChild(_placeholder);
    if (_dragSrcEl) _dragSrcEl.classList.remove('cat-dragging');
    _dragSrcId = null; _dragSrcEl = null; _placeholder = null;
}
/**
 * Toggles selection of a category in Category Settings mode.
 */
function toggleCategorySelection(id, rowEl) {
    if (state.selectedCategoryIds.has(id)) {
        state.selectedCategoryIds.delete(id);
    } else {
        state.selectedCategoryIds.add(id);
    }
    if (rowEl) rowEl.classList.toggle('cat-selected', state.selectedCategoryIds.has(id));
    const cb = rowEl ? rowEl.querySelector('.cat-checkbox') : null;
    if (cb) cb.checked = state.selectedCategoryIds.has(id);
    _updateSelectionToolbar();
}

/**
 * Handles individual category deletion.
 */
function handleCategoryDeletion(e, id) {
    if (e) e.stopPropagation();
    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.id === id);
    if (!cat) return;

    if (!confirm(`Delete category "${cat.name}"? Items will move to "Uncategorized".`)) return;

    // Move items to Uncategorized
    let inventory = InventoryService.getInventory();
    inventory.forEach(item => {
        if (item.Category === cat.name) item.Category = 'Uncategorized';
    });
    InventoryService.saveInventory(inventory);

    // Delete category
    CategoryService.deleteCategory(id);
    renderCategoriesList();
    renderCategoryFilters();
    renderCategoryDropdowns();
    renderSidebarCategories();
    showSnackbar(`Category "${cat.name}" deleted.`);
}

/**
 * Opens settings for a specific category.
 */
function openCategorySettings(id) {
    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.id === id);
    if (!cat || !Elements.categorySettingsModal) return;

    // Populate Modal
    document.getElementById('settings-category-id').value = cat.id;
    document.getElementById('settings-category-name').value = cat.name;
    document.getElementById('settings-unit').value = cat.unit || 'Meter';
    document.getElementById('settings-price').value = cat.default_price || 0;
    document.getElementById('settings-wholesale-price').value = cat.wholesale_price || 0;
    document.getElementById('settings-mpr').value = cat.meters_per_roll || 20;
    document.getElementById('settings-has-variants').checked = !!cat.hasVariants;
    document.getElementById('settings-price-locked').checked = !!cat.isPriceLocked;
    document.getElementById('settings-global-retail').value = cat.globalRetailPrice || 0;
    document.getElementById('settings-global-wholesale').value = cat.globalWholesalePrice || 0;
    document.getElementById('settings-multi-unit').checked = !!cat.multiUnitEnabled;
    document.getElementById('settings-dozen-price').value = cat.dozenPrice || 0;
    document.getElementById('settings-piece-price').value = cat.piecePrice || 0;
    document.getElementById('settings-min-stock').value = cat.Min_Stock !== undefined ? cat.Min_Stock : 5;

    // Toggle Groups (Surgical Sync)
    syncCategoryFormToggles('settings');

    Elements.categorySettingsModal.classList.add('active');
    document.body.classList.add('modal-open');
}

/**
 * Synchronizes visible fields in category forms based on current selections.
 * @param {string} prefix - 'settings' or 'add-modal'
 */
function syncCategoryFormToggles(prefix) {
    const isSettings = prefix === 'settings';

    // 1. Unit -> MPR Visibility & Labeling
    const unitEl = document.getElementById(`${prefix}-unit`);
    const mprGroup = document.getElementById(`${prefix}-mpr-group`);
    const mprLabel = document.getElementById(`${prefix}-mpr-label`);

    if (unitEl && mprGroup) {
        const unit = unitEl.value;
        const nameEl = document.getElementById(isSettings ? 'settings-category-name' : 'add-modal-category-name');
        const catName = nameEl ? nameEl.value.trim() : 'Items';

        const term = UnitService.getUnitTerminology(unit, catName);

        mprGroup.style.display = 'flex';

        // Update Label dynamically
        if (mprLabel) {
            mprLabel.textContent = term.label;
        }
    }

    // 2. Price Lock -> Price Group Visibility
    const lockEl = document.getElementById(`${prefix}-price-locked`);
    const globalGroup = document.getElementById(isSettings ? 'settings-global-prices-group' : 'add-modal-global-price-group');
    const standardGroup = document.getElementById(isSettings ? 'settings-standard-prices-group' : 'add-modal-standard-prices-group');

    if (lockEl) {
        const isLocked = lockEl.checked;
        if (globalGroup) globalGroup.style.display = isLocked ? 'flex' : 'none';
        if (standardGroup) standardGroup.style.display = isLocked ? 'none' : 'flex';
    }

    // 3. Multi-Unit Toggle -> Price Group Visibility
    const multiUnitEl = document.getElementById(`${prefix}-multi-unit`);
    const multiUnitGroup = document.getElementById(`${prefix}-multi-unit-group`);
    if (multiUnitEl && multiUnitGroup) {
        multiUnitGroup.style.display = multiUnitEl.checked ? 'flex' : 'none';
    }
}

/**
 * Handles bulk deletion of selected categories.
 */
function handleBulkCategoryDeletion() {
    const count = state.selectedCategoryIds.size;
    if (count === 0) { showSnackbar('No categories selected.'); return; }
    if (!confirm(`Delete ${count} categories? Items will move to "Uncategorized".`)) return;

    const categories = CategoryService.getCategories();
    const namesToDelete = new Set(
        categories.filter(c => state.selectedCategoryIds.has(c.id)).map(c => c.name)
    );

    let inventory = InventoryService.getInventory();
    inventory.forEach(item => { if (namesToDelete.has(item.Category)) item.Category = 'Uncategorized'; });
    InventoryService.saveInventory(inventory);

    state.selectedCategoryIds.forEach(id => CategoryService.deleteCategory(id));

    state.isCategorySelectionMode = false;
    state.selectedCategoryIds.clear();

    // Refresh all
    renderCategoriesList();
    renderCategoryFilters();
    renderCategoryDropdowns();
    renderSidebarCategories();
    _updateSelectionToolbar();
    showSnackbar(`${count} categories deleted.`);
}

/**
 * Initializes listeners for category forms (Add & Edit).
 * Keeps category-specific logic self-contained.
 */
function initCategoryUI() {
    // 1. New Category Modal Listeners
    const addUnit = document.getElementById('add-modal-unit');
    const addLock = document.getElementById('add-modal-price-locked');
    const addName = document.getElementById('add-modal-category-name');
    if (addUnit) addUnit.onchange = () => syncCategoryFormToggles('add-modal');
    if (addLock) addLock.onchange = () => syncCategoryFormToggles('add-modal');
    if (addName) addName.oninput = () => syncCategoryFormToggles('add-modal');

    // 2. Settings Modal Listeners
    const settingsUnit = document.getElementById('settings-unit');
    const settingsLock = document.getElementById('settings-price-locked');
    const settingsName = document.getElementById('settings-category-name');
    const settingsMulti = document.getElementById('settings-multi-unit');
    if (settingsUnit) settingsUnit.onchange = () => syncCategoryFormToggles('settings');
    if (settingsLock) settingsLock.onchange = () => syncCategoryFormToggles('settings');
    if (settingsName) settingsName.oninput = () => syncCategoryFormToggles('settings');
    if (settingsMulti) settingsMulti.onchange = () => syncCategoryFormToggles('settings');

    // 1.1 New Category Modal Listeners (continued)
    const addMulti = document.getElementById('add-modal-multi-unit');
    if (addMulti) addMulti.onchange = () => syncCategoryFormToggles('add-modal');

    // 3. Quick Add Button Logic
    const quickAddBtn = document.getElementById('quick-add-btn');
    if (quickAddBtn) {
        quickAddBtn.onclick = () => {
            if (Elements.addCategoryModalForm) Elements.addCategoryModalForm.reset();
            syncCategoryFormToggles('add-modal');
            if (Elements.addCategoryModal) Elements.addCategoryModal.classList.add('active');
            document.body.classList.add('modal-open');
        };
    }
}

window.renderCategoriesList = renderCategoriesList;
window.renderSidebarCategories = renderSidebarCategories;
window.renderCategoryDropdowns = renderCategoryDropdowns;
window.renderCategoryFilters = renderCategoryFilters;
window.showSettingsSection = showSettingsSection;
window.enterCategorySelectionMode = enterCategorySelectionMode;
window.exitCategorySelectionMode = exitCategorySelectionMode;
window.toggleCategorySelection = toggleCategorySelection;
window.handleCategoryDeletion = handleCategoryDeletion;
window.openCategorySettings = openCategorySettings;
window.handleBulkCategoryDeletion = handleBulkCategoryDeletion;
window.syncCategoryFormToggles = syncCategoryFormToggles;
window.initCategoryUI = initCategoryUI;
