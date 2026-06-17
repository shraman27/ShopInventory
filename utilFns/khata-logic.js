/**
 * Khata (Ledger) UI Logic
 * Handles rendering the Khata dashboard, party details, and transaction entries.
 */

let isKhataSelectionMode = false;
let selectedParties = new Set();
let activeLongPressPartyId = null;
let currentKhataFilter = 'all'; // 'all', 'customer', 'supplier'
let activePartyId = null; // Currently viewed party
let activeRange = 'all';
let activeType = 'all';

/**
 * Render the main Khata Dashboard
 */
function renderKhataDashboard() {
    const listContainer = document.getElementById('khata-parties-list');
    const totalPayEl = document.getElementById('khata-total-pay');
    const totalReceiveEl = document.getElementById('khata-total-receive');
    const searchInput = document.getElementById('khata-search');

    if (!listContainer) return;

    // 1. Update Totals
    const totals = KhataService.getDashboardTotals();
    if (totalPayEl) totalPayEl.textContent = `₹${totals.totalToPay}`;
    if (totalReceiveEl) totalReceiveEl.textContent = `₹${totals.totalToReceive}`;

    // 2. Fetch and Filter Parties
    let parties = KhataService.getParties();

    if (currentKhataFilter !== 'all') {
        parties = parties.filter(p => p.type === currentKhataFilter);
    }

    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    if (query) {
        parties = parties.filter(p => p.name.toLowerCase().includes(query) || p.phone.includes(query));
    }

    // 3. Render List
    listContainer.innerHTML = '';

    if (parties.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state" style="margin-top: 40px;">
                <span class="material-icons-round" style="font-size: 48px; color: var(--md-sys-color-outline);">person_off</span>
                <p style="color: var(--md-sys-color-on-surface-variant); margin-top: 16px;">No parties found.</p>
            </div>
        `;
        return;
    }

    // Sort: highest balance first (either positive or negative)
    parties.sort((a, b) => {
        const balA = Math.abs(KhataService.getPartyBalance(a.id));
        const balB = Math.abs(KhataService.getPartyBalance(b.id));
        return balB - balA;
    });

    parties.forEach(party => {
        const balance = KhataService.getPartyBalance(party.id);
        const isToReceive = balance > 0;
        const isToPay = balance < 0;
        const balanceText = isToReceive ? `₹${balance} (To Receive)` : (isToPay ? `₹${Math.abs(balance)} (To Pay)` : 'Settled');
        const balanceColorClass = isToReceive ? 'text-receive' : (isToPay ? 'text-pay' : 'text-neutral');

        const initial = party.name ? party.name.charAt(0).toUpperCase() : (party.type === 'supplier' ? 'S' : 'C');
        const isSelected = selectedParties.has(party.id);
        
        const el = document.createElement('div');
        el.className = `party-card ${isSelected ? 'selected' : ''}`;
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.cursor = 'pointer';
        el.setAttribute('data-id', party.id);
        el.setAttribute('data-action', 'party-press');

        el.innerHTML = `
            ${isKhataSelectionMode ? `
                <div class="party-selection-checkbox" style="margin-right: 12px; color: var(--md-sys-color-primary);">
                    <span class="material-icons-round">${isSelected ? 'check_circle' : 'radio_button_unchecked'}</span>
                </div>
            ` : `
                <div class="party-avatar">
                    ${initial}
                </div>
            `}
            <div class="party-info" style="flex: 1;">
                <h4>${party.name}</h4>
                <p>${party.phone || party.type.toUpperCase()}</p>
            </div>
            <div class="party-balance ${balanceColorClass}" style="text-align: right; margin-right: 12px;">
                ${balanceText}
            </div>
        `;

        // Main click -> Ledger OR Toggle Selection
        el.onclick = () => {
            if (isKhataSelectionMode) {
                togglePartySelection(party.id);
            } else {
                openPartyDetails(party.id);
            }
        };

        listContainer.appendChild(el);
    });
}

/**
 * Multi-Selection Logic for Khata
 */
function handlePartyLongPress(partyId) {
    if (isKhataSelectionMode) return;
    activeLongPressPartyId = partyId;
    
    // Highlight the card
    const card = document.querySelector(`.party-card[data-id="${partyId}"]`);
    if (card) card.classList.add('party-active-highlight');

    // Show Action Sheet
    const title = document.getElementById('khata-party-longpress-title');
    const party = KhataService.getParty(partyId);
    if (title && party) title.textContent = party.name.toUpperCase();

    document.getElementById('khata-party-longpress-sheet-overlay')?.classList.add('active');
    document.getElementById('khata-party-longpress-sheet')?.classList.add('active');
    document.body.classList.add('modal-open');
}

function hideKhataPartyLongPressSheet() {
    document.getElementById('khata-party-longpress-sheet-overlay')?.classList.remove('active');
    document.getElementById('khata-party-longpress-sheet')?.classList.remove('active');
    document.body.classList.remove('modal-open');
    document.querySelectorAll('.party-active-highlight').forEach(el => el.classList.remove('party-active-highlight'));
    activeLongPressPartyId = null;
}

function startKhataSelectionMode(partyId) {
    isKhataSelectionMode = true;
    selectedParties.clear();
    if (partyId) selectedParties.add(partyId);
    renderKhataDashboard();
    _updateKhataSelectionBar();
}

function exitKhataSelectionMode() {
    isKhataSelectionMode = false;
    selectedParties.clear();
    renderKhataDashboard();
    _updateKhataSelectionBar();
}

function togglePartySelection(partyId) {
    if (selectedParties.has(partyId)) {
        selectedParties.delete(partyId);
    } else {
        selectedParties.add(partyId);
    }

    if (selectedParties.size === 0) {
        exitKhataSelectionMode();
    } else {
        renderKhataDashboard(); // Re-render to update checkboxes
        _updateKhataSelectionBar();
    }
}

function _updateKhataSelectionBar() {
    const bar = document.getElementById('khata-selection-bar');
    if (bar) bar.style.display = isKhataSelectionMode ? 'flex' : 'none';
    const countSpan = document.getElementById('khata-selection-count');
    if (countSpan) countSpan.textContent = selectedParties.size;
}

function handleBulkPartyDeletion() {
    if (selectedParties.size === 0) return;
    const msg = `Delete ${selectedParties.size} parties and all their records? This cannot be undone.`;
    if (!confirm(msg)) return;

    selectedParties.forEach(id => {
        KhataService.deleteParty(id);
    });

    exitKhataSelectionMode();
    if (typeof showSnackbar === 'function') showSnackbar(`${selectedParties.size} parties deleted`);
}

function quickTxn(partyId) {
    activePartyId = partyId;
    openTransactionModal('got'); // Default to 'Got' (payment) for quick entry
}

/**
 * Set active filter
 */
function setKhataFilter(filterType) {
    currentKhataFilter = filterType;
    document.querySelectorAll('.khata-tab').forEach(tab => {
        tab.classList.toggle('active', tab.getAttribute('data-filter') === filterType);
    });
    renderKhataDashboard();
}


/**
 * Party Bottom Sheet (Add/Edit)
 */
function openPartyModal(partyId = null) {
    const isEdit = !!partyId;
    const overlay = document.getElementById('khata-party-modal');
    const title = document.getElementById('party-modal-title');
    const btnDelete = document.getElementById('btn-delete-party');
    const balanceGroup = document.getElementById('initial-balance-group');

    document.getElementById('party-id').value = partyId || '';
    document.getElementById('party-name').value = '';
    document.getElementById('party-phone').value = '';
    document.getElementById('party-type').value = 'customer';
    document.getElementById('party-balance').value = '0';

    if (isEdit) {
        const party = KhataService.getParty(partyId);
        if (!party) return;
        title.textContent = 'Edit Party';
        document.getElementById('party-name').value = party.name;
        document.getElementById('party-phone').value = party.phone || '';
        document.getElementById('party-type').value = party.type;
        balanceGroup.style.display = 'none';
        btnDelete.style.display = 'block';
    } else {
        title.textContent = 'Add New Party';
        balanceGroup.style.display = 'block';
        btnDelete.style.display = 'none';
    }

    overlay.classList.add('active');
    document.body.classList.add('modal-open');

    // Close when tapping the backdrop (outside the sheet)
    overlay.onclick = (e) => {
        if (e.target === overlay) closePartyModal();
    };

    // Auto-focus name field
    setTimeout(() => {
        const nameInput = document.getElementById('party-name');
        if (nameInput) nameInput.focus();
    }, 350);
}

function closePartyModal() {
    const overlay = document.getElementById('khata-party-modal');
    if (overlay) {
        const content = overlay.querySelector('.modal-content');
        if (content) {
            content.style.animation = 'slideDownPopup 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards';
            setTimeout(() => {
                overlay.classList.remove('active');
                document.body.classList.remove('modal-open');
                content.style.animation = ''; // Reset for next open
                document.getElementById('party-id').value = '';
            }, 300); // Matches animation duration
        } else {
            overlay.classList.remove('active');
            document.body.classList.remove('modal-open');
            document.getElementById('party-id').value = '';
        }
    }
}

function saveParty() {
    const id = document.getElementById('party-id').value;
    const name = document.getElementById('party-name').value.trim();
    if (!name) {
        if (typeof showSnackbar === 'function') showSnackbar('Please enter a name');
        return;
    }

    const data = {
        name: name,
        phone: document.getElementById('party-phone').value,
        type: document.getElementById('party-type').value,
        initialBalance: parseFloat(document.getElementById('party-balance').value) || 0
    };

    if (id) {
        KhataService.updateParty(id, data);
        if (typeof showSnackbar === 'function') showSnackbar('Party updated');
    } else {
        const newParty = KhataService.addParty(data);
        if (typeof showSnackbar === 'function') showSnackbar('Party added');
        openPartyDetails(newParty.id);
    }

    closePartyModal();
    renderKhataDashboard();
}

function deleteCurrentParty() {
    if (!activePartyId) return;
    if (confirm('Are you sure you want to delete this party and all their transactions? This cannot be undone.')) {
        KhataService.deleteParty(activePartyId);
        closePartyModal();
        closePartyLedger();
        renderKhataDashboard();
        if (typeof showSnackbar === 'function') showSnackbar('Party deleted');
    }
}

/**
 * Party Details (Ledger View)
 */
function openPartyDetails(partyId) {
    activePartyId = partyId;
    const party = KhataService.getParty(partyId);
    if (!party) return;

    // Update Header
    document.getElementById('ledger-party-name').textContent = party.name;
    document.getElementById('ledger-party-phone').textContent = party.phone || party.type.toUpperCase();
    const initial = party.name ? party.name.charAt(0).toUpperCase() : (party.type === 'supplier' ? 'S' : 'C');
    document.getElementById('ledger-party-icon').textContent = initial;

    renderPartyLedger();

    // Show Panel with smooth slide
    const panel = document.getElementById('khata-party-ledger');
    if (panel) {
        panel.style.display = 'flex';
        // Force reflow before adding class for transition
        panel.offsetHeight;
        panel.classList.add('open');
    }

    // Add history state for hardware back button support
    window.history.pushState({ khataLedgerOpen: true }, '');
}

function closePartyLedger(fromHistory = false) {
    activePartyId = null;
    const panel = document.getElementById('khata-party-ledger');
    if (panel) {
        panel.classList.remove('open');
        // Wait for slide-out transition to complete before hiding
        setTimeout(() => {
            panel.style.display = 'none';
        }, 300);
    }
    renderKhataDashboard(); // Refresh totals on close

    // If closed via UI button, pop the history state to keep it clean
    if (!fromHistory && window.history.state && window.history.state.khataLedgerOpen) {
        window.history.back();
    }
}

// Handle Hardware Back Button
window.addEventListener('popstate', (e) => {
    const panel = document.getElementById('khata-party-ledger');
    if (panel && panel.classList.contains('open')) {
        closePartyLedger(true); // true = called from history pop
    }
});

function renderPartyLedger() {
    if (!activePartyId) return;

    // 1. Filter Transactions
    const txns = KhataService.getTransactionsForParty(activePartyId);
    const party = KhataService.getParty(activePartyId);
    const now = new Date();

    let filteredTxns = [...txns];

    // Apply Time Range Filter
    if (activeRange !== 'all') {
        const rangeMs = {
            '10d': 10 * 24 * 60 * 60 * 1000,
            '30d': 30 * 24 * 60 * 60 * 1000,
            '3m': 90 * 24 * 60 * 60 * 1000,
            '6m': 180 * 24 * 60 * 60 * 1000,
            '12m': 365 * 24 * 60 * 60 * 1000
        }[activeRange];

        if (rangeMs) {
            const cutoff = now.getTime() - rangeMs;
            filteredTxns = filteredTxns.filter(t => new Date(t.date).getTime() >= cutoff);
        }
    }

    // Apply Type Filter
    if (activeType !== 'all') {
        filteredTxns = filteredTxns.filter(t => t.type === activeType);
    }

    // 2. Totals (Based on ALL for true balance)
    let totalGave = 0;
    let totalGot = 0;

    if (party && party.initialBalance) {
        if (party.initialBalance > 0) totalGave += party.initialBalance;
        else totalGot += Math.abs(party.initialBalance);
    }

    txns.forEach(t => {
        if (t.type === 'gave') totalGave += t.amount;
        else totalGot += t.amount;
    });

    const balance = totalGave - totalGot;

    // 2. Update UI Summary
    const gaveEl = document.getElementById('ledger-total-gave');
    const gotEl = document.getElementById('ledger-total-got');
    const balEl = document.getElementById('ledger-net-balance');

    if (gaveEl) gaveEl.textContent = `₹${totalGave.toFixed(2)}`;
    if (gotEl) gotEl.textContent = `₹${totalGot.toFixed(2)}`;

    if (balEl) {
        balEl.textContent = `₹${Math.abs(balance).toFixed(2)}`;
        balEl.style.color = balance > 0 ? 'var(--custom-color-danger)' : (balance < 0 ? 'var(--custom-color-success)' : 'inherit');
    }

    // Render Transactions
    const listEl = document.getElementById('ledger-transactions-list');
    listEl.innerHTML = '';

    // Opening Balance Row (Only if range is 'all')
    if (party && party.initialBalance && activeRange === 'all') {
        const obRow = document.createElement('div');
        obRow.style.padding = '12px 16px';
        obRow.style.borderBottom = '1px solid var(--md-sys-color-outline-variant)';
        obRow.style.background = 'var(--md-sys-color-surface-container-low)';
        obRow.style.display = 'flex';
        obRow.style.justifyContent = 'space-between';
        obRow.style.alignItems = 'center';

        const isGave = party.initialBalance > 0;
        const amt = Math.abs(party.initialBalance).toFixed(2);

        obRow.innerHTML = `
            <div>
                <div style="font-weight: bold; font-size: 14px;">Opening Balance</div>
                <div style="font-size: 11px; opacity: 0.6;">Account Setup</div>
            </div>
            <div style="text-align: right; color: ${isGave ? 'var(--custom-color-danger)' : 'var(--custom-color-success)'}; font-weight: bold; font-size: 15px;">
                ${isGave ? '-' : '+'} ₹${amt}
            </div>
        `;
        listEl.appendChild(obRow);
    }

    if (txns.length === 0 && (!party || !party.initialBalance)) {
        listEl.innerHTML = `
            <div class="empty-state" style="margin-top: 40px; text-align: center;">
                <p style="color: var(--md-sys-color-on-surface-variant);">No transactions yet.</p>
            </div>
        `;
        return;
    }

    if (filteredTxns.length === 0) {
        listEl.innerHTML = `
            <div class="empty-state" style="margin-top: 40px; text-align: center; padding: 20px;">
                <p style="color: var(--md-sys-color-on-surface-variant); font-size: 14px;">No transactions for this selection.</p>
                <button class="btn-text" onclick="window.resetLedgerFilters()" style="margin-top: 8px; color: var(--md-sys-color-primary);">Clear Filters</button>
            </div>
        `;
        return;
    }

    filteredTxns.forEach(txn => {
        const row = document.createElement('div');
        row.className = 'ledger-row';
        row.setAttribute('data-txn-id', txn.id);
        row.setAttribute('data-txn-type', txn.type);
        const isGave = txn.type === 'gave';
        const color = isGave ? 'var(--custom-color-danger)' : 'var(--custom-color-success)';

        const date = new Date(txn.date);
        const dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        const hasDetails = txn.items && txn.items.length > 0;

        // 1. Detailed Item Breakdown (Hidden by default)
        let itemsHtml = '';
        if (hasDetails) {
            itemsHtml = `
                <div class="txn-item-breakdown" style="display: none; margin-top: 12px; border-top: 1px dashed var(--md-sys-color-outline-variant); padding-top: 8px;">
                    ${txn.items.map(it => {
                const name = it.name || it.displayName || 'Item';
                const total = (it.price * it.qty).toFixed(2);
                return `
                            <div class="item-detail-row">
                                <span>${name} (${it.qty}${it.unit || ''} × ₹${it.price})</span>
                                <span style="font-weight: 600;">₹${total}</span>
                            </div>
                        `;
            }).join('')}
                </div>
            `;
        }

        row.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div style="flex: 1; padding-right: 12px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 2px;">
                        <span class="material-icons-round" style="font-size: 18px; color: ${color}; opacity: 0.8;">
                            ${isGave ? 'receipt_long' : 'payments'}
                        </span>
                        <span style="font-weight: bold; font-size: 15px; color: var(--md-sys-color-on-surface);">
                            ${txn.description || (isGave ? 'Bill Credit' : 'Payment Received')}
                        </span>
                    </div>
                    <div style="font-size: 11px; opacity: 0.6; margin-left: 26px; display: flex; gap: 6px;">
                        <span>${dateStr} • ${timeStr}</span>
                        ${txn.paymentMethod ? `<span style="color: ${color}; font-weight: 700;">[${txn.paymentMethod.toUpperCase()}]</span>` : ''}
                    </div>
                </div>
                <div style="text-align: right; display: flex; align-items: center; gap: 8px;">
                    <div style="font-weight: 900; font-size: 18px; color: ${color};">
                        ${isGave ? '-' : '+'} ₹${txn.amount.toFixed(2)}
                    </div>
                    ${hasDetails ? `<span class="material-icons-round expand-icon" style="font-size: 20px; color: var(--md-sys-color-on-surface-variant); opacity: 0.7;">expand_more</span>` : '<span style="width: 20px;"></span>'}
                </div>
            </div>
            ${itemsHtml}
        `;

        // Toggle Details Logic
        if (hasDetails) {
            row.addEventListener('click', (e) => {
                const bd = row.querySelector('.txn-item-breakdown');
                const icon = row.querySelector('.expand-icon');
                if (bd && icon) {
                    if (bd.style.display === 'none') {
                        bd.style.display = 'block';
                        icon.textContent = 'expand_less';
                    } else {
                        bd.style.display = 'none';
                        icon.textContent = 'expand_more';
                    }
                }
            });
        }

        listEl.appendChild(row);
    });

    // Scroll to bottom
    listEl.scrollTop = listEl.scrollHeight;
}

