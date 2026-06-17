/**
 * Tailoring Services UI & Logic
 * Handles multi-item carts, professional UI cards, and ticket management.
 */

// Global State for Services
let activeServiceStatus = 'Pending';
let currentTicketPhotos = [];
let serviceCart = [];
let editingTicketId = null; // null if creating new, ID if editing

// ==========================================
// INITIALIZATION & EVENT LISTENERS
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    // FAB for new ticket
    const btnNewTicket = document.getElementById('btn-new-service-ticket');
    if (btnNewTicket) {
        btnNewTicket.addEventListener('click', () => {
            window.openNewServiceModal();
        });
    }

    // Initialize Custom Dialog Listeners
    initCustomDialogs();
});

window.setServiceStatus = function(status) {
    activeServiceStatus = status;
    const searchQuery = document.getElementById('service-job-search') ? document.getElementById('service-job-search').value : '';
    window.renderServiceJobs(searchQuery);
};

// ==========================================
// UNIVERSAL UI DIALOGS (REPLACES alert/confirm/prompt)
// ==========================================

function initCustomDialogs() {
    const confirmModal = document.getElementById('custom-confirm-modal');
    const promptModal = document.getElementById('custom-prompt-modal');
    const photoViewer = document.getElementById('service-photo-viewer');

    if (confirmModal) {
        document.getElementById('confirm-cancel-btn').onclick = () => window.closeModal('custom-confirm-modal');
        document.getElementById('confirm-ok-btn').onclick = () => window.closeModal('custom-confirm-modal');
        confirmModal.onclick = (e) => {
            if (e.target === confirmModal) window.closeModal('custom-confirm-modal');
        };
    }
    if (promptModal) {
        document.getElementById('prompt-cancel-btn').onclick = () => window.closeModal('custom-prompt-modal');
        document.getElementById('prompt-ok-btn').onclick = () => window.closeModal('custom-prompt-modal');
        promptModal.onclick = (e) => {
            if (e.target === promptModal) window.closeModal('custom-prompt-modal');
        };
    }
    if (photoViewer) {
        const wrapper = document.getElementById('spv-image-wrapper');
        const img = document.getElementById('spv-image');

        // Professional Zoom Logic: Tap image to zoom, Tap outside to close
        wrapper.onclick = (e) => {
            if (e.target === img) {
                window.togglePhotoZoom(e);
            } else {
                window.closeServicePhoto();
            }
        };
    }

    const catModal = document.getElementById('service-catalog-modal');
    if (catModal) {
        catModal.onclick = (e) => {
            if (e.target === catModal) window.closeModal('service-catalog-modal');
        };
    }
}

// Simple modal handlers — do NOT use history.pushState/back here.
// The navigation.js versions call history.back() which is async and breaks
// onclick flows like: closeModal('A'); openModal('B') — the async popstate
// would close modal B after it opens. The bottom-nav fix relies on the
// event-listeners.js closeModal checking for active modals, not on history.
window.openModal = (id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('active');
    document.body.classList.add('modal-open');
};

window.closeModal = (id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('active');

    // Only remove modal-open if no other modals are still active
    const activeModals = document.querySelectorAll('.modal.active');
    if (activeModals.length === 0) {
        document.body.classList.remove('modal-open');
    }
};

window.showConfirm = (msg, onConfirm, title = "Confirm Action", icon = "help_outline") => {
    const modal = document.getElementById('custom-confirm-modal');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-msg').textContent = msg;
    document.getElementById('confirm-icon-container').innerHTML = `<span class="material-icons-round" style="font-size: 48px; color: var(--md-sys-color-primary);">${icon}</span>`;

    document.getElementById('confirm-ok-btn').onclick = () => {
        modal.classList.remove('active');
        if (onConfirm) onConfirm();
    };
    modal.classList.add('active');
};

window.showPrompt = (msg, defaultValue, onConfirm, title = "Input Required") => {
    const modal = document.getElementById('custom-prompt-modal');
    document.getElementById('prompt-title').textContent = title;
    document.getElementById('prompt-label').textContent = msg;
    const input = document.getElementById('prompt-input');
    input.value = defaultValue || '';

    document.getElementById('prompt-ok-btn').onclick = () => {
        const val = input.value;
        modal.classList.remove('active');
        if (onConfirm) onConfirm(val);
    };
    modal.classList.add('active');
    setTimeout(() => input.focus(), 300);
};

// ==========================================
// RENDER DASHBOARD (Professional Box UI)
// ==========================================

window.serviceDateFilter = 'all';

window.showServiceFilterSheet = function() {
    const overlay = document.getElementById('service-filter-sheet-overlay');
    const box = document.getElementById('service-filter-box');
    const filterBtn = document.querySelector('#view-services .btn-icon-only');

    if (overlay && box && filterBtn) {
        const btnRect = filterBtn.getBoundingClientRect();
        box.style.top = (btnRect.bottom + 6) + 'px';
        box.style.right = (window.innerWidth - btnRect.right) + 'px';
        overlay.classList.add('active');
    }
};

window.hideServiceFilterSheet = function() {
    const overlay = document.getElementById('service-filter-sheet-overlay');
    if (overlay) overlay.classList.remove('active');
};

window.setServiceDateFilter = function(filter) {
    window.serviceDateFilter = filter;
    
    const filters = document.querySelectorAll('#service-date-filters .filter-chip');
    if (filters) {
        filters.forEach(btn => btn.classList.remove('active'));
        const activeBtn = Array.from(filters).find(btn => btn.getAttribute('data-filter') === filter);
        if (activeBtn) activeBtn.classList.add('active');
    }
    
    const searchInput = document.getElementById('service-job-search');
    window.renderServiceJobs(searchInput ? searchInput.value : '');
};

