/**
 * Event Listeners and Initialization
 * Connects all UI interactions to their respective logic modules.
 */

function attachAllListeners() {
    // 1. Navigation & Sidebar
    if (Elements.hamburgerMenu) Elements.hamburgerMenu.onclick = window.openSidebar;
    if (Elements.sidebarOverlay) Elements.sidebarOverlay.onclick = window.closeSidebar;
    if (Elements.btnBack) Elements.btnBack.onclick = window.handleBackNavigation;

    // Sidebar Category Accordion Toggle
    const catToggle = document.getElementById('sidebar-cat-toggle');
    const catList = document.getElementById('sidebar-categories-list');
    if (catToggle && catList) {
        catToggle.onclick = () => {
            const arrow = catToggle.querySelector('.arrow-icon');
            const isCollapsed = catList.style.maxHeight === '0px';

            if (isCollapsed || !catList.style.maxHeight) {
                catList.style.maxHeight = catList.scrollHeight + 'px';
                if (arrow) arrow.style.transform = 'rotate(0deg)';
            } else {
                catList.style.maxHeight = '0px';
                if (arrow) arrow.style.transform = 'rotate(-90deg)';
            }
        };
        // Initialize state (Open by default)
        catList.style.maxHeight = catList.scrollHeight + 'px';
    }

    // Header Settings Button
    const btnHeaderSettings = document.getElementById('btn-settings');
    if (btnHeaderSettings) {
        btnHeaderSettings.onclick = () => {
            switchView('settings', { renderDashboard, renderOrders, renderCategoryDropdowns, handleCategorySelect, showSettingsSection });
        };
    }

    // 2. Specialized Module Listeners are called via app.js main initializeUI flow
    // to avoid duplication. (Removed redundant calls here)

    // Modal Close Buttons ("X" Buttons)
    const closeModal = (modal) => {
        if (modal) {
            modal.classList.remove('active');
            // Only remove modal-open if no other modals are still active
            const activeModals = document.querySelectorAll('.modal.active');
            if (activeModals.length === 0) {
                document.body.classList.remove('modal-open');
            }
        }
    };

    if (Elements.closeModalBtn) Elements.closeModalBtn.onclick = () => closeModal(Elements.editModal);
    if (Elements.closeAddCatModalBtn) Elements.closeAddCatModalBtn.onclick = () => closeModal(Elements.addCategoryModal);
    if (Elements.closeCatSettingsBtn) Elements.closeCatSettingsBtn.onclick = () => closeModal(Elements.categorySettingsModal);
    if (Elements.closeBulkModalBtn) Elements.closeBulkModalBtn.onclick = () => closeModal(Elements.bulkPriceModal);
    if (Elements.closeViewerModalBtn) Elements.closeViewerModalBtn.onclick = () => hidePhotoViewer();

    // Delete Buttons
    if (Elements.btnDeleteCategory) {
        Elements.btnDeleteCategory.onclick = (e) => {
            const id = document.getElementById('settings-category-id').value;
            if (id) handleCategoryDeletion(e, id);
        };
    }

    window.openCategorySettings = openCategorySettings;
    window.syncCategoryFormToggles = syncCategoryFormToggles;
    window.handleBulkCategoryDeletion = handleBulkCategoryDeletion;

    // Delete Item Button (Inside Edit Modal)
    const btnDeleteItem = document.getElementById('btn-delete-item');
    if (btnDeleteItem) {
        btnDeleteItem.onclick = () => {
            const id = document.getElementById('edit-id').value;
            if (id && confirm('Are you sure you want to delete this item?')) {
                InventoryService.deleteItem(id);
                Elements.editModal.classList.remove('active');
                document.body.classList.remove('modal-open');
                renderDashboard();
                showSnackbar('Item deleted');
            }
        };
    }

    // 2. Search
    if (Elements.searchInput) {
        Elements.searchInput.oninput = (e) => {
            state.currentSearchQuery = e.target.value;
            renderDashboard();
        };
    }
    const catSearch = document.getElementById('category-search-input');
    if (catSearch) {
        catSearch.oninput = (e) => {
            state.currentCategorySearch = e.target.value.trim().toLowerCase();
            renderCategoriesList();
        };
    }

    // 2.1 Horizontal Mouse Wheel Scroll for Category Chips
    if (Elements.categoryFilters) {
        Elements.categoryFilters.addEventListener('wheel', (e) => {
            if (e.deltaY !== 0) {
                e.preventDefault();
                Elements.categoryFilters.scrollLeft += e.deltaY;
            }
        }, { passive: false });
    }

    // 3. Global Click Delegation
    document.addEventListener('click', (e) => {
        const target = e.target;

        // Quick Zoom Trigger
        const zoomTrigger = target.closest('[data-action="quick-zoom"]');
        if (zoomTrigger) {
            e.stopPropagation();
            const itemId = zoomTrigger.getAttribute('data-id');
            if (state.isOrderSelectionMode && target.closest('#view-orders')) {
                if (typeof window.toggleOrderSelection === 'function') window.toggleOrderSelection(itemId);
                return;
            }
            const item = InventoryService.getInventory().find(i => i.id === itemId);
            if (item) showQuickZoom(item, { renderDashboard });
            return;
        }

        // Sub-item Quick Zoom
        const subZoomTrigger = target.closest('[data-action="sub-quick-zoom"]');
        if (subZoomTrigger) {
            e.stopPropagation();
            const id = subZoomTrigger.getAttribute('data-id');
            const index = parseInt(subZoomTrigger.getAttribute('data-sub-index'));
            const item = InventoryService.getInventory().find(i => i.id === id);
            if (item && item.subItems[index]) {
                const si = item.subItems[index];
                const virtual = {
                    ...item,
                    isSubItem: true,
                    shadeIndex: index,
                    Photo: si.photo,
                    photos: si.photos || (si.photo ? [si.photo] : []),
                    Hex_Code: si.hex_code,
                    Color_Name: si.name
                };
                showQuickZoom(virtual, { renderDashboard });
            }
            return;
        }

        // Action Sheet Clicks
        if (target.id === 'action-sheet-overlay' || target.closest('#close-action-sheet')) hideActionSheet();
        if (target.id === 'history-action-sheet-overlay') { if (typeof window.hideHistoryActionSheet === 'function') window.hideHistoryActionSheet(); }
        if (target.id === 'customer-action-sheet-overlay') { if (typeof window.hideCustomerActionSheet === 'function') window.hideCustomerActionSheet(); }
        if (target.id === 'category-action-sheet-overlay') { if (typeof window.hideCategoryActionSheet === 'function') window.hideCategoryActionSheet(); }
        if (target.closest('#action-edit')) {
            const context = state.activeLongPressItem;
            hideActionSheet();
            if (context) openShadeEditModal(context.itemId, context.shadeIndex);
            return;
        }
        if (target.closest('#action-select-multi')) {
            const context = state.activeLongPressItem;
            hideActionSheet();
            if (context) startSelectionMode(context.itemId, context.shadeIndex);
            return;
        }
        if (target.closest('#action-delete')) {
            const context = state.activeLongPressItem;
            hideActionSheet();
            if (context && confirm('Delete this shade?')) {
                InventoryService.bulkDeleteSubItems(context.itemId, [context.shadeIndex]);
                renderDashboard();
                showSnackbar('Shade deleted');
            }
            return;
        }

        // Khata Party Long Press Sheet Clicks
        if (target.id === 'khata-party-longpress-sheet-overlay' || target.closest('#khata-party-longpress-sheet .cancel-btn')) {
            if (typeof window.hideKhataPartyLongPressSheet === 'function') window.hideKhataPartyLongPressSheet();
            return;
        }
        if (target.closest('#action-khata-select-multi')) {
            const partyId = activeLongPressPartyId;
            if (typeof window.hideKhataPartyLongPressSheet === 'function') window.hideKhataPartyLongPressSheet();
            if (typeof window.startKhataSelectionMode === 'function') window.startKhataSelectionMode(partyId);
            return;
        }
        if (target.closest('#action-khata-delete')) {
            const partyId = activeLongPressPartyId;
            if (typeof window.hideKhataPartyLongPressSheet === 'function') window.hideKhataPartyLongPressSheet();
            if (partyId && confirm('Delete this party and all their transactions?')) {
                KhataService.deleteParty(partyId);
                renderKhataDashboard();
                showSnackbar('Party deleted');
            }
            return;
        }

        // Khata Transaction Action Sheet Clicks
        if (target.id === 'khata-txn-action-sheet-overlay' || target.closest('#khata-txn-action-sheet .cancel-btn')) {
            if (typeof window.hideKhataTxnActionSheet === 'function') window.hideKhataTxnActionSheet();
            return;
        }
        if (target.closest('#action-txn-edit')) {
            const txnId = state.activeKhataTxnId;
            if (typeof window.hideKhataTxnActionSheet === 'function') window.hideKhataTxnActionSheet();
            if (txnId && typeof window.editTxn === 'function') window.editTxn(txnId);
            return;
        }
        if (target.closest('#action-txn-delete')) {
            const txnId = state.activeKhataTxnId;
            if (typeof window.hideKhataTxnActionSheet === 'function') window.hideKhataTxnActionSheet();
            if (txnId && typeof window.deleteTxn === 'function') window.deleteTxn(txnId);
            return;
        }


        // Dismiss Gallery Menus on click-outside
        if (!target.closest('.gallery-more-btn')) {
            document.querySelectorAll('.gallery-action-menu.active').forEach(m => m.classList.remove('active'));
        }

        // Dash Navigation Delegation
        const navBtn = target.closest('.nav-item, .sidebar-item, [data-action="switch-view"]');
        if (navBtn) {
            const targetId = navBtn.getAttribute('data-target') || navBtn.getAttribute('data-side-nav');
            if (targetId) switchView(targetId, { renderDashboard, renderOrders, renderCategoryDropdowns, handleCategorySelect, showSettingsSection });
        }

        // Category Chips
        const chip = target.closest('.chip');
        if (chip) {
            const category = chip.getAttribute('data-category');
            if (category) {
                filterByCategoryFromSidebar(category);
            } else if (chip.id === 'quick-add-btn' || chip.closest?.('#quick-add-btn') || target.closest('#quick-add-btn')) {
                if (Elements.addCategoryModalForm) Elements.addCategoryModalForm.reset();
                if (typeof syncCategoryFormToggles === 'function') syncCategoryFormToggles('add-modal');
                if (Elements.addCategoryModal) {
                    Elements.addCategoryModal.classList.add('active');
                    document.body.classList.add('modal-open');
                }
            }
        }

        // 4. Unified Stock Adjustment (Surgical)
        const adjBtn = target.closest('[data-action="increase"], [data-action="decrease"], [data-action="sub-increase"], [data-action="sub-decrease"]');
        if (adjBtn) {
            e.preventDefault();
            e.stopPropagation();

            const action = adjBtn.getAttribute('data-action');
            const id = adjBtn.getAttribute('data-id');
            const subIndex = adjBtn.getAttribute('data-sub-index');
            const isSub = action.startsWith('sub-');
            const diff = (action === 'increase' || action === 'sub-increase') ? 1 : -1;
            // Calculate actual diff based on container size (Box/Roll)
            // Applied UNIFORMLY to both main items and sub-items.
            let finalDiff = diff;
            const inventory = InventoryService.getInventory();
            const item = inventory.find(i => i.id === id);

            if (item) {
                const categories = CategoryService.getCategories();
                const cat = categories.find(c => c.name === item.Category);
                const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);

                // If it's a container item (mpr > 1), adjust by full container
                if (mpr > 1) {
                    finalDiff = diff * mpr;
                }
            }

            let updatedItem;
            if (isSub) {
                const idx = parseInt(subIndex);
                updatedItem = InventoryService.updateSubItemStock(id, idx, finalDiff);

                // Update Shade Row UI
                const row = adjBtn.closest('.sub-item-row');
                if (row && updatedItem && updatedItem.subItems[idx]) {
                    const stockSpan = row.querySelector('.sub-item-stock');
                    const subDecBtn = row.querySelector('[data-action="sub-decrease"]');
                    const newQty = updatedItem.subItems[idx].stock;
                    if (stockSpan) {
                        const categories = CategoryService.getCategories();
                        const cat = categories.find(c => c.name === updatedItem.Category);
                        const displayUnit = cat ? (cat.unit || 'Meter') : 'Meter';
                        const mpr = updatedItem.meters_per_roll || (cat ? cat.meters_per_roll : 20);
                        const catName = cat ? cat.name : (updatedItem.Category || '');

                        // 1. Update the Detail Label (Stock: ...)
                        const infoLabel = row.querySelector('.sub-item-stock-info');
                        const fullDisplay = UnitService.formatStock(newQty, displayUnit, mpr, catName);
                        if (infoLabel) infoLabel.textContent = `Stock: ${fullDisplay}`;

                        // 2. Update the Wholesale Counter (Showing 1, 2, 3... just like main items)
                        const containerCount = mpr > 1 ? Math.floor(newQty / mpr) : newQty;
                        stockSpan.textContent = containerCount;

                        stockSpan.classList.add('stock-pop');
                        setTimeout(() => stockSpan.classList.remove('stock-pop'), 200);
                    }
                    if (subDecBtn) subDecBtn.disabled = newQty <= 0;
                }
            } else {
                updatedItem = InventoryService.updateStock(id, finalDiff);
            }

            // Sync Parent Card Totals surgically
            const card = adjBtn.closest('.item-card');
            if (card && updatedItem) {
                if (typeof updateCardStockUI === 'function') {
                    updateCardStockUI(card, updatedItem);
                }
            }
            return;
        }

        // Sub-item Click / Press
        const subRow = target.closest('[data-action="sub-item-press"]');
        if (subRow) {
            e.stopPropagation(); // FIX: Prevent parent item-card from reacting
            const id = subRow.getAttribute('data-id');
            const idx = parseInt(subRow.getAttribute('data-sub-index'));
            handleShadeClick(id, idx);
            return;
        }

        // Main Item Card Click -> Open Edit Modal or Toggle Selection
        const itemCard = target.closest('.item-card');
        if (itemCard && !state.isSelectionMode) {
            // FIX: Don't open edit modal if clicking inside the sub-item section
            if (target.closest('.sub-items-wrapper')) return;

            const id = itemCard.getAttribute('data-id');

            // In orders view, intercept click to toggle selection (Make Order mode) or do nothing (Update mode)
            if (state.currentScreen === 'orders') {
                const isOrderMode = (!state.orderViewMode || state.orderViewMode === 'order');
                if (isOrderMode && typeof window.toggleOrderSelection === 'function') {
                    window.toggleOrderSelection(id);
                }
                return;
            }

            openEditModal(id, { renderEditGallery, attachEditGalleryListeners, renderDashboard });
        }
    });

    // 3.1 Long Press Detection for Sub-items
    let pressTimer = null;
    let pressingElement = null;

    const startPress = (e) => {
        if (state.currentScreen === 'orders') return; // Prevent all long-press actions in orders view

        // 1. Identify Target
        const subRow = e.target.closest('[data-action="sub-item-press"]');
        const itemCard = e.target.closest('.item-card');
        const isInSubItems = e.target.closest('.sub-items-wrapper');
        const ledgerRow = e.target.closest('.ledger-row');

        // NEW: Detection for stock controls, buttons, and inputs to avoid accidental long-presses when typing/clicking UI
        const isControl = e.target.closest('button, .stock-controls, input, .btn-icon-tiny, .expand-icon, .filter-chip');

        // 2. Feedback (Sub-item has priority)
        if (subRow && !isControl) {
            pressingElement = subRow;
            subRow.classList.add('is-pressing');
        } else if (itemCard && !isInSubItems && !isControl) { // FIX: Don't press parent if clicking control or shade area
            pressingElement = itemCard;
            itemCard.classList.add('is-pressing');
        } else if (ledgerRow && !isControl) {
            pressingElement = ledgerRow;
            ledgerRow.classList.add('is-pressing');
        }

        // 3. Long Press Logic (Shades only)
        if (subRow && !state.isSelectionMode && !isControl) {
            const id = subRow.getAttribute('data-id');
            const idx = parseInt(subRow.getAttribute('data-sub-index'));
            pressTimer = setTimeout(() => {
                if (pressingElement) pressingElement.classList.remove('is-pressing');
                if (typeof handleShadeLongPress === 'function') handleShadeLongPress(id, idx);
            }, 500);
        } else if (ledgerRow && !isControl) {
            const txnId = ledgerRow.getAttribute('data-txn-id');
            pressTimer = setTimeout(() => {
                if (pressingElement) pressingElement.classList.remove('is-pressing');
                state.activeKhataTxnId = txnId; // Save state
                if (typeof window.showKhataTxnActionSheet === 'function') window.showKhataTxnActionSheet();
            }, 500);
        } else if (e.target.closest('.party-card') && !isKhataSelectionMode && !isControl) {
            const partyCard = e.target.closest('.party-card');
            const partyId = partyCard.getAttribute('data-id');
            pressingElement = partyCard;
            partyCard.classList.add('is-pressing');
            pressTimer = setTimeout(() => {
                if (pressingElement) pressingElement.classList.remove('is-pressing');
                if (typeof handlePartyLongPress === 'function') handlePartyLongPress(partyId);
            }, 500);
        } else if (itemCard && e.target.closest('#view-orders') && !state.isOrderSelectionMode && !isControl) {
            const itemId = itemCard.getAttribute('data-id');
            pressTimer = setTimeout(() => {
                if (pressingElement) pressingElement.classList.remove('is-pressing');
                if (typeof window.startOrderSelectionMode === 'function') window.startOrderSelectionMode(itemId);
            }, 500);
        }
    };

    const cancelPress = () => {
        if (pressTimer) clearTimeout(pressTimer);
        if (pressingElement) {
            pressingElement.classList.remove('is-pressing');
            pressingElement = null;
        }
    };

    document.addEventListener('mousedown', startPress);
    document.addEventListener('touchstart', startPress, { passive: true });
    document.addEventListener('mouseup', cancelPress);
    document.addEventListener('touchend', cancelPress);
    document.addEventListener('mouseleave', cancelPress);
    document.addEventListener('touchmove', cancelPress);

    // 4. Quick Zoom Listeners
    const qzOverlay = document.getElementById('quick-zoom-overlay');
    if (qzOverlay) qzOverlay.onclick = (e) => { if (e.target === qzOverlay) hideQuickZoom(); };
    const closeQzBtn = document.getElementById('btn-close-quick-zoom');
    if (closeQzBtn) closeQzBtn.onclick = hideQuickZoom;

    // 5. Data Backups
    const btnExport = document.getElementById('btn-export-data');
    if (btnExport) btnExport.onclick = downloadDataAsJSON;
    const btnImport = document.getElementById('btn-import-data');
    const inputImport = document.getElementById('import-data-input');
    if (btnExport && inputImport) {
        btnImport.onclick = () => inputImport.click();
        inputImport.onchange = (e) => {
            if (e.target.files.length > 0) {
                importDataFromJSON(e.target.files[0], () => location.reload());
            }
        };
    }

    // 6. Settings Subsections
    document.querySelectorAll('.settings-list-item').forEach(btn => {
        btn.onclick = () => {
            const section = btn.getAttribute('data-settings-section');
            if (section) showSettingsSection(section);
        };
    });

    // 7. Modals Background Clicks
    document.querySelectorAll('.modal').forEach(modal => {
        modal.onclick = (e) => {
            if (e.target === modal) {
                if (modal.id === 'photo-viewer-modal') hidePhotoViewer();
                else {
                    modal.classList.remove('active');
                    document.body.classList.remove('modal-open');
                }
            }
        };
    });

    // 8. Selection Bar Actions
    const btnCancelSelection = document.getElementById('cancel-selection-shades');
    if (btnCancelSelection) btnCancelSelection.onclick = exitSelectionMode;
    const btnDeleteSelection = document.getElementById('btn-delete-shades-bulk');
    if (btnDeleteSelection) btnDeleteSelection.onclick = handleBulkShadeDeletion;

    const btnKhataCancelSelection = document.getElementById('btn-khata-cancel-selection');
    if (btnKhataCancelSelection) btnKhataCancelSelection.onclick = exitKhataSelectionMode;
    const btnKhataDeleteBulk = document.getElementById('btn-khata-delete-bulk');
    if (btnKhataDeleteBulk) btnKhataDeleteBulk.onclick = handleBulkPartyDeletion;

    // 9. Add Category Header
    const btnAddCategoryHeader = document.getElementById('btn-add-category-header');
    if (btnAddCategoryHeader) {
        btnAddCategoryHeader.onclick = () => {
            if (Elements.addCategoryModalForm) Elements.addCategoryModalForm.reset();
            if (typeof syncCategoryFormToggles === 'function') syncCategoryFormToggles('add-modal');
            if (Elements.addCategoryModal) {
                Elements.addCategoryModal.classList.add('active');
                document.body.classList.add('modal-open');
            }
        };
    }

    // 10. Shade Modal Specifics
    const shadeChartUpload = document.getElementById('shade-chart-upload');
    if (shadeChartUpload) shadeChartUpload.onchange = (e) => handleShadeColorImageUpload(e.target.files[0]);

    const shadeChartLauncher = document.getElementById('shade-chart-upload-launcher');
    if (shadeChartLauncher) shadeChartLauncher.onchange = (e) => handleShadeColorImageUpload(e.target.files[0]);

    const shadeColorUploadArea = document.getElementById('shade-color-upload-area');
    if (shadeColorUploadArea && shadeChartUpload) {
        shadeColorUploadArea.onclick = () => shadeChartUpload.click();
    }

    const shadeItemImage = document.getElementById('shade-item-image');
    if (shadeItemImage) {
        shadeItemImage.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const preview = document.getElementById('shade-image-preview');
                const img = document.getElementById('shade-image-preview-img');
                if (preview) preview.style.display = 'block';
                if (img) img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        };
    }

    const shadeImageUploadArea = document.getElementById('shade-image-upload-area');
    if (shadeImageUploadArea && shadeItemImage) {
        shadeImageUploadArea.onclick = () => shadeItemImage.click();
    }

    const shadeImageToggle = document.getElementById('shade-image-toggle');
    if (shadeImageToggle) {
        shadeImageToggle.onchange = (e) => {
            const group = document.getElementById('shade-image-group');
            if (group) group.style.display = e.target.checked ? 'block' : 'none';
        };
    }


    const btnBulkShadeAdd = document.getElementById('btn-shade-bulk-add');
    if (btnBulkShadeAdd) btnBulkShadeAdd.onclick = handleBulkShadeAdd;
    const btnCloseShadeModal = document.getElementById('close-shade-modal');
    if (btnCloseShadeModal) btnCloseShadeModal.onclick = closeShadeModal;

    const btnShadeCancel = document.getElementById('btn-shade-cancel');
    if (btnShadeCancel) btnShadeCancel.onclick = closeShadeModal;

    const btnShadeClearAll = document.getElementById('btn-shade-clear-all');
    if (btnShadeClearAll) {
        btnShadeClearAll.onclick = () => {
            if (typeof state !== 'undefined' && state.tempExtractedColors != null) {
                state.tempExtractedColors = [];
                if (typeof renderExtractedColorManagement === 'function') renderExtractedColorManagement();
            }
        };
    }

    const btnShadeImageReset = document.getElementById('btn-shade-image-reset');
    if (btnShadeImageReset) {
        btnShadeImageReset.onclick = () => {
            const container = document.getElementById('shade-chart-preview-container');
            const uploadArea = document.getElementById('shade-color-upload-area');
            const picker = document.getElementById('shade-chart-upload');
            if (container) container.style.display = 'none';
            if (uploadArea) uploadArea.style.display = 'block';
            if (picker) picker.value = '';
        };
    }

    const handleEyedropper = async () => {
        if (!window.EyeDropper) {
            if (typeof showSnackbar === 'function') showSnackbar('Eyedropper API not supported in this browser.');
            return;
        }
        const eyeDropper = new window.EyeDropper();
        try {
            const res = await eyeDropper.open();
            if (typeof updateManualPickPreview === 'function') updateManualPickPreview(res.sRGBHex);
        } catch (e) { }
    };

    const btnEyedropper = document.getElementById('btn-shade-eyedropper');
    if (btnEyedropper) btnEyedropper.onclick = handleEyedropper;

    if (document.getElementById('btn-shade-add-manual')) {
        document.getElementById('btn-shade-add-manual').onclick = () => {
            const hex = document.getElementById('shade-manual-pick-hex') ? document.getElementById('shade-manual-pick-hex').innerText : 'var(--md-sys-color-on-surface)';
            if (typeof state !== 'undefined' && state.tempExtractedColors) {
                state.tempExtractedColors.push({ hex, id: Date.now() });
                if (typeof renderExtractedColorManagement === 'function') renderExtractedColorManagement();
            }
        };
    }

    // 11. Add Shade Buttons (Inside Forms)
    const btnAddShadeRow = document.getElementById('add-shade-row-btn');
    if (btnAddShadeRow) {
        btnAddShadeRow.onclick = () => {
            const catName = document.getElementById('add-category').value;
            const category = CategoryService.getCategories().find(c => c.name === catName);
            openShadeModal(null, 'add');
        };
    }

    const btnEditAddShadeRow = document.getElementById('edit-add-shade-row-btn');
    if (btnEditAddShadeRow) {
        btnEditAddShadeRow.onclick = () => {
            const itemId = document.getElementById('edit-id').value;
            openShadeModal(null, 'add', itemId);
        };
    }

    // 12. Photo Gallery Toggles (Add & Edit)
    if (Elements.addPhotoToggle && Elements.addPhotoGroup) {
        Elements.addPhotoToggle.onchange = (e) => {
            Elements.addPhotoGroup.style.display = e.target.checked ? 'block' : 'none';
        };
    }
    if (Elements.editPhotoToggle && Elements.editPhotoGroup) {
        Elements.editPhotoToggle.onchange = (e) => {
            Elements.editPhotoGroup.style.display = e.target.checked ? 'block' : 'none';
        };
    }
}