function deleteTxn(id) {
    if (confirm('Delete this transaction?')) {
        KhataService.deleteTransaction(id);
        renderPartyLedger();
        if (typeof showSnackbar === 'function') showSnackbar('Transaction deleted');
    }
}

window.startNewKhataBill = function () {
    if (activePartyId) {
        window.redirectToBillingWithParty(activePartyId);
    }
};

/**
 * Transaction Modal
 */
function openTransactionModal(type, existingTxn = null) {
    if (!activePartyId) return;

    // Reset fields
    document.getElementById('txn-id').value = existingTxn ? existingTxn.id : '';
    document.getElementById('txn-amount').value = existingTxn ? existingTxn.amount : '';
    document.getElementById('txn-notes').value = existingTxn ? existingTxn.description : '';
    document.getElementById('txn-date').value = existingTxn ? existingTxn.date.split('T')[0] : new Date().toISOString().split('T')[0];

    // Toggle container visibility: only show when editing
    const toggleContainer = document.getElementById('txn-type-toggle-container');
    if (toggleContainer) {
        toggleContainer.style.display = existingTxn ? 'flex' : 'none';
    }

    // Reset payment method
    const radios = document.getElementsByName('pay-method');
    if (existingTxn && existingTxn.paymentMethod) {
        radios.forEach(r => r.checked = (r.value === existingTxn.paymentMethod));
    } else {
        if (radios.length > 0) radios[0].checked = true;
    }

    // Reset itemized list
    const list = document.getElementById('txn-items-list');
    list.innerHTML = '';

    if (existingTxn && existingTxn.items && existingTxn.items.length > 0) {
        existingTxn.items.forEach(it => {
            addManualTxnItemRow(it);
        });
    }

    // Set type and toggle
    switchTxnType(existingTxn ? existingTxn.type : type, !!existingTxn);

    document.getElementById('khata-transaction-modal').classList.add('active');
    document.body.classList.add('modal-open');
}

