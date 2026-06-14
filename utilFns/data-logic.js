/**
 * Data Import/Export Logic
 * Handles backing up and restoring the application data via JSON files.
 */

/**
 * Downloads the entire inventory and category database as a text/JSON file.
 */
async function downloadDataAsJSON() {
    const inventory = InventoryService.getInventory();
    const categories = CategoryService.getCategories();

    const data = {
        inventory,
        categories,
        exportDate: new Date().toISOString(),
        version: '2.0-modular'
    };

    // Use .txt extension so WhatsApp and Android File Manager treat it as a savable document
    const fileName = `TailorStock_Backup_${new Date().toISOString().split('T')[0]}.txt`;
    const textData = JSON.stringify(data, null, 2);
    const blob = new Blob([textData], { type: 'text/plain' });

    // Try native Android Share Sheet (direct to WhatsApp/Drive)
    if (navigator.share && navigator.canShare) {
        try {
            const file = new File([blob], fileName, { type: 'text/plain' });
            if (navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'TailorStock Backup',
                    text: 'Here is your TailorStock database backup.',
                    files: [file]
                });
                showSnackbar('Data shared successfully!');
                return; // Exit here if shared natively
            }
        } catch (err) {
            console.log('Native share failed or cancelled', err);
        }
    }

    // Fallback to standard web download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showSnackbar('Data downloaded! Check your Downloads folder.');
}

/**
 * Imports inventory and category data from a selected JSON file.
 * @param {File} file - The JSON file to import.
 * @param {Function} onComplete - Callback to refresh UI after import.
 */
function importDataFromJSON(file, onComplete) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            if (data.inventory && data.categories) {
                if (confirm('Importing data will overwrite your current inventory. Continue?')) {
                    InventoryService.saveInventory(data.inventory);
                    CategoryService.saveCategories(data.categories);
                    showSnackbar('Data imported successfully!');
                    if (onComplete) onComplete();
                }
            } else {
                showSnackbar('Invalid data format. Please use a valid TailorStock backup.');
            }
        } catch (err) {
            showSnackbar('Error parsing JSON file.');
            console.error(err);
        }
    };
    reader.readAsText(file);
}
