/**
 * UI Helper Functions
 * Provides common UI utilities such as notifications and data formatting.
 */

/**
 * Displays a snackbar message at the bottom of the screen.
 * @param {string} message - The message to display.
 */
function showSnackbar(message) {
    if (Elements.snackbar) {
        Elements.snackbar.textContent = message;
        Elements.snackbar.className = 'show';
        setTimeout(() => {
            if (Elements.snackbar) {
                Elements.snackbar.className = Elements.snackbar.className.replace('show', '');
            }
        }, 3000);
    }
}

/**
 * Updates the total value display of the shop based on current inventory and prices.
 */
function updateTotalShopValue() {
    const inventory = InventoryService.getInventory();
    const categories = CategoryService.getCategories();
    const container = document.getElementById('inventory-stats-container');
    if (!container) return;

    const currentFilter = state.currentCategoryFilter || 'All';
    let totalValue = 0;
    let totalItems = 0;
    let lowStockCount = 0;
    const catStats = {};

    inventory.forEach(item => {
        const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
        const catName = cat ? cat.name : 'Uncategorized';
        
        let price = (cat && cat.default_price > 0) ? cat.default_price : (item.Retail_Price || 0);
        if (cat && cat.multiUnitEnabled) {
            price = cat.isPriceLocked ? (cat.piecePrice || 0) : (item.piecePrice || cat.piecePrice || 0);
        }
        
        const value = (parseFloat(item.Stock_Quantity) || 0) * (parseFloat(price) || 0);
        
        // Always track cat stats for "All" view or for filtering
        catStats[catName] = (catStats[catName] || 0) + value;

        const minStock = item.Min_Stock !== undefined ? item.Min_Stock : 2;
        const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
        const containerCount = (mpr > 1) ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity;

        if (currentFilter === 'All' || currentFilter === catName || (currentFilter === 'Uncategorized' && !cat)) {
            totalValue += value;
            totalItems++;
            if (containerCount < minStock) lowStockCount++;
        }
    });

    let html = '';
    const cardBaseStyle = 'background: var(--md-sys-color-surface); border-radius: 12px; border: 1.2px solid var(--md-sys-color-surface-variant); scroll-snap-align: start; flex-shrink: 0; display: flex; flex-direction: column; justify-content: center;';

    if (currentFilter === 'All') {
        // Grand Totals for entire shop
        html += `
            <div style="min-width: 130px; height: 56px; padding: 0 14px; ${cardBaseStyle} border-color: var(--md-sys-color-primary-container); background: var(--md-sys-color-surface-container);">
                <span style="font-size: 9px; font-weight: 800; color: var(--md-sys-color-primary); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 2px;">Shop Total Value</span>
                <div style="font-size: 16px; font-weight: 900; color: var(--md-sys-color-primary);">₹${totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
            </div>
            <div style="min-width: 100px; height: 56px; padding: 0 14px; ${cardBaseStyle}">
                <span style="font-size: 9px; font-weight: 700; color: var(--md-sys-color-outline); text-transform: uppercase; margin-bottom: 2px;">Total Items</span>
                <div style="font-size: 15px; font-weight: 800; color: var(--md-sys-color-on-surface);">${totalItems} Items</div>
            </div>
        `;

        if (lowStockCount > 0) {
            html += `
                <div style="min-width: 100px; height: 56px; padding: 0 14px; ${cardBaseStyle} border-color: var(--custom-color-danger-container); background: var(--md-sys-color-surface-container);">
                    <span style="font-size: 9px; font-weight: 700; color: var(--custom-color-danger); text-transform: uppercase; margin-bottom: 2px;">Low Stock</span>
                    <div style="font-size: 15px; font-weight: 800; color: var(--custom-color-danger);">${lowStockCount} Items</div>
                </div>
            `;
        }
    } else {
        // Specific Category Stats
        html += `
            <div style="min-width: 140px; height: 56px; padding: 0 14px; ${cardBaseStyle} border-color: var(--md-sys-color-primary-container); background: var(--md-sys-color-surface-container);">
                <span style="font-size: 9px; font-weight: 800; color: var(--md-sys-color-primary); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 2px;">${currentFilter} Value</span>
                <div style="font-size: 16px; font-weight: 900; color: var(--md-sys-color-primary);">₹${totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
            </div>
            <div style="min-width: 100px; height: 56px; padding: 0 14px; ${cardBaseStyle}">
                <span style="font-size: 9px; font-weight: 700; color: var(--md-sys-color-outline); text-transform: uppercase; margin-bottom: 2px;">Total Items</span>
                <div style="font-size: 15px; font-weight: 800; color: var(--md-sys-color-on-surface);">${totalItems} Items</div>
            </div>
        `;
        
        if (lowStockCount > 0) {
            html += `
                <div style="min-width: 100px; height: 56px; padding: 0 14px; ${cardBaseStyle} border-color: var(--custom-color-danger-container); background: var(--md-sys-color-surface-container);">
                    <span style="font-size: 9px; font-weight: 700; color: var(--custom-color-danger); text-transform: uppercase; margin-bottom: 2px;">Low Stock</span>
                    <div style="font-size: 15px; font-weight: 800; color: var(--custom-color-danger);">${lowStockCount} Items</div>
                </div>
            `;
        }
    }

    container.innerHTML = html;
}

