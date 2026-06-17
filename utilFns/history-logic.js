/**
 * History Logic Module
 * Manages the UI for Sales History and Customer Profiles.
 */

window.initHistoryView = function (tab = 'invoices') {
    console.log("📜 Initializing History View...");

    // Default Tab
    window.switchHistoryTab(tab);

    // Render Stats
    window.renderHistoryStats();
};

window.switchHistoryTab = function (tab) {
    const invTab = document.getElementById('tab-invoices');
    const custTab = document.getElementById('tab-customers');
    const invList = document.getElementById('history-invoice-list');
    const custList = document.getElementById('history-customer-list');

    if (tab === 'invoices') {
        if (invTab) invTab.classList.add('active');
        if (custTab) custTab.classList.remove('active');
        if (invList) invList.style.display = 'block';
        if (custList) custList.style.display = 'none';
        window.renderInvoiceList();
    } else {
        if (invTab) invTab.classList.remove('active');
        if (custTab) custTab.classList.add('active');
        if (invList) invList.style.display = 'none';
        if (custList) custList.style.display = 'block';
        window.renderCustomerList();
    }
}
let selectedInvoices = new Set();
let selectedCustomers = new Set();
let isHistorySelectionMode = false;
let historyActiveTab = 'invoices';
let longPressTimer;
let currentInvoiceForDetails = null;

// PROFESSIONAL MULTI-FIELD EDIT MODAL
window.openCustomEditModal = function (title, name, phone, callback) {
    const modal = document.getElementById('custom-edit-modal');
    const titleEl = document.getElementById('ce-title');
    const nameEl = document.getElementById('ce-name');
    const phoneEl = document.getElementById('ce-phone');
    const btnSave = document.getElementById('ce-save');
    const btnCancel = document.getElementById('ce-cancel');

    if (!modal) return;

    titleEl.textContent = title;
    nameEl.value = name || "";
    phoneEl.value = phone || "";

    window.openModal('custom-edit-modal');
    setTimeout(() => nameEl.focus(), 300);

    btnSave.onclick = () => {
        const n = nameEl.value.trim();
        const p = phoneEl.value.trim();
        window.closeModal('custom-edit-modal');
        if (callback) callback(n, p);
    };

    btnCancel.onclick = () => {
        window.closeModal('custom-edit-modal');
    };
};

window.renderHistoryStats = function (dateFilter = window.historyDateFilter || 'all') {
    const statsContainer = document.getElementById('history-stats-container');
    if (!statsContainer) return;

    const stats = HistoryService.getStats();

    // Calculate the dynamic filtered total for the 3rd card
    const invoices = HistoryService.getInvoices();
    let filteredTotal = 0;
    let filteredLabel = 'Yearly Total';

    if (dateFilter !== 'all') {
        const now = new Date();
        const limit = new Date(now);
        if (dateFilter === '1d') { limit.setDate(now.getDate() - 1); filteredLabel = '24h Total'; }
        else if (dateFilter === '7d') { limit.setDate(now.getDate() - 7); filteredLabel = '7 Days Total'; }
        else if (dateFilter === '15d') { limit.setDate(now.getDate() - 15); filteredLabel = '15 Days Total'; }
        else if (dateFilter === '3m') { limit.setMonth(now.getMonth() - 3); filteredLabel = '3 Months Total'; }
        else if (dateFilter === '6m') { limit.setMonth(now.getMonth() - 6); filteredLabel = '6 Months Total'; }
        else if (dateFilter === '12m') { limit.setMonth(now.getMonth() - 12); filteredLabel = 'Yearly Total'; }

        filteredTotal = invoices.filter(inv => new Date(inv.createdAt) >= limit)
            .reduce((s, inv) => s + (parseFloat(inv.total) || 0), 0);
    } else {
        filteredTotal = stats.yearly;
        filteredLabel = 'Yearly Total';
    }

    const cards = [
        { label: 'Today Sales', value: stats.daily, icon: 'today', color: 'var(--custom-color-info)' },
        { label: 'This Week', value: stats.weekly, icon: 'calendar_view_week', color: 'var(--custom-color-success)' },
        { label: filteredLabel, value: filteredTotal, icon: 'analytics', color: 'var(--custom-color-warning)' }
    ];

    statsContainer.innerHTML = cards.map(card => `
        <div style="min-width: 140px; background: var(--md-sys-color-surface); padding: 16px; border-radius: 16px; border: 1.5px solid var(--md-sys-color-surface-variant); scroll-snap-align: start; flex-shrink: 0;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                <span class="material-icons-round" style="font-size: 18px; color: ${card.color};">${card.icon}</span>
                <span style="font-size: 11px; font-weight: 700; color: var(--md-sys-color-outline); text-transform: uppercase;">${card.label}</span>
            </div>
            <div style="font-size: 18px; font-weight: 900; color: var(--md-sys-color-on-surface);">₹${card.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
    `).join('');
};

