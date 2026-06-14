/**
 * DB Constants and Services for TailorStock
 * Manages localStorage persistence for categories and inventory items.
 */

const DB_KEY = 'tailorstock_inventory';
const CATEGORY_DB_KEY = 'tailorstock_categories';
const INVOICE_DB_KEY = 'tailorstock_invoices';
const CUSTOMER_DB_KEY = 'tailorstock_customers';

// We'll import showSnackbar from ui-helpers later to avoid circular dependencies if possible,
// or just pass it in if needed. For now, let's assume InventoryService might need it.

class CategoryService {
    /**
     * Initialize category data, performing migrations if necessary.
     */
    static initializeData() {
        // Run migration logic only once at startup
        const data = localStorage.getItem(CATEGORY_DB_KEY);
        let categories = data ? JSON.parse(data) : [];

        let changed = false;
        if (categories.length > 0) {
            if (typeof categories[0] === 'string') {
                categories = categories.map(name => ({
                    id: crypto.randomUUID(),
                    name: name,
                    unit: 'Meter',
                    meters_per_roll: 20,
                    default_price: 0,
                    wholesale_price: 0,
                    isPriceLocked: false,
                    globalRetailPrice: 0,
                    globalWholesalePrice: 0,
                    hasVariants: false
                }));
                changed = true;
            } else {
                categories.forEach(c => {
                    if (!c.id) {
                        c.id = crypto.randomUUID();
                        changed = true;
                    }
                    if (c.isPriceLocked === undefined) {
                        c.isPriceLocked = false;
                        changed = true;
                    }
                    // Migration from old globalPrice to new dual pricing
                    if (c.globalPrice !== undefined && c.globalRetailPrice === undefined) {
                        c.globalRetailPrice = c.globalPrice || 0;
                        c.globalWholesalePrice = c.globalPrice || 0;
                        delete c.globalPrice;
                        changed = true;
                    }
                    if (c.globalRetailPrice === undefined) {
                        c.globalRetailPrice = 0;
                        changed = true;
                    }
                    if (c.globalWholesalePrice === undefined) {
                        c.globalWholesalePrice = 0;
                        changed = true;
                    }
                    if (c.hasVariants === undefined) {
                        c.hasVariants = false;
                        changed = true;
                    }
                    if (c.Min_Stock === undefined) {
                        c.Min_Stock = 2;
                        changed = true;
                    }
                });
            }
        }
        if (changed) this.saveCategories(categories);
    }

    /**
     * Get all categories from localStorage.
     */
    static getCategories() {
        const data = localStorage.getItem(CATEGORY_DB_KEY);
        return data ? JSON.parse(data) : [];
    }

    /**
     * Clean up system-generated or duplicate categories.
     */
    static removeDuplicateCategories() {
        console.log("Cleaning up system-generated or duplicate categories...");
        let categories = this.getCategories();
        const forbiddenNames = ['Uncategorized', 'General', 'undefined', 'null'];
        const filtered = categories.filter(c => !forbiddenNames.includes(c.name));
        if (filtered.length !== categories.length) {
            this.saveCategories(filtered);
            console.log(`Removed ${categories.length - filtered.length} duplicate/system categories.`);
        }
    }

    /**
     * Save categories to localStorage.
     */
    static saveCategories(categories) {
        localStorage.setItem(CATEGORY_DB_KEY, JSON.stringify(categories));
    }

    /**
     * Add a new category.
     */
    static addCategory(data) {
        const categories = this.getCategories();
        const name = typeof data === 'string' ? data : data.name;

        if (!categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
            const newCat = {
                id: crypto.randomUUID(),
                name: name,
                unit: data.unit || 'Meter',
                meters_per_roll: data.meters_per_roll !== undefined ? data.meters_per_roll : 20,
                default_price: data.default_price || 0,
                wholesale_price: data.wholesale_price || 0,
                isPriceLocked: data.isPriceLocked || false,
                globalRetailPrice: data.globalRetailPrice || 0,
                globalWholesalePrice: data.globalWholesalePrice || 0,
                hasVariants: data.hasVariants || false,
                Min_Stock: data.Min_Stock !== undefined ? data.Min_Stock : 2
            };
            categories.push(newCat);
            this.saveCategories(categories);
            return newCat;
        }
        return null; // Already exists
    }

