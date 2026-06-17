/**
 * Inventory Management UI Logic
 * Handles rendering the dashboard, order list, and item cards.
 */

/**
 * Generates the HTML for an individual item card on the dashboard or order list.
 */
function createItemCardHTML(item, isOrderView = false) {
    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.name === item.Category);

    const displayUnit = cat ? (cat.unit || item.Unit || 'Meter') : (item.Unit || 'Meter');
    const displayPrice = (cat && cat.default_price > 0) ? cat.default_price : (item.Retail_Price || 0);

    const minStock = item.Min_Stock !== undefined ? item.Min_Stock : 2;
    const isLowStock = item.Stock_Quantity < minStock;

    let priceHTML = '';
    const isMultiUnit = !!(cat && cat.multiUnitEnabled);

    if (isMultiUnit) {
        const dozP = (cat && cat.isPriceLocked) ? (cat.dozenPrice || 0) : (item.dozenPrice || (cat ? cat.dozenPrice : 0) || 0);
        const pcP = (cat && cat.isPriceLocked) ? (cat.piecePrice || 0) : (item.piecePrice || (cat ? cat.piecePrice : 0) || 0);
        priceHTML = `
            <div class="item-price-container">
                <span class="price-tag margin-medium">₹${dozP}/Doz | ₹${pcP}/Pc</span>
            </div>
        `;
    } else if (displayPrice) {
        const wholesale = item.Wholesale_Price || 0;
        const marginClass = getMarginClass(wholesale, displayPrice);
        const unitLabel = displayUnit ? ` ${displayUnit}` : '';

        priceHTML = `
            <div class="item-price-container">
                <span class="price-tag ${marginClass}">₹${displayPrice}/-${unitLabel}</span>
            </div>
        `;
    }

    // Unified Unit & Stock Formatting
    const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 20);
    const catName = cat ? cat.name : (item.Category || '');
    const stockDisplay = UnitService.formatStock(item.Stock_Quantity, displayUnit, mpr, catName);

    const hasVariants = cat && cat.hasVariants;
    const preferColor = item.iconPreference === 'color';
    let mediaSlotHTML = '';
    let orderCheckboxHTML = '';
    let cardStyle = '';
    const currentMode = state.orderViewMode || 'order';

    if (isOrderView && currentMode === 'order') {
        if (!state.selectedOrders) state.selectedOrders = new Set();
        const isSelected = state.selectedOrders.has(item.id);
        orderCheckboxHTML = `
            <div style="display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 6px; border: 2px solid ${isSelected ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline-variant)'}; background: ${isSelected ? 'var(--md-sys-color-primary)' : 'transparent'}; transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); flex-shrink: 0; pointer-events: none;">
                <span class="material-icons-round" style="font-size: 16px; color: var(--md-sys-color-on-primary); opacity: ${isSelected ? '1' : '0'}; transform: scale(${isSelected ? '1' : '0.5'}); transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);">check</span>
            </div>
        `;
        if (isSelected) {
            cardStyle = 'border-color: var(--md-sys-color-primary); box-shadow: 0 4px 12px rgba(0,0,0,0.08); transform: translateY(-1px);';
        } else {
            cardStyle = 'border-color: transparent;';
        }
    }

    const zoomAction = isOrderView ? '' : 'data-action="quick-zoom"';
    const subZoomAction = isOrderView ? '' : 'data-action="sub-quick-zoom"';

    if (hasVariants || preferColor) {
        const swatchStyle = `background-color: ${item.Hex_Code || 'var(--md-sys-color-outline-variant)'};`;
        mediaSlotHTML = `
            <div class="media-slot media-slot-variant" ${zoomAction} data-id="${item.id}" style="${swatchStyle}" title="${isOrderView ? '' : 'View Details'}">
                ${(item.Photo && !preferColor) ? `<div class="media-icon-img" style="background-image: url('${item.Photo}'); width:100%; height:100%; border-radius:50%; background-size:cover;"></div>` : ''}
            </div>
        `;
    } else {
        if (item.Photo) {
            mediaSlotHTML = `
                <div class="media-slot media-slot-no-variant" ${zoomAction} data-id="${item.id}" style="position: relative; overflow: hidden; background: var(--md-sys-color-surface-container-low); display: flex; align-items: center; justify-content: center;" title="${isOrderView ? '' : 'View Details'}">
                    <img src="${item.Photo}" alt="${item.Color_Name}" class="media-icon-img" style="width: 100%; height: 100%; object-fit: contain;">
                </div>
            `;
        } else {
            const swatchStyle = `background-color: ${item.Hex_Code || 'var(--md-sys-color-outline-variant)'};`;
            mediaSlotHTML = `
                <div class="media-slot media-slot-variant media-slot-no-variant" ${zoomAction} data-id="${item.id}" style="${swatchStyle}" title="${isOrderView ? '' : 'No photo set. Color shown as fallback. Click to add photo.'}"></div>
            `;
        }
    }

    let subItemsHTML = '';
    let chevronHTML = '';
    const shadesToRender = (isOrderView && item.lowStockShades) ? item.lowStockShades : (item.subItems || []);
    const hasSubItems = shadesToRender && shadesToRender.length > 0;

    if (hasSubItems) {
        const isThisItemEditing = state.isSelectionMode; // Global selection: enable for all if mode is active
        const subRows = shadesToRender.map((si, listIndex) => {
            const index = si.originalIndex !== undefined ? si.originalIndex : listIndex;
            const rowKey = `${item.id}-${index}`;
            const isSelected = state.selectedShades.has(rowKey);
            let swatchHTML = `<div class="sub-item-swatch" style="background-color: ${si.hex_code || 'var(--custom-color-danger)'};" ${subZoomAction} data-id="${item.id}" data-sub-index="${index}"></div>`;
            if (si.photo) {
                swatchHTML = `<div class="sub-item-swatch has-photo" ${subZoomAction} data-id="${item.id}" data-sub-index="${index}"><img src="${si.photo}"></div>`;
            }

            const shadeStockDisplay = UnitService.formatStock(si.stock, displayUnit, mpr, catName);
            
            let shadeControlsHTML = '';
            if (isOrderView) {
                const currentMode = state.orderViewMode || 'order';
                if (currentMode === 'order') {
                    const shadeRequired = Math.max(1, (item.Min_Stock !== undefined ? item.Min_Stock : 2) - (mpr > 1 ? Math.floor((parseFloat(si.stock)||0) / mpr) : (parseFloat(si.stock)||0)));
                    const orderQtyKey = `${item.id}-${index}`;
                    const orderQty = (state.orderQuantities && state.orderQuantities[orderQtyKey] !== undefined) ? state.orderQuantities[orderQtyKey] : shadeRequired;
                    shadeControlsHTML = `
                        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                            <span style="font-size: 11px; font-weight: 600; color: var(--md-sys-color-primary);">Order Qty</span>
                            <div style="display: flex; align-items: center; gap: 4px;">
                                <button type="button" class="btn-icon-tiny" onclick="event.stopPropagation(); window.updateOrderQty('${item.id}', -1, ${index})" style="background: var(--md-sys-color-surface-container-high);" ${orderQty <= 1 ? 'disabled' : ''}>
                                    <span class="material-icons-round">remove</span>
                                </button>
                                <span class="order-qty-display" id="order-qty-${item.id}-${index}" style="font-weight: 700; width: 24px; text-align: center;">${orderQty}</span>
                                <button type="button" class="btn-icon-tiny" onclick="event.stopPropagation(); window.updateOrderQty('${item.id}', 1, ${index})" style="background: var(--md-sys-color-surface-container-high);">
                                    <span class="material-icons-round">add</span>
                                </button>
                            </div>
                        </div>
                    `;
                } else {
                    shadeControlsHTML = `
                        <button class="btn-icon-tiny" data-action="sub-decrease" data-id="${item.id}" data-sub-index="${index}" ${si.stock <= 0 ? 'disabled' : ''}>
                            <span class="material-icons-round">remove</span>
                        </button>
                        <span class="sub-item-stock" style="font-size: 13px; font-weight: 700; min-width: 20px; text-align: center;">
                            ${mpr > 1 ? Math.floor((parseFloat(si.stock)||0) / mpr) : (parseFloat(si.stock)||0)}
                        </span>
                        <button class="btn-icon-tiny" data-action="sub-increase" data-id="${item.id}" data-sub-index="${index}">
                            <span class="material-icons-round">add</span>
                        </button>
                    `;
                }
            } else {
                shadeControlsHTML = `
                    <button class="btn-icon-tiny" data-action="sub-decrease" data-id="${item.id}" data-sub-index="${index}" ${si.stock <= 0 ? 'disabled' : ''}>
                        <span class="material-icons-round">remove</span>
                    </button>
                    <span class="sub-item-stock" style="font-size: 13px; font-weight: 700; min-width: 20px; text-align: center;">
                        ${mpr > 1 ? Math.floor((parseFloat(si.stock)||0) / mpr) : (parseFloat(si.stock)||0)}
                    </span>
                    <button class="btn-icon-tiny" data-action="sub-increase" data-id="${item.id}" data-sub-index="${index}">
                        <span class="material-icons-round">add</span>
                    </button>
                `;
            }

            return `
            <div class="sub-item-row ${isSelected ? 'selected' : ''}" data-action="sub-item-press" data-id="${item.id}" data-sub-index="${index}" style="padding: 12px 16px; margin: 4px 16px 8px 16px; border-radius: 12px; background: var(--md-sys-color-surface); border: 1px solid var(--md-sys-color-outline-variant); box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
                <div class="sub-item-info" style="flex: 1;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <input type="checkbox" class="sub-item-checkbox" ${isSelected ? 'checked' : ''} ${isThisItemEditing ? '' : 'disabled'}>
                        ${swatchHTML}
                        <div style="display: flex; flex-direction: column;">
                            <span class="sub-item-name" style="font-weight: 600;">${si.name}</span>
                            <span class="sub-item-stock-info" style="font-size: 11px; opacity: 0.8;">Stock: ${shadeStockDisplay}</span>
                        </div>
                    </div>
                </div>
                <div class="stock-controls sub-item-controls" style="display: flex; align-items: center; gap: 8px;">
                    ${shadeControlsHTML}
                </div>
            </div>
            `;
        }).join('');
        subItemsHTML = `<div class="sub-items-wrapper ${state.isSelectionMode ? 'selection-mode active' : ''}" style="background: var(--md-sys-color-surface-container-lowest); border-top: 1px solid var(--md-sys-color-surface-variant); padding-top: 12px; padding-bottom: 8px;">${subRows}</div>`;
        chevronHTML = `<button type="button" class="btn-icon-only expand-chevron" title="Toggle shades" onclick="event.stopPropagation(); event.preventDefault(); window.toggleShadeAccordion('${item.id}', this, event)"><span class="material-icons-round" style="${state.isSelectionMode ? 'transform: rotate(180deg);' : ''}">expand_more</span></button>`;
    }

    let parentControlsHTML = '';
    
    if (isOrderView) {
        if (!hasVariants) {
            if (currentMode === 'order') {
                const cat = CategoryService.getCategories().find(c => c.name === item.Category || c.id === item.Category);
                const minStock = item.Min_Stock !== undefined ? item.Min_Stock : (cat && cat.Min_Stock !== undefined ? cat.Min_Stock : 2);
                const parentRequired = Math.max(1, minStock - (mpr > 1 ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity));
                const orderQty = (state.orderQuantities && state.orderQuantities[item.id] !== undefined) ? state.orderQuantities[item.id] : parentRequired;
                parentControlsHTML = `
                    <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                        <span style="font-size: 11px; font-weight: 600; color: var(--md-sys-color-primary);">Order Qty</span>
                        <div style="display: flex; align-items: center; gap: 4px;">
                            <button type="button" class="btn-icon-tiny" onclick="event.stopPropagation(); window.updateOrderQty('${item.id}', -1)" style="background: var(--md-sys-color-surface-container-high);" ${orderQty <= 1 ? 'disabled' : ''}>
                                <span class="material-icons-round">remove</span>
                            </button>
                            <span class="order-qty-display" id="order-qty-${item.id}" style="font-weight: 700; width: 24px; text-align: center;">${orderQty}</span>
                            <button type="button" class="btn-icon-tiny" onclick="event.stopPropagation(); window.updateOrderQty('${item.id}', 1)" style="background: var(--md-sys-color-surface-container-high);">
                                <span class="material-icons-round">add</span>
                            </button>
                        </div>
                    </div>
                `;
            } else {
                parentControlsHTML = `
                    <button class="btn-icon-tiny" data-action="decrease" data-id="${item.id}" ${item.Stock_Quantity <= 0 ? 'disabled' : ''}>
                        <span class="material-icons-round">remove</span>
                    </button>
                    <span class="stock-quantity sub-item-stock ${isLowStock ? 'low-stock' : ''}">
                        ${mpr > 1 ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity}
                    </span>
                    <button class="btn-icon-tiny" data-action="increase" data-id="${item.id}">
                        <span class="material-icons-round">add</span>
                    </button>
                `;
            }
        } else {
            // Has variants
            parentControlsHTML = `
                <span class="stock-quantity sub-item-stock ${isLowStock ? 'low-stock' : ''}">
                    ${mpr > 1 ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity}
                </span>
            `;
        }
        parentControlsHTML += chevronHTML;
    } else {
        // Dashboard mode
        if (!hasVariants) {
            parentControlsHTML = `
                <button class="btn-icon-tiny" data-action="decrease" data-id="${item.id}" ${item.Stock_Quantity <= 0 ? 'disabled' : ''}>
                    <span class="material-icons-round">remove</span>
                </button>
                <span class="stock-quantity sub-item-stock ${isLowStock ? 'low-stock' : ''}">
                    ${mpr > 1 ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity}
                </span>
                <button class="btn-icon-tiny" data-action="increase" data-id="${item.id}">
                    <span class="material-icons-round">add</span>
                </button>
            `;
        } else {
            parentControlsHTML = `
                <span class="stock-quantity sub-item-stock ${isLowStock ? 'low-stock' : ''}">
                    ${mpr > 1 ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity}
                </span>
            `;
        }
        parentControlsHTML += chevronHTML;
    }

    return `
        <div class="item-card" data-id="${item.id}" style="flex-direction: column; align-items: stretch; gap: 0; padding: 0; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); border: 2px solid transparent; ${cardStyle} overflow: hidden; border-radius: 16px;">
            <div style="display: flex; align-items: center; gap: 12px; padding: 12px; cursor: ${isOrderView && currentMode === 'order' ? 'pointer' : 'default'}; background: var(--md-sys-color-surface); z-index: 2; position: relative;">
                ${orderCheckboxHTML}
                ${mediaSlotHTML}
                <div class="item-details" style="gap: 1px;">
                    <span class="category-label" style="font-size: 10px; margin-bottom: 0;">${CategoryService.getCategoryName(item.Category) || 'General'}</span>
                    <span class="id-code" style="font-size: 11px;">${item.Manual_Code}</span>
                    <span class="color-name" style="font-size: 14px; line-height: 1.2;">
                        ${item.Color_Name}
                        ${priceHTML}
                    </span>
                    <div class="stock-display-text" style="font-size: 12px; font-weight: 500; margin-top: 2px; opacity: 0.8;">
                        ${hasVariants ? `<b>${(item.subItems || []).length} Shades</b>` : 'Stock: ' + stockDisplay}
                    </div>
                </div>
                <div class="stock-controls sub-item-controls" style="gap: 6px;">
                    ${parentControlsHTML}
                </div>
            </div>
            ${subItemsHTML}
        </div>
    `;
}