window.renderInvoiceList = function (searchQuery = '', dateFilter = 'all') {
    const container = document.getElementById('history-invoice-list');
    if (!container) return;

    let invoices = HistoryService.getInvoices();

    // Apply Date Filter
    if (dateFilter !== 'all') {
        const now = new Date();
        const limit = new Date(now);
        if (dateFilter === '1d') limit.setDate(now.getDate() - 1);
        else if (dateFilter === '7d') limit.setDate(now.getDate() - 7);
        else if (dateFilter === '15d') limit.setDate(now.getDate() - 15);
        else if (dateFilter === '3m') limit.setMonth(now.getMonth() - 3);
        else if (dateFilter === '6m') limit.setMonth(now.getMonth() - 6);
        else if (dateFilter === '12m') limit.setMonth(now.getMonth() - 12);

        invoices = invoices.filter(inv => new Date(inv.createdAt) >= limit);
    }

    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        invoices = invoices.filter(inv =>
            (inv.customerName && inv.customerName.toLowerCase().includes(q)) ||
            (inv.customerPhone && inv.customerPhone.includes(q)) ||
            (inv.type && inv.type.toLowerCase().includes(q))
        );
    }

    // Sort by latest invoice first
    invoices.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (invoices.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--md-sys-color-outline);">No invoices found.</div>`;
        return;
    }

    container.innerHTML = invoices.map(inv => {
        const dateObj = new Date(inv.createdAt);
        const dateStr = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const isSelected = selectedInvoices.has(inv.id);

        return `
            <div class="history-item-card ${isSelected ? 'selected' : ''}" 
                 data-id="${inv.id}"
                 onmousedown="window.startHistoryLongPress('${inv.id}')"
                 onmouseup="window.cancelHistoryLongPress()"
                 onmouseleave="window.cancelHistoryLongPress()"
                 ontouchstart="window.startHistoryLongPress('${inv.id}')"
                 ontouchend="window.cancelHistoryLongPress()"
                 onclick="window.handleHistoryClick('${inv.id}')"
                 style="background: ${isSelected ? 'var(--md-sys-color-primary-container)' : 'var(--md-sys-color-surface)'}; border-radius: 16px; padding: 16px; margin-bottom: 12px; border: 1.5px solid ${isSelected ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-surface-variant)'}; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s; position: relative; overflow: hidden;">
                
                ${isSelected ? `<div style="position: absolute; top: 0; right: 0; background: var(--md-sys-color-primary); color: var(--md-sys-color-surface); padding: 2px 8px; border-radius: 0 0 0 12px;"><span class="material-icons-round" style="font-size: 14px;">check</span></div>` : ''}

                <div style="display: flex; gap: 14px; align-items: center;">
                    <div style="width: 44px; height: 44px; border-radius: 12px; background: ${inv.type === 'Quick' ? 'var(--custom-color-info-container)' : 'var(--md-sys-color-surface-container)'}; color: ${inv.type === 'Quick' ? 'var(--custom-color-info)' : 'var(--md-sys-color-primary)'}; display: flex; align-items: center; justify-content: center;">
                        <span class="material-icons-round">${inv.type === 'Quick' ? 'receipt_long' : 'design_services'}</span>
                    </div>
                    <div>
                        <div style="font-weight: 800; font-size: 15px;">${inv.customerName || 'Walk-in Customer'}</div>
                        <div style="font-size: 12px; color: var(--md-sys-color-outline);">${dateStr} • ${timeStr}</div>
                    </div>
                </div>
                <div style="text-align: right;">
                    <div style="font-weight: 900; font-size: 16px; color: var(--md-sys-color-primary);">₹${inv.total.toFixed(2)}</div>
                    <div style="font-size: 10px; font-weight: 700; color: ${inv.balance > 0 ? 'var(--custom-color-danger)' : 'var(--custom-color-success)'}; text-transform: uppercase;">
                        ${inv.balance > 0 ? 'Pending' : 'Paid'}
                    </div>
                </div>
            </div>
        `;
    }).join('');
};

