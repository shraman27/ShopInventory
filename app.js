/**
 * TailorStock - Main Application Entry Point
 * Coordinates initialization and app-wide state.
 */

/**
 * Main application initialization.
 * Runs after all dependency scripts have been loaded via index.html.
 */
function initializeUI() {
    try {
        console.log("🚀 Initializing TailorStock...");

        // 1. Initialize DOM Elements
        if (typeof initElements === 'function') initElements();

        // 1.1 Sync Units (Dynamic UI)
        syncUnitDropdowns();

        // 1.2 Initialize Theme
        const savedTheme = localStorage.getItem('themePreference') || 'system';
        window.applyTheme = function(theme) {
            if (theme === 'system') {
                document.documentElement.removeAttribute('data-theme');
            } else {
                document.documentElement.setAttribute('data-theme', theme);
            }
        };
        applyTheme(savedTheme);

        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.checked = savedTheme === 'dark';
            themeToggle.addEventListener('change', (e) => {
                const newTheme = e.target.checked ? 'dark' : 'light';
                localStorage.setItem('themePreference', newTheme);
                applyTheme(newTheme);
            });
        }

        // 2. Initialize Data Services
        if (CategoryService) {
            CategoryService.initializeData();
            CategoryService.removeDuplicateCategories();
        }

        // 3. Set up Logic Bridges
        if (typeof setDashboardRenderer === 'function') {
            setDashboardRenderer(renderDashboard);
        }

        // 4. Render UI Components
        if (typeof renderAppNavigation === 'function') renderAppNavigation();
        if (typeof renderCategoryFilters === 'function') renderCategoryFilters();
        if (typeof renderCategoryDropdowns === 'function') renderCategoryDropdowns();
        if (typeof renderCategoriesList === 'function') renderCategoriesList();
        if (typeof renderSidebarCategories === 'function') renderSidebarCategories();
        if (typeof renderDashboard === 'function') renderDashboard();

        // 5. Attach Listeners
        if (typeof attachAllListeners === 'function') attachAllListeners();
        if (typeof attachFormListeners === 'function') attachFormListeners();
        if (typeof initCategoryUI === 'function') initCategoryUI();
        if (typeof attachQuickBillListeners === 'function') {
            attachQuickBillListeners({ renderDashboard });
        }
        if (typeof attachKhataListeners === 'function') attachKhataListeners();

        // 5.1 Initialize History State
        if (!window.history.state) {
            window.history.replaceState({ screen: 'dashboard' }, '', '#dashboard');
        }

        // 6. Security Check
        if (InventoryService && typeof showSnackbar === 'function') {
            InventoryService.checkStorageUsage(showSnackbar);
        }

        console.log("✅ TailorStock Initialized Successfully.");
    } catch (error) {
        console.error("❌ Initialization Failed:", error);
    }
}



/**
 * Synchronizes all unit dropdowns in the UI from the centralized UnitService.
 */
function syncUnitDropdowns() {
    const units = UnitService.getUnits();
    const dropdownIds = [
        'bill-unit',            // Quick Bill
        'add-modal-unit',       // Add Category Modal
        'settings-unit'         // Edit Category Settings
    ];

    dropdownIds.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            const currentValue = select.value;
            select.innerHTML = units.map(u => `<option value="${u}">${u}</option>`).join('');
            if (currentValue && units.includes(currentValue)) {
                select.value = currentValue;
            }
        }
    });
}

// Start the app when the DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeUI);
} else {
    initializeUI();
}

/**
 * GLOBAL BRIDGES FOR HTML ATTRIBUTES
 * Maps functions to window and provides necessary callback objects.
 */
const GlobalBridges = {
    // Category Logic
    openCategorySettings,
    handleCategoryDeletion,
    toggleCategorySelection,
    exitCategorySelectionMode,
    handleBulkCategoryDeletion,
    showSettingsSection,
    handleCategorySelect,
    syncRollToTotal,

    // Shade / Variant Logic
    openShadeModal,
    closeShadeModal,
    handleShadeColorImageUpload,
    handleBulkShadeAdd,
    handleBulkShadeDeletion,
    handleShadeLongPress,
    handleShadeClick,
    openShadeEditModal,
    hideActionSheet,
    startSelectionMode,
    exitSelectionMode,
    toggleShadeAccordion,

    // ... (Navigation already handled in wrapper form)
    handleBackNavigation: () => {
        if (typeof handleBackNavigationLogic === 'function') {
            handleBackNavigationLogic();
        }
    },
    filterByCategoryFromSidebar: (category) => {
        filterByCategoryFromSidebarLogic(category, { renderCategoryFilters, renderDashboard });
    },
    switchView: (view) => {
        switchViewLogic(view, { renderDashboard, renderOrders, renderCategoryDropdowns, handleCategorySelect, showSettingsSection });
    },

    // Bill Logic
    removeFromBill,

    // Quick Zoom & Media
    hideQuickZoom,
    openPhotoViewer,
    hidePhotoViewer,
    openMediaViewer,

    // Rendering
    renderDashboard,
    renderOrders,
    renderCategoriesList,

    // Inventory Helpers
    updateSubItemStock: (id, idx, diff) => {
        const inventory = InventoryService.getInventory();
        const item = inventory.find(i => i.id === id);
        if (!item) return;

        const categories = CategoryService.getCategories();
        const cat = categories.find(c => c.name === item.Category);
        const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);

        const finalDiff = (mpr > 1) ? (diff * mpr) : diff;
        const updatedItem = InventoryService.updateSubItemStock(id, idx, finalDiff);

        // Surgical Update if the card is visible on dashboard
        const card = document.querySelector(`.item-card[data-id="${id}"]`);
        if (card && updatedItem) {
            // Update the specific shade row if found
            const row = card.querySelector(`.sub-item-row[data-sub-index="${idx}"]`);
            if (row) {
                const stockSpan = row.querySelector('.sub-item-stock');
                const subDecBtn = row.querySelector('[data-action="sub-decrease"]');
                const newQty = updatedItem.subItems[idx].stock;
                if (stockSpan) stockSpan.textContent = newQty;
                if (subDecBtn) subDecBtn.disabled = newQty <= 0;
            }

            // Sync Parent Totals surgically
            if (typeof updateCardStockUI === 'function') {
                updateCardStockUI(card, updatedItem);
            }
        }

        if (typeof renderEditShadesList === 'function') {
            const item = InventoryService.getInventory().find(i => i.id === id);
            if (item) renderEditShadesList(item);
        }
    },

    // Utility
    showSnackbar
};

// Map all to window
Object.keys(GlobalBridges).forEach(key => {
    window[key] = GlobalBridges[key];
});
