/**
 * Tailoring Services Database Service
 * Manages localStorage persistence for Service Catalog and Job Tickets.
 */

const SERVICE_CATALOG_KEY = 'tailorstock_service_catalog';
const SERVICE_TICKETS_KEY = 'tailorstock_service_tickets';

class ServiceDB {
    // ==========================================
    // SERVICE CATALOG
    // ==========================================

    static getCatalog() {
        const data = localStorage.getItem(SERVICE_CATALOG_KEY);
        // Default services if none exist
        if (!data) {
            const defaults = [
                { id: crypto.randomUUID(), name: 'Pico & Fall', defaultPrice: 100 },
                { id: crypto.randomUUID(), name: 'Jeans Length Alter', defaultPrice: 80 },
                { id: crypto.randomUUID(), name: 'Shirt Fitting', defaultPrice: 150 },
                { id: crypto.randomUUID(), name: 'Zip Repair', defaultPrice: 50 }
            ];
            this.saveCatalog(defaults);
            return defaults;
        }
        return JSON.parse(data);
    }

    static saveCatalog(catalog) {
        localStorage.setItem(SERVICE_CATALOG_KEY, JSON.stringify(catalog));
    }

    static updateCatalogItem(id, updatedData) {
        const catalog = this.getCatalog();
        const index = catalog.findIndex(item => item.id === id);
        if (index !== -1) {
            catalog[index] = { ...catalog[index], ...updatedData };
            this.saveCatalog(catalog);
            return true;
        }
        return false;
    }

    // ==========================================
    // SERVICE TICKETS (JOB CARDS)
    // ==========================================

    static getTickets() {
        const data = localStorage.getItem(SERVICE_TICKETS_KEY);
        return data ? JSON.parse(data) : [];
    }

    static saveTickets(tickets) {
        localStorage.setItem(SERVICE_TICKETS_KEY, JSON.stringify(tickets));
    }

    static generateTicketId() {
        const tickets = this.getTickets();
        const count = tickets.length + 1;
        // Format: #T-1001
        return `#T-${1000 + count}`;
    }

    /**
     * Add a new service ticket
     * @param {Object} data - Contains customer details, item info, photo, and pricing.
     */
    static addTicket(data) {
        const tickets = this.getTickets();
        const totalAmount = parseFloat(data.totalAmount) || 0;
        const paidAmount = parseFloat(data.paidAmount) || 0;
        const balance = totalAmount - paidAmount;

        const newTicket = {
            id: crypto.randomUUID(),
            ticketId: this.generateTicketId(),
            customerName: data.customerName,
            customerPhone: data.customerPhone || '',
            items: data.items || [], // Array of { description, price }
            photos: data.photos || [], // Array of Base64 images
            
            // Financials
            totalAmount: totalAmount,
            paidAmount: paidAmount,
            balance: balance,
            paymentStatus: balance <= 0 ? 'Paid' : (paidAmount > 0 ? 'Partially Paid' : 'Unpaid'),
            
            // Scheduling & Status
            dueDate: data.dueDate, // ISO Date string
            status: 'Pending', // 'Pending', 'Ready', 'Delivered'
            
            createdAt: new Date().toISOString()
        };
        
        tickets.push(newTicket);
        this.saveTickets(tickets);
        return newTicket;
    }

    static updateTicket(id, data) {
        const tickets = this.getTickets();
        const index = tickets.findIndex(t => t.id === id);
        if (index !== -1) {
            const totalAmount = parseFloat(data.totalAmount) || 0;
            const paidAmount = parseFloat(data.paidAmount) || 0;
            const balance = totalAmount - paidAmount;

            tickets[index] = {
                ...tickets[index],
                ...data,
                totalAmount,
                paidAmount,
                balance,
                paymentStatus: balance <= 0 ? 'Paid' : (paidAmount > 0 ? 'Partially Paid' : 'Unpaid'),
                updatedAt: new Date().toISOString()
            };
            this.saveTickets(tickets);
            return tickets[index];
        }
        return null;
    }

    static updateTicketStatus(id, newStatus) {
        let tickets = this.getTickets();
        const index = tickets.findIndex(t => t.id === id);
        if (index !== -1) {
            tickets[index].status = newStatus;
            this.saveTickets(tickets);
            return true;
        }
        return false;
    }

    static deleteTicket(id) {
        let tickets = this.getTickets();
        const initialLength = tickets.length;
        tickets = tickets.filter(t => t.id !== id);
        if (tickets.length < initialLength) {
            this.saveTickets(tickets);
            return true;
        }
        return false;
    }

    static recordPayment(id, amountReceived) {
        let tickets = this.getTickets();
        const index = tickets.findIndex(t => t.id === id);
        if (index !== -1) {
            const ticket = tickets[index];
            ticket.paidAmount += parseFloat(amountReceived);
            ticket.balance = ticket.totalAmount - ticket.paidAmount;
            ticket.paymentStatus = ticket.balance <= 0 ? 'Paid' : 'Partially Paid';
            
            this.saveTickets(tickets);
            return true;
        }
        return false;
    }
}

window.ServiceDB = ServiceDB;