window.renderCustomerList = function (searchQuery = '', dateFilter = 'all') {
    const container = document.getElementById('history-customer-list');
    if (!container) return;

    let customers = CustomerService.getCustomers();

    // Apply Date Filter
    if (dateFilter !== 'all') {
        const now = new Date();
        const limit = new Date(now);
        if (dateFilter === '1d') limit.setDate(now.getDate() - 1);
        else if (dateFilter === '7d') limit.setDate(now.getDate() - 7);
        else if (dateFilter === '15d') limit.setDate(now.getDate() - 15);
        else if (dateFilter === '3m') limit.setMonth(now.getMonth() - 3);
        else if (dateFilter === '6m') limit.setMonth(now.getMonth() - 6);
        else if (dateFilter === '12m') limit.setMonth(now.getMonth() - 12);

        customers = customers.filter(c => {
            const dateStr = c.lastVisit || c.createdAt;
            if (!dateStr) return false;
            return new Date(dateStr) >= limit;
        });
    }

    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        customers = customers.filter(c =>
            c.name.toLowerCase().includes(q) ||
            c.phone.includes(q)
        );
    }

    // Sort customers by last visit / most recent activity
    customers.sort((a, b) => {
        const dateA = new Date(a.lastVisit || a.createdAt || 0);
        const dateB = new Date(b.lastVisit || b.createdAt || 0);
        return dateB - dateA;
    });

    if (customers.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--md-sys-color-outline);">No customers found.</div>`;
        return;
    }

    container.innerHTML = customers.map(c => {
        const isSelected = selectedCustomers.has(c.id);
        return `
            <div class="history-item-card ${isSelected ? 'selected' : ''}" 
                 data-id="${c.id}"
                 onmousedown="window.startHistoryLongPress('${c.id}')"
                 onmouseup="window.cancelHistoryLongPress()"
                 onmouseleave="window.cancelHistoryLongPress()"
                 ontouchstart="window.startHistoryLongPress('${c.id}')"
                 ontouchend="window.cancelHistoryLongPress()"
                 onclick="window.handleHistoryClick('${c.id}')"
                 style="background: ${isSelected ? 'var(--md-sys-color-primary-container)' : 'var(--md-sys-color-surface)'}; border-radius: 16px; padding: 16px; margin-bottom: 12px; border: 1.5px solid ${isSelected ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-surface-variant)'}; display: flex; justify-content: space-between; align-items: center; position: relative;">
                
                ${isSelected ? `<div style="position: absolute; top: 0; right: 0; background: var(--md-sys-color-primary); color: var(--md-sys-color-surface); padding: 2px 8px; border-radius: 0 0 0 12px;"><span class="material-icons-round" style="font-size: 14px;">check</span></div>` : ''}

                <div style="display: flex; gap: 14px; align-items: center;">
                    <div style="width: 44px; height: 44px; border-radius: 22px; background: var(--md-sys-color-primary-container); color: var(--md-sys-color-primary); display: flex; align-items: center; justify-content: center; font-weight: 800;">
                        ${c.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <div style="font-weight: 800; font-size: 15px;">${c.name}</div>
                        <div style="font-size: 12px; color: var(--md-sys-color-outline);">${c.phone}</div>
                    </div>
                </div>
                <div style="text-align: right;">
                    <div style="font-weight: 700; font-size: 12px; color: var(--md-sys-color-on-surface-variant);">Total Visits</div>
                    <div style="font-weight: 900; font-size: 16px;">${c.visitCount || 1}</div>
                </div>
            </div>
        `;
    }).join('');
};

window.historyDateFilter = 'all';