window.renderServiceJobs = (searchQuery = '', dateFilter = window.serviceDateFilter) => {
    const listContainer = document.getElementById('service-jobs-list');
    if (!listContainer) return;

    const tickets = ServiceDB.getTickets();
    // Sort by latest created/updated
    tickets.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));

    // ── Compact Overview Stats (like Khata summary) ──
    const pendingCount = tickets.filter(t => t.status === 'Pending').length;
    const readyCount = tickets.filter(t => t.status === 'Ready').length;
    const deliveredCount = tickets.filter(t => t.status === 'Delivered').length;
    const totalDue = tickets.filter(t => t.status !== 'Delivered').reduce((s, t) => s + (parseFloat(t.balance) || 0), 0);
    const totalEarned = tickets.filter(t => t.status === 'Delivered').reduce((s, t) => s + (parseFloat(t.totalAmount) || 0), 0);

    const overviewEl = document.getElementById('service-overview-stats');
    if (overviewEl) {
        overviewEl.innerHTML = `
            <div style="display:flex; align-items:center; flex:1; gap:2px;">
                <div onclick="window.setServiceStatus('Pending')" 
                    style="display:flex; align-items:center; gap:6px; flex:1; justify-content:center; cursor:pointer; padding:6px 2px; border-radius:10px; transition:all 0.2s; ${activeServiceStatus === 'Pending' ? 'background:rgba(220, 53, 69, 0.1);' : ''}">
                    <span style="font-size:16px;">⏳</span>
                    <div>
                        <div style="font-size:20px; font-weight:900; color:var(--md-sys-color-error); line-height:1;">${pendingCount}</div>
                        <div style="font-size:8px; font-weight:700; color:${activeServiceStatus === 'Pending' ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-outline)'}; text-transform:uppercase; letter-spacing:0.3px;">Pending</div>
                    </div>
                </div>
                <div style="width:1px; height:24px; background:var(--md-sys-color-outline-variant); opacity:0.3;"></div>
                <div onclick="window.setServiceStatus('Ready')" 
                    style="display:flex; align-items:center; gap:6px; flex:1; justify-content:center; cursor:pointer; padding:6px 2px; border-radius:10px; transition:all 0.2s; ${activeServiceStatus === 'Ready' ? 'background:rgba(56, 142, 60, 0.1);' : ''}">
                    <span style="font-size:16px;">✅</span>
                    <div>
                        <div style="font-size:20px; font-weight:900; color:var(--custom-color-success); line-height:1;">${readyCount}</div>
                        <div style="font-size:8px; font-weight:700; color:${activeServiceStatus === 'Ready' ? 'var(--custom-color-success)' : 'var(--md-sys-color-outline)'}; text-transform:uppercase; letter-spacing:0.3px;">Ready</div>
                    </div>
                </div>
                <div style="width:1px; height:24px; background:var(--md-sys-color-outline-variant); opacity:0.3;"></div>
                <div onclick="window.setServiceStatus('Delivered')" 
                    style="display:flex; align-items:center; gap:6px; flex:1; justify-content:center; cursor:pointer; padding:6px 2px; border-radius:10px; transition:all 0.2s; ${activeServiceStatus === 'Delivered' ? 'background:rgba(21, 101, 192, 0.1);' : ''}">
                    <span style="font-size:16px;">📦</span>
                    <div>
                        <div style="font-size:20px; font-weight:900; color:var(--custom-color-info); line-height:1;">${deliveredCount}</div>
                        <div style="font-size:8px; font-weight:700; color:${activeServiceStatus === 'Delivered' ? 'var(--custom-color-info)' : 'var(--md-sys-color-outline)'}; text-transform:uppercase; letter-spacing:0.3px;">Done</div>
                    </div>
                </div>
            </div>
            <div style="width:1.5px; height:36px; background:var(--md-sys-color-outline-variant); opacity:0.4; margin:0 6px;"></div>
            <div style="text-align:center; min-width:65px; padding:2px 0;">
                <div style="font-size:14px; font-weight:900; color:var(--md-sys-color-error); line-height:1;">₹${totalDue.toLocaleString()}</div>
                <div style="font-size:7px; font-weight:800; color:var(--md-sys-color-outline); text-transform:uppercase; letter-spacing:1px; margin-top:2px;">TOTAL DUE</div>
            </div>
        `;
    }

    const query = searchQuery.toLowerCase().trim();
    const filteredTickets = tickets.filter(t => {
        if (dateFilter !== 'all') {
            const now = new Date();
            const limit = new Date(now);
            if (dateFilter === '1d') limit.setDate(now.getDate() - 1);
            else if (dateFilter === '7d') limit.setDate(now.getDate() - 7);
            else if (dateFilter === '15d') limit.setDate(now.getDate() - 15);
            
            const itemDate = new Date(t.createdAt);
            if (itemDate < limit) return false;
        }

        const matchesStatus = t.status.toLowerCase() === activeServiceStatus.toLowerCase();
        const matchesSearch = query === '' ||
            t.customerName.toLowerCase().includes(query) ||
            t.ticketId.toLowerCase().includes(query);
        return matchesStatus && matchesSearch;
    });

    if (filteredTickets.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align: center; color: var(--md-sys-color-on-surface-variant); margin-top: 40px; display: flex; flex-direction: column; align-items: center; gap: 12px;">
                <span class="material-icons-round" style="font-size: 48px; opacity: 0.5;">inbox</span>
                <span>No ${activeServiceStatus} services found.</span>
            </div>
        `;
        return;
    }

    let html = '';
    filteredTickets.forEach(t => {
        const isUnpaid = t.paymentStatus === 'Unpaid';
        const isPartiallyPaid = t.paymentStatus === 'Partially Paid';
        const paymentColor = isUnpaid ? 'var(--md-sys-color-error)' : (isPartiallyPaid ? 'var(--custom-color-warning)' : 'var(--custom-color-success)');
        const paymentBg = isUnpaid ? 'var(--md-sys-color-error-container)' : (isPartiallyPaid ? 'var(--custom-color-warning-container)' : 'var(--custom-color-success-container)');

        const dueDt = t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date';

        const itemsSummary = t.items && t.items.length > 0
            ? (t.items.length === 1 ? t.items[0].description : `${t.items[0].description} <span style="color:var(--md-sys-color-primary); font-weight:700;">+${t.items.length - 1}</span>`)
            : 'No items';

        const photoHtml = t.photos && t.photos.length > 0
            ? `<div style="position:relative; width:42px; height:42px; flex-shrink:0;">
                 <img src="${t.photos[0]}" style="width:100%; height:100%; border-radius:10px; object-fit: cover; border: 1px solid rgba(0,0,0,0.08);" />
                 ${t.photos.length > 1 ? `<div style="position:absolute; bottom:-3px; right:-3px; background:var(--md-sys-color-primary); color:var(--md-sys-color-surface); font-size:8px; font-weight:800; padding:1px 4px; border-radius:6px; border:1.5px solid var(--md-sys-color-surface);">+${t.photos.length - 1}</div>` : ''}
               </div>`
            : `<div style="width: 42px; height: 42px; border-radius: 10px; background: var(--md-sys-color-surface-container); display: flex; align-items: center; justify-content: center; border: 1px dashed var(--md-sys-color-outline-variant); flex-shrink:0;">
                 <span class="material-icons-round" style="color: var(--md-sys-color-outline); font-size: 18px;">photo</span>
               </div>`;

        html += `
            <div class="service-card" style="margin-bottom: 8px; padding: 10px 12px; border-radius: 14px; border: 1px solid var(--md-sys-color-outline-variant); background: var(--md-sys-color-surface); transition: transform 0.2s, box-shadow 0.2s; position: relative; overflow: hidden;" onclick="window.viewServiceTicket('${t.id}')">
                <!-- Header: ID & Status -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <div style="display: flex; align-items: center; gap: 5px;">
                        <span style="font-family: 'Roboto Mono', monospace; font-size: 10px; font-weight: 800; color: var(--md-sys-color-on-primary-container); background: var(--md-sys-color-primary-container); padding: 2px 8px; border-radius: 6px;">${t.ticketId}</span>
                        <span style="font-size: 9px; font-weight: 700; color: ${paymentColor}; background: ${paymentBg}; padding: 2px 6px; border-radius: 6px; text-transform: uppercase;">${t.paymentStatus}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 3px;">
                        <span style="font-size: 9px; color: var(--md-sys-color-outline); font-weight: 600;">Due:</span>
                        <span style="font-size: 11px; color: var(--md-sys-color-primary); font-weight: 700;">${dueDt}</span>
                    </div>
                </div>
                
                <!-- Body: Photo, Customer, Items -->
                <div style="display: flex; gap: 10px; align-items: center;">
                    ${photoHtml}
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 14px; font-weight: 800; color: var(--text-primary); letter-spacing: -0.1px;">${t.customerName}</div>
                        <div style="font-size: 11px; color: var(--md-sys-color-on-surface-variant); margin-top: 1px; overflow: hidden; text-overflow: ellipsis; var(--md-sys-color-surface)-space: nowrap;">${itemsSummary}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 15px; font-weight: 900; color: var(--md-sys-color-on-surface);">₹${t.totalAmount}</div>
                        ${t.balance > 0 ? `<div style="font-size: 9px; color: var(--custom-color-danger); font-weight: 700;">Due: ₹${t.balance}</div>` : `<div style="font-size: 9px; color: var(--custom-color-success); font-weight: 700; display:flex; align-items:center; justify-content:flex-end; gap:2px;"><span class="material-icons-round" style="font-size:9px;">verified</span> PAID</div>`}
                    </div>
                </div>

                <!-- Footer: Small indicator -->
                <div style="position: absolute; bottom: 0; left: 0; width: 3px; height: 100%; background: ${paymentColor}; opacity: 0.8;"></div>
            </div>
        `;
    });

    // Add a spacer so the last card is never hidden behind the FAB
    html += `<div style="height: 80px;"></div>`;
    listContainer.innerHTML = html;
};

// ==========================================
// NEW TICKET MODAL & CART LOGIC
// ==========================================

window.openNewServiceModal = (id = null) => {
    const modal = document.getElementById('new-service-modal');
    if (!modal) return;

    editingTicketId = id;
    const title = modal.querySelector('h2');
    if (title) title.textContent = id ? 'Edit Service' : 'New Service';

    // Reset Form
    document.getElementById('service-customer-name').value = '';
    document.getElementById('service-customer-phone').value = '';
    document.getElementById('service-item-desc').value = '';
    document.getElementById('service-item-price').value = '';
    document.getElementById('service-item-qty').value = '1';
    document.getElementById('service-item-note').value = '';
    document.getElementById('service-paid-amt').value = '';
    document.getElementById('service-balance-amt').textContent = '₹0';

    const saveBtn = document.getElementById('btn-save-service-ticket');
    if (saveBtn) saveBtn.textContent = id ? 'Update Service Ticket' : 'Create Service Ticket';

    serviceCart = [];
    currentTicketPhotos = [];
    document.getElementById('service-photo-gallery').innerHTML = '';
    document.getElementById('service-cart-container').style.display = 'none';

    // Reset Photo Toggle
    const photoToggle = document.getElementById('service-photo-toggle');
    if (photoToggle) {
        photoToggle.checked = false;
        window.toggleServicePhotoSection();
    }

    // Initialize Premium Searchable Dropdown
    const ssLabel = document.getElementById('srv-current-label');
    if (ssLabel) ssLabel.textContent = 'Select Service...';
    const ssSearch = document.getElementById('srv-inner-search');
    if (ssSearch) ssSearch.value = '';
    window.renderSrvList();

    // Reset Profile Overview
    document.getElementById('service-customer-profile').style.display = 'none';

    if (id) {
        // Pre-fill data if editing
        const ticket = ServiceDB.getTickets().find(t => t.id === id);
        if (ticket) {
            document.getElementById('service-customer-name').value = ticket.customerName;
            document.getElementById('service-customer-phone').value = ticket.customerPhone;
            document.getElementById('service-due-date').value = ticket.dueDate || '';
            document.getElementById('service-paid-amt').value = ticket.paidAmount;

            serviceCart = [...(ticket.items || [])];
            currentTicketPhotos = [...(ticket.photos || [])];

            if (currentTicketPhotos.length > 0 && photoToggle) {
                photoToggle.checked = true;
                window.toggleServicePhotoSection();
            }

            // Render existing photos
            renderAllPhotos();
            // Render existing cart
            renderServiceCart();
            window.checkServiceCustomerProfile();
        }
    } else {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        document.getElementById('service-due-date').value = tomorrow.toISOString().split('T')[0];
    }

    window.openModal('new-service-modal');
};

window.checkServiceCustomerProfile = () => {
    const nameInput = document.getElementById('service-customer-name');
    const name = nameInput.value.trim().toLowerCase();
    const phoneInput = document.getElementById('service-customer-phone');
    const phone = phoneInput.value.trim();
    const profileDiv = document.getElementById('service-customer-profile');
    const noRecordDiv = document.getElementById('service-customer-no-record');
    const visitsEl = document.getElementById('svc-cust-visits');
    const lastEl = document.getElementById('svc-cust-last');
    const nameDisplay = document.getElementById('svc-cust-name-display');

    if (!name && phone.length < 10) {
        if(profileDiv) profileDiv.style.display = 'none';
        if(noRecordDiv) noRecordDiv.style.display = 'none';
        return;
    }

    if (typeof CustomerService !== 'undefined') {
        const customers = CustomerService.getCustomers();
        let match = null;
        
        // Exact phone match is best. If 10 digits provided, ONLY search by phone.
        if (phone && phone.length >= 10) {
            match = customers.find(c => c.phone && c.phone.includes(phone));
        } else if (name.length >= 3) {
            // Only fallback to name match if valid phone isn't provided
            match = customers.find(c => c.name && c.name.toLowerCase() === name);
        }

        if (match) {
            // ALWAYS auto-fill/overwrite name if match found via phone
            if (phone && phone.length >= 10 && nameInput) {
                nameInput.value = match.name;
            }

            if(profileDiv) profileDiv.style.display = 'block';
            if(noRecordDiv) noRecordDiv.style.display = 'none';
            if(nameDisplay) {
                nameDisplay.style.display = 'block';
                nameDisplay.textContent = match.name;
            }
            if(visitsEl) visitsEl.textContent = match.visitCount || 1;
            
            if (lastEl) {
                if (match.updatedAt) {
                    const dt = new Date(match.updatedAt);
                    lastEl.textContent = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                } else {
                    lastEl.textContent = 'Unknown';
                }
            }
        } else {
            if(profileDiv) profileDiv.style.display = 'none';
            if (phone.length >= 10 || (name.length >= 3 && phone.length === 0)) {
                if(noRecordDiv) noRecordDiv.style.display = 'flex';
            } else {
                if(noRecordDiv) noRecordDiv.style.display = 'none';
            }
        }
    }
};

// Attach listeners
function attachServiceProfileListeners() {
    const nameInput = document.getElementById('service-customer-name');
    const phoneInput = document.getElementById('service-customer-phone');
    if (nameInput) nameInput.addEventListener('input', window.checkServiceCustomerProfile);
    if (phoneInput) phoneInput.addEventListener('input', window.checkServiceCustomerProfile);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachServiceProfileListeners);
} else {
    attachServiceProfileListeners();
}

window.toggleServicePhotoSection = () => {
    const isEnabled = document.getElementById('service-photo-toggle').checked;
    document.getElementById('service-photo-section').style.display = isEnabled ? 'block' : 'none';
};

window.closeNewServiceModal = () => {
    window.closeModal('new-service-modal');
};

// ==========================================
// PREMIUM SEARCHABLE DROPDOWN LOGIC
// ==========================================

window.toggleSrvMenu = (e) => {
    if (e) e.stopPropagation();
    const menu = document.getElementById('srv-drop-menu');
    const trigger = document.getElementById('srv-drop-trigger');
    if (!menu) return;

    const isVisible = menu.style.display === 'flex';

    if (isVisible) {
        menu.style.display = 'none';
        trigger.classList.remove('active');
    } else {
        menu.style.display = 'flex';
        trigger.classList.add('active');
        const searchInput = document.getElementById('srv-inner-search');
        if (searchInput) {
            searchInput.value = '';
            setTimeout(() => searchInput.focus(), 50);
        }
        window.renderSrvList('');
    }
};

window.renderSrvList = (filter = '') => {
    const list = document.getElementById('srv-inner-list');
    if (!list) return;
    const catalog = ServiceDB.getCatalog();
    list.innerHTML = '';

    const query = filter.toLowerCase().trim();
    const filtered = catalog.filter(s => s.name.toLowerCase().includes(query));

    if (filtered.length === 0) {
        list.innerHTML = '<div class="srv-no-results">No services found</div>';
        return;
    }

    filtered.forEach(srv => {
        const item = document.createElement('div');
        item.className = 'srv-item';
        item.innerHTML = `
            <span>${srv.name}</span>
            <span class="price-tag">₹${srv.defaultPrice}</span>
        `;
        item.onclick = (e) => {
            e.stopPropagation();
            window.selectServiceItem(srv);
        };
        list.appendChild(item);
    });
};

window.filterSrvList = () => {
    const val = document.getElementById('srv-inner-search').value;
    window.renderSrvList(val);
};

window.selectServiceItem = (srv) => {
    document.getElementById('srv-current-label').textContent = srv.name;
    document.getElementById('service-item-desc').value = srv.name;
    document.getElementById('service-item-price').value = srv.defaultPrice;

    const menu = document.getElementById('srv-drop-menu');
    const trigger = document.getElementById('srv-drop-trigger');
    if (menu) menu.style.display = 'none';
    if (trigger) trigger.classList.remove('active');
};

document.addEventListener('click', (e) => {
    const menu = document.getElementById('srv-drop-menu');
    const trigger = document.getElementById('srv-drop-trigger');
    if (menu && menu.style.display === 'flex') {
        if (!menu.contains(e.target) && !trigger.contains(e.target)) {
            menu.style.display = 'none';
            trigger.classList.remove('active');
        }
    }
});

window.addServiceToCart = () => {
    const desc = document.getElementById('service-item-desc').value.trim();
    const price = parseFloat(document.getElementById('service-item-price').value) || 0;
    const qty = parseInt(document.getElementById('service-item-qty').value) || 1;
    const note = document.getElementById('service-item-note').value.trim();

    if (!desc) return showToast("Enter item description");

    serviceCart.push({ description: desc, price: price, qty: qty, note: note });

    // Clear inputs
    document.getElementById('service-item-desc').value = '';
    document.getElementById('service-item-price').value = '';
    document.getElementById('service-item-qty').value = '1';
    document.getElementById('service-item-note').value = '';

    renderServiceCart();
};

window.changeServiceQty = (delta) => {
    const qtyInput = document.getElementById('service-item-qty');
    let currentQty = parseInt(qtyInput.value) || 1;
    currentQty += delta;
    if (currentQty < 1) currentQty = 1;
    qtyInput.value = currentQty;
};

function renderServiceCart() {
    const container = document.getElementById('service-cart-container');
    const list = document.getElementById('service-cart-list');

    if (serviceCart.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    list.innerHTML = '';

    let total = 0;
    serviceCart.forEach((item, index) => {
        const itemTotal = item.price * (item.qty || 1);
        total += itemTotal;
        const noteHtml = item.note ? `<div style="font-size: 11px; color: var(--md-sys-color-on-surface-variant); margin-top: 2px;">Note: ${item.note}</div>` : '';
        list.innerHTML += `
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 14px; background: var(--md-sys-color-surface); padding: 8px 12px; border-radius: 8px;">
                <div style="flex: 1;">
                    <div style="font-weight: 500;">${item.description} (x${item.qty || 1})</div>
                    ${noteHtml}
                </div>
                <div style="font-weight: bold; margin: 0 12px;">₹${itemTotal}</div>
                <button class="btn-icon-only" onclick="window.removeServiceFromCart(${index})" style="color: var(--custom-color-danger); min-width: 24px;">
                    <span class="material-icons-round" style="font-size: 18px;">remove_circle_outline</span>
                </button>
            </div>
        `;
    });

    window.calcServiceBalance();
}

window.removeServiceFromCart = (index) => {
    serviceCart.splice(index, 1);
    renderServiceCart();
};

window.calcServiceBalance = () => {
    const total = serviceCart.reduce((sum, item) => sum + (item.price * (item.qty || 1)), 0);
    const paidInput = document.getElementById('service-paid-amt');
    const totalInput = document.getElementById('service-total-amt');

    // Auto-update total input if it's currently 0 or matches previous cart total
    if (totalInput) totalInput.value = total;

    const paid = parseFloat(paidInput.value) || 0;
    const bal = Math.max(0, total - paid);

    const balanceAmt = document.getElementById('service-balance-amt');
    const balanceCont = document.getElementById('service-balance-container');
    const balanceLabel = document.getElementById('service-balance-label');

    if (balanceAmt && balanceCont && balanceLabel) {
        balanceAmt.textContent = `₹${bal}`;

        if (bal === 0 && total > 0) {
            balanceCont.style.background = 'var(--custom-color-success-container)';
            balanceCont.style.borderColor = 'var(--custom-color-success-container)';
            balanceAmt.style.color = 'var(--custom-color-success)';
            balanceLabel.textContent = 'FULL PAYMENT RECEIVED';
            balanceLabel.style.color = 'var(--custom-color-success)';
        } else {
            balanceCont.style.background = 'var(--md-sys-color-error-container)';
            balanceCont.style.borderColor = 'rgba(179, 38, 30, 0.1)';
            balanceAmt.style.color = 'var(--md-sys-color-error)';
            balanceLabel.textContent = 'PENDING BALANCE DUE';
            balanceLabel.style.color = 'var(--md-sys-color-on-error-container)';
        }
    }
};

window.handleServicePhotoUpload = (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 600; // Better quality
                let scale = 1;
                if (img.width > MAX_WIDTH) scale = MAX_WIDTH / img.width;
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const b64 = canvas.toDataURL('image/jpeg', 0.7);

                currentTicketPhotos.push(b64);
                renderAllPhotos();
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    });

    // CRITICAL: Reset file input so same file can be re-uploaded if deleted
    e.target.value = '';
};

function renderAllPhotos() {
    const gallery = document.getElementById('service-photo-gallery');
    gallery.innerHTML = '';
    currentTicketPhotos.forEach((p, idx) => renderPhotoThumbnail(p, idx));
}

function renderPhotoThumbnail(b64, index) {
    const gallery = document.getElementById('service-photo-gallery');

    const wrapper = document.createElement('div');
    wrapper.style.position = 'relative';
    wrapper.style.flexShrink = '0';

    const thumb = document.createElement('img');
    thumb.src = b64;
    thumb.style.width = '80px';
    thumb.style.height = '80px';
    thumb.style.objectFit = 'cover';
    thumb.style.borderRadius = '12px';
    thumb.style.border = '2px solid var(--md-sys-color-surface)';
    thumb.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
    thumb.style.cursor = 'pointer';
    thumb.onclick = () => window.showServicePhoto(b64);

    const delBtn = document.createElement('button');
    delBtn.innerHTML = '<span class="material-icons-round" style="font-size: 16px;">close</span>';
    delBtn.style.position = 'absolute';
    delBtn.style.top = '-5px';
    delBtn.style.right = '-5px';
    delBtn.style.width = '24px';
    delBtn.style.height = '24px';
    delBtn.style.borderRadius = '12px';
    delBtn.style.background = 'var(--custom-color-danger)';
    delBtn.style.color = 'var(--md-sys-color-surface)';
    delBtn.style.border = '2px solid var(--md-sys-color-surface)';
    delBtn.style.display = 'flex';
    delBtn.style.alignItems = 'center';
    delBtn.style.justifyContent = 'center';
    delBtn.style.cursor = 'pointer';
    delBtn.style.boxShadow = '0 2px 4px rgba(0,0,0,0.2)';
    delBtn.onclick = (e) => {
        e.stopPropagation();
        window.removeServicePhoto(index);
    };

    wrapper.appendChild(thumb);
    wrapper.appendChild(delBtn);
    gallery.appendChild(wrapper);
}

window.removeServicePhoto = (index) => {
    currentTicketPhotos.splice(index, 1);
    renderAllPhotos();
};

window.saveServiceTicket = () => {
    const customerName = document.getElementById('service-customer-name').value.trim();
    if (!customerName) return showToast('Enter customer name');
    if (serviceCart.length === 0) return showToast('Add at least one item/service');

    const totalAmount = serviceCart.reduce((sum, item) => sum + (item.price * (item.qty || 1)), 0);
    const data = {
        customerName: customerName,
        customerPhone: document.getElementById('service-customer-phone').value.trim(),
        items: serviceCart,
        photos: currentTicketPhotos,
        totalAmount: totalAmount,
        paidAmount: document.getElementById('service-paid-amt').value,
        dueDate: document.getElementById('service-due-date').value
    };

    let resultTicket;
    if (editingTicketId) {
        resultTicket = ServiceDB.updateTicket(editingTicketId, data);
    } else {
        resultTicket = ServiceDB.addTicket(data);
    }

    window.closeNewServiceModal();
    window.renderServiceJobs();
    showToast(editingTicketId ? "Ticket updated!" : "Ticket created!");

    if (!editingTicketId && resultTicket.customerPhone) {
        window.showConfirm("Send WhatsApp receipt?", () => {
            window.sendServiceWhatsApp(resultTicket.id, 'deposit');
        }, "WhatsApp Confirmation", "chat");
    }
};

// ==========================================
// TICKET DETAILS & ACTIONS
// ==========================================

window.viewServiceTicket = (id) => {
    const tickets = ServiceDB.getTickets();
    const ticket = tickets.find(t => t.id === id);
    if (!ticket) return;

    document.getElementById('td-ticket-id').textContent = ticket.ticketId;
    document.getElementById('td-customer-name').textContent = ticket.customerName;

    // Build multi-item list for details (guard against old tickets with no items array)
    let itemsList = '';
    (ticket.items || []).forEach(it => {
        const itemTotal = it.price * (it.qty || 1);
        const noteStr = it.note ? ` <span style="color: var(--md-sys-color-on-surface-variant); font-size: 12px;">(Note: ${it.note})</span>` : '';
        itemsList += `<div style="font-size: 14px; margin-top: 6px; padding-bottom: 6px; border-bottom: 1px dashed var(--md-sys-color-surface-variant);">
            <div style="font-weight: 500;">• ${it.description} <span style="color: var(--md-sys-color-primary);">x${it.qty || 1}</span></div>
            <div style="margin-left: 12px;">₹${itemTotal} ${noteStr}</div>
        </div>`;
    });
    if (!itemsList) itemsList = '<div style="color: var(--md-sys-color-outline); font-size: 13px;">No items recorded.</div>';
    document.getElementById('td-item-desc').innerHTML = itemsList;

    document.getElementById('td-due-date').textContent = ticket.dueDate ? `Due: ${new Date(ticket.dueDate).toLocaleDateString('en-IN')}` : '';

    const badge = document.getElementById('td-status-badge');
    badge.textContent = ticket.status.toUpperCase();
    badge.style.background = ticket.status === 'Ready' ? 'var(--custom-color-warning)' : (ticket.status === 'Delivered' ? 'var(--custom-color-success)' : 'var(--md-sys-color-surface-variant)');

    // Photos
    const photoContainer = document.getElementById('td-photos-container');
    photoContainer.innerHTML = '';
    if (ticket.photos && ticket.photos.length > 0) {
        document.getElementById('td-photos-section').style.display = 'block';
        ticket.photos.forEach(p => {
            const img = document.createElement('img');
            img.src = p;
            img.style.width = '80px';
            img.style.height = '80px';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '12px';
            img.style.cursor = 'pointer';
            img.onclick = () => window.showServicePhoto(p);
            photoContainer.appendChild(img);
        });
    } else {
        document.getElementById('td-photos-section').style.display = 'none';
    }

    document.getElementById('td-total').textContent = `₹${ticket.totalAmount}`;
    document.getElementById('td-paid').textContent = `₹${ticket.paidAmount}`;
    document.getElementById('td-balance').textContent = `₹${ticket.balance}`;

    const actions = document.getElementById('td-actions-container');
    if (ticket.status === 'Pending') {
        actions.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px;">
                <button class="btn-primary" style="width: 100%; height: 52px; border-radius: 16px; font-weight: 800; font-size: 15px; background: var(--md-sys-color-primary); box-shadow: 0 4px 12px rgba(103, 80, 164, 0.25);" onclick="window.updateTicketStatus('${ticket.id}', 'Ready')">Mark as Ready</button>
                <div style="display: flex; gap: 10px;">
                    <button class="btn-secondary" style="flex: 1; height: 48px; border-radius: 16px; background: var(--md-sys-color-surface-variant); border: none; display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--md-sys-color-on-surface); font-weight: 700; font-size: 14px;" onclick="window.closeModal('ticket-details-modal'); window.openNewServiceModal('${ticket.id}')">
                        <span class="material-icons-round" style="font-size: 20px;">edit</span>
                        Edit Service
                    </button>
                    <button class="btn-secondary" style="width: 52px; height: 48px; border-radius: 16px; padding: 0; background: var(--custom-color-info-container); border: none; color: var(--custom-color-info);" onclick="window.sendServiceWhatsApp('${ticket.id}', 'deposit')">
                        <span class="material-icons-round" style="font-size: 24px;">chat</span>
                    </button>
                </div>
            </div>
            <button class="btn-danger" style="width: 100%; height: 44px; border-radius: 16px; font-size: 13px; font-weight: 600; background: none; color: var(--custom-color-danger); border: 1.5px solid var(--custom-color-danger); opacity: 0.7;" onclick="window.deleteServiceTicket('${ticket.id}')">Delete Service Ticket</button>
        `;
    } else if (ticket.status === 'Ready') {
        actions.innerHTML = `
            <button class="btn-primary" style="width: 100%; height: 56px; border-radius: 18px; font-weight: 800; font-size: 16px; margin-bottom: 12px; background: var(--custom-color-success); box-shadow: 0 4px 12px rgba(46, 125, 50, 0.25);" onclick="window.deliverTicket('${ticket.id}')">Deliver & Settle</button>
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <div style="display: flex; gap: 10px;">
                    <button class="btn-secondary" style="flex: 1; height: 48px; border-radius: 14px; font-size: 13px; font-weight: 700; background: var(--md-sys-color-surface-container); border: none;" onclick="window.updateTicketStatus('${ticket.id}', 'Pending')">Back to Pending</button>
                    <button class="btn-secondary" style="width: 52px; height: 48px; border-radius: 14px; padding: 0; background: var(--custom-color-success-container); border: none; color: var(--custom-color-success);" onclick="window.sendServiceWhatsApp('${ticket.id}', 'ready')">
                        <span class="material-icons-round" style="font-size: 24px;">chat</span>
                    </button>
                </div>
                <button class="btn-secondary" style="width: 100%; height: 48px; border-radius: 16px; background: var(--md-sys-color-surface-variant); border: none; display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--md-sys-color-on-surface); font-weight: 700; font-size: 14px;" onclick="window.closeModal('ticket-details-modal'); window.openNewServiceModal('${ticket.id}')">
                    <span class="material-icons-round" style="font-size: 20px;">edit</span>
                    Edit Service
                </button>
            </div>
        `;
    } else {
        actions.innerHTML = `
            <div style="text-align: center; color: var(--md-sys-color-on-surface-variant); font-weight: 700; font-size: 14px; padding: 20px; background: var(--md-sys-color-surface-container); border-radius: 20px; border: 1.5px dashed var(--md-sys-color-outline-variant); margin-top: 10px; margin-bottom: 12px;">Ticket Delivered successfully.</div>
            <button class="btn-secondary" style="width: 100%; height: 52px; border-radius: 16px; background: var(--custom-color-success-container); border: none; color: var(--custom-color-success); display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 700;" onclick="window.sendServiceWhatsApp('${ticket.id}', 'delivered')">
                <span class="material-icons-round">chat</span>
                Send Delivery Receipt
            </button>
        `;
    }

    window.openModal('ticket-details-modal');
};