function switchTxnType(type, isEdit = false) {
    const btnGot = document.getElementById('toggle-txn-got');
    const btnGave = document.getElementById('toggle-txn-gave');
    const sectionGot = document.getElementById('section-txn-got');
    const listContainer = document.getElementById('txn-items-container');
    const typeInput = document.getElementById('txn-type');
    const amountInput = document.getElementById('txn-amount');

    typeInput.value = type;

    if (type === 'gave') {
        if (btnGave) {
            btnGave.style.background = 'var(--custom-color-danger)';
            btnGave.style.color = 'var(--md-sys-color-surface)';
        }
        if (btnGot) {
            btnGot.style.background = 'transparent';
            btnGot.style.color = 'var(--md-sys-color-on-surface-variant)';
        }
        if (sectionGot) sectionGot.style.display = 'none';
        if (listContainer) listContainer.style.display = 'block';
        amountInput.readOnly = true;
        amountInput.style.opacity = '0.7';
    } else {
        if (btnGot) {
            btnGot.style.background = 'var(--custom-color-success)';
            btnGot.style.color = 'var(--md-sys-color-surface)';
        }
        if (btnGave) {
            btnGave.style.background = 'transparent';
            btnGave.style.color = 'var(--md-sys-color-on-surface-variant)';
        }
        if (sectionGot) sectionGot.style.display = 'block';
        if (listContainer) listContainer.style.display = 'none';
        amountInput.readOnly = false;
        amountInput.style.opacity = '1';
    }
}

