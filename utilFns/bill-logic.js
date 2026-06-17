/**
 * Billing Logic
 * Manages Quick Bill (rush, no stock deduct) and Advance Bill (live stock deduct) modes,
 * as well as the meter/centimeter calculator.
 */

let billCart = [];
let billingMode = 'quick'; // 'quick' or 'advance'
let activeMeasureUnit = 'm'; // 'm' or 'cm'

/**
 * Top-level Quantity Calculator to ensure it's always available
 */
function calculateBillQty() {
    if (!Elements.billQtyMain) return;

    const qtyMain = parseFloat(Elements.billQtyMain.value) || 0;
    const measure = parseFloat(Elements.billQtyMeasure?.value);
    const isMeter = Elements.billUnit?.value === 'Meter';
    
    let finalQty = 0;

    if (isMeter && !isNaN(measure) && measure > 0) {
        // Case: Pieces x Length (e.g., 6 pcs x 80cm)
        const measureInMeters = activeMeasureUnit === 'cm' ? (measure / 100) : measure;
        finalQty = qtyMain * measureInMeters;
        
        if (Elements.smartQtyDisplay) {
            Elements.smartQtyDisplay.textContent = `Total: ${finalQty.toFixed(2)} m`;
            Elements.smartQtyDisplay.style.display = 'block';
        }
    } else {
        // Standard case: Just Quantity (Dozens, Pieces, or Meter direct)
        finalQty = qtyMain;
        if (Elements.smartQtyDisplay) Elements.smartQtyDisplay.style.display = 'none';
    }

    // Sync to hidden input for Add To Bill
    if (Elements.billQty) {
        Elements.billQty.value = finalQty > 0 ? finalQty.toFixed(2) : '';
    }
}

/**
 * Main Initialization for Billing Listeners
 */