window.deleteServiceTicket = (id) => {
    window.showConfirm("Are you sure you want to permanently delete this service ticket?", () => {
        if (ServiceDB.deleteTicket(id)) {
            window.closeModal('ticket-details-modal');
            window.renderServiceJobs();
            showToast("Ticket deleted.");
        }
    }, "Delete Ticket", "delete_forever");
};

window.updateTicketStatus = (id, newStatus) => {
    ServiceDB.updateTicketStatus(id, newStatus);
    window.closeModal('ticket-details-modal');
    window.renderServiceJobs();
    if (newStatus === 'Ready') {
        window.showConfirm("Send WhatsApp readiness reminder?", () => {
            window.sendServiceWhatsApp(id, 'ready');
        }, "WhatsApp Reminder", "chat");
    }
};

window.deliverTicket = (id) => {
    const ticket = ServiceDB.getTickets().find(t => t.id === id);
    if (!ticket) return;

    if (ticket.balance > 0) {
        window.showPrompt(`Customer balance: ₹${ticket.balance}. Amount received?`, ticket.balance, (received) => {
            if (received !== null && !isNaN(received) && received.trim() !== '') {
                ServiceDB.recordPayment(id, parseFloat(received));
                ServiceDB.updateTicketStatus(id, 'Delivered');
                
                // Record Invoice
                const updatedTicket = ServiceDB.getTickets().find(t => t.id === id);
                if (updatedTicket) recordServiceInvoice(updatedTicket);

                window.closeModal('ticket-details-modal');
                window.renderServiceJobs();

                // Prompt for WhatsApp Delivery Receipt
                setTimeout(() => {
                    window.showConfirm("Send WhatsApp delivery receipt?", () => {
                        window.sendServiceWhatsApp(id, 'delivered');
                    }, "Delivery Confirmation", "chat");
                }, 400);
            }
        }, "Settlement & Delivery");
    } else {
        ServiceDB.updateTicketStatus(id, 'Delivered');
        
        // Record Invoice
        const updatedTicket = ServiceDB.getTickets().find(t => t.id === id);
        if (updatedTicket) recordServiceInvoice(updatedTicket);

        window.closeModal('ticket-details-modal');
        window.renderServiceJobs();

        // Prompt for WhatsApp Delivery Receipt
        setTimeout(() => {
            window.showConfirm("Send WhatsApp delivery receipt?", () => {
                window.sendServiceWhatsApp(id, 'delivered');
            }, "Delivery Confirmation", "chat");
        }, 400);
    }
};