function redirectToBillingWithParty(partyId) {
    // 0. Close the Khata Ledger overlay first with smooth transition
    const panel = document.getElementById('khata-party-ledger');
    if (panel && panel.classList.contains('open')) {
        panel.classList.remove('open');
    }

    // 1. Wait for slide-out, then switch to Quick Bill
    setTimeout(() => {
        if (panel) panel.style.display = 'none';
        activePartyId = null;

        const navQuickBill = document.querySelector('[data-target="bill"]');
        if (navQuickBill) navQuickBill.click();

        // 2. Set global state for billing logic to pick up
        window.khataBillingRedirect = partyId;

        // 3. Trigger bill logic update (if function exists)
        if (typeof window.handleKhataBillingRedirect === 'function') {
            window.handleKhataBillingRedirect(partyId);
        }
    }, 320);
}

function editTxn(txnId) {
    const txns = KhataService.getTransactions();
    const txn = txns.find(t => t.id === txnId);
    if (txn) {
        openTransactionModal(txn.type, txn);
    }
}

function addManualTxnItemRow(data = null) {
    const list = document.getElementById('txn-items-list');
    const row = document.createElement('div');
    row.style.display = 'grid';
    row.style.gridTemplateColumns = '2fr 1fr 1fr 1.5fr auto';
    row.style.gap = '6px';
    row.style.alignItems = 'center';
    row.className = 'manual-txn-row';

    row.innerHTML = `
        <input type="text" placeholder="Item Name" class="txn-item-name" value="${data ? data.name : ''}" style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--md-sys-color-outline-variant); border-radius: 8px; font-size: 12px;">
        <input type="number" placeholder="Qty" class="txn-item-qty" value="${data ? data.qty : '1'}" style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--md-sys-color-outline-variant); border-radius: 8px; font-size: 12px;">
        <select class="txn-item-unit" style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--md-sys-color-outline-variant); border-radius: 8px; font-size: 11px;">
            <option value="Meter" ${data?.unit === 'Meter' ? 'selected' : ''}>Mtr</option>
            <option value="Piece" ${data?.unit === 'Piece' ? 'selected' : ''}>Pcs</option>
            <option value="Dozen" ${data?.unit === 'Dozen' ? 'selected' : ''}>Dzn</option>
            <option value="Box" ${data?.unit === 'Box' ? 'selected' : ''}>Box</option>
        </select>
        <input type="number" placeholder="Price" class="txn-item-amt" value="${data ? data.price : ''}" style="width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--md-sys-color-outline-variant); border-radius: 8px; font-size: 12px;">
        <button type="button" onclick="this.parentElement.remove(); calculateManualTxnTotal();" style="background: none; border: none; color: var(--custom-color-danger); padding: 0; cursor: pointer;">
            <span class="material-icons-round" style="font-size: 18px;">remove_circle_outline</span>
        </button>
    `;

    list.appendChild(row);

    // Auto-calculate on any change
    row.querySelectorAll('input, select').forEach(input => {
        input.addEventListener('input', calculateManualTxnTotal);
    });
}

