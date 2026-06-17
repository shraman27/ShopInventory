/**
 * Navigation Config and Logic
 * Handles screen switching, sidebar management, and back button behavior.
 */

const NAV_CONFIG = [
    { id: 'dashboard', label: 'Inventory', icon: 'inventory_2', inBottomNav: true, hideEntireBar: false, section: 'Quick Navigation' },
    { id: 'bill', label: 'Quick Bill', icon: 'receipt_long', inBottomNav: true, hideEntireBar: false, section: 'Quick Navigation' },
    { id: 'add', label: 'Add Item', icon: 'add_circle', inBottomNav: true, hideEntireBar: false, section: 'Quick Navigation' },
    { id: 'services', label: 'Services', icon: 'design_services', inBottomNav: true, hideEntireBar: false, section: 'Quick Navigation' },
    { id: 'khata', label: 'Khata', icon: 'menu_book', inBottomNav: true, hideEntireBar: false, section: 'Quick Navigation' },
    { id: 'orders', label: 'Orders', icon: 'shopping_cart', inBottomNav: false, hideEntireBar: true, section: 'Quick Navigation' },
    { id: 'settings', label: 'Settings', icon: 'settings', inBottomNav: false, hideEntireBar: true, section: 'Quick Navigation' },
    { id: 'history', label: 'Sales & Customers', icon: 'history', inBottomNav: false, hideEntireBar: true, section: 'Reports & Management' }
];

const HIDDEN_NAV_VIEWS = NAV_CONFIG.filter(item => item.hideEntireBar).map(item => item.id);

/**
 * Switches the current view of the application.
 */