// ==========================================
// WHATSAPP & PHOTO VIEWER
// ==========================================

window.showServicePhoto = (b64) => {
    const viewer = document.getElementById('service-photo-viewer');
    const img = document.getElementById('spv-image');
    if (!viewer || !img) return;
    img.src = b64;
    img.style.transform = 'scale(1)'; // Reset zoom
    const wrapper = document.getElementById('spv-image-wrapper');
    if (wrapper) wrapper.style.cursor = 'zoom-in';
    window.openModal('service-photo-viewer');
};

window.closeServicePhoto = () => {
    window.closeModal('service-photo-viewer');
};

window.togglePhotoZoom = (e) => {
    if (e) e.stopPropagation();
    const img = document.getElementById('spv-image');
    const wrapper = document.getElementById('spv-image-wrapper');
    if (!img) return;

    if (img.style.transform === 'scale(1.8)') {
        img.style.transform = 'scale(1)';
        if (wrapper) wrapper.style.cursor = 'zoom-in';
    } else {
        img.style.transform = 'scale(1.8)';
        if (wrapper) wrapper.style.cursor = 'zoom-out';
    }
};

window.sendServiceWhatsApp = (ticketId, type = 'deposit') => {
    const ticket = ServiceDB.getTickets().find(t => t.id === ticketId);
    if (!ticket) return;

    const shopName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorShop';

    let itemsStr = ticket.items.map((it, idx) => {
        let note = it.note ? `\n   Note: ${it.note}` : '';
        let total = it.price * (it.qty || 1);
        return `*${idx + 1}. ${it.description.toUpperCase()}*\n   ${it.qty || 1} pcs x Rs. ${it.price}\n   Subtotal: *Rs. ${total.toFixed(2)}*${note}\n`;
    }).join('\n');

    let msg = `*${shopName.toUpperCase()} OFFICIAL RECEIPT*\n`;
    msg += `==============================\n`;
    msg += `Customer: ${ticket.customerName}\n`;
    if (ticket.customerPhone) msg += `Phone: ${ticket.customerPhone}\n`;
    msg += `Ticket No: ${ticket.ticketId}\n`;
    if (ticket.dueDate) {
        msg += `Expected Date: ${new Date(ticket.dueDate).toLocaleDateString('en-IN')}\n`;
    }
    msg += `==============================\n\n`;

    if (type === 'deposit') {
        msg += `*SERVICE DETAILS:*\n${itemsStr}\n`;
        msg += `==============================\n`;
        msg += `Total Amount: Rs. ${parseFloat(ticket.totalAmount).toFixed(2)}\n`;
        msg += `Amount Paid: Rs. ${parseFloat(ticket.paidAmount).toFixed(2)}\n`;
        msg += `*PENDING BALANCE: Rs. ${parseFloat(ticket.balance).toFixed(2)}*\n`;
        msg += `==============================\n\n`;
        msg += `Thank you for choosing us!\nVisit again.`;
    } else if (type === 'ready') {
        msg += `*STATUS: READY FOR PICKUP*\n\n`;
        msg += `Your items are ready for pickup!\n\n`;
        msg += `*PENDING BALANCE: Rs. ${parseFloat(ticket.balance).toFixed(2)}*\n\n`;
        msg += `Please visit soon. Thank you!`;
    } else if (type === 'delivered') {
        msg += `*STATUS: DELIVERED*\n\n`;
        msg += `Your items have been delivered.\n\n`;
        msg += `Total Amount: Rs. ${parseFloat(ticket.totalAmount).toFixed(2)}\n`;
        msg += `Amount Paid: Rs. ${parseFloat(ticket.paidAmount).toFixed(2)}\n`;
        msg += `*PENDING BALANCE: Rs. ${parseFloat(ticket.balance).toFixed(2)}*\n\n`;
        msg += `Thank you for choosing us!\nVisit again.`;
    }

    const waLink = `https://wa.me/${ticket.customerPhone.length === 10 ? '91' + ticket.customerPhone : ticket.customerPhone}?text=${encodeURIComponent(msg)}`;
    window.open(waLink, '_blank');
};