/**
 * Determines the CSS margin class based on wholesale and retail prices.
 * @param {number} wholesale - The wholesale price.
 * @param {number} retail - The retail price.
 * @returns {string} - The CSS class for margin indication.
 */
function getMarginClass(wholesale, retail) {
    if (!wholesale || !retail || wholesale >= retail) return 'margin-low';
    const marginPercent = ((retail - wholesale) / retail) * 100;
    if (marginPercent > 20) return 'margin-high';
    if (marginPercent >= 10) return 'margin-medium';
    return 'margin-low';
}

/**
 * Generates HTML for an empty state message.
 * @param {string} message - The message to display.
 * @returns {string} - The HTML string for the empty state.
 */
function renderEmptyState(message) {
    return `<div class="empty-state"><span class="material-icons-round">inventory</span><p>${message}</p></div>`;
}

window.showSnackbar = showSnackbar;
window.updateTotalShopValue = updateTotalShopValue;
window.getMarginClass = getMarginClass;
window.renderEmptyState = renderEmptyState;

/**
 * Surgically updates a product card's stock numbers and text labels without a full re-render.
 * @param {HTMLElement} card - The .item-card element to update.
 * @param {Object} item - The updated item data from the database.
 */
function updateCardStockUI(card, item) {
    if (!card || !item) return;

    const categories = CategoryService.getCategories();
    const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
    const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 1);
    const containerCount = (mpr > 1) ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity;

    const minStock = item.Min_Stock !== undefined ? item.Min_Stock : 2;
    const isLowStock = containerCount < minStock;

    // Aggressive removal logic removed to prevent items from disappearing while updating.

    const stockVal = card.querySelector('.stock-quantity');
    const stockTxt = card.querySelector('.stock-display-text');
    const decBtn = card.querySelector('[data-action="decrease"]');

    if (stockVal) {
        const categories = CategoryService.getCategories();
        const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
        const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 20);
        
        stockVal.textContent = (mpr > 1) ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity;
        stockVal.classList.toggle('low-stock', isLowStock);

        // Visual feedback
        stockVal.classList.add('stock-pop');
        setTimeout(() => stockVal.classList.remove('stock-pop'), 200);
    }

    if (decBtn) decBtn.disabled = item.Stock_Quantity <= 0;

    if (stockTxt) {
        const categories = CategoryService.getCategories();
        const cat = categories.find(c => c.name === item.Category || c.id === item.Category);
        const displayUnit = cat ? (cat.unit || item.Unit || 'Meter') : (item.Unit || 'Meter');
        const mpr = item.meters_per_roll || (cat ? cat.meters_per_roll : 20);
        const catName = cat ? cat.name : (item.Category || '');
        const stockDisplay = UnitService.formatStock(item.Stock_Quantity, displayUnit, mpr, catName);
        
        const hasVariants = (cat && cat.hasVariants) || (item.subItems && item.subItems.length > 0);
        if (hasVariants) {
            stockTxt.innerHTML = `<b>${(item.subItems || []).length} Shades</b> | Total: ${stockDisplay}`;
        } else {
            stockTxt.textContent = `Stock: ${stockDisplay}`;
        }

        // Also update the BIG counter
        const bigCounter = card.querySelector('.stock-quantity');
        if (bigCounter) {
            const countValue = (mpr > 1) ? Math.floor(item.Stock_Quantity / mpr) : item.Stock_Quantity;
            bigCounter.textContent = countValue;
        }
    }

    // Always update total shop value in footer
    if (typeof updateTotalShopValue === 'function') updateTotalShopValue();
}

window.updateCardStockUI = updateCardStockUI;
