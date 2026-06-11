/**
 * Form Management Logic
 * Handles interactive form behaviors, auto-fills, and stock calculations.
 */

/**
 * Handles category selection changes in forms to auto-fill defaults.
 * @param {string} prefix - 'add' or 'edit'
 */
function handleCategorySelect(prefix) {
    const isAdd = prefix === 'add';
    const catSelect = document.getElementById(isAdd ? 'add-category' : 'edit-category');
    if (!catSelect) return;

    const catName = catSelect.value;
    const category = CategoryService.getCategories().find(c => c.name === catName);

    if (category) {
        // 1. Sync Unit
        const unitEl = document.getElementById(`${prefix}-unit`);
        if (unitEl) unitEl.value = category.unit || 'Meter';

        // 2. Sync Meters Per Roll (MPR)
        const mprEl = document.getElementById(`${prefix}-meters-per-roll`);
        if (mprEl) mprEl.value = category.meters_per_roll || 20;

        // 3. Sync Default Prices
        if (isAdd) {
             const retailEl = document.getElementById('add-retail-price');
             if (retailEl) retailEl.value = category.isPriceLocked ? category.globalRetailPrice : category.default_price;
             
             const wholesaleEl = document.getElementById('add-wholesale-price');
             if (wholesaleEl) wholesaleEl.value = category.isPriceLocked ? category.globalWholesalePrice : category.wholesale_price;
        }

        // 4. Toggle Visibility
        syncStockVisibility(prefix, category.unit, category);

        const standardFields = document.getElementById(`${prefix}-standard-fields`) || document.getElementById('standard-fields-container');
        const variantFields = document.getElementById(`${prefix}-variant-shades-container`) || document.getElementById('variant-shades-container');
        
        if (standardFields) standardFields.style.display = category.hasVariants ? 'none' : 'block';
        if (variantFields) variantFields.style.display = category.hasVariants ? 'block' : 'none';
        
        // Reset stock if switching
        syncRollToTotal(prefix);
    }
}

/**
 * Synchronizes the Rolls and Extra fields to calculate total stock.
 * @param {string} prefix - 'add' or 'edit'
 */
function syncRollToTotal(prefix) {
    const rolls = parseFloat(document.getElementById(`${prefix}-rolls`)?.value) || 0;
    const mpr = parseFloat(document.getElementById(`${prefix}-meters-per-roll`)?.value) || 20;
    const extra = parseFloat(document.getElementById(`${prefix}-extra-meters`)?.value) || 0;
    
    const total = (rolls * mpr) + extra;
    const stockEl = document.getElementById(`${prefix}-stock`);
    if (stockEl) {
        stockEl.value = total;
        // Trigger any dependent UI updates if needed
    }
}

/**
 * Helper to sync stock input visibility and labels based on unit.
 * @param {string} prefix - 'add' or 'edit'
 * @param {string} unit - The unit of the category (e.g., 'Meter', 'Box')
 * @param {object} category - The full category object to check multi-unit logic
 */
function syncStockVisibility(prefix, unit, category = null) {
    const rollGroup = document.getElementById(`${prefix}-stock-roll-group`);
    const extraMetersGroup = document.getElementById(`${prefix}-extra-meters-group`);
    const rollsLabel = document.getElementById(`${prefix}-rolls-label`);
    const multiUnitGroup = document.getElementById(`${prefix}-multi-unit-group`);
    
    if (rollGroup) {
        rollGroup.style.display = 'flex'; // Always visible for stock input
        if (unit === 'Meter') {
            if (extraMetersGroup) extraMetersGroup.style.display = 'block';
            if (rollsLabel) rollsLabel.textContent = 'No. of Rolls';
        } else {
            if (extraMetersGroup) extraMetersGroup.style.display = 'none';
            if (rollsLabel) rollsLabel.textContent = 'Total Quantity';
        }
    }
    
    // Multi-Unit per-item fields visibility
    if (multiUnitGroup && category) {
        // Show item-level multi-unit fields ONLY if multi-unit is enabled and price lock is OFF
        multiUnitGroup.style.display = (category.multiUnitEnabled && !category.isPriceLocked) ? 'flex' : 'none';
    } else if (multiUnitGroup) {
        multiUnitGroup.style.display = 'none';
    }
    
    // Dynamic Min Stock Step
    const minStockEl = document.getElementById(`${prefix}-min-stock`);
    if (minStockEl) {
        minStockEl.step = (unit === 'Meter') ? '0.01' : '1';
    }
}

// Export to window
window.handleCategorySelect = handleCategorySelect;
window.syncRollToTotal = syncRollToTotal;
window.syncStockVisibility = syncStockVisibility;