// ==========================================
// CATALOG SETTINGS
// ==========================================

window.renderServiceCatalog = (searchQuery = '') => {
    const container = document.getElementById('service-catalog-list');
    if (!container) return;

    const catalog = ServiceDB.getCatalog();
    container.innerHTML = '';

    const query = searchQuery.toLowerCase().trim();
    const filtered = catalog.filter(item => item.name.toLowerCase().includes(query));

    if (filtered.length === 0) {
        container.innerHTML = `<div style="text-align: center; color: var(--md-sys-color-outline); margin-top: 20px;">No matching services found.</div>`;
        return;
    }

    filtered.forEach((item) => {
        container.innerHTML += `
            <div style="background: var(--md-sys-color-surface); padding: 10px 14px; border-radius: 14px; border: 1px solid rgba(0,0,0,0.06); display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.02); margin-bottom: 2px;">
                <div>
                    <div style="font-weight: 700; color: var(--md-sys-color-on-surface); font-size: 14px;">${item.name}</div>
                    <div style="font-size: 12px; color: var(--md-sys-color-on-surface-variant); margin-top: 1px; font-weight: 500;">Default: ₹${item.defaultPrice}</div>
                </div>
                <div style="display: flex; gap: 4px;">
                    <button class="btn-icon-only" onclick="window.editServiceCatalogItem('${item.id}')" style="color: var(--md-sys-color-primary); width: 32px; height: 32px; padding: 0;">
                        <span class="material-icons-round" style="font-size: 18px;">edit</span>
                    </button>
                    <button class="btn-icon-only" onclick="window.deleteServiceCatalogItem('${item.id}')" style="color: var(--custom-color-danger); width: 32px; height: 32px; padding: 0;">
                        <span class="material-icons-round" style="font-size: 18px;">delete</span>
                    </button>
                </div>
            </div>
        `;
    });
};

