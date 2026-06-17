/**
 * Khata Reports & Sharing Logic
 * Handles generating PDF ledgers and sending WhatsApp reminders.
 */

window.generateLedgerHTML = (party) => {
    const txns = KhataService.getTransactionsForParty(party.id);
    let totalGiven = 0;
    let totalGot = 0;

    txns.forEach(t => {
        if (t.type === 'gave') totalGiven += t.amount;
        if (t.type === 'got') totalGot += t.amount;
    });

    const netBalance = Math.abs(totalGiven - totalGot);
    const balanceText = totalGiven > totalGot ? `₹${netBalance} (To Pay)` : 
                        totalGot > totalGiven ? `₹${netBalance} (To Receive)` : 'Settled';

    let txnsHtml = '';
    txns.forEach(t => {
        const dateStr = new Date(t.date).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        const isGave = t.type === 'gave';
        
        let detailsHtml = `<div style="font-weight: bold; margin-bottom: 4px;">${t.description || (isGave ? 'Bill / Sale' : 'Payment In')}</div>`;
        
        // Add itemized breakdown if available
        if (t.items && t.items.length > 0) {
            detailsHtml += `<ul style="margin: 0; padding-left: 16px; font-size: 11px; color: var(--md-sys-color-on-surface-variant);">`;
            t.items.forEach(item => {
                const qtyStr = item.qty ? `${item.qty} ${item.unit || 'pcs'}` : '';
                const priceStr = item.price ? `x ₹${item.price}` : '';
                detailsHtml += `<li>${item.name} ${qtyStr} ${priceStr}</li>`;
            });
            detailsHtml += `</ul>`;
        }
        
        txnsHtml += `
            <tr style="border-bottom: 1px solid var(--md-sys-color-outline-variant); vertical-align: top;">
                <td style="padding: 12px 10px; font-size: 12px; color: var(--md-sys-color-on-surface-variant);">${dateStr}</td>
                <td style="padding: 12px 10px; font-size: 13px;">${detailsHtml}</td>
                <td style="padding: 12px 10px; font-size: 14px; text-align: right; color: var(--custom-color-danger); font-weight: 500;">${isGave ? '₹' + t.amount : '-'}</td>
                <td style="padding: 12px 10px; font-size: 14px; text-align: right; color: var(--custom-color-success); font-weight: 500;">${!isGave ? '₹' + t.amount : '-'}</td>
            </tr>
        `;
    });

    const shopName = typeof SettingsService !== 'undefined' ? SettingsService.getShopName() : 'TailorStock';
    const html = `
        <div style="padding: 30px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: var(--md-sys-color-on-surface); max-width: 800px; margin: 0 auto;">
            <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid var(--md-sys-color-on-surface); padding-bottom: 20px;">
                <h1 style="margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 2px;">${shopName} Ledger Report</h1>
                <p style="margin: 5px 0 0; color: var(--md-sys-color-on-surface-variant);">Generated on ${new Date().toLocaleDateString('en-IN')}</p>
            </div>
            
            <div style="display: flex; justify-content: space-between; margin-bottom: 30px; background: var(--md-sys-color-surface-container); padding: 20px; border-radius: 8px;">
                <div>
                    <h3 style="margin: 0 0 5px; font-size: 18px; color: var(--md-sys-color-on-surface);">${party.name}</h3>
                    <p style="margin: 0; font-size: 14px; color: var(--md-sys-color-on-surface-variant);">${party.phone || ''} | ${party.type.toUpperCase()}</p>
                </div>
                <div style="text-align: right;">
                    <p style="margin: 0 0 5px; font-size: 12px; text-transform: uppercase; color: var(--md-sys-color-on-surface-variant); font-weight: bold;">Net Balance</p>
                    <h2 style="margin: 0; font-size: 20px; color: ${totalGiven > totalGot ? 'var(--custom-color-danger)' : (totalGot > totalGiven ? 'var(--custom-color-success)' : 'var(--md-sys-color-on-surface)')};">${balanceText}</h2>
                </div>
            </div>

            <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
                <thead>
                    <tr style="background: var(--md-sys-color-on-surface); color: var(--md-sys-color-surface);">
                        <th style="padding: 12px 10px; text-align: left; font-size: 12px; text-transform: uppercase;">Date</th>
                        <th style="padding: 12px 10px; text-align: left; font-size: 12px; text-transform: uppercase;">Transaction Details</th>
                        <th style="padding: 12px 10px; text-align: right; font-size: 12px; text-transform: uppercase;">Billed Amount</th>
                        <th style="padding: 12px 10px; text-align: right; font-size: 12px; text-transform: uppercase;">Payment Received</th>
                    </tr>
                </thead>
                <tbody>
                    ${txnsHtml || '<tr><td colspan="4" style="padding: 20px; text-align: center; color: var(--md-sys-color-outline);">No transactions found.</td></tr>'}
                </tbody>
                <tfoot>
                    <tr style="background: var(--md-sys-color-surface-container); font-weight: bold;">
                        <td colspan="2" style="padding: 12px 10px; text-align: right;">Grand Total</td>
                        <td style="padding: 12px 10px; text-align: right; color: var(--custom-color-danger);">₹${totalGiven}</td>
                        <td style="padding: 12px 10px; text-align: right; color: var(--custom-color-success);">₹${totalGot}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    `;
    
    const container = document.createElement('div');
    container.innerHTML = html;
    return container;
};

