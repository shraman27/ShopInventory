/**
 * Data Import/Export Logic
 * Handles backing up and restoring the application data via JSON files.
 */

/**
 * Downloads the entire inventory and category database as a JSON file.
 */
function downloadDataAsJSON() {
    const inventory = InventoryService.getInventory();
    const categories = CategoryService.getCategories();

    const data = {
        inventory,
        categories,
        exportDate: new Date().toISOString(),
        version: '2.0-modular'
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TailorStock_Backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showSnackbar('Data exported successfully!');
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
    reader.readAsDataURL(file);
}