    /**
     * Delete a category by ID.
     */
    static deleteCategory(id) {
        let categories = this.getCategories();
        categories = categories.filter(c => c.id !== id);
        this.saveCategories(categories);
    }

    /**
     * Update an existing category and optionally rename references in inventory.
     */
    static updateCategory(id, updatedData) {
        let categories = this.getCategories();
        const index = categories.findIndex(c => c.id === id);
        if (index !== -1) {
            const oldName = categories[index].name;
            const newName = updatedData.name || oldName;

            // Check for name collision if renaming
            if (newName !== oldName && categories.find(c => c.name === newName && c.id !== id)) {
                return false;
            }

            const oldVariants = !!categories[index].hasVariants;
            const newVariants = !!updatedData.hasVariants;

            categories[index] = { ...categories[index], ...updatedData };
            this.saveCategories(categories);

            let inventory = InventoryService.getInventory();
            let changed = false;

            // 1. Global rename in inventory if name changed
            if (newName !== oldName) {
                inventory.forEach(item => {
                    if (item.Category === oldName) {
                        item.Category = newName;
                        changed = true;
                    }
                });
            }

            // 2. Cascade Cleanup: Delete all shades if Variants are turned OFF
            if (oldVariants === true && newVariants === false) {
                inventory.forEach(item => {
                    if (item.Category === newName) {
                        if (item.subItems && item.subItems.length > 0) {
                            item.subItems = [];
                            changed = true;
                        }
                    }
                });
                showSnackbar(`Variants disabled. Shades cleared for "${newName}".`);
            }

            if (changed) InventoryService.saveInventory(inventory);
            return true;
        }
        return false;
    }

    /**
     * Get category name by ID or Name (handles fallbacks).
     */
    static getCategoryName(nameOrId) {
        if (!nameOrId || nameOrId === 'Uncategorized' || nameOrId === 'undefined' || nameOrId === 'null') return 'Uncategorized';
        const categories = this.getCategories();
        const found = categories.find(c => c.id === nameOrId || c.name === nameOrId);
        return found ? found.name : 'Uncategorized';
    }
}

class InventoryService {
    /**
     * Get all inventory items from localStorage with migration.
     */
    static getInventory() {
        const data = localStorage.getItem(DB_KEY);
        let inventory = data ? JSON.parse(data) : [];

        // MIGRATION: Ensure all items have a photos array
        let migrated = false;
        inventory.forEach(item => {
            if (!item.photos) {
                item.photos = [];
                // If originalPhoto exists, add it to the gallery
                if (item.originalPhoto || item.Photo) {
                    item.photos.push(item.originalPhoto || item.Photo);
                }
                migrated = true;
            }
        });
        if (migrated) this.saveInventory(inventory);

        return inventory;
    }

    /**
     * Save inventory to localStorage.
     */
    static saveInventory(inventory) {
        localStorage.setItem(DB_KEY, JSON.stringify(inventory));
    }

    /**
     * Add a single item to inventory.
     */
    static addItem(item) {
        const inventory = this.getInventory();
        item.id = crypto.randomUUID();
        inventory.push(item);
        this.saveInventory(inventory);
        return true;
    }

    /**
     * Update an existing item in inventory.
     */
    static updateItem(updatedItem) {
        const inventory = this.getInventory();
        const index = inventory.findIndex(i => i.id === updatedItem.id);
        if (index !== -1) {
            inventory[index] = updatedItem;
            this.saveInventory(inventory);
            return true;
        }
        return false;
    }

    /**
     * Delete an item by ID.
     */
    static deleteItem(id) {
        const inventory = this.getInventory();
        this.saveInventory(inventory.filter(i => i.id !== id));
    }

    /**
     * Adjust stock for a main item.
     */
    static updateStock(id, difference) {
        const inventory = this.getInventory();
        const item = inventory.find(i => i.id === id);
        if (item) {
            item.Stock_Quantity = Number((Math.max(0, parseFloat(item.Stock_Quantity) + difference)).toFixed(4));
            this.saveInventory(inventory);
            return item;
        }
        return null;
    }