function calculateManualTxnTotal() {
    const type = document.getElementById('txn-type').value;
    if (type !== 'gave') return;

    const itemRows = document.querySelectorAll('.manual-txn-row');
    let total = 0;
    itemRows.forEach(row => {
        const qty = parseFloat(row.querySelector('.txn-item-qty').value) || 0;
        const price = parseFloat(row.querySelector('.txn-item-amt').value) || 0;
        total += (qty * price);
    });

    const amountInput = document.getElementById('txn-amount');
    if (amountInput) amountInput.value = total > 0 ? total.toFixed(2) : '';
}

function closeTransactionModal() {
    document.getElementById('khata-transaction-modal').classList.remove('active');
    document.body.classList.remove('modal-open');
}

function saveTransaction() {
    if (!activePartyId) return;

    const amount = parseFloat(document.getElementById('txn-amount').value);
    if (!amount || amount <= 0) {
        if (typeof showSnackbar === 'function') showSnackbar('Please enter a valid amount');
        return;
    }

    // Collect itemized breakdown
    const itemRows = document.querySelectorAll('.manual-txn-row');
    const items = [];
    itemRows.forEach(row => {
        const name = row.querySelector('.txn-item-name').value.trim();
        const qty = parseFloat(row.querySelector('.txn-item-qty').value) || 0;
        const unit = row.querySelector('.txn-item-unit').value;
        const price = parseFloat(row.querySelector('.txn-item-amt').value) || 0;

        if (name || price > 0) {
            items.push({ name: name || 'Item', price: price, qty: qty, unit: unit });
        }
    });

    const type = document.getElementById('txn-type').value;
    const txnId = document.getElementById('txn-id').value;
    const notes = document.getElementById('txn-notes').value;
    const dateInput = document.getElementById('txn-date').value;
    const date = dateInput ? new Date(dateInput).toISOString() : new Date().toISOString();

    // Capture Payment Method for 'Got'
    let paymentMethod = '';
    if (type === 'got') {
        const selectedRadio = document.querySelector('input[name="pay-method"]:checked');
        paymentMethod = selectedRadio ? selectedRadio.value : 'Cash';
    }

    const txnData = {
        amount: amount,
        type: type,
        description: notes,
        date: date,
        items: items,
        paymentMethod: paymentMethod
    };

    if (txnId) {
        KhataService.updateTransaction(txnId, txnData);
    } else {
        txnData.partyId = activePartyId;
        KhataService.addTransaction(txnData);
    }

    closeTransactionModal();
    renderPartyLedger();
    if (typeof showSnackbar === 'function') showSnackbar(txnId ? 'Transaction updated' : 'Transaction saved');
}

