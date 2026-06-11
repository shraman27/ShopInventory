# TailorStock Modular Architecture

TailorStock has been refactored from a single monolithic `app.js` into a maintainable, modular ES Module architecture. This document explains the folder structure and how to work with the codebase.

## Folder Structure

All core logic is located in the `utilFns/` directory, divided by responsibility:

- **`app.js`**: The main entry point. Initializes the app and bridges scoped module functions to the global `window` object (required for existing HTML `onclick` handlers).
- **`dom.js`**: Centralized DOM element references. Use `Elements` to avoid repeated `document.getElementById` calls.
- **`state.js`**: Global application state (current filters, selection modes, etc.).
- **`db.js`**: Data persistence layer using `localStorage`. Handles I/O for Inventory and Categories.
- **`inventory-logic.js`**: Dashboard rendering, item management, and stock updates.
- **`category-logic.js`**: Category management, filtering, and drag-and-drop reordering.
- **`shade-logic.js`**: Shade/variant management, color extraction, and multi-selection.
- **`event-listeners.js`**: Centralized event attachment and delegation.
- **`navigation.js`**: View switching and sidebar control.
- **`bill-logic.js`**: Quick Bill and checkout functionality.
- **`image-logic.js`**: Image compression, file reading, and photo viewing.
- **`quick-zoom-logic.js`**: Dashboard quick preview and icon editing.
- **`form-logic.js`**: Field synchronization and calculator logic.
- **`ui-helpers.js`**: Reusable UI components like Snackbars and empty states.
- **`data-logic.js`**: Import/Export functionality.
- **`gallery-logic.js`**: Media gallery management for item editing.

## How to Work with Modules

### 1. Adding a New Function
If you add a new function that needs to be called directly from an HTML attribute (e.g., `onclick="window.myFunc()"`), you **must** do two things:
1. Export it from its respective module in `utilFns/`.
2. Map it to the `window` object in `app.js` inside the `GlobalBridges` object.

### 2. Accessing Shared State
Import `state` from `./state.js`. All modules share this same state object.

### 3. Using DOM Elements
Import `Elements` from `./dom.js`. If you add new elements to `index.html`, remember to update `initElements()` in `dom.js`.

## Running Locally

Because the application now uses **ES Modules**, it cannot be run by simply opening `index.html` in a browser (`file://` protocol). 

**Requirements:**
- Use a local web server (e.g., **VS Code Live Server**, `python -m http.server`, or `npx serve`).
- This is necessary to satisfy browser CORS security requirements for module loading.

## Data Persistence
The app continues to use `localStorage`. 
- `tailorstock_inventory`: Stores all item data.
- `tailorstock_categories`: Stores category configurations and order.