function attachQuickBillListeners(callbacks = {}) {
    // 1. Mode Switching
    if (Elements.btnModeQuick && Elements.btnModeAdvance) {
        Elements.btnModeQuick.addEventListener('click', () => setBillingMode('quick'));
        Elements.btnModeAdvance.addEventListener('click', () => setBillingMode('advance'));
    }

    // 3. Customer Auto-Lookup (Phone -> Name)
    const phoneInput = document.getElementById('bill-customer-phone');
    const nameInput = document.getElementById('bill-customer-name');
    if (phoneInput && nameInput) {
        phoneInput.addEventListener('input', (e) => {
            const phone = e.target.value.trim();
            if (phone.length === 10) {
                const customers = typeof CustomerService !== 'undefined' ? CustomerService.getCustomers() : [];
                const customer = customers.find(c => c.phone === phone);
                if (customer) {
                    nameInput.value = customer.name;
                    window.showSnackbar(`Linked: ${customer.name}`);
                }
            }
        });
    }

    // 3.1 Cut Size Controls
    if (Elements.btnMeasureMinus && Elements.billQtyMeasure) {
        Elements.btnMeasureMinus.addEventListener('click', () => {
            const val = parseFloat(Elements.billQtyMeasure.value) || 0;
            const step = 1;
            Elements.billQtyMeasure.value = Math.max(0, val - step);
            calculateBillQty();
        });
    }
    if (Elements.btnMeasurePlus && Elements.billQtyMeasure) {
        Elements.btnMeasurePlus.addEventListener('click', () => {
            const val = parseFloat(Elements.billQtyMeasure.value) || 0;
            const step = 1;
            Elements.billQtyMeasure.value = (val + step);
            calculateBillQty();
        });
    }

    // 4. Category Selection
    if (Elements.billCategory) {
        Elements.billCategory.addEventListener('change', () => {
            const catName = Elements.billCategory.value;
            const categories = typeof CategoryService !== 'undefined' ? CategoryService.getCategories() : [];
            const category = categories.find(c => c.name === catName);
            
            if (!category) {
                if (Elements.billItemGroup) Elements.billItemGroup.style.display = 'none';
                if (Elements.billShadeGroup) Elements.billShadeGroup.style.display = 'none';
                return;
            }

            // Populate Units
            if (category.multiUnitEnabled) {
                Elements.billUnit.innerHTML = `
                    <option value="Dozen">Dozen</option>
                    <option value="Piece">Piece</option>
                `;
                Elements.billUnit.value = 'Dozen';
            } else {
                Elements.billUnit.innerHTML = `<option value="${category.unit || 'Meter'}">${category.unit || 'Meter'}</option>`;
                Elements.billUnit.value = category.unit || 'Meter';
            }

            // Handle Mode Specifics
            if (billingMode === 'advance') {
                if (Elements.billPrice) Elements.billPrice.value = '';
                if (Elements.billItemGroup) Elements.billItemGroup.style.display = 'block';
                if (Elements.billShadeGroup) Elements.billShadeGroup.style.display = 'none';
                
                populateAdvanceItems(catName);
            } else {
                if (Elements.billItemGroup) Elements.billItemGroup.style.display = 'none';
                if (Elements.billShadeGroup) Elements.billShadeGroup.style.display = 'none';
                
                // Auto-Price Quick Mode
                let price = 0;
                if (category.multiUnitEnabled) {
                    price = category.isPriceLocked ? (category.dozenPrice || 0) : (category.dozenPrice || 0);
                } else {
                    price = category.isPriceLocked ? (category.globalRetailPrice || category.default_price || 0) : (category.default_price || 0);
                }
                if (Elements.billPrice) Elements.billPrice.value = price;
            }

            syncCalculatorUI();
        });
    }

    // 3. Item & Shade Selection
    if (Elements.billItem) {
        Elements.billItem.addEventListener('change', () => {
            const itemId = Elements.billItem.value;
            const inventory = typeof InventoryService !== 'undefined' ? InventoryService.getInventory() : [];
            const item = inventory.find(i => i.id === itemId);
            if (!item) return;

            const category = CategoryService.getCategories().find(c => c.name === item.Category);
            
            if (category && category.hasVariants && item.subItems?.length > 0) {
                populateAdvanceShades(item);
                if (Elements.billShadeGroup) Elements.billShadeGroup.style.display = 'block';
                if (Elements.billPrice) Elements.billPrice.value = '';
            } else {
                if (Elements.billShadeGroup) Elements.billShadeGroup.style.display = 'none';
                setAdvancePrice(item, null, category);
            }
        });
    }

    if (Elements.billShade) {
        Elements.billShade.addEventListener('change', () => {
            const itemId = Elements.billItem.value;
            const shadeName = Elements.billShade.value;
            const inventory = InventoryService.getInventory();
            const item = inventory.find(i => i.id === itemId);
            const category = CategoryService.getCategories().find(c => c.name === item?.Category);
            
            if (item && category) {
                const shade = item.subItems?.find(s => s.name === shadeName);
                setAdvancePrice(item, shade, category);
            }
        });
    }

    // 4. Unit & Visibility Sync
    if (Elements.billUnit) {
        Elements.billUnit.addEventListener('change', () => {
            const catName = Elements.billCategory?.value;
            const category = CategoryService.getCategories().find(c => c.name === catName);
            if (!category) return;
            
            syncCalculatorUI();

            if (!category.multiUnitEnabled) return;

            if (billingMode === 'advance') {
                const itemId = Elements.billItem?.value;
                const shadeName = Elements.billShade?.value;
                const inventory = InventoryService.getInventory();
                const item = inventory.find(i => i.id === itemId);
                if (item) {
                    const shade = shadeName ? item.subItems?.find(s => s.name === shadeName) : null;
                    setAdvancePrice(item, shade, category);
                }
            } else {
                if (Elements.billUnit.value === 'Dozen') {
                    if (Elements.billPrice) Elements.billPrice.value = category.dozenPrice || 0;
                } else {
                    if (Elements.billPrice) Elements.billPrice.value = category.piecePrice || 0;
                }
            }
        });
    }

    // 5. Add To Bill
    if (Elements.btnAddToBill) {
        Elements.btnAddToBill.addEventListener('click', () => {
            const catName = Elements.billCategory?.value;
            const price = parseFloat(Elements.billPrice?.value) || 0;
            const qty = parseFloat(Elements.billQty?.value) || 0;
            const unit = Elements.billUnit?.value || 'Meter';

            if (!catName || qty <= 0) {
                if (typeof showSnackbar === 'function') showSnackbar('Select category and valid quantity.');
                return;
            }

            const itemPayload = {
                id: Date.now(),
                mode: billingMode,
                category: catName,
                price,
                qty,
                unit,
                qtyMain: parseFloat(Elements.billQtyMain?.value) || 0,
                measure: parseFloat(Elements.billQtyMeasure?.value) || 0,
                measureUnit: activeMeasureUnit,
                total: Math.round(price * qty * 100) / 100,
                displayName: catName
            };

            if (billingMode === 'advance') {
                const itemId = Elements.billItem?.value;
                if (!itemId) {
                    showSnackbar('Select an item.');
                    return;
                }
                const inv = InventoryService.getInventory();
                const invItem = inv.find(i => i.id === itemId);
                if (invItem) {
                    itemPayload.itemId = itemId;
                    
                    // Improved display name logic with fallbacks
                    const itemLabel = invItem.Color_Name || invItem.Manual_Code || 'Main Stock';
                    itemPayload.displayName = `${catName} - ${itemLabel}`;
                    
                    const sName = Elements.billShade?.value;
                    if (sName) {
                        itemPayload.shadeName = sName;
                        itemPayload.displayName += ` (${sName})`;
                    }
                }
            }

            billCart.push(itemPayload);
            renderQuickBillCart();
            
            // Reset inputs & sync hidden qty
            if (Elements.billQtyMain) Elements.billQtyMain.value = '1';
            if (Elements.billQtyMeasure) Elements.billQtyMeasure.value = '';
            if (Elements.smartQtyDisplay) Elements.smartQtyDisplay.style.display = 'none';
            
            // Category reset removed for faster multi-item entry from same category

            calculateBillQty();
            
            if (typeof showSnackbar === 'function') showSnackbar('Item added!');
        });
    }

    // 6. Checkout
    if (Elements.quickBillCheckoutForm) {
        Elements.quickBillCheckoutForm.addEventListener('submit', (e) => handleQuickBillCheckout(e, 'whatsapp'));
    }

    const btnSaveNoWa = document.getElementById('btn-bill-save-khata');
    if (btnSaveNoWa) {
        btnSaveNoWa.addEventListener('click', (e) => handleQuickBillCheckout(e, 'save'));
    }

    const btnSms = document.getElementById('btn-bill-sms');
    if (btnSms) {
        btnSms.addEventListener('click', (e) => handleQuickBillCheckout(e, 'sms'));
    }

    // 6.1 Clear Bill
    const btnClear = document.getElementById('btn-clear-bill');
    if (btnClear) {
        btnClear.addEventListener('click', () => {
            if (billCart.length > 0 && confirm('Are you sure you want to clear all items from the current bill?')) {
                billCart = [];
                renderQuickBillCart();
                showSnackbar('Bill cleared');
            }
        });
    }

    // 6.2 Khata Integration Toggle
    const khataToggle = document.getElementById('khata-bill-toggle');
    const khataSection = document.getElementById('khata-bill-section');
    if (khataToggle && khataSection) {
        khataToggle.addEventListener('change', () => {
            const enabled = khataToggle.checked;
            khataSection.style.display = enabled ? 'block' : 'none';
            if (enabled) {
                populateBillPartySelect();
                // Animate reveal
                khataSection.style.animation = 'none';
                khataSection.offsetHeight; // reflow
                khataSection.style.animation = 'fadeSlideDown 0.25s ease';
            }
        });
    }

    // 6.3 Party select and amount listeners (active regardless, but hidden by toggle)
    const partySelect = document.getElementById('bill-party-select');
    if (partySelect) {
        partySelect.addEventListener('change', () => {
            const partyId = partySelect.value;
            const party = typeof KhataService !== 'undefined' ? KhataService.getParty(partyId) : null;
            if (party) {
                const phoneInput = document.getElementById('bill-customer-phone') || Elements.billPhone;
                const nameInput = document.getElementById('bill-customer-name');
                if (phoneInput && party.phone) {
                    phoneInput.value = party.phone.replace('+91', '').trim();
                }
                if (nameInput && party.name) {
                    nameInput.value = party.name;
                }
            }
            calculateBillRemainingBalance();
        });
    }

    const amountReceivedInput = document.getElementById('bill-amount-received');
    if (amountReceivedInput) {
        amountReceivedInput.addEventListener('input', calculateBillRemainingBalance);
    }

    // 6.4 Discount Listeners
    const discountPct = document.getElementById('bill-discount-pct');
    const discountAmt = document.getElementById('bill-discount-amt');
    if (discountPct) discountPct.addEventListener('input', (e) => syncBillDiscount('pct', e.target.value));
    if (discountAmt) discountAmt.addEventListener('input', (e) => syncBillDiscount('amt', e.target.value));

    // 7. Setup Component Logic
    setupSmartCalculator();
    syncCalculatorUI();
}

