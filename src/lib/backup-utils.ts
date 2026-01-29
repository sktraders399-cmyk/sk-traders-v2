/*
 * BACKUP & RESTORE UTILITIES
 * ==========================
 * 
 * CRITICAL PRINCIPLE: SOURCE DATA PRESERVATION
 * 
 * These utilities handle backup and restore operations with ZERO transformation.
 * All source data must be preserved EXACTLY as stored:
 * 
 * ✓ orderDate preserved as entered (not auto-changed to invoiceDate)
 * ✓ invoiceDate preserved as entered
 * ✓ All numeric values preserved with exact precision
 * ✓ All string values preserved without trimming/formatting
 * ✓ All arrays preserved with original order
 * 
 * The backup/restore process is a pure save/load operation with no business logic.
 * Reports and calculations happen AFTER data is loaded, never during restore.
 */

export interface BackupData {
  version: string
  timestamp: string
  fy: string
  data: {
    suppliers: any[]
    customers: any[]
    items: any[]
    invoices: any[]
    payments: any[]
    receivedDiscounts: any[]
    salesInvoices: any[]
    customerPayments: any[]
    expenseTypes: any[]
    expenseEntries: any[]
    fixedSchemes: any[]
    mtBookings: any[]
  }
}

export function createBackup(
  fy: string,
  suppliers: any[],
  customers: any[],
  items: any[],
  invoices: any[],
  payments: any[],
  receivedDiscounts: any[],
  salesInvoices: any[],
  customerPayments: any[],
  expenseTypes: any[],
  expenseEntries: any[],
  fixedSchemes: any[],
  mtBookings: any[]
): BackupData {
  return {
    version: '1.0',
    timestamp: new Date().toISOString(),
    fy,
    data: {
      suppliers,
      customers,
      items,
      invoices,
      payments,
      receivedDiscounts,
      salesInvoices,
      customerPayments,
      expenseTypes,
      expenseEntries,
      fixedSchemes,
      mtBookings
    }
  }
}

export function downloadBackup(backup: BackupData) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `steel-erp-backup-${backup.fy}-${new Date().getTime()}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function validateBackup(data: any): data is BackupData {
  if (!data || typeof data !== 'object') return false
  if (!data.version || !data.timestamp || !data.fy || !data.data) return false
  
  const requiredKeys = [
    'suppliers', 'customers', 'items', 'invoices', 'payments',
    'receivedDiscounts', 'salesInvoices', 'customerPayments',
    'expenseTypes', 'expenseEntries', 'fixedSchemes', 'mtBookings'
  ]
  
  return requiredKeys.every(key => Array.isArray(data.data[key]))
}
