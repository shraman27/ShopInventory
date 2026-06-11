/**
 * Khata (Ledger) Database Service
 * Manages localStorage persistence for Parties (Customers/Suppliers) and their Transactions.
 */

const KHATA_PARTIES_KEY = 'tailorstock_khata_parties';
const KHATA_TRANSACTIONS_KEY = 'tailorstock_khata_transactions';

class KhataService {
    // ==========================================
    // PARTIES
    // ==========================================

    /**
     * Get all parties from local storage
     * @returns {Array} List of party objects
     */
    static getParties() {
        const data = localStorage.getItem(KHATA_PARTIES_KEY);
        return data ? JSON.parse(data) : [];
    }

    /**
     * Save parties to local storage
     * @param {Array} parties 
     */
    static saveParties(parties) {
        localStorage.setItem(KHATA_PARTIES_KEY, JSON.stringify(parties));
    }

    /**
     * Add a new party
     * @param {Object} partyData - { name, phone, address, type ('customer'|'supplier'), initialBalance }
     */
    static addParty(partyData) {
        const parties = this.getParties();
        const newParty = {
            id: crypto.randomUUID(),
            name: partyData.name,
            phone: partyData.phone || '',
            address: partyData.address || '',
            type: partyData.type || 'customer',
            initialBalance: parseFloat(partyData.initialBalance) || 0,
            createdAt: new Date().toISOString()
        };
        parties.push(newParty);
        this.saveParties(parties);
        return newParty;
    }

    /**
     * Get a single party by ID
     */
    static getParty(id) {
        return this.getParties().find(p => p.id === id) || null;
    }

    /**
     * Update an existing party
     */
    static updateParty(id, updatedData) {
        const parties = this.getParties();
        const index = parties.findIndex(p => p.id === id);
        if (index !== -1) {
            parties[index] = { ...parties[index], ...updatedData };
            this.saveParties(parties);
            return true;
        }
        return false;
    }

    /**
     * Delete a party and all their transactions
     */
    static deleteParty(id) {
        let parties = this.getParties();
        this.saveParties(parties.filter(p => p.id !== id));
        
        // Cascade delete transactions
        let txns = this.getTransactions();
        this.saveTransactions(txns.filter(t => t.partyId !== id));
    }

    // ==========================================
    // TRANSACTIONS
    // ==========================================

    /**
     * Get all transactions
     */
    static getTransactions() {
        const data = localStorage.getItem(KHATA_TRANSACTIONS_KEY);
        return data ? JSON.parse(data) : [];
    }

    /**
     * Save transactions
     */
    static saveTransactions(transactions) {
        localStorage.setItem(KHATA_TRANSACTIONS_KEY, JSON.stringify(transactions));
    }

    /**
     * Add a new transaction
     * @param {Object} txnData - { partyId, amount, type ('gave' | 'got'), date, description, refId }
     */
    static addTransaction(txnData) {
        const txns = this.getTransactions();
        const newTxn = {
            id: crypto.randomUUID(),
            partyId: txnData.partyId,
            amount: parseFloat(txnData.amount) || 0,
            type: txnData.type, // 'gave' (Credit) or 'got' (Debit)
            date: txnData.date || new Date().toISOString(),
            description: txnData.description || '',
            items: txnData.items || [], // List of items { name, qty, price }
            refId: txnData.refId || null, // e.g., Bill ID
            createdAt: new Date().toISOString()
        };
        txns.push(newTxn);
        this.saveTransactions(txns);
        return newTxn;
    }

    /**
     * Get all transactions for a specific party, sorted by date
     */
    static getTransactionsForParty(partyId) {
        return this.getTransactions()
            .filter(t => t.partyId === partyId)
            .sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    /**
     * Delete a specific transaction
     */
    static deleteTransaction(id) {
        let txns = this.getTransactions();
        this.saveTransactions(txns.filter(t => t.id !== id));
    }

    /**
     * Update an existing transaction
     */
    static updateTransaction(id, updatedData) {
        let txns = this.getTransactions();
        const index = txns.findIndex(t => t.id === id);
        if (index !== -1) {
            txns[index] = { ...txns[index], ...updatedData };
            this.saveTransactions(txns);
            return true;
        }
        return false;
    }

    // ==========================================
    // BALANCE CALCULATIONS
    // ==========================================

    /**
     * Calculate the net balance for a specific party.
     * Logic: 
     * 'gave' = Money out (Positive balance for us to receive)
     * 'got' = Money in (Reduces the balance)
     * Final Balance > 0 means "You will give" (they owe us) -- wait, terminology:
     * In Indian Khata:
     * "You Gave" (Aapne Diye) = Credit to customer. Customer owes us. Balance is "To Receive"
     * "You Got" (Aapne Liye) = Customer paid us. Reduces the "To Receive" balance.
     * So: Net Balance = Initial Balance + Sum(Gave) - Sum(Got)
     * If Net > 0: "To Receive" (from them)
     * If Net < 0: "To Pay" (to them)
     */
    static getPartyBalance(partyId) {
        const party = this.getParty(partyId);
        if (!party) return 0;

        let netBalance = party.initialBalance || 0;
        const txns = this.getTransactionsForParty(partyId);

        txns.forEach(t => {
            if (t.type === 'gave') netBalance += t.amount;
            if (t.type === 'got') netBalance -= t.amount;
        });

        return netBalance;
    }

    /**
     * Calculate overall totals for dashboard
     */
    static getDashboardTotals() {
        const parties = this.getParties();
        let totalToReceive = 0;
        let totalToPay = 0;

        parties.forEach(p => {
            const bal = this.getPartyBalance(p.id);
            if (bal > 0) totalToReceive += bal;
            if (bal < 0) totalToPay += Math.abs(bal);
        });

        return { totalToReceive, totalToPay };
    }
}

window.KhataService = KhataService;