function populateBillPartySelect() {
    // This is now handled by renderBillPartyList
    window.renderBillPartyList();
}

window.toggleBillPartyMenu = (e) => {
    if (e) e.stopPropagation();
    const menu = document.getElementById('bill-party-drop-menu');
    const trigger = document.getElementById('bill-party-drop-trigger');
    if (!menu || !trigger) return;

    const isOpen = menu.style.display === 'flex';
    menu.style.display = isOpen ? 'none' : 'flex';
    trigger.classList.toggle('active', !isOpen);

    if (!isOpen) {
        window.renderBillPartyList();
        setTimeout(() => document.getElementById('bill-party-inner-search').focus(), 100);
    }
};

window.renderBillPartyList = (query = '') => {
    const list = document.getElementById('bill-party-inner-list');
    if (!list || typeof KhataService === 'undefined') return;

    const parties = KhataService.getParties();
    const filtered = parties.filter(p => {
        const queryLower = query.toLowerCase();
        return p.name.toLowerCase().includes(queryLower) || 
               (p.phone && p.phone.includes(queryLower));
    });

    list.innerHTML = '';
    if (filtered.length === 0) {
        list.innerHTML = '<div class="srv-no-results">No parties found</div>';
        return;
    }

    filtered.forEach(p => {
        const balance = KhataService.getPartyBalance(p.id);
        const balStr = balance !== 0 ? ` | ₹${Math.abs(balance)} ${balance > 0 ? 'due' : 'adv'}` : '';
        const item = document.createElement('div');
        item.className = 'srv-item';
        item.innerHTML = `
            <span>${p.name} <span style="font-size: 11px; color: var(--md-sys-color-outline); margin-left: 4px;">${p.phone ? '(' + p.phone + ')' : ''}</span></span>
            <span class="price-tag" style="margin-left: 8px;">${balStr || 'Settled'}</span>
        `;
        item.onclick = (e) => {
            e.stopPropagation();
            window.selectBillPartyItem(p.id, p.name);
        };
        list.appendChild(item);
    });
};

window.filterBillPartyList = () => {
    const val = document.getElementById('bill-party-inner-search').value;
    window.renderBillPartyList(val);
};

window.selectBillPartyItem = (partyId, partyName) => {
    const hiddenInput = document.getElementById('bill-party-select');
    const label = document.getElementById('bill-party-current-label');
    const menu = document.getElementById('bill-party-drop-menu');
    const trigger = document.getElementById('bill-party-drop-trigger');

    if (hiddenInput) {
        hiddenInput.value = partyId;
        // Trigger manual change event if needed
        hiddenInput.dispatchEvent(new Event('change'));
    }
    if (label) label.textContent = partyName;
    if (menu) menu.style.display = 'none';
    if (trigger) trigger.classList.remove('active');
    
    if (typeof calculateBillRemainingBalance === 'function') calculateBillRemainingBalance();
};