    /**
     * Adjust stock for a specific shade (sub-item).
     */
    static updateSubItemStock(itemId, shadeIndex, difference) {
        const inventory = this.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item && item.subItems && item.subItems[shadeIndex]) {
            const shade = item.subItems[shadeIndex];
            shade.stock = Number((Math.max(0, (parseFloat(shade.stock) || 0) + difference)).toFixed(4));
            item.Stock_Quantity = Number((item.subItems.reduce((sum, si) => sum + (parseFloat(si.stock) || 0), 0)).toFixed(4));
            this.saveInventory(inventory);
            return item;
        }
        return null;
    }

    /**
     * Update data for a specific shade.
     */
    static updateSubItem(itemId, shadeIndex, newData) {
        const inventory = this.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item && item.subItems && item.subItems[shadeIndex]) {
            item.subItems[shadeIndex] = { ...item.subItems[shadeIndex], ...newData };
            item.Stock_Quantity = item.subItems.reduce((sum, si) => sum + (parseFloat(si.stock) || 0), 0);
            item.Stock_Quantity = Math.round(item.Stock_Quantity * 100) / 100;
            this.saveInventory(inventory);
            return item;
        }
        return null;
    }

    /**
     * Delete multiple shades at once.
     */
    static bulkDeleteSubItems(itemId, indices) {
        const inventory = this.getInventory();
        const item = inventory.find(i => i.id === itemId);
        if (item && item.subItems) {
            const sorted = [...indices].sort((a, b) => b - a);
            sorted.forEach(idx => {
                if (item.subItems[idx] !== undefined) item.subItems.splice(idx, 1);
            });
            item.Stock_Quantity = item.subItems.reduce((sum, si) => sum + (parseFloat(si.stock) || 0), 0);
            item.Stock_Quantity = Math.round(item.Stock_Quantity * 100) / 100;
            this.saveInventory(inventory);
            return item;
        }
        return null;
    }

    /**
     * Get items that are below their minimum stock level.
     */
    static getRestockView() {
        const categories = CategoryService.getCategories();
        const inventory = this.getInventory();
        const lowStockItems = [];

        inventory.forEach(i => {
            const cat = categories.find(c => c.name === i.Category || c.id === i.Category);
            const minStock = i.Min_Stock !== undefined ? i.Min_Stock : (cat && cat.Min_Stock !== undefined ? cat.Min_Stock : 2);
            const mpr = i.meters_per_roll || (cat ? cat.meters_per_roll : 1);
            const hasVariants = (cat && cat.hasVariants) || (i.subItems && i.subItems.length > 0);

            if (hasVariants && i.subItems) {
                // Check each shade individually
                const lowShades = [];
                i.subItems.forEach((shade, idx) => {
                    const shadeContainerCount = (mpr > 1) ? Math.floor((parseFloat(shade.stock) || 0) / mpr) : (parseFloat(shade.stock) || 0);
                    if (shadeContainerCount < minStock) {
                        lowShades.push({ ...shade, originalIndex: idx, containerCount: shadeContainerCount });
                    }
                });
                
                if (lowShades.length > 0) {
                    // Pass the filtered list of low stock shades
                    const lowStockItem = { ...i, lowStockShades: lowShades };
                    lowStockItems.push(lowStockItem);
                }
            } else {
                // Check main item
                const containerCount = (mpr > 1) ? Math.floor((parseFloat(i.Stock_Quantity) || 0) / mpr) : (parseFloat(i.Stock_Quantity) || 0);
                if (containerCount < minStock) {
                    lowStockItems.push({ ...i, containerCount });
                }
            }
        });

        return lowStockItems;
    }

    /**
     * Calculate localStorage usage and warn if it exceeds limits.
     * Note: Requires showSnackbar to be passed or imported.
     */
    static checkStorageUsage(showSnackbarFn) {
        try {
            let totalSize = 0;
            for (const key in localStorage) {
                if (localStorage.hasOwnProperty(key)) {
                    totalSize += localStorage[key].length + key.length;
                }
            }
            const storageLimit = 4 * 1024 * 1024;
            const percentageUsed = (totalSize / storageLimit) * 100;
            if (totalSize > storageLimit && showSnackbarFn) {
                const sizeInMB = (totalSize / (1024 * 1024)).toFixed(2);
                showSnackbarFn(`Storage warning: Using ${sizeInMB}MB. Delete items or export data to free space.`);
            }
            return { used: totalSize, percentage: percentageUsed, limit: storageLimit };
        } catch (e) {
            console.warn('Could not check storage usage:', e);
            return { used: 0, percentage: 0, limit: 4 * 1024 * 1024 };
        }
    }
}