window.showHistoryFilterSheet = function () {
    const overlay = document.getElementById('history-filter-sheet-overlay');
    const box = document.getElementById('history-filter-box');
    const filterBtn = document.querySelector('#view-history .search-filter-bar .btn-icon-only');

    if (overlay && box && filterBtn) {
        const btnRect = filterBtn.getBoundingClientRect();
        box.style.top = (btnRect.bottom + 6) + 'px';
        box.style.right = (window.innerWidth - btnRect.right) + 'px';
        overlay.classList.add('active');
    }
};

window.hideHistoryFilterSheet = function () {
    const overlay = document.getElementById('history-filter-sheet-overlay');
    if (overlay) overlay.classList.remove('active');
};

window.setHistoryDateFilter = function (filter) {
    window.historyDateFilter = filter;

    // Update UI
    const filters = document.querySelectorAll('#history-date-filters .filter-chip');
    if (filters) {
        filters.forEach(btn => btn.classList.remove('active'));
        const activeBtn = Array.from(filters).find(btn => btn.getAttribute('data-filter') === filter);
        if (activeBtn) activeBtn.classList.add('active');
    }

    window.filterHistoryList();
};

window.switchHistoryTab = function (tab) {
    historyActiveTab = tab;
    document.getElementById('tab-invoices').classList.toggle('active', tab === 'invoices');
    document.getElementById('tab-customers').classList.toggle('active', tab === 'customers');
    document.getElementById('history-invoice-list').style.display = tab === 'invoices' ? 'block' : 'none';
    document.getElementById('history-customer-list').style.display = tab === 'customers' ? 'block' : 'none';

    // Clear selection when switching tabs
    window.exitHistorySelectionMode();
    window.filterHistoryList();
};

window.filterHistoryList = function () {
    const query = document.getElementById('history-search-input').value;
    const dateFilter = window.historyDateFilter || 'all';

    // Sync stats with filter
    window.renderHistoryStats(dateFilter);

    if (historyActiveTab === 'invoices') {
        window.renderInvoiceList(query, dateFilter);
    } else {
        window.renderCustomerList(query, dateFilter);
    }
};