function switchViewLogic(target, callbacks = {}, isBack = false) {
    // Force exit any active selection modes before switching tabs
    if (typeof window.exitCategorySelectionMode === 'function' && state.isCategorySelectionMode) window.exitCategorySelectionMode();
    if (typeof window.exitHistorySelectionMode === 'function') window.exitHistorySelectionMode();
    if (typeof window.exitSelectionMode === 'function') window.exitSelectionMode(); // For shade selection
    if (typeof window.exitKhataSelectionMode === 'function') window.exitKhataSelectionMode();

    const appContainer = document.querySelector('.app-container');
    const viewConfig = NAV_CONFIG.find(item => item.id === target);

    // Update History if not a back action
    if (!isBack && state.currentScreen !== target) {
        window.history.pushState({ screen: target }, '', `#${target}`);
    }

    if (appContainer) {
        if (viewConfig && viewConfig.hideEntireBar) {
            appContainer.classList.add('hide-nav');
        } else {
            appContainer.classList.remove('hide-nav');
        }
    }

    if (Elements.views) Elements.views.forEach(view => view.classList.remove('active'));

    if (Elements.navItems) {
        Elements.navItems.forEach(nav => {
            if (nav.getAttribute('data-target') === target) {
                nav.classList.add('active');
            } else {
                nav.classList.remove('active');
            }
        });
    }

    const sidebarItems = document.querySelectorAll('.sidebar-item');
    if (sidebarItems) {
        sidebarItems.forEach(item => {
            if (item.getAttribute('data-side-nav') === target) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    const targetView = document.getElementById(`view-${target}`);
    if (targetView) targetView.classList.add('active');

    if (typeof closeSidebar === 'function') closeSidebar(true);

    const isPrimaryTab = NAV_CONFIG.find(item => item.id === target && item.inBottomNav);

    if (isPrimaryTab) {
        if (Elements.btnBack) Elements.btnBack.style.display = 'none';
        if (Elements.hamburgerMenu) Elements.hamburgerMenu.style.display = 'block';
    } else {
        if (Elements.btnBack) {
            Elements.btnBack.style.display = 'block';
            const iconSpan = Elements.btnBack.querySelector('.material-icons-round');
            if (iconSpan) iconSpan.textContent = 'arrow_back';
        }
        if (Elements.hamburgerMenu) Elements.hamburgerMenu.style.display = 'none';
    }

    // Update State and Title
    state.currentScreen = target;
    
    // Call specific renders
    if (target === 'dashboard' && callbacks.renderDashboard) callbacks.renderDashboard();
    if (target === 'services' && typeof window.renderServiceJobs === 'function') window.renderServiceJobs();
    if (target === 'orders' && callbacks.renderOrders) callbacks.renderOrders(true);
    if (target === 'add') {
        if (callbacks.renderCategoryDropdowns) callbacks.renderCategoryDropdowns();
        
        // Auto-sync category from Dashboard filter
        const addCatSelect = document.getElementById('add-category');
        if (addCatSelect && state.currentCategoryFilter && state.currentCategoryFilter !== 'All') {
            addCatSelect.value = state.currentCategoryFilter;
        }

        if (callbacks.handleCategorySelect) setTimeout(() => callbacks.handleCategorySelect('add'), 50);
    }
    if (target === 'settings' && callbacks.showSettingsSection) callbacks.showSettingsSection('home');
    if (target === 'khata' && typeof window.renderKhataDashboard === 'function') window.renderKhataDashboard();
    if (target === 'bill' && typeof window.populateBillPartySelect === 'function') window.populateBillPartySelect();
    if (target === 'history' && typeof window.initHistoryView === 'function') window.initHistoryView();

    const btnSettings = document.getElementById('btn-settings');
    if (btnSettings) btnSettings.style.display = target === 'settings' ? 'none' : 'flex';

    let title = 'Shop Inventory';
    switch (target) {
        case 'add': title = 'Add Item'; break;
        case 'orders': title = 'Low Stock Orders'; break;
        case 'khata': title = 'Khata (Ledger)'; break;
        case 'settings': title = 'Settings'; break;
        case 'bill': title = 'Shop Billing'; break;
        case 'services': title = 'Shop Service'; break;
        case 'history': title = 'Sales & Customers'; break;
    }
    const titleEl = document.getElementById('app-title');
    if (titleEl) titleEl.textContent = title;
}

/**
 * The Master Back Navigation Controller
 * Everything in the app that wants to go "back" should call history.back()
 * and this listener will decide WHAT to close or where to go.
 */
let isNavigating = false;

window.addEventListener('popstate', (e) => {
    if (isNavigating) return;
    isNavigating = true;

    // 0. Priority: Exit Selection Modes first
    let selectionCanceled = false;
    if (state.isCategorySelectionMode && typeof window.exitCategorySelectionMode === 'function') {
        window.exitCategorySelectionMode();
        selectionCanceled = true;
    }
    const catBar = document.getElementById('category-selection-bar');
    if (catBar && catBar.style.display === 'flex' && typeof window.exitCategorySelectionMode === 'function') {
        window.exitCategorySelectionMode();
        selectionCanceled = true;
    }
    const shadeBar = document.getElementById('selection-toolbar');
    if (shadeBar && shadeBar.style.display === 'flex' && typeof window.exitSelectionMode === 'function') {
        window.exitSelectionMode();
        selectionCanceled = true;
    }
    const histBar = document.getElementById('history-selection-bar');
    if (histBar && histBar.style.display === 'flex' && typeof window.exitHistorySelectionMode === 'function') {
        window.exitHistorySelectionMode();
        selectionCanceled = true;
    }

    if (selectionCanceled) {
        // Stop going back, just exit the mode
        window.history.pushState({ screen: state.currentScreen }, '', `#${state.currentScreen}`);
        setTimeout(() => { isNavigating = false; }, 50);
        return;
    }

    // 1. Priority: Close active modals
    const activeModals = document.querySelectorAll('.modal.active');
    if (activeModals.length > 0) {
        const lastModal = Array.from(activeModals).pop();
        if (typeof window.closeModal === 'function') {
            window.closeModal(lastModal.id, true);
        } else {
            lastModal.classList.remove('active');
            document.body.classList.remove('modal-open');
        }
        setTimeout(() => { isNavigating = false; }, 50);
        return;
    }

    // 2. Priority: Close Sidebar
    if (Elements.sidebar && Elements.sidebar.classList.contains('active')) {
        closeSidebar(true);
        setTimeout(() => { isNavigating = false; }, 50);
        return;
    }

    // 3. Priority: Close Khata Ledger
    const partyLedger = document.getElementById('khata-party-ledger');
    if (partyLedger && partyLedger.classList.contains('open')) {
        if (typeof window.closePartyLedger === 'function') {
            window.closePartyLedger(true);
        } else {
            partyLedger.classList.remove('open');
            setTimeout(() => { partyLedger.style.display = 'none'; }, 300);
        }
        setTimeout(() => { isNavigating = false; }, 50);
        return;
    }

    // 4. Priority: Handle Settings Sub-panels
    if (e.state && e.state.settingsPanel) {
        switchViewLogic('settings', {
            renderDashboard: window.renderDashboard,
            renderOrders: window.renderOrders,
            renderCategoryDropdowns: window.renderCategoryDropdowns,
            handleCategorySelect: window.handleCategorySelect,
            showSettingsSection: window.showSettingsSection
        }, true);
        if (typeof window.showSettingsSection === 'function') {
            window.showSettingsSection(e.state.settingsPanel, true);
        }
        setTimeout(() => { isNavigating = false; }, 50);
        return;
    }

    // 5. Default: Switch Screen based on history state
    if (e.state && e.state.screen) {
        switchViewLogic(e.state.screen, {
            renderDashboard: window.renderDashboard,
            renderOrders: window.renderOrders,
            renderCategoryDropdowns: window.renderCategoryDropdowns,
            handleCategorySelect: window.handleCategorySelect,
            showSettingsSection: window.showSettingsSection
        }, true);
    } else {
        // No state? Default to dashboard
        switchViewLogic('dashboard', {
            renderDashboard: window.renderDashboard,
            renderOrders: window.renderOrders,
            renderCategoryDropdowns: window.renderCategoryDropdowns,
            handleCategorySelect: window.handleCategorySelect,
            showSettingsSection: window.showSettingsSection
        }, true);
    }
    
    setTimeout(() => { isNavigating = false; }, 50);
});

/**
 * Sidebar Toggle Logic
 */
function openSidebar() {
    if (Elements.sidebar) Elements.sidebar.classList.add('active');
    if (Elements.sidebarOverlay) Elements.sidebarOverlay.classList.add('active');
    window.history.pushState({ sidebarOpen: true }, '');
}

function closeSidebar(fromHistory = false) {
    if (Elements.sidebar) Elements.sidebar.classList.remove('active');
    if (Elements.sidebarOverlay) Elements.sidebarOverlay.classList.remove('active');
    if (!fromHistory && window.history.state && window.history.state.sidebarOpen) {
        window.history.back();
    }
}

/**
 * Header Back Button Handler
 */
function handleBackNavigationLogic() {
    window.history.back();
}

/**
 * Renders the application navigation bars based on NAV_CONFIG.
 */
function renderAppNavigation() {
    const bottomNavContainer = document.querySelector('.bottom-nav');
    if (bottomNavContainer) {
        const bottomNavItems = NAV_CONFIG.filter(item => item.inBottomNav);
        bottomNavContainer.innerHTML = bottomNavItems.map((item, index) => `
            <button class="nav-item ${index === 0 ? 'active' : ''}" data-target="${item.id}">
                <div class="nav-icon-wrapper">
                    <span class="material-icons-round">${item.icon}</span>
                </div>
                <span class="nav-label">${item.label}</span>
            </button>
        `).join('');
    }

    const sidebar = document.querySelector('#sidebar');
    if (sidebar) {
        // Group by section
        const sections = {};
        NAV_CONFIG.forEach(item => {
            const secName = item.section || 'Quick Navigation';
            if (!sections[secName]) sections[secName] = [];
            sections[secName].push(item);
        });

        const shopName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorShop';
        let sidebarHtml = `
            <div class="sidebar-header">
                <div class="shop-avatar"><span class="material-icons-round">storefront</span></div>
                <div class="shop-info">
                    <div style="display: flex; align-items: center; gap: 4px;">
                        <h2 id="sidebar-shop-name">${shopName}</h2>
                        <span class="material-icons-round" id="btn-edit-shop-name" style="font-size: 14px; cursor: pointer; color: var(--md-sys-color-primary);" title="Edit Shop Name">edit</span>
                    </div>
                    <p>Inventory Manager</p>
                </div>
            </div>`;

        Object.keys(sections).forEach(secName => {
            sidebarHtml += `
                <div class="sidebar-section">
                    <h3 class="sidebar-title">${secName}</h3>
                    ${sections[secName].map(item => `
                        <button class="sidebar-item" data-side-nav="${item.id}">
                            <span class="material-icons-round">${item.icon}</span> ${item.label}
                        </button>
                    `).join('')}
                </div>`;
        });

        // Add Categories Section
        sidebarHtml += `
            <div class="sidebar-section">
                <div class="sidebar-title toggle-header" id="sidebar-cat-toggle" 
                     style="display: flex; justify-content: space-between; align-items: center; cursor: pointer; padding-right: 12px;">
                    <span>Shop Categories</span>
                    <span class="material-icons-round arrow-icon" style="transition: transform 0.3s ease;">expand_more</span>
                </div>
                <div id="sidebar-categories-list" class="collapsible-content" style="overflow-y: auto; overflow-x: hidden; transition: max-height 0.4s ease;"></div>
            </div>`;

        sidebar.innerHTML = sidebarHtml;
        
        // Re-attach listeners for sidebar items
        const sidebarItems = sidebar.querySelectorAll('.sidebar-item');
        sidebarItems.forEach(item => {
            item.onclick = () => {
                const target = item.getAttribute('data-side-nav');
                if (typeof window.switchView === 'function') window.switchView(target);
            };
        });

        // Re-attach Category Accordion
        const catToggle = sidebar.querySelector('#sidebar-cat-toggle');
        const catList = sidebar.querySelector('#sidebar-categories-list');
        if (catToggle && catList) {
            catToggle.onclick = () => {
                const arrow = catToggle.querySelector('.arrow-icon');
                const isCollapsed = catList.style.maxHeight === '0px' || !catList.style.maxHeight;
                if (isCollapsed) {
                    catList.style.maxHeight = '600px';
                    if (arrow) arrow.style.transform = 'rotate(0deg)';
                } else {
                    catList.style.maxHeight = '0px';
                    if (arrow) arrow.style.transform = 'rotate(-90deg)';
                }
            };
            catList.style.maxHeight = '0px'; 
        }
        
        if (typeof window.renderSidebarCategories === 'function') window.renderSidebarCategories();

        // Attach editable shop name logic via pencil icon
        const btnEditShopName = sidebar.querySelector('#btn-edit-shop-name');
        if (btnEditShopName) {
            btnEditShopName.addEventListener('click', () => {
                const currentName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorShop';
                const newName = prompt('Enter new shop name:', currentName);
                if (newName !== null && newName.trim() !== '') {
                    if (typeof SettingsService !== 'undefined') {
                        SettingsService.saveSettings({ shopName: newName.trim() });
                        const shopNameEl = sidebar.querySelector('#sidebar-shop-name');
                        if (shopNameEl) shopNameEl.textContent = newName.trim();
                        if (typeof showSnackbar === 'function') showSnackbar('Shop Name Updated');
                    }
                }
            });
        }
    }
    
    Elements.navItems = document.querySelectorAll('.nav-item');
}

/**
 * Filter items by category from the sidebar.
 */
function filterByCategoryFromSidebarLogic(category, renderMethods = {}) {
    state.currentCategoryFilter = category;
    if (renderMethods.renderCategoryFilters) renderMethods.renderCategoryFilters();
    if (renderMethods.renderDashboard) renderMethods.renderDashboard();
    closeSidebar(true);
    if (state.currentScreen !== 'dashboard') {
        switchViewLogic('dashboard', renderMethods);
    }
}

// Global Modal Handlers (Pushes history)
function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('active');
    document.body.classList.add('modal-open');
    window.history.pushState({ modalOpen: id }, '');
}

function closeModal(id, fromHistory = false) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('active');
    const activeModals = document.querySelectorAll('.modal.active');
    if (activeModals.length === 0) document.body.classList.remove('modal-open');
    if (!fromHistory && window.history.state && window.history.state.modalOpen === id) {
        window.history.back();
    }
}

// Global Exports
window.switchViewLogic = switchViewLogic;
window.openSidebar = openSidebar;
window.closeSidebar = closeSidebar;
window.renderAppNavigation = renderAppNavigation;
window.handleBackNavigationLogic = handleBackNavigationLogic;
window.filterByCategoryFromSidebarLogic = filterByCategoryFromSidebarLogic;
window.openModal = openModal;
window.closeModal = closeModal;