window.addServiceCatalogItem = () => {
    document.getElementById('scm-title').textContent = 'Add New Service';
    document.getElementById('scm-name').value = '';
    document.getElementById('scm-price').value = '100';

    document.getElementById('scm-save-btn').onclick = () => {
        const name = document.getElementById('scm-name').value.trim();
        const price = parseFloat(document.getElementById('scm-price').value) || 0;

        if (!name) return showToast('Enter service name');

        const catalog = ServiceDB.getCatalog();
        catalog.push({ id: crypto.randomUUID(), name, defaultPrice: price });
        ServiceDB.saveCatalog(catalog);
        window.renderServiceCatalog();
        window.closeModal('service-catalog-modal');
        showToast('Service added!');
    };

    window.openModal('service-catalog-modal');
};

window.editServiceCatalogItem = (id) => {
    const catalog = ServiceDB.getCatalog();
    const item = catalog.find(i => i.id === id);
    if (!item) return;

    document.getElementById('scm-title').textContent = 'Edit Service';
    document.getElementById('scm-name').value = item.name;
    document.getElementById('scm-price').value = item.defaultPrice;

    document.getElementById('scm-save-btn').onclick = () => {
        const name = document.getElementById('scm-name').value.trim();
        const price = parseFloat(document.getElementById('scm-price').value) || 0;

        if (!name) return showToast('Enter service name');

        ServiceDB.updateCatalogItem(id, { name, defaultPrice: price });
        window.renderServiceCatalog();
        window.closeModal('service-catalog-modal');
        showToast('Service updated!');
    };

    window.openModal('service-catalog-modal');
};