window.CategoryService = CategoryService;
window.InventoryService = InventoryService;

/**
 * UnitService
 * Manages authorized units, pluralization, and stock formatting.
 */
class UnitService {
    static AUTHORIZED_UNITS = [
        "Meter",
        "Piece",
        "Dozen",
        "Box",
        "Packet",
        "Bundle"
    ];

    /**
     * Returns the list of available units.
     */
    static getUnits() {
        return [...this.AUTHORIZED_UNITS];
    }

    /**
     * Returns terminology for the "conversion" field based on the selected unit.
     */
    static getUnitTerminology(unit, categoryName = 'Items') {
        if (unit === 'Meter') {
            return { label: 'Meters per Roll (Thaan)', container: 'Roll' };
        }

        return {
            label: `No. of ${categoryName || 'Items'} in ${unit}`,
            container: unit
        };
    }

    /**
     * Formats stock display based on unit and quantity.
     * Handles pluralization and special container (Roll/Box/Packet) calculations.
     */
    static formatStock(qty, unit = 'Meter', mpr = 20, categoryName = '') {
        qty = parseFloat(qty) || 0;
        const term = this.getUnitTerminology(unit, categoryName);

        // 1. Determine the base unit label (e.g. "Hooks" or "Meters")
        let baseLabel = (unit === 'Meter') ? 'Meter' : (categoryName || unit);

        // Simple pluralization for baseLabel
        if (qty !== 1) {
            if (baseLabel === 'Meter') baseLabel = 'Meters';
            else if (baseLabel.toLowerCase().endsWith('s')) { /* already plural? */ }
            else baseLabel = baseLabel + 's';
        }

        // 2. If no container math needed
        if (!mpr || mpr <= 1) {
            return `${qty} ${baseLabel}`;
        }

        return `${qty} ${baseLabel}`;
    }
}

window.UnitService = UnitService;

/**
 * HistoryService
 * Manages all finalized billing invoices for both Quick and Service modes.
 */
class HistoryService {
    static getInvoices() {
        const data = localStorage.getItem(INVOICE_DB_KEY);
        return data ? JSON.parse(data) : [];
    }

    static saveInvoices(invoices) {
        localStorage.setItem(INVOICE_DB_KEY, JSON.stringify(invoices));
    }

    static recordInvoice(invoiceData) {
        const invoices = this.getInvoices();
        const newInvoice = {
            id: 'INV-' + Date.now() + Math.floor(Math.random() * 1000),
            createdAt: new Date().toISOString(),
            ...invoiceData
        };
        invoices.push(newInvoice);
        this.saveInvoices(invoices);
        
        // Also ensure customer profile is updated/created
        if (typeof CustomerService !== 'undefined' && (newInvoice.customerName || newInvoice.customerPhone)) {
            CustomerService.ensureCustomer({
                name: newInvoice.customerName,
                phone: newInvoice.customerPhone,
                invoiceId: newInvoice.id
            });
        }
        
        return newInvoice;
    }

    static deleteInvoice(id) {
        let invoices = this.getInvoices();
        invoices = invoices.filter(inv => inv.id !== id);
        this.saveInvoices(invoices);
    }

    static updateInvoice(id, newData) {
        const invoices = this.getInvoices();
        const idx = invoices.findIndex(i => i.id === id);
        if (idx !== -1) {
            invoices[idx] = { ...invoices[idx], ...newData, updatedAt: new Date().toISOString() };
            this.saveInvoices(invoices);
            return true;
        }
        return false;
    }