function calculateBillRemainingBalance() {
    const total = parseFloat(document.getElementById('bill-grand-total')?.textContent) || 0;
    const discountPct = parseFloat(document.getElementById('bill-discount-pct')?.value) || 0;
    const discountAmtInput = parseFloat(document.getElementById('bill-discount-amt')?.value) || 0;
    
    // Calculate actual discount
    let totalDiscount = discountAmtInput;
    if (discountPct > 0) {
        totalDiscount += (total * discountPct) / 100;
    }
    
    const finalTotal = Math.max(0, total - totalDiscount);
    const savedLabel = document.getElementById('bill-discount-label');
    const finalTotalEl = document.getElementById('bill-final-total');
    
    if (savedLabel) savedLabel.textContent = `₹${totalDiscount.toFixed(2)} Saved`;
    if (finalTotalEl) finalTotalEl.textContent = finalTotal.toFixed(2);

    const khataEnabled = document.getElementById('khata-bill-toggle')?.checked;
    const display = document.getElementById('bill-balance-display');
    const balEl = document.getElementById('bill-remaining-balance');
    const partyId = document.getElementById('bill-party-select')?.value;

    if (!khataEnabled) {
        if (display) display.style.display = 'none';
        return;
    }

    const received = parseFloat(document.getElementById('bill-amount-received')?.value) || 0;
    const balance = finalTotal - received;

    if (partyId && balance > 0) {
        if (display) display.style.display = 'block';
        if (balEl) balEl.textContent = balance.toFixed(2);
    } else {
        if (display) display.style.display = 'none';
    }
}

function syncBillDiscount(source, val) {
    // If user types in percent, we might want to clear or adjust amount? 
    // For now, let them stack or just use one. The user asked for "box add karo % and amount vise"
    // We will calculate both.
    calculateBillRemainingBalance();
}

function syncCalculatorUI() {
    if (!Elements.meterMeasurementGroup) return;
    const isMeter = Elements.billUnit?.value === 'Meter';
    Elements.meterMeasurementGroup.style.display = isMeter ? 'block' : 'none';
    if (Elements.smartQtyChips) Elements.smartQtyChips.style.display = isMeter ? 'flex' : 'none';
    calculateBillQty();
}

function setBillingMode(mode) {
    billingMode = mode;
    if (Elements.btnModeQuick) {
        Elements.btnModeQuick.classList.toggle('active', mode === 'quick');
        Elements.btnModeQuick.style.background = mode === 'quick' ? 'var(--md-sys-color-surface)' : 'transparent';
        Elements.btnModeQuick.style.color = mode === 'quick' ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface-variant)';
    }
    if (Elements.btnModeAdvance) {
        Elements.btnModeAdvance.classList.toggle('active', mode === 'advance');
        Elements.btnModeAdvance.style.background = mode === 'advance' ? 'var(--md-sys-color-surface)' : 'transparent';
        Elements.btnModeAdvance.style.color = mode === 'advance' ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-on-surface-variant)';
    }
    // Refresh UI
    if (Elements.billCategory?.value) {
        const event = new Event('change');
        Elements.billCategory.dispatchEvent(event);
    }
}

function populateAdvanceItems(categoryName) {
    if (!Elements.billItem) return;
    const items = InventoryService.getInventory().filter(i => i.Category === categoryName);
    
    let html = '<option value="">Select Item...</option>';
    items.forEach(i => {
        const label = i.Color_Name || i.Manual_Code || `Item (${i.id.substring(0, 4)})`;
        html += `<option value="${i.id}">${label}</option>`;
    });
    Elements.billItem.innerHTML = html;

    // UX Improvement: Auto-select if only one item exists
    if (items.length === 1) {
        Elements.billItem.value = items[0].id;
        // Trigger change to populate shades/price
        Elements.billItem.dispatchEvent(new Event('change'));
    }
}

function populateAdvanceShades(item) {
    if (!Elements.billShade) return;
    let html = '<option value="">Select Shade...</option>';
    item.subItems?.forEach(s => {
        html += `<option value="${s.name}">${s.name}</option>`;
    });
    Elements.billShade.innerHTML = html;
}

function setAdvancePrice(item, shade, category) {
    if (!Elements.billPrice || !item) return;

    if (category?.multiUnitEnabled) {
        const unit = Elements.billUnit?.value;
        const dozP = category.isPriceLocked ? (category.dozenPrice || 0) : (item.dozenPrice || category.dozenPrice || 0);
        const pcP = category.isPriceLocked ? (category.piecePrice || 0) : (item.piecePrice || category.piecePrice || 0);
        Elements.billPrice.value = unit === 'Dozen' ? dozP : pcP;
        return;
    }

    let price = 0;
    if (category?.isPriceLocked) {
        price = category.globalRetailPrice || category.default_price || 0;
    } else {
        // Correct property names for Retail Price fallback
        price = (shade?.price) || parseFloat(item.Retail_Price) || parseFloat(item.retail_price) || (category?.default_price) || 0;
    }
    Elements.billPrice.value = price;
}