/**
 * Handle Add Party Click
 */
function handleAddPartyClick() {
    openPartyModal();
}

// Attach Event Listeners specifically for Khata view
function attachKhataListeners() {
    const searchInput = document.getElementById('khata-search');
    if (searchInput) {
        searchInput.addEventListener('input', renderKhataDashboard);
    }

    const tabs = document.querySelectorAll('.khata-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            setKhataFilter(e.target.getAttribute('data-filter'));
        });
    });

    const btnAdd = document.getElementById('btn-add-party');
    if (btnAdd) {
        btnAdd.addEventListener('click', handleAddPartyClick);
    }

    const btnSaveTxn = document.getElementById('btn-save-txn');
    if (btnSaveTxn) {
        btnSaveTxn.addEventListener('click', saveTransaction);
    }

    const btnSaveParty = document.getElementById('btn-save-party');
    if (btnSaveParty) {
        btnSaveParty.addEventListener('click', saveParty);
    }

    const btnDeleteParty = document.getElementById('btn-delete-party');
    if (btnDeleteParty) {
        btnDeleteParty.addEventListener('click', deleteCurrentParty);
    }

    const btnEditPartyHeader = document.getElementById('btn-edit-party');
    if (btnEditPartyHeader) {
        btnEditPartyHeader.addEventListener('click', () => {
            if (activePartyId) {
                window.showKhataPartyOptionsSheet();
            }
        });
    }

    // Party Options Sheet Helpers
    window.showKhataPartyOptionsSheet = () => {
        document.getElementById('khata-party-options-sheet-overlay')?.classList.add('active');
        document.getElementById('khata-party-options-sheet')?.classList.add('active');
        document.body.classList.add('modal-open');
    };

    window.hideKhataPartyOptionsSheet = () => {
        document.getElementById('khata-party-options-sheet-overlay')?.classList.remove('active');
        document.getElementById('khata-party-options-sheet')?.classList.remove('active');
        document.body.classList.remove('modal-open');
    };

    window.openActivePartyEditModal = () => {
        window.hideKhataPartyOptionsSheet();
        if (activePartyId) {
            openPartyModal(activePartyId);
        }
    };

    const btnAddTxnItem = document.getElementById('btn-add-txn-item');
    if (btnAddTxnItem) {
        btnAddTxnItem.addEventListener('click', () => addManualTxnItemRow());
    }

    // Toggle Listeners
    const btnTglGave = document.getElementById('toggle-txn-gave');
    const btnTglGot = document.getElementById('toggle-txn-got');
    if (btnTglGave) btnTglGave.onclick = () => switchTxnType('gave');
    if (btnTglGot) btnTglGot.onclick = () => switchTxnType('got');
}