    static getStats() {
        const invoices = this.getInvoices();
        const now = new Date();
        const todayStr = now.toDateString();
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();

        // Last 7 days for Weekly
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(now.getDate() - 7);

        let daily = 0;
        let weekly = 0;
        let monthly = 0;
        let yearly = 0;

        invoices.forEach(inv => {
            const date = new Date(inv.createdAt);
            const amt = parseFloat(inv.total) || 0;

            if (date.toDateString() === todayStr) daily += amt;
            if (date >= sevenDaysAgo) weekly += amt;
            if (date.getMonth() === thisMonth && date.getFullYear() === thisYear) monthly += amt;
            if (date.getFullYear() === thisYear) yearly += amt;
        });

        return { daily, weekly, monthly, yearly };
    }
}

/**
 * CustomerService
 * Manages customer profiles, tracking their billing history and details.
 */
class CustomerService {
    static getCustomers() {
        const data = localStorage.getItem(CUSTOMER_DB_KEY);
        return data ? JSON.parse(data) : [];
    }

    static saveCustomers(customers) {
        localStorage.setItem(CUSTOMER_DB_KEY, JSON.stringify(customers));
    }

    static ensureCustomer(data) {
        if (!data.phone && !data.name) return;
        
        const customers = this.getCustomers();
        // Match by phone first, then by name if phone not provided
        let customer = customers.find(c => (data.phone && c.phone === data.phone) || (!data.phone && c.name === data.name));
        
        if (customer) {
            // Update existing
            if (data.name) customer.name = data.name;
            if (data.phone) customer.phone = data.phone;
            if (!customer.invoiceIds) customer.invoiceIds = [];
            if (data.invoiceId && !customer.invoiceIds.includes(data.invoiceId)) {
                customer.invoiceIds.push(data.invoiceId);
            }
            
            // Recalculate totals
            const allInvoices = HistoryService.getInvoices();
            const customerInvoices = allInvoices.filter(inv => customer.invoiceIds.includes(inv.id));
            customer.visitCount = customerInvoices.length;
            customer.totalSpent = customerInvoices.reduce((sum, inv) => sum + (parseFloat(inv.total) || 0), 0);
            customer.lastVisit = new Date().toISOString();
            customer.updatedAt = new Date().toISOString();
        } else {
            // Create new
            customer = {
                id: crypto.randomUUID(),
                name: data.name || 'Unknown',
                phone: data.phone || '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                lastVisit: new Date().toISOString(),
                invoiceIds: data.invoiceId ? [data.invoiceId] : [],
                visitCount: 1,
                totalSpent: 0
            };
            
            if (data.invoiceId) {
                const inv = HistoryService.getInvoices().find(i => i.id === data.invoiceId);
                if (inv) customer.totalSpent = parseFloat(inv.total) || 0;
            }
            
            customers.push(customer);
        }
        
        this.saveCustomers(customers);
        return customer;
    }

    static deleteCustomer(id) {
        let customers = this.getCustomers();
        customers = customers.filter(c => c.id !== id);
        this.saveCustomers(customers);
    }

    static updateCustomer(id, updatedData) {
        const customers = this.getCustomers();
        const idx = customers.findIndex(c => c.id === id);
        if (idx !== -1) {
            customers[idx] = { ...customers[idx], ...updatedData, updatedAt: new Date().toISOString() };
            this.saveCustomers(customers);
            return true;
        }
        return false;
    }
}

window.HistoryService = HistoryService;
window.CustomerService = CustomerService;

const SETTINGS_DB_KEY = 'tailorstock_shop_settings';

class SettingsService {
    static getSettings() {
        const data = localStorage.getItem(SETTINGS_DB_KEY);
        return data ? JSON.parse(data) : { shopName: 'TailorShop' };
    }

    static saveSettings(settings) {
        localStorage.setItem(SETTINGS_DB_KEY, JSON.stringify(settings));
    }

    static getShopName() {
        return this.getSettings().shopName || 'TailorShop';
    }
}

window.SettingsService = SettingsService;
