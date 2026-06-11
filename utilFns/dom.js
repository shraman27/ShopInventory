/**
 * DOM Elements Manager
 * Centralizes access to DOM elements used across the application.
 */

let Elements = {};

/**
 * Initializes the Elements object by querying the DOM for necessary nodes.
 */
function initElements() {
    Elements = {
        views: document.querySelectorAll('.view'),
        navItems: document.querySelectorAll('.nav-item'),
        dashboardList: document.getElementById('dashboard-list'),
        orderList: document.getElementById('order-list'),
        searchInput: document.getElementById('search-input'),
        snackbar: document.getElementById('snackbar'),
        sidebar: document.getElementById('sidebar'),
        sidebarOverlay: document.getElementById('sidebar-overlay'),
        hamburgerMenu: document.getElementById('hamburger-menu'),
        btnBack: document.getElementById('btn-back'),
        addItemForm: document.getElementById('add-item-form'),
        editItemForm: document.getElementById('edit-item-form'),
        editModal: document.getElementById('edit-modal'),
        closeModalBtn: document.getElementById('close-modal'),
        bulkPriceModal: document.getElementById('bulk-price-modal'),
        bulkPriceForm: document.getElementById('bulk-price-form'),
        closeBulkModalBtn: document.getElementById('close-bulk-modal'),
        photoViewerModal: document.getElementById('photo-viewer-modal'),
        viewerImage: document.getElementById('viewer-image'),
        closeViewerModalBtn: document.getElementById('close-viewer-modal'),

        // Settings / Categories
        categoriesList: document.getElementById('categories-list'),
        sidebarCategoriesList: document.getElementById('sidebar-categories-list'),
        addCategoryModal: document.getElementById('add-category-modal'),
        addCategoryModalForm: document.getElementById('add-category-modal-form'),
        closeAddCatModalBtn: document.getElementById('close-add-cat-modal'),
        btnAddCategoryHeader: document.getElementById('btn-add-category-header'),
        categorySettingsModal: document.getElementById('category-settings-modal'),
        categorySettingsForm: document.getElementById('category-settings-form'),
        closeCatSettingsBtn: document.getElementById('close-cat-settings-modal'),
        btnDeleteCategory: document.getElementById('btn-delete-category'),

        // Quick Bill / Billing Elements
        btnModeQuick: document.getElementById('btn-mode-quick'),
        btnModeAdvance: document.getElementById('btn-mode-advance'),
        billItemGroup: document.getElementById('bill-item-group'),
        billItem: document.getElementById('bill-item'),
        billShadeGroup: document.getElementById('bill-shade-group'),
        billShade: document.getElementById('bill-shade'),
        billCartContainer: document.getElementById('quick-bill-cart'),
        billCategory: document.getElementById('bill-category'),
        billPrice: document.getElementById('bill-price'),
        billUnit: document.getElementById('bill-unit'),
        billQty: document.getElementById('bill-qty'),
        billGrandTotal: document.getElementById('bill-grand-total'),
        billPhone: document.getElementById('bill-customer-phone'),
        quickBillCheckoutForm: document.getElementById('quick-bill-checkout-form'),
        // Split Quantity Elements
        billQtyGroup: document.getElementById('bill-qty-group'),
        billQtyMain: document.getElementById('bill-qty-main'),
        btnQtyMinus: document.getElementById('btn-qty-minus'),
        btnQtyPlus: document.getElementById('btn-qty-plus'),
        meterMeasurementGroup: document.getElementById('meter-measurement-group'),
        billQtyMeasure: document.getElementById('bill-qty-measure'),
        btnMeasureMinus: document.getElementById('btn-measure-minus'),
        btnMeasurePlus: document.getElementById('btn-measure-plus'),
        btnUnitM: document.getElementById('btn-unit-m'),
        btnUnitCm: document.getElementById('btn-unit-cm'),
        smartQtyChips: document.getElementById('smart-qty-chips'),
        smartQtyDisplay: document.getElementById('smart-qty-display'),

        // Settings Panels
        settingsCategoryPanel: document.getElementById('settings-category-panel'),
        settingsBillPanel: document.getElementById('settings-bill-panel'),
        settingsStockPanel: document.getElementById('settings-stock-panel'),
        settingsBackupPanel: document.getElementById('settings-backup-panel'),
        
        // Bill Settings Panels & Navigation
        billSettingsHome: document.getElementById('bill-settings-home'),
        settingsBillChipsPanel: document.getElementById('settings-bill-chips-panel'),
        btnNavBillChips: document.getElementById('btn-nav-bill-chips'),
        btnBackBillSettings: document.getElementById('btn-back-bill-settings'),

        // Bill Settings Config
        settingsNewChipVal: document.getElementById('settings-new-chip-val'),
        btnAddBillChip: document.getElementById('btn-add-bill-chip'),
        settingsChipsList: document.getElementById('settings-chips-list'),
        btnAddToBill: document.getElementById('btn-add-to-bill'),

        // Calculator Elements
        calcMInput: document.getElementById('calc-m-input'),
        calcCmInput: document.getElementById('calc-cm-input'),
        calcQuickM: document.getElementById('calc-quick-m'),
        btnIncrements: document.querySelectorAll('.btn-increment'),
        btnChips: document.querySelectorAll('.btn-chip'),
        calcTotalDisplay: document.getElementById('calc-total-display'),
        meterCalcContainer: document.getElementById('meter-calculator-container'),

        // Form Fields (Dynamic)
        appTitle: document.getElementById('app-title'),
        btnShareWhatsapp: document.getElementById('btn-share-whatsapp'),
        totalValueAmount: document.getElementById('total-value-amount'),
        bottomNav: document.querySelector('.bottom-nav'),
        categoryFilters: document.getElementById('category-filters'),

        // Photo / Gallery Toggles
        addPhotoToggle: document.getElementById('add-photo-toggle'),
        addPhotoGroup: document.getElementById('add-photo-group'),
        editPhotoToggle: document.getElementById('edit-photo-toggle'),
        editPhotoGroup: document.getElementById('edit-photo-group'),
        shadeDetailsForm: document.getElementById('shade-details-form')
    };
}

window.Elements = Elements;
window.initElements = initElements;