// Expose globally
window.renderKhataDashboard = renderKhataDashboard;
window.attachKhataListeners = attachKhataListeners;
window.openPartyDetails = openPartyDetails;
window.closePartyLedger = closePartyLedger;
window.openTransactionModal = openTransactionModal;
window.closeTransactionModal = closeTransactionModal;
window.openPartyModal = openPartyModal;
window.closePartyModal = closePartyModal;
window.deleteTxn = deleteTxn;
window.editTxn = editTxn;
window.quickTxn = quickTxn;
window.redirectToBillingWithParty = redirectToBillingWithParty;
window.calculateManualTxnTotal = calculateManualTxnTotal;
// Filter Bottom Sheet Logic
window.openKhataFilterSheet = () => {
    const overlay = document.getElementById('khata-filter-sheet-overlay');
    const box = document.getElementById('khata-filter-box');
    const filterBtn = document.querySelector('.ledger-filters .btn-icon-only');

    if (overlay && box && filterBtn) {
        // Position the popover right below the filter button
        const btnRect = filterBtn.getBoundingClientRect();
        box.style.top = (btnRect.bottom + 6) + 'px';
        box.style.right = (window.innerWidth - btnRect.right) + 'px';

        overlay.classList.add('active');
    }

    // Set UI based on current state
    document.querySelectorAll('#khata-filter-range-group .filter-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.range === activeRange);
    });
    document.querySelectorAll('#khata-filter-type-group .filter-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.type === activeType);
    });
};