window.openInvoiceDetails = function (id) {
    const inv = HistoryService.getInvoices().find(i => i.id === id);
    if (!inv) return;
    currentInvoiceForDetails = inv;

    const modal = document.getElementById('invoice-details-modal');
    const content = document.getElementById('idm-content');
    const title = document.getElementById('idm-invoice-id');
    const badge = document.getElementById('idm-type-badge');

    title.textContent = `Invoice #${inv.id.split('-')[1] || inv.id.slice(-4)}`;
    badge.textContent = inv.type.toUpperCase();
    badge.style.background = inv.type === 'Quick' ? 'var(--custom-color-info-container)' : 'var(--md-sys-color-surface-container)';
    badge.style.color = inv.type === 'Quick' ? 'var(--custom-color-info)' : 'var(--md-sys-color-primary)';

    content.innerHTML = `
        <div style="background: var(--md-sys-color-surface); padding: 20px; border-radius: 0 0 24px 24px; border-bottom: 1px solid var(--md-sys-color-surface-variant);">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                <div>
                    <div style="font-size: 12px; color: var(--md-sys-color-outline); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Customer</div>
                    <div style="font-size: 18px; font-weight: 900;">${inv.customerName || 'Walk-in'}</div>
                    <div style="font-size: 14px; color: var(--md-sys-color-on-surface-variant);">${inv.customerPhone || 'No contact'}</div>
                </div>
                <div style="text-align: right;">
                    <div style="font-size: 12px; color: var(--md-sys-color-outline); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Date</div>
                    <div style="font-size: 14px; font-weight: 700;">${new Date(inv.createdAt).toLocaleDateString()}</div>
                    <div style="font-size: 12px; color: var(--md-sys-color-on-surface-variant);">${new Date(inv.createdAt).toLocaleTimeString()}</div>
                </div>
            </div>
            
            <div style="background: var(--md-sys-color-surface-container); border-radius: 12px; padding: 12px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--md-sys-color-outline); text-transform: uppercase; margin-bottom: 10px;">Items Summary</div>
                ${inv.items.map(item => `
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <div style="flex: 1;">
                            <div style="font-size: 14px; font-weight: 700;">${item.displayName || item.name}</div>
                            <div style="font-size: 12px; color: var(--md-sys-color-outline);">${item.qty} ${item.unit || ''} × ₹${item.price}</div>
                        </div>
                        <div style="font-weight: 800; font-size: 14px;">₹${(item.total || (item.qty * item.price)).toFixed(2)}</div>
                    </div>
                `).join('')}
            </div>
        </div>
        
        <div style="padding: 20px;">
            <div style="background: var(--md-sys-color-surface); border-radius: 20px; padding: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <span style="color: var(--md-sys-color-on-surface-variant); font-weight: 600;">Sub-Total</span>
                    <span style="font-weight: 700;">₹${(inv.originalTotal || inv.total).toFixed(2)}</span>
                </div>
                ${inv.discount > 0 ? `
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px; color: var(--custom-color-danger);">
                    <span style="font-weight: 600;">Discount</span>
                    <span style="font-weight: 700;">- ₹${inv.discount.toFixed(2)}</span>
                </div>
                ` : ''}
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px; padding-top: 8px; border-top: 1px solid var(--md-sys-color-surface-variant);">
                    <span style="color: var(--md-sys-color-on-surface); font-weight: 800; font-size: 15px;">Final Amount</span>
                    <span style="font-weight: 900; font-size: 18px; color: var(--md-sys-color-primary);">₹${inv.total.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <span style="color: var(--md-sys-color-on-surface-variant); font-weight: 600;">Payment Mode</span>
                    <span style="font-weight: 700; color: var(--md-sys-color-on-surface);">${inv.paymentMode || 'Cash'}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <span style="color: var(--custom-color-success); font-weight: 600;">Received</span>
                    <span style="font-weight: 900; color: var(--custom-color-success);">₹${inv.paid.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-top: 10px; border-top: 1px dashed var(--md-sys-color-outline-variant);">
                    <span style="font-weight: 800; color: ${inv.balance > 0 ? 'var(--custom-color-danger)' : 'var(--md-sys-color-on-surface-variant)'};">Balance Due</span>
                    <span style="font-weight: 900; color: ${inv.balance > 0 ? 'var(--custom-color-danger)' : 'var(--md-sys-color-on-surface-variant)'};">₹${inv.balance.toFixed(2)}</span>
                </div>
            </div>
        </div>
    `;

    const editBtn = document.getElementById('idm-edit-btn');
    if (editBtn) {
        editBtn.onclick = () => {
            window.openCustomEditModal("Edit Invoice Info", inv.customerName, inv.customerPhone, (newName, newPhone) => {
                if (newName === "" && newPhone === "") return;

                const success = HistoryService.updateInvoice(inv.id, {
                    customerName: newName,
                    customerPhone: newPhone
                });

                if (success) {
                    window.showSnackbar("Invoice info updated");
                    window.openInvoiceDetails(inv.id);
                    window.filterHistoryList();
                }
            });
        };
    }

    window.openModal('invoice-details-modal');
};