function setupSmartCalculator() {
    if (Elements.billQtyMain) Elements.billQtyMain.addEventListener('input', calculateBillQty);
    if (Elements.billQtyMeasure) Elements.billQtyMeasure.addEventListener('input', calculateBillQty);

    // Quantity Plus/Minus Buttons
    if (Elements.btnQtyPlus) {
        Elements.btnQtyPlus.addEventListener('click', () => {
            const current = parseFloat(Elements.billQtyMain.value) || 0;
            Elements.billQtyMain.value = current + 1;
            calculateBillQty();
        });
    }

    if (Elements.btnQtyMinus) {
        Elements.btnQtyMinus.addEventListener('click', () => {
            const current = parseFloat(Elements.billQtyMain.value) || 0;
            if (current > 1) {
                Elements.billQtyMain.value = current - 1;
                calculateBillQty();
            }
        });
    }

    const toggleBtnUnit = (unit) => {
        activeMeasureUnit = unit;
        if (Elements.btnUnitM) Elements.btnUnitM.classList.toggle('active', unit === 'm');
        if (Elements.btnUnitCm) Elements.btnUnitCm.classList.toggle('active', unit === 'cm');
        
        // Style updates to match the new premium UI with light purple feedback
        [Elements.btnUnitM, Elements.btnUnitCm].forEach(btn => {
            if (!btn) return;
            const isActive = btn.classList.contains('active');
            btn.style.background = isActive ? 'var(--md-sys-color-primary-container)' : 'transparent';
            btn.style.color = isActive ? 'var(--md-sys-color-on-primary-container)' : 'var(--md-sys-color-on-surface-variant)';
            btn.style.boxShadow = 'none'; // Removed shadow to avoid choppy effect
            btn.style.fontWeight = isActive ? '800' : '600';
        });
        calculateBillQty();
    };

    if (Elements.btnUnitM) Elements.btnUnitM.addEventListener('click', () => toggleBtnUnit('m'));
    if (Elements.btnUnitCm) Elements.btnUnitCm.addEventListener('click', () => toggleBtnUnit('cm'));

    // Navigation
    if (Elements.btnNavBillChips) {
        Elements.btnNavBillChips.addEventListener('click', () => {
            Elements.billSettingsHome.style.display = 'none';
            Elements.settingsBillChipsPanel.style.display = 'block';
        });
    }
    if (Elements.btnBackBillSettings) {
        Elements.btnBackBillSettings.addEventListener('click', () => {
            Elements.billSettingsHome.style.display = 'block';
            Elements.settingsBillChipsPanel.style.display = 'none';
        });
    }

    // Chips (Shortcuts)
    const loadChips = () => {
        const stored = localStorage.getItem('tailorstock_bill_settings');
        try { 
            const data = stored ? JSON.parse(stored).quickChips : null;
            if (!data) return [
                {val: 70, unit: 'cm'}, {val: 75, unit: 'cm'}, {val: 80, unit: 'cm'}
            ];
            // Migration for old format (simple numbers)
            return data.map(c => typeof c === 'number' ? {val: c, unit: 'cm'} : c);
        } catch(e) { 
            return [{val: 70, unit: 'cm'}, {val: 75, unit: 'cm'}, {val: 80, unit: 'cm'}]; 
        }
    };

    const renderChips = () => {
        const chips = loadChips();
        if (Elements.smartQtyChips) {
            Elements.smartQtyChips.innerHTML = chips.map(c => 
                `<button type="button" class="btn-chip" data-val="${c.val}" data-unit="${c.unit}" style="flex: 1; padding: 6px; border: 1px solid var(--md-sys-color-outline); background: var(--md-sys-color-surface); border-radius: 20px; font-size: 11px; font-weight: 600;">${c.val}${c.unit}</button>`
            ).join('');
            Elements.smartQtyChips.querySelectorAll('.btn-chip').forEach(btn => {
                btn.addEventListener('click', () => {
                    if (Elements.billQtyMeasure) Elements.billQtyMeasure.value = btn.dataset.val;
                    toggleBtnUnit(btn.dataset.unit);
                });
            });
        }
        if (Elements.settingsChipsList) {
            Elements.settingsChipsList.innerHTML = chips.map((c, i) => `
                <div style="display: flex; align-items: center; background: var(--md-sys-color-surface); border: 1px solid var(--md-sys-color-outline); border-radius: 16px; padding: 4px 12px; gap: 8px;">
                    <span style="font-weight: 600; font-size: 13px;">${c.val}${c.unit}</span>
                    <button type="button" onclick="window.removeBillChip(${i})" style="border:none; background:none; color:var(--md-sys-color-error); cursor:pointer;"><span class="material-icons-round" style="font-size:16px;">close</span></button>
                </div>
            `).join('');
        }
    };

    if (Elements.btnAddBillChip) {
        Elements.btnAddBillChip.addEventListener('click', () => {
            const val = parseFloat(document.getElementById('settings-new-chip-val')?.value);
            const unit = document.getElementById('settings-new-chip-unit')?.value || 'cm';
            if (!val) return;
            
            const chips = loadChips();
            // Check if already exists
            const exists = chips.some(c => c.val === val && c.unit === unit);
            if (!exists) {
                chips.push({val, unit});
                localStorage.setItem('tailorstock_bill_settings', JSON.stringify({ quickChips: chips }));
                renderChips();
                const valInput = document.getElementById('settings-new-chip-val');
                if (valInput) valInput.value = '';
            }
        });
    }

    window.removeBillChip = (idx) => {
        const chips = loadChips();
        chips.splice(idx, 1);
        localStorage.setItem('tailorstock_bill_settings', JSON.stringify({ quickChips: chips }));
        renderChips();
    };

    renderChips();
    calculateBillQty();
}