window.shareLedgerPDF = async (partyId) => {
    window.hideKhataPartyOptionsSheet();
    
    if (typeof html2pdf === 'undefined') {
        alert("PDF generator is loading, please try again in a few seconds.");
        return;
    }

    const party = KhataService.getParty(partyId);
    if (!party) return;

    // Show loading state using existing snackbar
    const snackbar = document.getElementById('snackbar');
    if (snackbar) {
        snackbar.textContent = "Generating PDF Report...";
        snackbar.className = "show";
    }

    const element = window.generateLedgerHTML(party);
    const opt = {
        margin:       10,
        filename:     `Ledger_${party.name.replace(/[^a-z0-9]/gi, '_')}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2 },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
        // Generate PDF as Blob
        const pdfBlob = await html2pdf().set(opt).from(element).output('blob');
        const file = new File([pdfBlob], opt.filename, { type: 'application/pdf' });

        // Hide snackbar
        if (snackbar) snackbar.className = snackbar.className.replace("show", "");

        // Try using Native Share API
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    title: `Ledger Report - ${party.name}`,
                    text: `Here is the ledger report for ${party.name}.`,
                    files: [file]
                });
            } catch (shareError) {
                console.log('Share canceled or failed:', shareError);
                // Fallback to download if share failed (e.g., user canceled, but we might just do nothing)
            }
        } else {
            // Fallback for Desktop: Download the PDF
            html2pdf().set(opt).from(element).save();
            
            if (snackbar) {
                snackbar.textContent = "PDF Downloaded!";
                snackbar.className = "show";
                setTimeout(() => { snackbar.className = snackbar.className.replace("show", ""); }, 3000);
            }
        }
    } catch (err) {
        console.error("PDF Generation Error:", err);
        if (snackbar) {
            snackbar.textContent = "Failed to generate PDF.";
            setTimeout(() => { snackbar.className = snackbar.className.replace("show", ""); }, 3000);
        }
    }
};

window.sendWhatsAppReminder = (partyId) => {
    window.hideKhataPartyOptionsSheet();
    
    const party = KhataService.getParty(partyId);
    if (!party) return;

    const txns = KhataService.getTransactionsForParty(partyId);
    let totalGiven = 0;
    let totalGot = 0;

    txns.forEach(t => {
        if (t.type === 'gave') totalGiven += t.amount;
        if (t.type === 'got') totalGot += t.amount;
    });

    const netBalance = Math.abs(totalGiven - totalGot);
    let statusMsg = "";
    if (totalGiven > totalGot) {
        statusMsg = `Your pending balance is *₹${netBalance}* to pay.`;
    } else if (totalGot > totalGiven) {
        statusMsg = `You have an advance balance of *₹${netBalance}* to receive.`;
    } else {
        statusMsg = `Your account is settled with *₹0* balance.`;
    }

    const message = `Hello *${party.name}*,\n\n${statusMsg}\n\nPlease check your TailorStock ledger report for more details.\nThank you!`;
    
    const encodedMessage = encodeURIComponent(message);
    
    // If we have a phone number, use it, otherwise open general share
    if (party.phone && party.phone.length >= 10) {
        // Strip non-numeric
        let cleanPhone = party.phone.replace(/\D/g,'');
        // Add country code if missing (assuming India +91 for now based on currency ₹)
        if (cleanPhone.length === 10) {
            cleanPhone = '91' + cleanPhone;
        }
        window.open(`https://wa.me/${cleanPhone}?text=${encodedMessage}`, '_blank');
    } else {
        window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
    }
};