window.openCustomerProfile = function (phone) {
    const customer = CustomerService.getCustomers().find(c => c.phone === phone);
    if (!customer) return;

    const modal = document.getElementById('customer-details-modal');
    const infoSection = document.getElementById('cdm-info-section');
    const historyList = document.getElementById('cdm-history-list');

    // Info
    infoSection.innerHTML = `
        <div style="display: flex; align-items: center; gap: 20px;">
            <div style="width: 70px; height: 70px; border-radius: 35px; background: var(--md-sys-color-primary-container); color: var(--md-sys-color-primary); display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 900;">
                ${customer.name.charAt(0).toUpperCase()}
            </div>
            <div style="flex: 1;">
                <h2 style="margin: 0; font-size: 22px; font-weight: 900;">${customer.name}</h2>
                <div style="display: flex; align-items: center; gap: 4px; color: var(--md-sys-color-on-surface-variant); font-size: 14px; margin-top: 4px;">
                    <span class="material-icons-round" style="font-size: 16px;">phone</span>
                    ${customer.phone}
                </div>
                <div style="display: flex; gap: 10px; margin-top: 12px;">
                    <div style="background: var(--md-sys-color-surface-container); padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; color: var(--text-secondary);">
                        ${customer.visitCount || 1} Visits
                    </div>
                    <div style="background: var(--custom-color-success-container); padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; color: var(--custom-color-success);">
                        ₹${customer.totalSpent.toFixed(0)} Total
                    </div>
                </div>
            </div>
        </div>
    `;

    // History
    const invoices = HistoryService.getInvoices().filter(inv => inv.customerPhone === phone);
    invoices.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (invoices.length === 0) {
        historyList.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--md-sys-color-outline);">No billing history.</div>`;
    } else {
        historyList.innerHTML = invoices.map(inv => `
            <div style="background: var(--md-sys-color-surface-container); border-radius: 12px; padding: 14px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;"
                 onclick="window.openInvoiceDetails('${inv.id}')">
                <div>
                    <div style="font-weight: 800; font-size: 14px;">${inv.type} Bill #${inv.id.split('-')[1] || inv.id.slice(-4)}</div>
                    <div style="font-size: 11px; color: var(--md-sys-color-outline);">${new Date(inv.createdAt).toLocaleDateString()}</div>
                </div>
                <div style="font-weight: 900; color: var(--md-sys-color-primary);">₹${inv.total.toFixed(2)}</div>
            </div>
        `).join('');
    }

    // Edit Profile Logic
    const editProfileBtn = document.getElementById('cdm-edit-profile-btn');
    if (editProfileBtn) {
        editProfileBtn.onclick = () => {
            window.openCustomEditModal("Edit Profile", customer.name, customer.phone, (newName, newPhone) => {
                if (newName === "" && newPhone === "") return;

                const success = CustomerService.updateCustomer(customer.id, {
                    name: newName,
                    phone: newPhone
                });

                if (success) {
                    window.showSnackbar("Profile updated successfully");
                    window.openCustomerProfile(newPhone || customer.phone); // Refresh current view
                    window.filterHistoryList(); // Refresh list in background
                }
            });
        };
    }

    window.openModal('customer-details-modal');
};

// ==========================================
// SELECTION & LONG PRESS LOGIC
// ==========================================

window.startHistoryLongPress = function (id) {
    if (isHistorySelectionMode) return;
    longPressTimer = setTimeout(() => {
        if (historyActiveTab === 'invoices') {
            window.showHistoryActionSheet(id);
        } else {
            window.showCustomerActionSheet(id);
        }
    }, 600);
};

window.cancelHistoryLongPress = function () {
    clearTimeout(longPressTimer);
};

window.handleHistoryClick = function (id) {
    if (isHistorySelectionMode) {
        window.toggleHistoryItemSelection(id);
    } else {
        // Just open the details
        if (historyActiveTab === 'invoices') {
            window.openInvoiceDetails(id);
        } else {
            const cust = CustomerService.getCustomers().find(c => c.id === id);
            if (cust) window.openCustomerProfile(cust.phone);
        }
    }
};

window.toggleHistoryItemSelection = function (id) {
    const set = historyActiveTab === 'invoices' ? selectedInvoices : selectedCustomers;
    if (set.has(id)) {
        set.delete(id);
    } else {
        set.add(id);
    }

    if (set.size === 0) {
        window.exitHistorySelectionMode();
    } else {
        window.updateHistorySelectionBar();
        window.filterHistoryList();
    }
};

window.enterHistorySelectionMode = function (initialId) {
    isHistorySelectionMode = true;
    selectedInvoices.clear();
    selectedCustomers.clear();

    if (initialId) {
        if (historyActiveTab === 'invoices') selectedInvoices.add(initialId);
        else selectedCustomers.add(initialId);
    }

    document.getElementById('history-selection-bar').style.display = 'flex';
    window.updateHistorySelectionBar();
    window.filterHistoryList();
};

window.exitHistorySelectionMode = function () {
    isHistorySelectionMode = false;
    selectedInvoices.clear();
    selectedCustomers.clear();
    document.getElementById('history-selection-bar').style.display = 'none';
    window.filterHistoryList();
};

window.updateHistorySelectionBar = function () {
    const count = historyActiveTab === 'invoices' ? selectedInvoices.size : selectedCustomers.size;
    document.getElementById('history-selection-count').textContent = count;
};