/**
 * Renders the dashboard view with current filters and search queries.
 */
function renderDashboard() {
    console.log("Rendering Dashboard")
    let inventory = InventoryService.getInventory();
    if (!Array.isArray(inventory)) inventory = [];

    if (state.currentCategoryFilter === 'Uncategorized') {
        inventory = inventory.filter(i => i.Category === 'Uncategorized' || !i.Category);
    } else if (state.currentCategoryFilter !== 'All') {
        inventory = inventory.filter(i => i.Category === state.currentCategoryFilter);
    }

    if (state.currentSearchQuery) {
        const q = state.currentSearchQuery.toLowerCase();
        inventory = inventory.filter(i =>
            i.Manual_Code.toLowerCase().includes(q) ||
            i.Color_Name.toLowerCase().includes(q) ||
            (CategoryService.getCategoryName(i.Category).toLowerCase().includes(q)) ||
            (i.Unit && i.Unit.toLowerCase().includes(q))
        );
    }

    if (Elements.dashboardList) {
        if (inventory.length === 0) {
            const emptyMessage = state.currentSearchQuery
                ? 'No items found matching criteria.'
                : 'Your shop is currently empty.';

            Elements.dashboardList.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-round">inventory_2</span>
                    <p>${emptyMessage}</p>
                    <button class="btn-primary md-mt-16" data-action="switch-view" data-target="add" style="padding: 0 24px;">
                        + Add Your First Item
                    </button>
                </div>
            `;
        } else {
            Elements.dashboardList.innerHTML = inventory.map(i => {
                const safeItem = { ...i };
                const realCatName = CategoryService.getCategoryName(safeItem.Category);
                safeItem.Category = realCatName;
                return createItemCardHTML(safeItem);
            }).join('');
        }
    }

    if (typeof window.updateTotalShopValue === 'function') {
        window.updateTotalShopValue();
    }
}

/**
 * Opens the Edit Item modal and populates it with item data.
 */
function openEditModal(id, callbacks = {}) {
    const inventory = InventoryService.getInventory();
    const item = inventory.find(i => i.id === id);
    if (!item || !Elements.editModal) return;

    // Populate Basic Fields
    document.getElementById('edit-id').value = item.id;
    document.getElementById('edit-category').value = item.Category || '';
    document.getElementById('edit-id-code').value = item.Manual_Code || '';
    document.getElementById('edit-item-name').value = item.Color_Name || '';
    document.getElementById('edit-hex').value = item.Hex_Code || 'var(--custom-color-danger)';

    const hexDisplay = document.getElementById('edit-hex-display');
    if (hexDisplay) hexDisplay.textContent = (item.Hex_Code || 'var(--custom-color-danger)').toUpperCase();

    // Populate Pricing & Stock Alerts
    const retailEl = document.getElementById('edit-retail-price');
    if (retailEl) retailEl.value = item.Retail_Price || 0;

    const wholesaleEl = document.getElementById('edit-wholesale-price');
    if (wholesaleEl) wholesaleEl.value = item.Wholesale_Price || 0;

    const minStockEl = document.getElementById('edit-min-stock');
    if (minStockEl) minStockEl.value = item.Min_Stock !== undefined ? item.Min_Stock : 2;

    const dozenEl = document.getElementById('edit-dozen-price');
    if (dozenEl) dozenEl.value = item.dozenPrice || 0;

    const pieceEl = document.getElementById('edit-piece-price');
    if (pieceEl) pieceEl.value = item.piecePrice || 0;

    // Unit & Stock Fields
    const unit = item.Unit || 'Meter';
    const unitEl = document.getElementById('edit-unit');
    if (unitEl) unitEl.value = unit;

    const stockEl = document.getElementById('edit-stock');
    if (stockEl) stockEl.value = item.Stock_Quantity;

    // Meters Per Roll (MPR)
    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.name === item.Category);
    const mpr = cat ? (cat.meters_per_roll || 20) : (item.Meters_Per_Roll || 20);
    const mprEl = document.getElementById('edit-meters-per-roll');
    if (mprEl) mprEl.value = mpr;

    // Rolls & Extra Meters Calculation
    const rollsEl = document.getElementById('edit-rolls');
    const extraEl = document.getElementById('edit-extra-meters');
    if (rollsEl && extraEl) {
        if (mpr > 0) {
            rollsEl.value = Math.floor(item.Stock_Quantity / mpr);
            extraEl.value = (item.Stock_Quantity % mpr).toFixed(2);
        } else {
            rollsEl.value = 0;
            extraEl.value = item.Stock_Quantity;
        }
    }

    // Toggle Groups
    if (typeof syncStockVisibility === 'function') {
        syncStockVisibility('edit', unit, cat);
    }

    // Toggle Variant/Standard Fields
    const standardFields = document.getElementById('edit-standard-fields');
    const variantContainer = document.getElementById('edit-variant-shades-container');
    const hasVariants = cat ? !!cat.hasVariants : !!item.hasVariants;

    if (standardFields) standardFields.style.display = hasVariants ? 'none' : 'block';
    if (variantContainer) {
        variantContainer.style.display = hasVariants ? 'block' : 'none';
        if (hasVariants) renderEditShadesList(item);
    }

    // Gallery & Photos
    const photoToggle = document.getElementById('edit-photo-toggle');
    const photoGroup = document.getElementById('edit-photo-group');
    const hasPhotos = (item.photos && item.photos.length > 0) || !!item.Photo;

    if (photoToggle) photoToggle.checked = hasPhotos;
    if (photoGroup) photoGroup.style.display = hasPhotos ? 'block' : 'none';

    if (callbacks.renderEditGallery) callbacks.renderEditGallery(item, renderDashboard);
    if (callbacks.attachEditGalleryListeners) callbacks.attachEditGalleryListeners(item, renderDashboard);

    // Show Modal
    Elements.editModal.classList.add('active');
    document.body.classList.add('modal-open');
}

/**
 * Renders the list of shades/variants inside the Edit Item modal.
 */
function renderEditShadesList(item) {
    const listEl = document.getElementById('edit-shades-list');
    if (!listEl) return;

    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.name === item.Category);
    const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);

    if (!item.subItems || item.subItems.length === 0) {
        listEl.innerHTML = '<p style="text-align:center; padding:12px; font-size:13px; opacity:0.6;">No shades added yet.</p>';
        return;
    }

    listEl.innerHTML = item.subItems.map((si, index) => `
        <div class="shade-edit-row" data-photo="${si.photo || ''}" data-photos='${JSON.stringify(si.photos || (si.photo ? [si.photo] : []))}'>
            <div class="shade-edit-info">
                <label class="shade-edit-swatch" style="cursor: pointer; border: 1px solid var(--md-sys-color-on-surface); box-shadow: 0 3px 8px rgba(0,0,0,0.1); border-radius: 50%; overflow: hidden; position: relative; display: block; margin: 0;">
                    <input type="color" class="shade-color-picker" value="${si.hex_code || 'var(--md-sys-color-outline-variant)'}" style="opacity: 0; position: absolute; width:100%; height:100%; left:0; top:0; cursor:pointer;" onchange="window.updateSubItemColor('${item.id}', ${index}, this.value)">
                    <div class="color-display" style="width: 100%; height: 100%; background-color: ${si.hex_code || 'var(--md-sys-color-outline-variant)'};"></div>
                </label>
                <input type="text" class="shade-name" value="${si.name}" style="border:none; background:transparent; font-size:14px; font-weight:500; font-family:inherit; padding:0; height:auto; width:120px;" onchange="window.updateSubItemName('${item.id}', ${index}, this.value)">
            </div>
            <div class="shade-edit-stock">
                <button type="button" class="btn-icon-tiny" onclick="window.updateSubItemStock('${item.id}', ${index}, -1)">
                    <span class="material-icons-round">remove</span>
                </button>
                <div class="shade-edit-qty">${mpr > 1 ? Math.floor(si.stock / mpr) : si.stock}</div>
                <button type="button" class="btn-icon-tiny" onclick="window.updateSubItemStock('${item.id}', ${index}, 1)">
                    <span class="material-icons-round">add</span>
                </button>
            </div>
            <div class="shade-edit-actions">
                <button type="button" class="shade-action-btn btn-edit-shade" onclick="window.openShadeEditModal('${item.id}', ${index})">
                    <span class="material-icons-round">edit</span>
                </button>
                <button type="button" class="shade-action-btn btn-remove-shade" onclick="window.handleBulkShadeDeletionByForce('${item.id}', ${index})">
                    <span class="material-icons-round">delete_outline</span>
                </button>
            </div>
        </div>
    `).join('');
}

/**
 * Renders the items with low stock.
 */
function renderOrders(forceRefresh = false) {
    if (forceRefresh || !state.cachedLowStock || state.currentScreen !== 'orders') {
        state.cachedLowStock = InventoryService.getRestockView();
    }
    const lowStock = state.cachedLowStock;
    if (Elements.orderList) {
        if (lowStock.length === 0) {
            Elements.orderList.innerHTML = renderEmptyState('All items have sufficient stock!');
        } else {
            Elements.orderList.innerHTML = lowStock.map(i => createItemCardHTML(i, true)).join('');
        }
    }
}
/**
 * Toggles the expansion of the shade list for an item card.
 */
function toggleShadeAccordion(itemId, btnEl, ev) {
    if (ev) { ev.stopPropagation(); ev.preventDefault(); }
    const card = btnEl.closest('.item-card');
    if (!card) return;
    const wrapper = card.querySelector('.sub-items-wrapper');
    if (!wrapper) return;
    const isActive = wrapper.classList.toggle('active');
    const icon = btnEl.querySelector('.material-icons-round');
    if (icon) icon.style.transform = isActive ? 'rotate(180deg)' : 'rotate(0deg)';
}

window.updateSubItemColor = (itemId, index, val) => {
    const item = InventoryService.updateSubItem(itemId, index, { hex_code: val });
    if (item && document.getElementById('edit-shades-list')) {
        // Just update visually without complete re-render to keep focus if desired
        // But since they might click it, re-rendering entirely is fine since color picker closes on change
        renderEditShadesList(item);
    }
};

window.updateSubItemName = (itemId, index, val) => {
    const item = InventoryService.updateSubItem(itemId, index, { name: val });
};

window.handleMainColorImageUpload = async function(event, mode) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const canvasId = mode === 'add' ? 'add-color-chart-canvas' : 'edit-color-chart-canvas';
            const containerId = mode === 'add' ? 'add-color-chart-preview-container' : 'edit-color-chart-preview-container';
            
            const canvas = document.getElementById(canvasId);
            const container = document.getElementById(containerId);
            if (!canvas || !container) return;

            const ctx = canvas.getContext('2d');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            ctx.drawImage(img, 0, 0);
            
            container.style.display = 'flex';

            canvas.onclick = (ev) => {
                const rect = canvas.getBoundingClientRect();
                const scaleX = canvas.width / rect.width;
                const scaleY = canvas.height / rect.height;

                const x = (ev.clientX - rect.left) * scaleX;
                const y = (ev.clientY - rect.top) * scaleY;

                const clampedX = Math.max(0, Math.min(canvas.width - 1, Math.floor(x)));
                const clampedY = Math.max(0, Math.min(canvas.height - 1, Math.floor(y)));

                const pixel = ctx.getImageData(clampedX, clampedY, 1, 1).data;
                const hex = '#' + [pixel[0], pixel[1], pixel[2]].map(val => val.toString(16).padStart(2, '0')).join('').toUpperCase();

                // Update inputs
                const colorInputId = mode === 'add' ? 'add-hex' : 'edit-hex';
                const textInputId = mode === 'add' ? 'add-hex-input-text' : 'edit-hex-input-text';
                
                const colorInput = document.getElementById(colorInputId);
                const textInput = document.getElementById(textInputId);
                
                if (colorInput) colorInput.value = hex;
                if (textInput) textInput.value = hex;

                // Close preview
                container.style.display = 'none';
                
                if (typeof showSnackbar === 'function') showSnackbar('Color extracted: ' + hex);
            };

            if (typeof showSnackbar === 'function') showSnackbar('Image loaded. Tap to pick a color.');
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
    event.target.value = ''; // Reset input
};

window.createItemCardHTML = createItemCardHTML;
window.renderDashboard = renderDashboard;
window.openEditModal = openEditModal;
window.renderOrders = renderOrders;
window.toggleShadeAccordion = toggleShadeAccordion;

// --- Order Selection Mode Logic ---
window.setOrderViewMode = (mode) => {
    state.orderViewMode = mode; // 'order' or 'update'
    
    // Update toggle UI
    const btnOrder = document.getElementById('btn-mode-order');
    const btnUpdate = document.getElementById('btn-mode-update');
    
    if (btnOrder && btnUpdate) {
        if (mode === 'order') {
            btnOrder.classList.add('active');
            btnOrder.style.background = 'var(--md-sys-color-primary-container)';
            btnOrder.style.color = 'var(--md-sys-color-on-primary-container)';
            
            btnUpdate.classList.remove('active');
            btnUpdate.style.background = 'transparent';
            btnUpdate.style.color = 'var(--md-sys-color-on-surface-variant)';
        } else {
            btnUpdate.classList.add('active');
            btnUpdate.style.background = 'var(--md-sys-color-primary-container)';
            btnUpdate.style.color = 'var(--md-sys-color-on-primary-container)';
            
            btnOrder.classList.remove('active');
            btnOrder.style.background = 'transparent';
            btnOrder.style.color = 'var(--md-sys-color-on-surface-variant)';
        }
    }
    
    // Toggle action buttons
    const btnRestock = document.getElementById('btn-header-restock');
    const btnWhatsapp = document.getElementById('btn-header-whatsapp');
    if (btnRestock) btnRestock.style.display = mode === 'update' ? 'flex' : 'none';
    if (btnWhatsapp) btnWhatsapp.style.display = mode === 'order' ? 'flex' : 'none';
    
    // Clear selection when switching modes to avoid confusion
    if (!state.selectedOrders) state.selectedOrders = new Set();
    state.selectedOrders.clear();

    renderOrders();
    _updateOrderActionBar();
};

window.toggleOrderSelection = (itemId) => {
    if (!state.selectedOrders) state.selectedOrders = new Set();
    if (state.selectedOrders.has(itemId)) {
        state.selectedOrders.delete(itemId);
    } else {
        state.selectedOrders.add(itemId);
    }
    renderOrders();
    _updateOrderActionBar();
};

function _updateOrderActionBar() {
    const btnWhatsapp = document.getElementById('btn-header-whatsapp');
    const shareText = document.getElementById('header-share-text');
    if (btnWhatsapp && shareText && state.orderViewMode !== 'update') {
        const count = state.cachedLowStock ? state.cachedLowStock.length : 0;
        let selectedCount = 0;
        let estimatedCost = 0;
        
        if (state.selectedOrders && state.selectedOrders.size > 0) {
            selectedCount = state.selectedOrders.size;
            // Calculate cost for selected items
            const inventory = InventoryService.getInventory();
            state.cachedLowStock.forEach(item => {
                if (state.selectedOrders.has(item.id)) {
                    const fullItem = inventory.find(i => i.id === item.id);
                    if (fullItem) {
                        const price = fullItem.Wholesale_Price || 0;
                        const categories = CategoryService.getCategories();
                        const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
                        const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
                        
                        let totalQty = 0;
                        if (item.lowStockShades && item.lowStockShades.length > 0) {
                            item.lowStockShades.forEach(shade => {
                                const qtyKey = `${item.id}-${shade.originalIndex}`;
                                const req = state.orderQuantities && state.orderQuantities[qtyKey] !== undefined ? state.orderQuantities[qtyKey] : 1;
                                totalQty += req;
                            });
                        } else {
                            totalQty = state.orderQuantities && state.orderQuantities[item.id] !== undefined ? state.orderQuantities[item.id] : 1;
                        }
                        // Cost = wholesale price * qty * meters_per_roll
                        estimatedCost += (price * totalQty * (mpr > 1 ? mpr : 1));
                    }
                }
            });
        } else {
            // Calculate cost for all items
            const inventory = InventoryService.getInventory();
            (state.cachedLowStock || []).forEach(item => {
                const fullItem = inventory.find(i => i.id === item.id);
                if (fullItem) {
                    const price = fullItem.Wholesale_Price || 0;
                    const categories = CategoryService.getCategories();
                    const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
                    const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
                    
                    let totalQty = 0;
                    if (item.lowStockShades && item.lowStockShades.length > 0) {
                        item.lowStockShades.forEach(shade => {
                            const qtyKey = `${item.id}-${shade.originalIndex}`;
                            const req = state.orderQuantities && state.orderQuantities[qtyKey] !== undefined ? state.orderQuantities[qtyKey] : 1;
                            totalQty += req;
                        });
                    } else {
                        totalQty = state.orderQuantities && state.orderQuantities[item.id] !== undefined ? state.orderQuantities[item.id] : 1;
                    }
                    estimatedCost += (price * totalQty * (mpr > 1 ? mpr : 1));
                }
            });
        }
        
        const costText = estimatedCost > 0 ? ` (Est. ₹${estimatedCost.toLocaleString()})` : '';

        if (selectedCount > 0) {
            shareText.innerHTML = `Share ${selectedCount} Selected${costText}`;
        } else {
            shareText.innerHTML = `Share All ${count} Orders${costText}`;
        }
    }
}

window.updateOrderQty = (itemId, diff, subIndex = null) => {
    state.orderQuantities = state.orderQuantities || {};
    const qtyKey = subIndex !== null ? `${itemId}-${subIndex}` : itemId;
    
    // Get initial if not set
    if (state.orderQuantities[qtyKey] === undefined) {
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item) {
            const categories = CategoryService.getCategories();
            const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
            const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
            const minStock = item.Min_Stock !== undefined ? item.Min_Stock : 2;
            
            if (subIndex !== null && item.subItems && item.subItems[subIndex]) {
                const shade = item.subItems[subIndex];
                const containerCount = (mpr > 1) ? Math.floor((parseFloat(shade.stock)||0) / mpr) : (parseFloat(shade.stock)||0);
                state.orderQuantities[qtyKey] = Math.max(1, minStock - containerCount);
            } else {
                const containerCount = (mpr > 1) ? Math.floor((parseFloat(item.Stock_Quantity)||0) / mpr) : (parseFloat(item.Stock_Quantity)||0);
                state.orderQuantities[qtyKey] = Math.max(1, minStock - containerCount);
            }
        } else {
            state.orderQuantities[qtyKey] = 1;
        }
    }
    
    // Update and clamp to >= 1
    state.orderQuantities[qtyKey] = Math.max(1, state.orderQuantities[qtyKey] + diff);
    
    // Update UI
    const qtySpan = document.getElementById(`order-qty-${qtyKey}`);
    if (qtySpan) {
        qtySpan.textContent = state.orderQuantities[qtyKey];
        qtySpan.classList.add('stock-pop');
        setTimeout(() => qtySpan.classList.remove('stock-pop'), 200);
    }
    
    // Disable '-' button if qty is 1
    const minusBtn = qtySpan?.previousElementSibling;
    if (minusBtn) {
        if (state.orderQuantities[qtyKey] <= 1) {
            minusBtn.setAttribute('disabled', 'true');
        } else {
            minusBtn.removeAttribute('disabled');
        }
    }
    
    _updateOrderActionBar();
};

window.generateWhatsAppOrder = () => {
    let itemsToOrder = state.cachedLowStock || InventoryService.getRestockView();

    if (state.selectedOrders && state.selectedOrders.size > 0) {
        itemsToOrder = itemsToOrder.filter(i => state.selectedOrders.has(i.id));
    }

    if (itemsToOrder.length === 0) {
        if (typeof showSnackbar === 'function') showSnackbar('No items to order.');
        return;
    }

    // Group by category
    const grouped = {};
    let totalCategories = 0;
    itemsToOrder.forEach(item => {
        const catName = CategoryService.getCategoryName(item.Category) || 'General';
        if (!grouped[catName]) {
            grouped[catName] = [];
            totalCategories++;
        }
        grouped[catName].push(item);
    });

    const dateOptions = { day: '2-digit', month: 'short', year: 'numeric' };
    const today = new Date().toLocaleDateString('en-IN', dateOptions);

    let text = `*TAILORSTOCK OFFICIAL ORDER*\n`;
    text += `Date: ${today}\n`;
    text += `Total Items: ${totalCategories} Categories\n\n`;

    let itemCounter = 1;

    for (const [catName, items] of Object.entries(grouped)) {
        text += `*Category: ${catName}*\n`;
        
        items.forEach(item => {
            const cat = CategoryService.getCategories().find(c => c.name === item.Category || c.id === item.Category);
            const displayUnit = cat ? (cat.unit || item.Unit || 'Meter') : (item.Unit || 'Meter');
            const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
            const term = window.UnitService ? window.UnitService.getUnitTerminology(displayUnit, catName) : { container: 'Units' };
            const containerLabel = mpr > 1 ? term.container : displayUnit;
            const code = item.Manual_Code ? `(Code: ${item.Manual_Code})` : '';
            
            const hasShades = item.lowStockShades && item.lowStockShades.length > 0;
            
            if (hasShades) {
                text += `${itemCounter}. *${item.Color_Name}* ${code}\n`;
                item.lowStockShades.forEach(shade => {
                    const idx = shade.originalIndex;
                    const orderQtyKey = `${item.id}-${idx}`;
                    const minStock = item.Min_Stock !== undefined ? item.Min_Stock : (cat && cat.Min_Stock !== undefined ? cat.Min_Stock : 2);
                    const defaultRequired = Math.max(1, minStock - (mpr > 1 ? Math.floor((parseFloat(shade.stock)||0) / mpr) : (parseFloat(shade.stock)||0)));
                    const required = (state.orderQuantities && state.orderQuantities[orderQtyKey] !== undefined) ? state.orderQuantities[orderQtyKey] : defaultRequired;
                    const reqPlural = required !== 1;
                    const label = `${containerLabel}${reqPlural && !containerLabel.endsWith('s') ? 's' : ''}`;
                    text += `   - Shade: ${shade.name || shade.hex_code} => *${required} ${label}*\n`;
                });
                text += '\n';
            } else {
                const minStock = item.Min_Stock !== undefined ? item.Min_Stock : (cat && cat.Min_Stock !== undefined ? cat.Min_Stock : 2);
                const defaultRequired = Math.max(1, minStock - (mpr > 1 ? Math.floor((parseFloat(item.Stock_Quantity)||0) / mpr) : (parseFloat(item.Stock_Quantity)||0)));
                const required = (state.orderQuantities && state.orderQuantities[item.id] !== undefined) ? state.orderQuantities[item.id] : defaultRequired;
                const reqPlural = required !== 1;
                const label = `${containerLabel}${reqPlural && !containerLabel.endsWith('s') ? 's' : ''}`;
                
                text += `${itemCounter}. *${item.Color_Name}* ${code}\n   => *${required} ${label}*\n\n`;
            }
            itemCounter++;
        });
    }

    text += `_Please confirm receipt of this order._`;

    const encodedText = encodeURIComponent(text.trim());
    window.open(`https://wa.me/?text=${encodedText}`, '_blank');
};

window.bulkRestockItems = () => {
    const lowStock = state.cachedLowStock || InventoryService.getRestockView();
    if (lowStock.length === 0) return;
    
    if (!confirm(`Mark ${lowStock.length} items as restocked? This will reset their low-stock quantities to the minimum required level.`)) return;

    const inventory = InventoryService.getInventory();
    let changed = false;

    lowStock.forEach(lsItem => {
        const item = inventory.find(i => i.id === lsItem.id);
        
        if (item && lsItem) {
            const categories = CategoryService.getCategories();
            const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
            const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
            const minStock = item.Min_Stock !== undefined ? item.Min_Stock : 2;
            
            const hasShades = lsItem.lowStockShades && lsItem.lowStockShades.length > 0;
            
            if (hasShades) {
                // Restock the specific low-stock shades
                lsItem.lowStockShades.forEach(lsShade => {
                    const origIndex = lsShade.originalIndex;
                    if (item.subItems && item.subItems[origIndex]) {
                        item.subItems[origIndex].stock = minStock * (mpr > 1 ? mpr : 1);
                        changed = true;
                    }
                });
                
                // Recalculate parent total
                item.Stock_Quantity = item.subItems.reduce((acc, si) => acc + (parseFloat(si.stock) || 0), 0);
            } else {
                const containerCount = (mpr > 1) ? Math.floor((parseFloat(item.Stock_Quantity)||0) / mpr) : (parseFloat(item.Stock_Quantity)||0);
                if (containerCount < minStock) {
                    item.Stock_Quantity = minStock * (mpr > 1 ? mpr : 1);
                    changed = true;
                }
            }
        }
    });

    if (changed) {
        InventoryService.saveInventory(inventory);
        if (typeof showSnackbar === 'function') showSnackbar(`${lowStock.length} items restocked successfully!`);
        state.cachedLowStock = null; // force fetch empty
        if (typeof renderDashboard === 'function') renderDashboard();
    }
};