window.hideKhataFilterSheet = () => {
    document.getElementById('khata-filter-sheet-overlay')?.classList.remove('active');
};

window.applyKhataFilters = () => {
    const rangeChip = document.querySelector('#khata-filter-range-group .filter-chip.active');
    const typeChip = document.querySelector('#khata-filter-type-group .filter-chip.active');

    if (rangeChip) activeRange = rangeChip.dataset.range;
    if (typeChip) activeType = typeChip.dataset.type;

    // Update Label
    const label = [];
    if (activeRange !== 'all') label.push(rangeChip.textContent);
    if (activeType !== 'all') label.push(typeChip.textContent);

    const labelEl = document.getElementById('khata-active-filter-text');
    if (labelEl) {
        labelEl.textContent = label.length > 0 ? label.join(' • ') : 'All Transactions';
    }

    renderPartyLedger();
    window.hideKhataFilterSheet();
};

window.resetLedgerFilters = () => {
    activeRange = 'all';
    activeType = 'all';

    const labelEl = document.getElementById('khata-active-filter-text');
    if (labelEl) labelEl.textContent = 'All Transactions';

    renderPartyLedger();
};

// Initialize listeners for the new filter chips inside the bottom sheet
document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('click', (e) => {
        if (e.target.matches('#khata-filter-range-group .filter-chip')) {
            document.querySelectorAll('#khata-filter-range-group .filter-chip').forEach(c => c.classList.remove('active'));
            e.target.classList.add('active');
        }
        if (e.target.matches('#khata-filter-type-group .filter-chip')) {
            document.querySelectorAll('#khata-filter-type-group .filter-chip').forEach(c => c.classList.remove('active'));
            e.target.classList.add('active');
        }
    });
});

window.showKhataTxnActionSheet = () => {
    document.getElementById('khata-txn-action-sheet-overlay')?.classList.add('active');
    document.body.classList.add('modal-open');
};

window.hideKhataTxnActionSheet = () => {
    document.getElementById('khata-txn-action-sheet-overlay')?.classList.remove('active');
    document.body.classList.remove('modal-open');
};