function renderQuickBillCart() {
    if (!Elements.billCartContainer) return;
    if (billCart.length === 0) {
        Elements.billCartContainer.innerHTML = '<div style="text-align:center; padding:32px; opacity:0.5;">Cart is empty</div>';
        if (Elements.billGrandTotal) Elements.billGrandTotal.textContent = '0.00';
        return;
    }

    let total = 0;
    Elements.billCartContainer.innerHTML = billCart.map((item, i) => {
        total += item.total;
        
        let qtyCalculation = `${item.qty.toFixed(2)} ${item.unit}`;
        let details = '';

        if (item.unit === 'Meter' && item.measure > 0) {
            qtyCalculation = `${item.qty.toFixed(2)}m`;
            details = `<div style="font-size: 11px; opacity: 0.7;">(${item.qtyMain} pcs × ${item.measure}${item.measureUnit})</div>`;
        } else if (item.unit !== 'Meter') {
            qtyCalculation = `${item.qty} ${item.unit}`;
        }

        return `
            <div class="cart-item" style="padding: 14px; border-bottom: 1px solid var(--md-sys-color-outline-variant); display: flex; justify-content: space-between; align-items: flex-start; background: var(--md-sys-color-surface);">
                <div style="flex: 1;">
                    <div style="font-weight: 600; font-size: 14px; color: var(--md-sys-color-on-surface); margin-bottom: 2px;">${item.displayName}</div>
                    <div style="display: flex; flex-direction: column; gap: 1px;">
                        <div style="font-size: 12px; font-weight: 500; color: var(--md-sys-color-primary);">
                            ${qtyCalculation} × ₹${item.price.toLocaleString('en-IN')}
                        </div>
                        ${details}
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 10px; margin-left: 12px;">
                    <div style="text-align: right;">
                        <div style="font-weight: 800; color: var(--md-sys-color-on-surface); font-size: 15px;">₹${item.total.toFixed(2)}</div>
                    </div>
                    <button class="btn-icon-only" style="color: var(--md-sys-color-error); width: 32px; height: 32px; min-width: 32px; background: var(--md-sys-color-error-container); border-radius: 8px;" onclick="window.removeFromBill(${i})">
                        <span class="material-icons-round" style="font-size: 18px;">delete_outline</span>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    if (Elements.billGrandTotal) Elements.billGrandTotal.textContent = total.toFixed(2);
    
    // Sync with Khata
    calculateBillRemainingBalance();
}

function removeFromBill(index) {
    billCart.splice(index, 1);
    renderQuickBillCart();
}

function handleQuickBillCheckout(e, actionType = 'whatsapp') {
    if (e) e.preventDefault();
    
    // Guard against multiple submissions
    const submitBtn = document.getElementById('btn-bill-whatsapp');
    if (submitBtn && submitBtn.disabled) return;
    if (submitBtn) {
        submitBtn.disabled = true;
        setTimeout(() => { if (submitBtn) submitBtn.disabled = false; }, 3000);
    }

    if (billCart.length === 0) {
        showSnackbar("Cart is empty!");
        return;
    }

    const phone = Elements.billPhone?.value.trim() || '';
    const customerNameInput = document.getElementById('bill-customer-name');
    const customerName = customerNameInput ? customerNameInput.value.trim() : '';
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-IN');
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    let grandTotal = 0;
    const shopName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorStock';
    
    // Different message formats based on action
    let msg = `*${shopName.toUpperCase()} OFFICIAL INVOICE*\n`;
    let smsMsg = `${shopName} Bill\n`;

    msg += `==============================\n`;
    if (customerName) {
        msg += `Customer: ${customerName}\n`;
        smsMsg += `Cust: ${customerName}\n`;
    }
    if (phone) {
        msg += `Phone: ${phone}\n`;
    }
    msg += `Date: ${dateStr}\n`;
    msg += `Time: ${timeStr}\n`;
    msg += `==============================\n\n`;

    billCart.forEach((item, i) => {
        grandTotal += item.total;
        
        let calculationLine = '';
        if (item.unit === 'Meter' && item.measure > 0) {
            calculationLine = `${item.qtyMain} pcs x ${item.measure}${item.measureUnit} = ${item.qty.toFixed(2)}m`;
        } else {
            calculationLine = `${item.qty} ${item.unit}`;
        }

        msg += `*${i + 1}. ${item.displayName.toUpperCase()}*\n`;
        msg += `   ${calculationLine} x Rs. ${item.price}\n`;
        msg += `   Subtotal: *Rs. ${item.total.toFixed(2)}*\n\n`;

        // Inventory Logic
        if (item.mode === 'advance' && item.itemId) {
            const inventory = InventoryService.getInventory();
            const invItem = inventory.find(x => x.id === item.itemId);
            if (invItem) {
                if (item.shadeName && invItem.subItems) {
                    const shade = invItem.subItems.find(s => s.name === item.shadeName);
                    if (shade) shade.stock = (parseFloat(shade.stock) || 0) - item.qty;
                } else {
                    invItem.Stock_Quantity = (parseFloat(invItem.Stock_Quantity) || 0) - item.qty;
                }
                InventoryService.updateItem(invItem);
                invUpdated = true;
            }
        }
    });

    // 1. Discount & Totals
    const discountAmt = parseFloat(document.getElementById('bill-discount-amt')?.value) || 0;
    const discountPct = parseFloat(document.getElementById('bill-discount-pct')?.value) || 0;
    let totalDiscount = discountAmt + (grandTotal * discountPct / 100);
    const finalTotal = Math.max(0, grandTotal - totalDiscount);
    
    smsMsg += `Total Items: ${billCart.length}\n`;
    smsMsg += `Final Amount: Rs.${finalTotal.toFixed(2)}\n`;

    // 2. Payment Mode
    const paymentMode = document.querySelector('input[name="bill-payment-mode"]:checked')?.value || 'Cash';

    // 3. WhatsApp Message Footer Update
    msg += `==============================\n`;
    if (totalDiscount > 0) {
        msg += `Total Amount: Rs. ${grandTotal.toFixed(2)}\n`;
        msg += `Discount: - Rs. ${totalDiscount.toFixed(2)}\n`;
        msg += `------------------------------\n`;
    }
    msg += `*FINAL TOTAL: Rs. ${finalTotal.toFixed(2)}*\n`;
    msg += `Payment Mode: ${paymentMode}\n`;
    msg += `==============================\n`;
    if (phone) msg += `Customer: +91 ${phone}\n`;

    // 4. Khata Integration
    const khataEnabled = document.getElementById('khata-bill-toggle')?.checked;
    const partyId = khataEnabled ? document.getElementById('bill-party-select')?.value : null;
    const receivedInput = document.getElementById('bill-amount-received');
    let received = parseFloat(receivedInput?.value) || 0;
    
    // Logic Fix: If Khata is OFF, assume bill is PAID fully in Cash/Online
    if (!khataEnabled) {
        received = finalTotal;
    }
    
    const billBalance = finalTotal - received;

    if (khataEnabled && partyId && typeof KhataService !== 'undefined') {
        const txnItems = billCart.map(item => ({
            name: item.displayName || item.category,
            qty: item.qty,
            unit: item.unit,
            price: item.price
        }));

        if (billBalance > 0) {
            KhataService.addTransaction({
                partyId,
                amount: billBalance,
                type: 'gave',
                description: `Bill Credit — Total: ₹${finalTotal.toFixed(2)}, Paid: ₹${received} (${paymentMode})`,
                items: txnItems,
                date: now.toISOString()
            });
        } else if (billBalance < 0) {
            KhataService.addTransaction({
                partyId,
                amount: Math.abs(billBalance),
                type: 'got',
                description: `Bill Advance — Total: ₹${finalTotal.toFixed(2)} (${paymentMode})`,
                items: txnItems,
                date: now.toISOString()
            });
        }

        // Get updated balance for WhatsApp
        const totalBalance = KhataService.getPartyBalance(partyId);
        msg += `------------------------------\n`;
        msg += `*KHATA STATEMENT*\n`;
        msg += `Paid for this bill: Rs. ${received.toFixed(2)}\n`;
        if (billBalance > 0) msg += `Current Bill Balance: Rs. ${billBalance.toFixed(2)}\n`;
        
        if (totalBalance > 0) {
            msg += `*NET PENDING DUE: Rs. ${totalBalance.toFixed(2)}*\n`;
        } else if (totalBalance < 0) {
            msg += `*NET ADVANCE: Rs. ${Math.abs(totalBalance).toFixed(2)}*\n`;
        } else {
            msg += `*NET ACCOUNT: SETTLED*\n`;
        }
        msg += `------------------------------\n`;
    }

    msg += `\nThank you for shopping with us!\nVisit again.`;
    smsMsg += `\nThank You!`;
    
    if (actionType === 'whatsapp') {
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } else if (actionType === 'sms') {
        const smsLink = `sms:${phone}?body=${encodeURIComponent(smsMsg)}`;
        window.location.href = smsLink;
    }
    
    if (khataEnabled && partyId) showSnackbar('Bill recorded in Khata');

    // Record Invoice in History
    if (typeof HistoryService !== 'undefined') {
        HistoryService.recordInvoice({
            type: 'Quick',
            customerName,
            customerPhone: phone,
            items: billCart.map(item => ({...item})),
            total: finalTotal, // Use final total after discount
            originalTotal: grandTotal,
            discount: totalDiscount,
            paymentMode: paymentMode,
            paid: received,
            balance: billBalance,
            date: now.toISOString()
        });
    }

    billCart = [];
    renderQuickBillCart();
    if (Elements.billPhone) Elements.billPhone.value = '';
    const customerNameInputToClear = document.getElementById('bill-customer-name');
    if (customerNameInputToClear) customerNameInputToClear.value = '';

    // Reset Discount Inputs
    const dp = document.getElementById('bill-discount-pct');
    const da = document.getElementById('bill-discount-amt');
    if (dp) dp.value = '';
    if (da) da.value = '';

    // Reset Khata section
    const khataToggle = document.getElementById('khata-bill-toggle');
    const khataSection = document.getElementById('khata-bill-section');
    const amountReceivedInput = document.getElementById('bill-amount-received');
    const partySelect = document.getElementById('bill-party-select');
    if (khataToggle) khataToggle.checked = false;
    if (khataSection) khataSection.style.display = 'none';
    if (amountReceivedInput) amountReceivedInput.value = '';
    if (partySelect) partySelect.value = '';
    calculateBillRemainingBalance();

    if (invUpdated && typeof renderDashboard === 'function') renderDashboard();

    // Auto-return to Khata if initiated from there
    if (window.khataBillingRedirect) {
        const redirectPartyId = window.khataBillingRedirect;
        window.khataBillingRedirect = null;
        setTimeout(() => {
            if (typeof switchView === 'function') switchView('khata', { renderDashboard: window.renderDashboard });
            else if (typeof switchViewLogic === 'function') switchViewLogic('khata', { renderDashboard: window.renderDashboard });
            
            if (typeof openPartyDetails === 'function') openPartyDetails(redirectPartyId);
        }, 300);
    }
}


/**
 * Handle redirection from Khata
 */
window.handleKhataBillingRedirect = function(partyId) {
    const khataToggle = document.getElementById('khata-bill-toggle');
    const khataSection = document.getElementById('khata-bill-section');

    if (khataToggle) {
        khataToggle.checked = true;
        if (khataSection) khataSection.style.display = 'block';
    }

    // Small delay to ensure parties are loaded if it was a cold start
    setTimeout(() => {
        if (typeof KhataService !== 'undefined') {
            const party = KhataService.getParty(partyId);
            if (party && typeof window.selectBillPartyItem === 'function') {
                window.selectBillPartyItem(partyId, party.name);
            }
        }
    }, 100);
};

// ==========================================
// SEARCHABLE CATEGORY DROPDOWN LOGIC
// ==========================================

window.toggleBillCatMenu = (e) => {
    if (e) e.stopPropagation();
    const menu = document.getElementById('bill-cat-drop-menu');
    const trigger = document.getElementById('bill-cat-drop-trigger');
    if (!menu || !trigger) return;

    const isOpen = menu.style.display === 'flex';
    menu.style.display = isOpen ? 'none' : 'flex';
    trigger.classList.toggle('active', !isOpen);

    if (!isOpen) {
        window.renderBillCatList();
        setTimeout(() => document.getElementById('bill-cat-inner-search').focus(), 100);
    }
};

window.renderBillCatList = (query = '') => {
    const list = document.getElementById('bill-cat-inner-list');
    if (!list) return;

    const categories = typeof CategoryService !== 'undefined' ? CategoryService.getCategories() : [];
    const filtered = categories.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));

    list.innerHTML = '';
    if (filtered.length === 0) {
        list.innerHTML = '<div class="srv-no-results">No categories found</div>';
        return;
    }

    filtered.forEach(cat => {
        const item = document.createElement('div');
        item.className = 'srv-item';
        item.innerHTML = `<span>${cat.name}</span>`;
        item.onclick = (e) => {
            e.stopPropagation();
            window.selectBillCatItem(cat.name);
        };
        list.appendChild(item);
    });
};

window.filterBillCatList = () => {
    const val = document.getElementById('bill-cat-inner-search').value;
    window.renderBillCatList(val);
};

window.selectBillCatItem = (catName) => {
    const hiddenInput = document.getElementById('bill-category');
    const label = document.getElementById('bill-cat-current-label');
    const menu = document.getElementById('bill-cat-drop-menu');
    const trigger = document.getElementById('bill-cat-drop-trigger');

    if (hiddenInput) {
        hiddenInput.value = catName;
        hiddenInput.dispatchEvent(new Event('change'));
    }
    if (label) label.textContent = catName;
    if (menu) menu.style.display = 'none';
    if (trigger) trigger.classList.remove('active');
};

// Global click to close dropdowns
document.addEventListener('click', (e) => {
    const billMenu = document.getElementById('bill-cat-drop-menu');
    const billTrigger = document.getElementById('bill-cat-drop-trigger');
    if (billMenu && billMenu.style.display === 'flex') {
        if (!billMenu.contains(e.target) && !billTrigger.contains(e.target)) {
            billMenu.style.display = 'none';
            billTrigger.classList.remove('active');
        }
    }

    const partyMenu = document.getElementById('bill-party-drop-menu');
    const partyTrigger = document.getElementById('bill-party-drop-trigger');
    if (partyMenu && partyMenu.style.display === 'flex') {
        if (!partyMenu.contains(e.target) && !partyTrigger.contains(e.target)) {
            partyMenu.style.display = 'none';
            partyTrigger.classList.remove('active');
        }
    }
});

// Global Bridges
window.attachQuickBillListeners = attachQuickBillListeners;
window.renderQuickBillCart = renderQuickBillCart;
window.removeFromBill = removeFromBill;
window.handleQuickBillCheckout = handleQuickBillCheckout;
window.populateBillPartySelect = populateBillPartySelect;

/**
 * Toggles the discount panel open/closed.
 * Keeps the toggle checkbox in sync.
 */
window.toggleBillDiscount = () => {
    const toggle = document.getElementById('bill-discount-toggle');
    const panel = document.getElementById('bill-discount-panel');
    const row = document.getElementById('bill-discount-toggle-row');
    const summary = document.getElementById('bill-discount-summary');
    if (!panel || !toggle) return;

    // If called from the row click (not the checkbox), flip the checkbox
    const isOpen = panel.style.display !== 'none';
    toggle.checked = !isOpen;

    panel.style.display = isOpen ? 'none' : 'block';
    if (row) {
        row.style.borderRadius = isOpen ? '12px' : '12px 12px 0 0';
        row.style.background = toggle.checked
            ? 'var(--md-sys-color-primary-container)'
            : 'var(--md-sys-color-surface-container)';
    }
    if (summary) {
        summary.textContent = toggle.checked ? 'Enter discount below' : 'Tap to add discount';
    }

    // If closing, clear inputs and recalculate
    if (isOpen) {
        window.clearBillDiscount();
    }
};

/**
 * Clears all discount inputs and recalculates the total.
 */
window.clearBillDiscount = () => {
    const pct = document.getElementById('bill-discount-pct');
    const amt = document.getElementById('bill-discount-amt');
    if (pct) pct.value = '';
    if (amt) amt.value = '';
    calculateBillRemainingBalance();
};

window.checkBillCustomerProfile = () => {
    const nameInput = document.getElementById('bill-customer-name');
    const name = nameInput ? nameInput.value.trim().toLowerCase() : '';
    const phoneInput = document.getElementById('bill-customer-phone');
    const phone = phoneInput ? phoneInput.value.trim() : '';
    const profileDiv = document.getElementById('bill-customer-profile');
    const noRecordDiv = document.getElementById('bill-customer-no-record');
    const visitsEl = document.getElementById('bill-cust-visits');
    const lastEl = document.getElementById('bill-cust-last');
    const nameDisplay = document.getElementById('bill-cust-name-display');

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

function attachBillProfileListeners() {
    const nameInput = document.getElementById('bill-customer-name');
    const phoneInput = document.getElementById('bill-customer-phone');
    if (nameInput) nameInput.addEventListener('input', window.checkBillCustomerProfile);
    if (phoneInput) phoneInput.addEventListener('input', window.checkBillCustomerProfile);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachBillProfileListeners);
} else {
    attachBillProfileListeners();
}