// ACTION SHEET HANDLERS
window.showHistoryActionSheet = function (id) {
    window.openModal('history-action-sheet-overlay');

    document.getElementById('history-action-view').onclick = () => {
        window.hideHistoryActionSheet();
        window.openInvoiceDetails(id);
    };

    document.getElementById('history-action-multi').onclick = () => {
        window.hideHistoryActionSheet();
        window.enterHistorySelectionMode(id);
    };

    document.getElementById('history-action-delete').onclick = () => {
        window.hideHistoryActionSheet();
        if (confirm("Are you sure you want to delete this invoice?")) {
            HistoryService.deleteInvoice(id);
            window.showSnackbar("Invoice deleted");
            window.filterHistoryList();
        }
    };
};

window.hideHistoryActionSheet = function () {
    window.closeModal('history-action-sheet-overlay');
};

window.showCustomerActionSheet = function (id) {
    window.openModal('customer-action-sheet-overlay');

    document.getElementById('customer-action-view').onclick = () => {
        window.hideCustomerActionSheet();
        const cust = CustomerService.getCustomers().find(c => c.id === id);
        if (cust) window.openCustomerProfile(cust.phone);
    };

    document.getElementById('customer-action-multi').onclick = () => {
        window.hideCustomerActionSheet();
        window.enterHistorySelectionMode(id);
    };

    document.getElementById('customer-action-delete').onclick = () => {
        window.hideCustomerActionSheet();
        if (confirm("Are you sure you want to delete this customer? Profile will be removed.")) {
            CustomerService.deleteCustomer(id);
            window.showSnackbar("Customer removed");
            window.filterHistoryList();
        }
    };
};

window.hideCustomerActionSheet = function () {
    window.closeModal('customer-action-sheet-overlay');
};

// BULK ACTIONS
document.getElementById('btn-history-cancel-selection').onclick = window.exitHistorySelectionMode;

document.getElementById('btn-history-delete-bulk').onclick = () => {
    const count = historyActiveTab === 'invoices' ? selectedInvoices.size : selectedCustomers.size;
    if (confirm(`Are you sure you want to delete ${count} items?`)) {
        if (historyActiveTab === 'invoices') {
            selectedInvoices.forEach(id => HistoryService.deleteInvoice(id));
        } else {
            selectedCustomers.forEach(id => CustomerService.deleteCustomer(id));
        }
        window.showSnackbar(`${count} items deleted`);
        window.exitHistorySelectionMode();
    }
};

// STREAMLINED WHATSAPP SHARING

// STREAMLINED WHATSAPP SHARING
window.shareInvoiceWhatsApp = function () {
    const inv = currentInvoiceForDetails;
    if (!inv) return;

    const shopName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorStock';

    let msg = `*${shopName.toUpperCase()} OFFICIAL INVOICE*\n`;
    msg += `INVOICE: ${inv.id.split('-')[1] || inv.id.slice(-4)}\n`;
    msg += `Date: ${new Date(inv.createdAt).toLocaleDateString()}\n`;
    if (inv.customerName) msg += `Customer: ${inv.customerName}\n`;
    if (inv.customerPhone) msg += `Phone: ${inv.customerPhone}\n`;
    msg += `------------------------------\n`;

    inv.items.forEach((item, i) => {
        msg += `*${i + 1}. ${item.displayName || item.name}*\n`;
        msg += `   ${item.qty} ${item.unit || ''} x ₹${item.price}\n`;
        msg += `   Subtotal: *₹${(item.total || (item.qty * item.price)).toFixed(2)}*\n\n`;
    });

    msg += `==============================\n`;
    if (inv.discount > 0) {
        msg += `Sub-Total: ₹${(inv.originalTotal || inv.total).toFixed(2)}\n`;
        msg += `Discount: - ₹${inv.discount.toFixed(2)}\n`;
        msg += `------------------------------\n`;
    }
    msg += `*FINAL TOTAL: ₹${inv.total.toFixed(2)}*\n`;
    msg += `Payment Mode: ${inv.paymentMode || 'Cash'}\n`;
    msg += `==============================\n`;
    msg += `\nThank you for shopping with us!\nVisit again.`;

    const phone = inv.customerPhone ? inv.customerPhone.trim() : "";
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    window.showSnackbar("Opening WhatsApp...");
};