// Temporary state for Add Item gallery
let tempAddState = {
    photos: [],
    originalPhoto: null,
    Photo: null
};

function resetTempAddState() {
    tempAddState.photos = [];
    tempAddState.originalPhoto = null;
    tempAddState.Photo = null;
    if (typeof renderAddGallery === 'function') renderAddGallery(tempAddState, renderDashboard);
}

function attachFormListeners() {
    // Add Category Form
    if (Elements.addCategoryModalForm) {
        Elements.addCategoryModalForm.onsubmit = (e) => {
            e.preventDefault();
            const name = document.getElementById('add-modal-category-name')?.value.trim();
            if (!name) return;
            const isPriceLocked = document.getElementById('add-modal-price-locked')?.checked || false;
            const data = {
                name,
                unit: document.getElementById('add-modal-unit')?.value || 'Meter',
                meters_per_roll: parseFloat(document.getElementById('add-modal-mpr')?.value) || 0,
                isPriceLocked,
                globalRetailPrice: isPriceLocked ? parseFloat(document.getElementById('add-modal-global-retail')?.value) || 0 : 0,
                globalWholesalePrice: isPriceLocked ? parseFloat(document.getElementById('add-modal-global-wholesale')?.value) || 0 : 0,
                default_price: isPriceLocked ? 0 : (parseFloat(document.getElementById('add-modal-price')?.value) || 0),
                wholesale_price: isPriceLocked ? 0 : (parseFloat(document.getElementById('add-modal-wholesale-price')?.value) || 0),
                hasVariants: document.getElementById('add-modal-has-variants')?.checked || false,
                multiUnitEnabled: document.getElementById('add-modal-multi-unit')?.checked || false,
                dozenPrice: parseFloat(document.getElementById('add-modal-dozen-price')?.value) || 0,
                piecePrice: parseFloat(document.getElementById('add-modal-piece-price')?.value) || 0,
                Min_Stock: parseFloat(document.getElementById('add-modal-min-stock')?.value) || 2
            };
            if (CategoryService.addCategory(data)) {
                if (Elements.addCategoryModalForm) Elements.addCategoryModalForm.reset();
                Elements.addCategoryModal.classList.remove('active');
                document.body.classList.remove('modal-open');
                renderCategoryFilters();
                renderCategoryDropdowns();
                renderCategoriesList();
                showSnackbar('Category added');
            } else {
                showSnackbar('Category already exists!');
            }
        };
    }

    // Category Settings Form
    if (Elements.categorySettingsForm) {
        Elements.categorySettingsForm.onsubmit = (e) => {
            e.preventDefault();
            const id = document.getElementById('settings-category-id').value;
            const data = {
                name: document.getElementById('settings-category-name').value.trim(),
                unit: document.getElementById('settings-unit').value,
                meters_per_roll: parseFloat(document.getElementById('settings-mpr').value) || 0,
                default_price: parseFloat(document.getElementById('settings-price').value) || 0,
                wholesale_price: parseFloat(document.getElementById('settings-wholesale-price').value) || 0,
                isPriceLocked: document.getElementById('settings-price-locked')?.checked || false,
                globalRetailPrice: parseFloat(document.getElementById('settings-global-retail').value) || 0,
                globalWholesalePrice: parseFloat(document.getElementById('settings-global-wholesale').value) || 0,
                hasVariants: document.getElementById('settings-has-variants')?.checked || false,
                multiUnitEnabled: document.getElementById('settings-multi-unit')?.checked || false,
                dozenPrice: parseFloat(document.getElementById('settings-dozen-price')?.value) || 0,
                piecePrice: parseFloat(document.getElementById('settings-piece-price')?.value) || 0,
                Min_Stock: parseFloat(document.getElementById('settings-min-stock')?.value) || 2
            };
            if (CategoryService.updateCategory(id, data)) {
                Elements.categorySettingsModal.classList.remove('active');
                document.body.classList.remove('modal-open');
                renderCategoriesList();
                renderCategoryDropdowns();
                renderCategoryFilters();
                renderDashboard();
                showSnackbar('Settings saved');
            }
        };
    }

    // Shop Settings Form
    const shopSettingsForm = document.getElementById('shop-settings-form');
    if (shopSettingsForm) {
        shopSettingsForm.onsubmit = (e) => {
            e.preventDefault();
            const shopName = document.getElementById('settings-shop-name').value.trim();
            if (shopName) {
                SettingsService.saveSettings({ shopName });
                if (typeof showSnackbar === 'function') showSnackbar('Shop settings saved');
            }
        };
    }

    // 13. Category UI Initialization handled via app.js
    // if (typeof initCategoryUI === 'function') initCategoryUI();

    /**
     * Helper to attach real-time form sync
     * @param {string} prefix - 'add' or 'edit'
     */
    const attachFormSync = (prefix) => {
        const catSelect = document.getElementById(`${prefix}-category`);
        if (catSelect) {
            catSelect.onchange = () => {
                if (typeof handleCategorySelect === 'function') handleCategorySelect(prefix);
            };
        }

        const rollInput = document.getElementById(`${prefix}-rolls`);
        const extraInput = document.getElementById(`${prefix}-extra-meters`);
        const mprInput = document.getElementById(`${prefix}-meters-per-roll`);

        [rollInput, extraInput, mprInput].forEach(el => {
            if (el) {
                el.oninput = () => {
                    if (typeof syncRollToTotal === 'function') syncRollToTotal(prefix);
                };
            }
        });
    };

    // Initialize sync for both forms
    attachFormSync('add');
    attachFormSync('edit');

    // Add Item Form
    if (Elements.addItemForm) {
        Elements.addItemForm.onsubmit = (e) => {
            e.preventDefault();
            const category = document.getElementById('add-category').value;
            if (!category) { showSnackbar('Please select a category'); return; }

            // 1. Fetch MPR
            const mpr = parseFloat(document.getElementById('add-meters-per-roll')?.value) || 20;

            // 2. Extract shades from the UI list (Scale by MPR if wholesale)
            const shades = [];
            let totalShadeStock = 0;
            document.querySelectorAll('#shades-list .shade-input-row').forEach(row => {
                const uiQty = parseFloat(row.querySelector('.shade-stock').value) || 0;
                const dbQty = (mpr > 1) ? (uiQty * mpr) : uiQty;
                totalShadeStock += dbQty;

                shades.push({
                    hex_code: row.querySelector('.shade-color-picker').value,
                    name: row.querySelector('.shade-name').value,
                    stock: dbQty,
                    photo: row.getAttribute('data-photo') || ''
                });
            });

            // 3. Calculate parent stock
            const hasVariants = shades.length > 0;
            let totalStock = 0;
            if (hasVariants) {
                totalStock = totalShadeStock;
            } else {
                const rolls = parseFloat(document.getElementById('add-rolls')?.value) || 0;
                const extra = parseFloat(document.getElementById('add-extra-meters')?.value) || 0;
                totalStock = (rolls * mpr) + extra;
            }

            const data = {
                Category: category,
                Manual_Code: document.getElementById('add-id-code')?.value || '',
                Color_Name: document.getElementById('add-item-name')?.value || '',
                Hex_Code: document.getElementById('add-hex')?.value || 'var(--md-sys-color-outline-variant)',
                iconPreference: document.getElementById('add-photo-toggle')?.checked ? 'photo' : 'color',
                Stock_Quantity: totalStock,
                Unit: document.getElementById('add-unit')?.value || 'Meter',
                Meters_Per_Roll: mpr,
                Retail_Price: parseFloat(document.getElementById('add-retail-price')?.value || 0),
                Wholesale_Price: parseFloat(document.getElementById('add-wholesale-price')?.value || 0),
                Min_Stock: parseFloat(document.getElementById('add-min-stock')?.value || 2),
                dozenPrice: parseFloat(document.getElementById('add-dozen-price')?.value || 0),
                piecePrice: parseFloat(document.getElementById('add-piece-price')?.value || 0),
                subItems: shades,
                photos: tempAddState.photos,
                originalPhoto: tempAddState.originalPhoto,
                Photo: tempAddState.originalPhoto
            };

            if (InventoryService.addItem(data)) {
                showSnackbar('Item added successfully');
                switchView('dashboard');
                renderDashboard();
                Elements.addItemForm.reset();
                resetTempAddState();
                const shadesList = document.getElementById('shades-list');
                if (shadesList) shadesList.innerHTML = '';
            }
        };
    }

    // Edit Item Form
    if (Elements.editItemForm) {
        Elements.editItemForm.onsubmit = (e) => {
            e.preventDefault();
            const id = document.getElementById('edit-id').value;

            // Calculate total stock from Rolls + Extra
            const rolls = parseFloat(document.getElementById('edit-rolls')?.value) || 0;
            const mpr = parseFloat(document.getElementById('edit-meters-per-roll')?.value) || 20;
            const extra = parseFloat(document.getElementById('edit-extra-meters')?.value) || 0;
            const totalStock = (rolls * mpr) + extra;

            const inventory = InventoryService.getInventory();
            const item = inventory.find(i => i.id === id);
            if (item) {
                // If item has variants, preserve its calculated stock instead of using Roll/Extra fields
                const hasVariants = item.subItems && item.subItems.length > 0;
                const finalStock = hasVariants ? item.Stock_Quantity : totalStock;

                const data = {
                    Category: document.getElementById('edit-category').value,
                    Manual_Code: document.getElementById('edit-id-code')?.value || '',
                    Color_Name: document.getElementById('edit-item-name')?.value || '',
                    Hex_Code: document.getElementById('edit-hex')?.value || 'var(--md-sys-color-outline-variant)',
                    Stock_Quantity: finalStock,
                    Unit: document.getElementById('edit-unit')?.value || 'Meter',
                    Meters_Per_Roll: mpr,
                    Retail_Price: parseFloat(document.getElementById('edit-retail-price')?.value || 0),
                    Wholesale_Price: parseFloat(document.getElementById('edit-wholesale-price')?.value || 0),
                    Min_Stock: parseFloat(document.getElementById('edit-min-stock')?.value || 2),
                    dozenPrice: parseFloat(document.getElementById('edit-dozen-price')?.value || 0),
                    piecePrice: parseFloat(document.getElementById('edit-piece-price')?.value || 0),
                    iconPreference: document.getElementById('edit-photo-toggle')?.checked ? 'photo' : 'color'
                };

                InventoryService.updateItem({ ...item, ...data });
                showSnackbar('Item updated');
                Elements.editModal.classList.remove('active');
                document.body.classList.remove('modal-open');
                renderDashboard();
            }
        };
    }

    // Shade Details Form
    if (Elements.shadeDetailsForm) {
        Elements.shadeDetailsForm.onsubmit = window.handleShadeSave;
    }

    // Shade Color Real-time Sync
    const shadePicker = document.getElementById('shade-color-picker');
    const shadeHex = document.getElementById('shade-hex-input');
    if (shadePicker && shadeHex) {
        shadePicker.oninput = (e) => window.updateManualPickPreview(e.target.value);
        shadeHex.oninput = (e) => {
            let val = e.target.value;
            if (!val.startsWith('#')) val = '#' + val;
            if (/^#[0-9A-F]{6}$/i.test(val)) {
                window.updateManualPickPreview(val);
            }
        };
    }

    // Bulk Price Form
    if (Elements.bulkPriceForm && typeof handleBulkPriceSubmit === 'function') {
        Elements.bulkPriceForm.onsubmit = (e) => handleBulkPriceSubmit(e, renderDashboard);
    }
}

// Initial initialization of Add gallery logic
document.addEventListener('DOMContentLoaded', () => {
    if (typeof attachAddGalleryListeners === 'function') {
        attachAddGalleryListeners(tempAddState, renderDashboard);
    }
});

window.attachAllListeners = attachAllListeners;
window.attachFormListeners = attachFormListeners;
window.resetTempAddState = resetTempAddState;