window.deleteServiceCatalogItem = (id) => {
    window.showConfirm("Delete this pre-defined service?", () => {
        const catalog = ServiceDB.getCatalog().filter(i => i.id !== id);
        ServiceDB.saveCatalog(catalog);
        window.renderServiceCatalog();
    }, "Delete Service", "delete_outline");
};

/**
 * Record a service ticket as an invoice in History
 */
function recordServiceInvoice(ticket) {
    if (typeof HistoryService !== 'undefined') {
        HistoryService.recordInvoice({
            type: 'Service',
            customerName: ticket.customerName,
            customerPhone: ticket.customerPhone,
            items: (ticket.items || []).map(it => ({
                displayName: it.description,
                price: it.price,
                qty: it.qty,
                total: it.price * (it.qty || 1),
                unit: 'Piece'
            })),
            total: ticket.totalAmount,
            paid: ticket.paidAmount,
            balance: ticket.balance,
            date: new Date().toISOString(),
            relatedId: ticket.ticketId,
            id: ticket.id
        });
    }
}

function showToast(msg) {
    const snackbar = document.getElementById('snackbar');
    if (snackbar) {
        snackbar.textContent = msg;
        snackbar.className = "show";
        setTimeout(() => { snackbar.className = snackbar.className.replace("show", ""); }, 3000);
    } else alert(msg);
}
