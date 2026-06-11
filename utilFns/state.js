/**
 * Global App State
 * Holds the application's reactive state that is shared between modules.
 */

const state = {
    // Navigation & Screen State
    currentScreen: 'dashboard',
    currentCategoryFilter: 'All',
    currentSearchQuery: '',
    currentCategorySearch: '',
    currentSettingsSection: 'home',

    // Category Selection Mode State
    isCategorySelectionMode: false,
    selectedCategoryIds: new Set(),

    // Order Selection Mode State
    isOrderSelectionMode: false,
    selectedOrders: new Set(),

    // Global Add Item Gallery State
    tempAddPhotos: [],
    tempAddOriginalPhoto: null,

    // Sub-item / Shade Management State
    isSelectionMode: false,
    selectedShades: new Set(), // Format: "itemId-shadeIndex"
    longPressTimer: null,
    activeLongPressItem: null, // { itemId, shadeIndex }
    activeSelectionItemId: null, // Tracks which parent item is being multi-edited

    // Bulk Shade Extraction State
    tempExtractedColors: [],

    // Auto-Scroll State
    scrollInterval: null
};

window.state = state;
