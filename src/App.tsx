/*
 * SK TRADERS - Source-Driven Financial Management System
 * 
 * MULTI-TENANT ARCHITECTURE: LOCALSTORAGE PARTITION DESIGN
 * =========================================================
 * 
 * This application uses a strict multi-tenant isolation model:
 * 
 * 1. METADATA STORAGE:
 *    - Single key 'app_metadata' stores:
 *      { businesses: [{ id, name, startFY }], activeCompanyId, activeFY }
 * 
 * 2. TENANT DATA PARTITIONS:
 *    - Each business/FY combination stores data in isolated key:
 *      `data_${companyId}_${fy}`
 *    - Contains: suppliers, customers, items, invoices, payments, etc.
 * 
 * 3. ANTI-CRASH SWITCHING PROTOCOL:
 *    - BEFORE loading new tenant data:
 *      a) Reset all operational states to empty arrays []
 *      b) Clear calculation memos
 *      c) Render safe empty UI
 *    - AFTER state reset complete:
 *      d) Load new tenant data from LocalStorage
 *      e) Populate states with new data or empty defaults
 * 
 * 4. SOURCE-DRIVEN CALCULATION RULES:
 *    - All reports calculate live from source data
 *    - No stored calculation results
 *    - Timestamps control FIFO ordering
 *    - Received discounts are immutable
 * 
 * 5. BACKUP/RESTORE ARCHITECTURE:
 *    - Single Entity Export: Only current `data_${id}_${fy}` JSON
 *    - Master Backup: Full metadata + all data_* keys
 *    - Smart Import: Auto-detect type and restore accordingly
 */

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { motion, AnimatePresence } from 'framer-motion'
import { useKeyboardShortcuts, ShortcutAction } from '@/hooks/use-keyboard-shortcuts'
import { KeyboardShortcutsDialog } from '@/components/keyboard-shortcuts-dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { 
  Database, 
  SquaresFour,
  Users,
  Package,
  UsersThree,
  Receipt,
  CreditCard,
  Wallet,
  ChartBar,
  FileText,
  ChartPie,
  Cube,
  CalendarBlank,
  Trash,
  CaretDown,
  DownloadSimple,
  UploadSimple,
  Pencil,
  Buildings,
  Gear,
  Lock,
  LockOpen,
  CaretLeft,
  CaretRight,
  Keyboard,
  BookBookmark,
  Plus,
  Bank
} from '@phosphor-icons/react'
import { toast, Toaster } from 'sonner'
import { getCurrentFY } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import { 
  createSingleEntityBackup, 
  downloadSingleEntityBackup,
  createMasterBackup,
  downloadMasterBackup,
  validateBackup, 
  detectBackupType,
  SingleEntityBackupData,
  MasterBackupData
} from '@/lib/backup-utils'
import {
  getMetadata,
  saveMetadata,
  getTenantData,
  saveTenantData,
  generateFYOptions,
  createBusinessId,
  getTenantKey,
  AppMetadata,
  BusinessMetadata,
  TenantData
} from '@/lib/storage-utils'
import {
  Supplier,
  PurchaseInvoice,
  Payment,
  ReceivedDiscount,
  Customer,
  Item,
  SalesInvoice,
  CustomerPayment,
  ExpenseType,
  ExpenseEntry,
  FixedScheme,
  MTBooking
} from '@/lib/types'
import { AddBusinessDialog } from '@/components/add-business-dialog'
import SuppliersPage from '@/components/suppliers-page'
import ItemsPage from '@/components/items-page'
import InvoicesPage from '@/components/invoices-page'
import PaymentsPage from '@/components/payments-page'
import DiscountWalletPage from '@/components/discount-wallet-page'
import AnnualDiscountPage from '@/components/annual-discount-page'
import CustomersPage from '@/components/customers-page'
import SalesInvoicesPage from '@/components/sales-invoices-page'
import CustomerPaymentsPage from '@/components/customer-payments-page'
import SupplierLedgerPage from '@/components/supplier-ledger-page'
import CustomerLedgerPage from '@/components/customer-ledger-page'
import ExpenseTypesPage from '@/components/expense-types-page'
import ExpenseEntriesPage from '@/components/expense-entries-page'
import FixedSchemesPage from '@/components/fixed-schemes-page'
import MTBookingsPage from '@/components/mt-bookings-page'
import InventoryReportPage from '@/components/inventory-report-page'
import CDAtRiskReportPage from '@/components/cd-at-risk-report-page'
import MasterDashboardPage from '@/components/master-dashboard-page'
import PurchaseInvoiceDetailsPage from '@/components/purchase-invoice-details-page'
import PaymentDetailsPage from '@/components/payment-details-page'
import CashBankCountersMaster from '@/components/cash-bank-counters-master'
import CashBankVoucherEntry from '@/components/cash-bank-voucher-entry'
import CashBankBookReport from '@/components/cash-bank-book-report'

type NavItem = {
  id: string
  label: string
  icon: React.ComponentType<any>
}

type NavGroup = {
  title: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    title: 'Transactions',
    items: [
      { id: 'invoices', label: 'Purchase Invoice', icon: Receipt },
      { id: 'payments', label: 'Supplier Payment', icon: CreditCard },
      { id: 'sales-invoices', label: 'Sales Invoice', icon: Receipt },
      { id: 'customer-payments', label: 'Customer Payment', icon: CreditCard },
      { id: 'expense-entries', label: 'Expense Entries', icon: FileText },
      { id: 'cash-bank-voucher', label: 'Cash/Bank Voucher', icon: Bank },
    ]
  },
  {
    title: 'Reports',
    items: [
      { id: 'inventory', label: 'Inventory Report', icon: Cube },
      { id: 'cd-risk', label: 'CD at Risk', icon: ChartBar },
      { id: 'wallet', label: 'Discount Wallet', icon: Wallet },
      { id: 'annual', label: 'Annual Discount', icon: ChartPie },
      { id: 'supplier-ledger', label: 'Supplier Ledger', icon: FileText },
      { id: 'customer-ledger', label: 'Customer Ledger', icon: FileText },
      { id: 'invoice-details', label: 'Invoice Details', icon: Receipt },
      { id: 'payment-details', label: 'Payment Details', icon: CreditCard },
      { id: 'cash-bank-ledger', label: 'Cash & Bank Ledger', icon: Bank },
    ]
  },
  {
    title: 'Masters',
    items: [
      { id: 'suppliers', label: 'Suppliers', icon: Users },
      { id: 'customers', label: 'Customers', icon: UsersThree },
      { id: 'items', label: 'Items', icon: Package },
      { id: 'expense-types', label: 'Expense Types', icon: FileText },
      { id: 'fixed-schemes', label: 'Fixed Schemes', icon: CalendarBlank },
      { id: 'mt-bookings', label: 'MT Booking Master', icon: BookBookmark },
      { id: 'cash-bank-master', label: 'Cash & Bank', icon: Bank },
    ]
  }
]

function App() {
  const [metadata, setMetadata] = useState<AppMetadata>(() => {
    const stored = localStorage.getItem('app_metadata')
    if (!stored) {
      const defaultMeta: AppMetadata = {
        businesses: [{ id: 'sk_traders', name: 'SK TRADERS', startFY: getCurrentFY() }],
        activeCompanyId: 'sk_traders',
        activeFY: getCurrentFY()
      }
      localStorage.setItem('app_metadata', JSON.stringify(defaultMeta))
      return defaultMeta
    }
    const parsed = JSON.parse(stored)
    if (!parsed.businesses || parsed.businesses.length === 0) {
      const defaultMeta: AppMetadata = {
        businesses: [{ id: 'sk_traders', name: 'SK TRADERS', startFY: getCurrentFY() }],
        activeCompanyId: 'sk_traders',
        activeFY: getCurrentFY()
      }
      localStorage.setItem('app_metadata', JSON.stringify(defaultMeta))
      return defaultMeta
    }
    return parsed
  })

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [invoices, setInvoices] = useState<PurchaseInvoice[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [receivedDiscounts, setReceivedDiscounts] = useState<ReceivedDiscount[]>([])
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([])
  const [customerPayments, setCustomerPayments] = useState<CustomerPayment[]>([])
  const [expenseTypes, setExpenseTypes] = useState<ExpenseType[]>([])
  const [expenseEntries, setExpenseEntries] = useState<ExpenseEntry[]>([])
  const [fixedSchemes, setFixedSchemes] = useState<FixedScheme[]>([])
  const [mtBookings, setMTBookings] = useState<MTBooking[]>([])
  
  const [isLocked, setIsLocked] = useState(false)
  const [gstPercentage, setGstPercentage] = useState(18)
  
  const setActiveCompany = (companyName: string) => {
    const business = metadata.businesses.find(b => b.name === companyName)
    if (business) {
      setMetadata(prev => ({ ...prev, activeCompanyId: business.id }))
    }
  }
  
  const setActiveFY = (fy: string) => {
    setMetadata(prev => ({ ...prev, activeFY: fy }))
  }
  
  const [activeView, setActiveView] = useState('dashboard')
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Transactions': true,
    'Reports': false,
    'Masters': false
  })
  
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false)
  const [tempGstPercentage, setTempGstPercentage] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const [isHoveringsidebar, setIsHoveringsidebar] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const [shortcutsDialogOpen, setShortcutsDialogOpen] = useState(false)
  const [addBusinessDialogOpen, setAddBusinessDialogOpen] = useState(false)
  const [editBusinessDialogOpen, setEditBusinessDialogOpen] = useState(false)
  const [newBusinessName, setNewBusinessName] = useState('')
  const [newBusinessStartFY, setNewBusinessStartFY] = useState(getCurrentFY())
  const [editBusinessName, setEditBusinessName] = useState('')

  const activeCompany = metadata.businesses.find(b => b.id === metadata.activeCompanyId)?.name || 'SK TRADERS'
  const activeFY = metadata.activeFY || getCurrentFY()
  const storedCompanies = metadata.businesses.map(b => b.name)

  const safeSuppliers = suppliers || []
  const safeCustomers = customers || []
  const safeItems = items || []
  const safeInvoices = invoices || []
  const safePayments = payments || []
  const safeReceivedDiscounts = receivedDiscounts || []
  const safeSalesInvoices = salesInvoices || []
  const safeCustomerPayments = customerPayments || []
  const safeExpenseTypes = expenseTypes || []
  const safeExpenseEntries = expenseEntries || []
  const safeFixedSchemes = fixedSchemes || []
  const safeMTBookings = mtBookings || []
  const safeStoredCompanies = storedCompanies || ['SK TRADERS']
  const safeIsLocked = isLocked || false
  const safeGstPercentage = gstPercentage || 18
  const safeBusinessName = activeCompany || 'SK TRADERS'
  const safeCurrentFY = activeFY || getCurrentFY()

  useEffect(() => {
    setSuppliers([])
    setCustomers([])
    setItems([])
    setInvoices([])
    setPayments([])
    setReceivedDiscounts([])
    setSalesInvoices([])
    setCustomerPayments([])
    setExpenseTypes([])
    setExpenseEntries([])
    setFixedSchemes([])
    setMTBookings([])

    const partitionKey = `data_${metadata.activeCompanyId}_${activeFY}`
    const storedData = localStorage.getItem(partitionKey)
    
    if (storedData) {
      try {
        const parsedData: TenantData = JSON.parse(storedData)
        setSuppliers(parsedData.suppliers || [])
        setCustomers(parsedData.customers || [])
        setItems(parsedData.items || [])
        setInvoices(parsedData.invoices || [])
        setPayments(parsedData.payments || [])
        setReceivedDiscounts(parsedData.receivedDiscounts || [])
        setSalesInvoices(parsedData.salesInvoices || [])
        setCustomerPayments(parsedData.customerPayments || [])
        setExpenseTypes(parsedData.expenseTypes || [])
        setExpenseEntries(parsedData.expenseEntries || [])
        setFixedSchemes(parsedData.fixedSchemes || [])
        setMTBookings(parsedData.mtBookings || [])
      } catch (error) {
        console.error('Failed to load tenant data:', error)
      }
    }
  }, [metadata.activeCompanyId, activeFY])

  useEffect(() => {
    const partitionKey = `data_${metadata.activeCompanyId}_${activeFY}`
    const tenantData: TenantData = {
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
    
    localStorage.setItem(partitionKey, JSON.stringify(tenantData))
  }, [
    metadata.activeCompanyId,
    activeFY,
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
  ])

  const handleClearAllData = async () => {
    try {
      setSuppliers([])
      setCustomers([])
      setItems([])
      setInvoices([])
      setPayments([])
      setReceivedDiscounts([])
      setSalesInvoices([])
      setCustomerPayments([])
      setExpenseTypes([])
      setExpenseEntries([])
      setFixedSchemes([])
      setMTBookings([])
      
      const partitionKey = `data_${metadata.activeCompanyId}_${activeFY}`
      localStorage.setItem(partitionKey, JSON.stringify({
        suppliers: [],
        customers: [],
        items: [],
        invoices: [],
        payments: [],
        receivedDiscounts: [],
        salesInvoices: [],
        customerPayments: [],
        expenseTypes: [],
        expenseEntries: [],
        fixedSchemes: [],
        mtBookings: []
      }))
      
      toast.success('All data cleared successfully')
    } catch (error) {
      toast.error('Failed to clear data')
    }
  }



  const handleRestoreFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        
        if (data.type === 'MASTER_DATA_BACKUP' && data.storageData) {
          Object.keys(data.storageData).forEach((key) => {
            localStorage.setItem(key, JSON.stringify(data.storageData[key]))
          })
          
          setRestoreDialogOpen(false)
          toast.success('Master backup restored successfully!')
          
          setTimeout(() => {
            window.location.reload()
          }, 500)
          
          return
        }
        
        if (!validateBackup(data)) {
          toast.error('Invalid backup file format')
          return
        }

        if (data.backupType === 'single') {
          const singleData = data as SingleEntityBackupData
          setSuppliers(singleData.data.suppliers)
          setCustomers(singleData.data.customers)
          setItems(singleData.data.items)
          setInvoices(singleData.data.invoices)
          setPayments(singleData.data.payments)
          setReceivedDiscounts(singleData.data.receivedDiscounts)
          setSalesInvoices(singleData.data.salesInvoices)
          setCustomerPayments(singleData.data.customerPayments)
          setExpenseTypes(singleData.data.expenseTypes)
          setExpenseEntries(singleData.data.expenseEntries)
          setFixedSchemes(singleData.data.fixedSchemes)
          setMTBookings(singleData.data.mtBookings || [])

          setRestoreDialogOpen(false)
          toast.success(`Data restored from backup (FY ${singleData.fy})`)
        } else {
          toast.error('Unknown backup format')
        }
      } catch (error) {
        console.error('Restore failed:', error)
        toast.error('Failed to read backup file')
      }
    }
    reader.readAsText(file)
    
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSettingsOpen = useCallback(() => {
    setTempGstPercentage(safeGstPercentage.toString())
    setSettingsDialogOpen(true)
  }, [safeGstPercentage])

  const handleToggleLock = () => {
    setIsLocked((prev) => !prev)
    if (!safeIsLocked) {
      toast.success('Data locked - Read-only mode enabled')
    } else {
      toast.success('Data unlocked - Edit mode enabled')
    }
  }

  const handleSettingsSave = () => {
    let hasChanges = false

    if (tempGstPercentage.trim()) {
      const gstValue = parseFloat(tempGstPercentage)
      if (!isNaN(gstValue) && gstValue >= 0 && gstValue <= 100) {
        if (gstValue !== gstPercentage) {
          setGstPercentage(gstValue)
          hasChanges = true
        }
      } else {
        toast.error('GST percentage must be between 0 and 100')
        return
      }
    }
    
    setSettingsDialogOpen(false)
    
    if (hasChanges) {
      toast.success('Settings updated successfully')
    }
  }

  const handleAddBusiness = () => {
    if (!newBusinessName.trim()) {
      toast.error('Please enter a business name')
      return
    }
    
    const businessId = newBusinessName.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    
    if (metadata.businesses.find(b => b.id === businessId)) {
      toast.error('A business with this name already exists')
      return
    }
    
    const newBusiness: BusinessMetadata = {
      id: businessId,
      name: newBusinessName.trim(),
      startFY: newBusinessStartFY
    }
    
    const updatedMetadata = {
      ...metadata,
      businesses: [...metadata.businesses, newBusiness],
      activeCompanyId: businessId,
      activeFY: newBusinessStartFY
    }
    
    setMetadata(updatedMetadata)
    localStorage.setItem('app_metadata', JSON.stringify(updatedMetadata))
    
    setSuppliers([])
    setCustomers([])
    setItems([])
    setInvoices([])
    setPayments([])
    setReceivedDiscounts([])
    setSalesInvoices([])
    setCustomerPayments([])
    setExpenseTypes([])
    setExpenseEntries([])
    setFixedSchemes([])
    setMTBookings([])
    
    setNewBusinessName('')
    setNewBusinessStartFY(getCurrentFY())
    setAddBusinessDialogOpen(false)
    
    toast.success(`Business "${newBusiness.name}" created successfully`)
  }

  const handleEditBusiness = () => {
    if (!editBusinessName.trim()) {
      toast.error('Please enter a business name')
      return
    }
    
    const updatedMetadata = {
      ...metadata,
      businesses: metadata.businesses.map(b =>
        b.id === metadata.activeCompanyId
          ? { ...b, name: editBusinessName.trim() }
          : b
      )
    }
    
    setMetadata(updatedMetadata)
    localStorage.setItem('app_metadata', JSON.stringify(updatedMetadata))
    
    setEditBusinessDialogOpen(false)
    toast.success('Business name updated successfully')
  }

  const handleDeleteBusiness = () => {
    if (metadata.businesses.length === 1) {
      toast.error('Cannot delete the last business')
      return
    }
    
    const businessToDelete = metadata.businesses.find(b => b.id === metadata.activeCompanyId)
    
    const allKeys = Object.keys(localStorage)
    const dataKeysToDelete = allKeys.filter(key => key.startsWith(`data_${metadata.activeCompanyId}_`))
    dataKeysToDelete.forEach(key => localStorage.removeItem(key))
    
    const remainingBusinesses = metadata.businesses.filter(b => b.id !== metadata.activeCompanyId)
    const newActive = remainingBusinesses[0]
    
    const updatedMetadata = {
      ...metadata,
      businesses: remainingBusinesses,
      activeCompanyId: newActive.id,
      activeFY: newActive.startFY
    }
    
    setMetadata(updatedMetadata)
    localStorage.setItem('app_metadata', JSON.stringify(updatedMetadata))
    
    setSuppliers([])
    setCustomers([])
    setItems([])
    setInvoices([])
    setPayments([])
    setReceivedDiscounts([])
    setSalesInvoices([])
    setCustomerPayments([])
    setExpenseTypes([])
    setExpenseEntries([])
    setFixedSchemes([])
    setMTBookings([])
    
    setEditBusinessDialogOpen(false)
    toast.success(`Business "${businessToDelete?.name}" deleted successfully`)
  }

  const handleOpenEditBusiness = () => {
    const currentBusiness = metadata.businesses.find(b => b.id === metadata.activeCompanyId)
    setEditBusinessName(currentBusiness?.name || '')
    setEditBusinessDialogOpen(true)
  }

  const handleNavigate = (viewId: string, groupTitle: string) => {
    setActiveView(viewId)
  }
  
  const handleGroupToggle = (groupTitle: string, isOpen: boolean) => {
    if (isOpen) {
      setOpenGroups(prev => {
        const newState: Record<string, boolean> = {}
        Object.keys(prev).forEach(key => {
          newState[key] = key === groupTitle
        })
        return newState
      })
    } else {
      setOpenGroups(prev => ({ ...prev, [groupTitle]: false }))
    }
  }

  const handleSingleEntityBackup = () => {
    try {
      const backup = createSingleEntityBackup(
        activeCompany,
        activeFY,
        safeSuppliers,
        safeCustomers,
        safeItems,
        safeInvoices,
        safePayments,
        safeReceivedDiscounts,
        safeSalesInvoices,
        safeCustomerPayments,
        safeExpenseTypes,
        safeExpenseEntries,
        safeFixedSchemes,
        safeMTBookings
      )
      downloadSingleEntityBackup(backup)
      toast.success(`Backup created for ${activeCompany} - ${activeFY}`)
    } catch (error) {
      toast.error("Single entity backup failed!")
    }
  }

  const handleMasterBackup = () => {
    try {
      const backupBundle: Record<string, string> = {}
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && (key === 'app_metadata' || key.startsWith('data_') || key === 'storedCompanies')) {
          backupBundle[key] = localStorage.getItem(key) || ''
        }
      }
      const blob = new Blob([JSON.stringify({ type: 'MASTER_SYSTEM_BACKUP', storageData: backupBundle }, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `sk_traders_master_backup_${new Date().toISOString().split('T')[0]}.json`
      link.click()
      URL.revokeObjectURL(url)
      toast.success("Full Master Backup downloaded successfully!")
    } catch (error) {
      toast.error("Backup failed!")
    }
  }

  const handleSmartRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed) {
          toast.error("Invalid file structure.");
          return;
        }

        // 1. MASTER SYSTEM RESTORE
        if (parsed.type === 'MASTER_SYSTEM_BACKUP' && parsed.storageData) {
          Object.entries(parsed.storageData).forEach(([key, value]) => {
            localStorage.setItem(key, value as string);
          });
          toast.success("Master Backup Detected! All businesses restored. Reloading...");
          setTimeout(() => window.location.reload(), 1200);
        } 
        // 2. SINGLE ENTITY RESTORE (Fail-Safe Implementation)
        else if (parsed.company && parsed.fy && parsed.data) {
          const companyName = parsed.company.trim();
          const companyId = parsed.companyId || companyName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const financialYear = parsed.fy;

          // Guard against double-stringification
          const cleanDataStr = typeof parsed.data === 'string' ? parsed.data : JSON.stringify(parsed.data);

          // Write to all possible key variations to ensure data isolation hooks find it
          localStorage.setItem(`data_${companyName}_${financialYear}`, cleanDataStr);
          localStorage.setItem(`data_${companyId}_${financialYear}`, cleanDataStr);

          // Update app_metadata to register the business
          try {
            const metadataRaw = localStorage.getItem('app_metadata');
            let currentMetadata: AppMetadata;
            
            if (metadataRaw) {
              currentMetadata = JSON.parse(metadataRaw);
            } else {
              currentMetadata = {
                businesses: [],
                activeCompanyId: '',
                activeFY: getCurrentFY()
              };
            }

            if (!Array.isArray(currentMetadata.businesses)) {
              currentMetadata.businesses = [];
            }

            const exists = currentMetadata.businesses.some((b) => b.id === companyId);

            if (!exists) {
              const newBusiness: BusinessMetadata = {
                id: companyId,
                name: companyName,
                startFY: financialYear
              };
              currentMetadata.businesses.push(newBusiness);
              
              if (!currentMetadata.activeCompanyId) {
                currentMetadata.activeCompanyId = companyId;
                currentMetadata.activeFY = financialYear;
              }
              
              localStorage.setItem('app_metadata', JSON.stringify(currentMetadata));
            }

            // Set as active business and FY for immediate view after reload
            currentMetadata.activeCompanyId = companyId;
            currentMetadata.activeFY = financialYear;
            localStorage.setItem('app_metadata', JSON.stringify(currentMetadata));

          } catch (registryError) {
            console.error("Failed to auto-register company in dropdown list", registryError);
          }

          toast.success(`Single Backup Restored successfully for ${companyName} (${financialYear})!`);
          setTimeout(() => window.location.reload(), 1200);
        } 
        else {
          toast.error("Unrecognized backup file format.");
        }
      } catch (err) {
        toast.error("Failed to parse the backup file safely.");
      }
    };
    reader.readAsText(file);
    
    if (e.target) {
      e.target.value = ''
    }
  }

  const dataCounts = {
    suppliers: safeSuppliers.length,
    customers: safeCustomers.length,
    items: safeItems.length,
    purchaseInvoices: safeInvoices.length,
    salesInvoices: safeSalesInvoices.length,
    payments: safePayments.length,
    customerPayments: safeCustomerPayments.length,
    expenseTypes: safeExpenseTypes.length,
    expenseEntries: safeExpenseEntries.length,
    receivedDiscounts: safeReceivedDiscounts.length,
    fixedSchemes: safeFixedSchemes.length,
    mtBookings: safeMTBookings.length
  }
  const totalDataCount = Object.values(dataCounts).reduce((sum, count) => sum + count, 0)

  const handleShortcut = useCallback((action: ShortcutAction) => {
    switch (action) {
      case 'settings':
        handleSettingsOpen()
        toast.info('Opening settings', { duration: 1500 })
        break
      case 'backup':
        handleMasterBackup()
        break
      case 'restore':
        setRestoreDialogOpen(true)
        toast.info('Opening restore dialog', { duration: 1500 })
        break
      case 'toggle-sidebar':
        setSidebarExpanded(prev => !prev)
        break
      case 'help':
        setShortcutsDialogOpen(true)
        break
      case 'dashboard':
      case 'suppliers':
      case 'customers':
      case 'items':
      case 'invoices':
      case 'payments':
      case 'sales-invoices':
      case 'customer-payments':
      case 'expense-entries':
      case 'inventory':
      case 'cd-risk':
      case 'wallet':
      case 'annual':
      case 'supplier-ledger':
      case 'customer-ledger':
      case 'invoice-details':
      case 'payment-details':
      case 'expense-types':
      case 'fixed-schemes':
      case 'mt-bookings':
      case 'cash-bank-master':
      case 'cash-bank-voucher':
      case 'cash-bank-ledger':
        setActiveView(action)
        const viewNames: Record<string, string> = {
          'dashboard': 'Dashboard',
          'suppliers': 'Suppliers',
          'customers': 'Customers',
          'items': 'Items',
          'invoices': 'Purchase Invoices',
          'payments': 'Supplier Payments',
          'sales-invoices': 'Sales Invoices',
          'customer-payments': 'Customer Payments',
          'expense-entries': 'Expense Entries',
          'inventory': 'Inventory Report',
          'cd-risk': 'CD at Risk',
          'wallet': 'Discount Wallet',
          'annual': 'Annual Discount',
          'supplier-ledger': 'Supplier Ledger',
          'customer-ledger': 'Customer Ledger',
          'invoice-details': 'Invoice Details',
          'payment-details': 'Payment Details',
          'expense-types': 'Expense Types',
          'fixed-schemes': 'Fixed Schemes',
          'mt-bookings': 'MT Booking Master',
          'cash-bank-master': 'Cash & Bank',
          'cash-bank-voucher': 'Cash/Bank Voucher',
          'cash-bank-ledger': 'Cash & Bank Ledger',
        }
        toast.success(`Navigating to ${viewNames[action]}`, { duration: 1500 })
        break
    }
  }, [settingsDialogOpen, restoreDialogOpen, shortcutsDialogOpen])

  useKeyboardShortcuts(handleShortcut, !settingsDialogOpen && !restoreDialogOpen && !shortcutsDialogOpen)

  const CashBankCountersMasterWrapper = ({ activeCompanyId, activeFY, isLocked }: { activeCompanyId: string, activeFY: string, isLocked: boolean }) => {
    const [counters, setCounters] = useState<any[]>([])
    const [transactions, setTransactions] = useState<any[]>([])
    const getStorageKey = () => `cashbank_${activeCompanyId}_${activeFY}`

    useEffect(() => {
      setCounters([])
      setTransactions([])
      const storageKey = getStorageKey()
      const storedData = localStorage.getItem(storageKey)
      if (storedData) {
        try {
          const parsedData = JSON.parse(storedData)
          setCounters(parsedData.counters || [])
          setTransactions(parsedData.transactions || [])
        } catch (error) {
          console.error('Failed to load cash & bank data:', error)
        }
      }
    }, [activeCompanyId, activeFY])

    useEffect(() => {
      const storageKey = getStorageKey()
      const cashBankData = { counters, transactions }
      localStorage.setItem(storageKey, JSON.stringify(cashBankData))
    }, [counters, transactions, activeCompanyId, activeFY])

    return (
      <CashBankCountersMaster
        counters={counters}
        onUpdateCounters={setCounters}
        isLocked={isLocked}
      />
    )
  }

  const CashBankVoucherEntryWrapper = ({ activeCompanyId, activeFY, isLocked }: { activeCompanyId: string, activeFY: string, isLocked: boolean }) => {
    const [counters, setCounters] = useState<any[]>([])
    const [transactions, setTransactions] = useState<any[]>([])
    const getStorageKey = () => `cashbank_${activeCompanyId}_${activeFY}`

    useEffect(() => {
      setCounters([])
      setTransactions([])
      const storageKey = getStorageKey()
      const storedData = localStorage.getItem(storageKey)
      if (storedData) {
        try {
          const parsedData = JSON.parse(storedData)
          setCounters(parsedData.counters || [])
          setTransactions(parsedData.transactions || [])
        } catch (error) {
          console.error('Failed to load cash & bank data:', error)
        }
      }
    }, [activeCompanyId, activeFY])

    useEffect(() => {
      const storageKey = getStorageKey()
      const cashBankData = { counters, transactions }
      localStorage.setItem(storageKey, JSON.stringify(cashBankData))
    }, [counters, transactions, activeCompanyId, activeFY])

    const handleUpdateAll = (updatedCounters: any[], updatedTransactions: any[]) => {
      setCounters(updatedCounters)
      setTransactions(updatedTransactions)
    }

    return (
      <CashBankVoucherEntry
        counters={counters}
        transactions={transactions}
        onUpdateAll={handleUpdateAll}
        isLocked={isLocked}
      />
    )
  }

  const CashBankBookReportWrapper = ({ activeCompanyId, activeFY, isLocked }: { activeCompanyId: string, activeFY: string, isLocked: boolean }) => {
    const [counters, setCounters] = useState<any[]>([])
    const [transactions, setTransactions] = useState<any[]>([])
    const getStorageKey = () => `cashbank_${activeCompanyId}_${activeFY}`

    useEffect(() => {
      setCounters([])
      setTransactions([])
      const storageKey = getStorageKey()
      const storedData = localStorage.getItem(storageKey)
      if (storedData) {
        try {
          const parsedData = JSON.parse(storedData)
          setCounters(parsedData.counters || [])
          setTransactions(parsedData.transactions || [])
        } catch (error) {
          console.error('Failed to load cash & bank data:', error)
        }
      }
    }, [activeCompanyId, activeFY])

    useEffect(() => {
      const storageKey = getStorageKey()
      const cashBankData = { counters, transactions }
      localStorage.setItem(storageKey, JSON.stringify(cashBankData))
    }, [counters, transactions, activeCompanyId, activeFY])

    const handleUpdateAll = (updatedCounters: any[], updatedTransactions: any[]) => {
      setCounters(updatedCounters)
      setTransactions(updatedTransactions)
    }

    return (
      <CashBankBookReport
        counters={counters}
        transactions={transactions}
        onUpdateAll={handleUpdateAll}
        isLocked={isLocked}
      />
    )
  }

  const renderContent = () => {
    const getContent = () => {
      switch (activeView) {
        case 'dashboard':
          return (
            <MasterDashboardPage
              suppliers={safeSuppliers}
              customers={safeCustomers}
              items={safeItems}
              purchaseInvoices={safeInvoices}
              salesInvoices={safeSalesInvoices}
              payments={safePayments}
              customerPayments={safeCustomerPayments}
              expenseEntries={safeExpenseEntries}
              expenseTypes={safeExpenseTypes}
              fixedSchemes={safeFixedSchemes}
              receivedDiscounts={safeReceivedDiscounts}
              currentFY={safeCurrentFY}
              onNavigateToReport={(reportName) => setActiveView(reportName)}
            />
          )
        case 'suppliers':
          return <SuppliersPage suppliers={safeSuppliers} setSuppliers={setSuppliers} isLocked={safeIsLocked} />
        case 'customers':
          return <CustomersPage customers={safeCustomers} setCustomers={setCustomers} isLocked={safeIsLocked} />
        case 'items':
          return <ItemsPage items={safeItems} setItems={setItems} isLocked={safeIsLocked} />
        case 'invoices':
          return (
            <InvoicesPage
              invoices={safeInvoices}
              setInvoices={setInvoices}
              suppliers={safeSuppliers}
              items={safeItems}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
              gstPercentage={safeGstPercentage}
            />
          )
        case 'payments':
          return (
            <PaymentsPage
              payments={safePayments}
              setPayments={setPayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'sales-invoices':
          return (
            <SalesInvoicesPage
              salesInvoices={safeSalesInvoices}
              setSalesInvoices={setSalesInvoices}
              customers={safeCustomers}
              items={safeItems}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'customer-payments':
          return (
            <CustomerPaymentsPage
              customerPayments={safeCustomerPayments}
              setCustomerPayments={setCustomerPayments}
              customers={safeCustomers}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'fixed-schemes':
          return (
            <FixedSchemesPage
              fixedSchemes={safeFixedSchemes}
              setFixedSchemes={setFixedSchemes}
              suppliers={safeSuppliers}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'mt-bookings':
          return (
            <MTBookingsPage
              mtBookings={safeMTBookings}
              setMTBookings={setMTBookings}
              suppliers={safeSuppliers}
              fixedSchemes={safeFixedSchemes}
              invoices={safeInvoices}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'wallet':
          return (
            <DiscountWalletPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              payments={safePayments}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              fixedSchemes={safeFixedSchemes}
              mtBookings={safeMTBookings}
              currentFY={safeCurrentFY}
              businessName={safeBusinessName}
              isLocked={safeIsLocked}
            />
          )
        case 'annual':
          return (
            <AnnualDiscountPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              currentFY={safeCurrentFY}
              businessName={safeBusinessName}
            />
          )
        case 'supplier-ledger':
          return (
            <SupplierLedgerPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              payments={safePayments}
              currentFY={safeCurrentFY}
              businessName={safeBusinessName}
            />
          )
        case 'customer-ledger':
          return (
            <CustomerLedgerPage
              customers={safeCustomers}
              salesInvoices={safeSalesInvoices}
              customerPayments={safeCustomerPayments}
              currentFY={safeCurrentFY}
            />
          )
        case 'expense-types':
          return (
            <ExpenseTypesPage
              expenseTypes={safeExpenseTypes}
              setExpenseTypes={setExpenseTypes}
              expenseEntries={safeExpenseEntries}
              isLocked={safeIsLocked}
            />
          )
        case 'expense-entries':
          return (
            <ExpenseEntriesPage
              expenseEntries={safeExpenseEntries}
              setExpenseEntries={setExpenseEntries}
              expenseTypes={safeExpenseTypes}
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              currentFY={safeCurrentFY}
              isLocked={safeIsLocked}
            />
          )
        case 'inventory':
          return (
            <InventoryReportPage
              items={safeItems}
              purchaseInvoices={safeInvoices}
              salesInvoices={safeSalesInvoices}
              currentFY={safeCurrentFY}
              businessName={safeBusinessName}
            />
          )
        case 'cd-risk':
          return (
            <CDAtRiskReportPage
              purchaseInvoices={safeInvoices}
              payments={safePayments}
              suppliers={safeSuppliers}
              currentFY={safeCurrentFY}
              businessName={safeBusinessName}
            />
          )
        case 'invoice-details':
          return (
            <PurchaseInvoiceDetailsPage
              invoices={safeInvoices}
              payments={safePayments}
              suppliers={safeSuppliers}
              items={safeItems}
              fixedSchemes={safeFixedSchemes}
              receivedDiscounts={safeReceivedDiscounts}
              expenseEntries={safeExpenseEntries}
              expenseTypes={safeExpenseTypes}
              currentFY={safeCurrentFY}
            />
          )
        case 'payment-details':
          return (
            <PaymentDetailsPage
              payments={safePayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              fixedSchemes={safeFixedSchemes}
              receivedDiscounts={safeReceivedDiscounts}
              currentFY={safeCurrentFY}
            />
          )
        case 'cash-bank-master':
          return <CashBankCountersMasterWrapper activeCompanyId={metadata.activeCompanyId} activeFY={safeCurrentFY} isLocked={safeIsLocked} />
        case 'cash-bank-voucher':
          return <CashBankVoucherEntryWrapper activeCompanyId={metadata.activeCompanyId} activeFY={safeCurrentFY} isLocked={safeIsLocked} />
        case 'cash-bank-ledger':
          return <CashBankBookReportWrapper activeCompanyId={metadata.activeCompanyId} activeFY={safeCurrentFY} isLocked={safeIsLocked} />
        default:
          return null
      }
    }

    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{
            duration: 0.25,
            ease: [0.4, 0, 0.2, 1]
          }}
        >
          {getContent()}
        </motion.div>
      </AnimatePresence>
    )
  }

  useEffect(() => {
    const handleGlobalEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (settingsDialogOpen) {
          setSettingsDialogOpen(false)
          event.preventDefault()
        } else if (restoreDialogOpen) {
          setRestoreDialogOpen(false)
          event.preventDefault()
        }
      }
    }

    document.addEventListener('keydown', handleGlobalEscape)
    return () => document.removeEventListener('keydown', handleGlobalEscape)
  }, [settingsDialogOpen, restoreDialogOpen])

  useEffect(() => {
    const hasSeenShortcutsHint = localStorage.getItem('shortcuts-hint-seen')
    if (!hasSeenShortcutsHint) {
      setTimeout(() => {
        toast.info(
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4" />
            <span>Press <kbd className="px-2 py-0.5 bg-muted rounded text-xs font-mono mx-1">Ctrl+K</kbd> for keyboard shortcuts</span>
          </div>,
          {
            duration: 5000,
          }
        )
        localStorage.setItem('shortcuts-hint-seen', 'true')
      }, 2000)
    }
  }, [])

  useEffect(() => {
    const handleMouseEnter = () => {
      setIsHoveringsidebar(true)
    }

    const handleMouseLeave = () => {
      setIsHoveringsidebar(false)
    }

    const sidebar = sidebarRef.current
    if (sidebar) {
      sidebar.addEventListener('mouseenter', handleMouseEnter)
      sidebar.addEventListener('mouseleave', handleMouseLeave)
      
      return () => {
        sidebar.removeEventListener('mouseenter', handleMouseEnter)
        sidebar.removeEventListener('mouseleave', handleMouseLeave)
      }
    }
  }, [])

  return (
    <>
      <Toaster position="top-right" richColors />
      
      {(settingsDialogOpen || restoreDialogOpen) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.3 }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] pointer-events-none"
        >
          <div className="bg-popover/95 backdrop-blur-sm border border-border rounded-lg px-4 py-2 shadow-lg flex items-center gap-2">
            <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono font-semibold">ESC</kbd>
            <span className="text-xs text-muted-foreground">Press to close</span>
          </div>
        </motion.div>
      )}
      
      <div className="flex h-screen bg-background overflow-hidden">
        <motion.aside 
          ref={sidebarRef}
          initial={false}
          animate={{ 
            width: (sidebarExpanded || isHoveringsidebar) ? 256 : 64
          }}
          transition={{ 
            type: "spring",
            stiffness: 300,
            damping: 30,
            mass: 0.8
          }}
          className="bg-sidebar border-r border-sidebar-border flex flex-col shadow-lg overflow-hidden relative"
        >
        <div className="px-responsive-lg py-responsive-md border-b border-sidebar-border flex-shrink-0">
          <div className="flex items-center gap-responsive-sm mb-1">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br from-sidebar-primary via-accent to-sidebar-primary/80 flex items-center justify-center shadow-md ring-1 ring-sidebar-border/20">
              <Buildings className="h-6 w-6 text-primary-foreground drop-shadow-sm" weight="duotone" />
            </div>
            <AnimatePresence mode="wait">
              {(sidebarExpanded || isHoveringsidebar) && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ 
                    type: "spring",
                    stiffness: 350,
                    damping: 25,
                    mass: 0.5
                  }}
                  className="flex-1 min-w-0 space-y-1"
                >
                  <select
                    value={activeCompany}
                    onChange={(e) => setActiveCompany(e.target.value)}
                    className="w-full text-sm font-semibold text-sidebar-foreground bg-sidebar-accent/30 border border-sidebar-border rounded-md px-2 py-1 hover:bg-sidebar-accent focus:outline-none focus:ring-2 focus:ring-sidebar-ring transition-colors"
                  >
                    {safeStoredCompanies.map((company) => (
                      <option key={company} value={company}>
                        {company}
                      </option>
                    ))}
                  </select>
                  <select
                    value={activeFY}
                    onChange={(e) => setActiveFY(e.target.value)}
                    className="w-full text-xs font-medium text-sidebar-foreground/80 bg-sidebar-accent/20 border border-sidebar-border rounded-md px-2 py-0.5 hover:bg-sidebar-accent focus:outline-none focus:ring-2 focus:ring-sidebar-ring transition-colors"
                  >
                    {Array.from({ length: 19 }, (_, i) => {
                      const startYear = 2021 + i
                      const endYear = startYear + 1
                      const fy = `FY${startYear}-${endYear.toString().slice(2)}`
                      return (
                        <option key={fy} value={fy}>
                          {fy}
                        </option>
                      )
                    })}
                  </select>
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence mode="wait">
              {(sidebarExpanded || isHoveringsidebar) && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ 
                    type: "spring",
                    stiffness: 400,
                    damping: 28,
                    mass: 0.6
                  }}
                  className="flex gap-1"
                >
                  <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 hover:bg-sidebar-accent text-sidebar-foreground" title="Add Business" onClick={() => setAddBusinessDialogOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 hover:bg-sidebar-accent text-sidebar-foreground" title="Edit/Delete Business" onClick={handleOpenEditBusiness}>
                    <Gear className="h-3.5 w-3.5" />
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <ScrollArea className="flex-1 overflow-auto">
          <div className="sidebar-spacing-responsive">
            <nav className="space-y-responsive-lg">
              <div>
                <motion.button
                  onClick={() => setActiveView('dashboard')}
                  className={cn(
                    "w-full flex items-center gap-responsive-sm px-responsive-sm py-responsive-sm rounded-lg text-responsive-sm font-medium transition-colors",
                    activeView === 'dashboard'
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  title={!(sidebarExpanded || isHoveringsidebar) ? 'Dashboard' : undefined}
                >
                  <SquaresFour className="h-5 w-5 flex-shrink-0" weight="duotone" />
                  <AnimatePresence mode="wait">
                    {(sidebarExpanded || isHoveringsidebar) && (
                      <motion.span
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -8 }}
                        transition={{ 
                          type: "spring",
                          stiffness: 380,
                          damping: 26,
                          mass: 0.5
                        }}
                      >
                        Dashboard
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>

              <AnimatePresence mode="wait">
                {(sidebarExpanded || isHoveringsidebar) ? (
                  <motion.div
                    key="expanded-nav"
                    initial={{ opacity: 0, x: -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -15 }}
                    transition={{ 
                      type: "spring",
                      stiffness: 320,
                      damping: 28,
                      mass: 0.7
                    }}
                    className="space-y-responsive-lg"
                  >
                    {navGroups.map((group) => (
                      <Collapsible
                        key={group.title}
                        open={openGroups[group.title]}
                        onOpenChange={(open) => handleGroupToggle(group.title, open)}
                      >
                        <CollapsibleTrigger className="w-full group">
                          <div className="flex items-center justify-between px-responsive-sm py-responsive-sm rounded-lg hover:bg-sidebar-accent/50 transition-colors">
                            <h3 className="text-responsive-xs font-semibold text-sidebar-foreground/60 uppercase tracking-wider">
                              {group.title}
                            </h3>
                            <motion.div
                              animate={{ rotate: openGroups[group.title] ? 180 : 0 }}
                              transition={{ 
                                type: "spring",
                                stiffness: 350,
                                damping: 25,
                                mass: 0.5
                              }}
                            >
                              <CaretDown className="h-4 w-4 text-sidebar-foreground/60" />
                            </motion.div>
                          </div>
                        </CollapsibleTrigger>
                        <AnimatePresence initial={false}>
                          {openGroups[group.title] && (
                            <CollapsibleContent forceMount asChild>
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ 
                                  height: "auto", 
                                  opacity: 1,
                                  transition: {
                                    height: { 
                                      type: "spring",
                                      stiffness: 320,
                                      damping: 30,
                                      mass: 0.8
                                    },
                                    opacity: { 
                                      duration: 0.25,
                                      ease: "easeOut"
                                    }
                                  }
                                }}
                                exit={{ 
                                  height: 0, 
                                  opacity: 0,
                                  transition: {
                                    height: { 
                                      type: "spring",
                                      stiffness: 350,
                                      damping: 28,
                                      mass: 0.6
                                    },
                                    opacity: { 
                                      duration: 0.15,
                                      ease: "easeIn"
                                    }
                                  }
                                }}
                                className="overflow-hidden mt-responsive-sm"
                              >
                                <div className="space-y-responsive-xs">
                                  {group.items.map((item, index) => {
                                    const Icon = item.icon
                                    return (
                                      <motion.button
                                        key={item.id}
                                        initial={{ x: -8, opacity: 0 }}
                                        animate={{ 
                                          x: 0, 
                                          opacity: 1,
                                          transition: {
                                            delay: index * 0.025,
                                            type: "spring",
                                            stiffness: 400,
                                            damping: 28,
                                            mass: 0.5
                                          }
                                        }}
                                        exit={{ 
                                          x: -8, 
                                          opacity: 0,
                                          transition: { 
                                            duration: 0.12,
                                            ease: "easeIn"
                                          }
                                        }}
                                        whileHover={{ scale: 1.02, x: 2 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => handleNavigate(item.id, group.title)}
                                        className={cn(
                                          "w-full flex items-center gap-responsive-sm px-responsive-sm py-responsive-sm rounded-lg text-responsive-sm font-medium transition-colors",
                                          activeView === item.id
                                            ? "bg-sidebar-primary text-sidebar-primary-foreground"
                                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                                        )}
                                      >
                                        <Icon className="h-4 w-4" weight="duotone" />
                                        {item.label}
                                      </motion.button>
                                    )
                                  })}
                                </div>
                              </motion.div>
                            </CollapsibleContent>
                          )}
                        </AnimatePresence>
                      </Collapsible>
                    ))}
                  </motion.div>
                ) : (
                  <motion.div
                    key="collapsed-nav"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ 
                      type: "spring",
                      stiffness: 360,
                      damping: 26,
                      mass: 0.6
                    }}
                    className="space-y-responsive-sm"
                  >
                    {navGroups.flatMap(group => group.items).map((item, index) => {
                      const Icon = item.icon
                      return (
                        <motion.button
                          key={item.id}
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ 
                            opacity: 1, 
                            y: 0,
                            transition: {
                              stiffness: 420,
                              damping: 27,
                              mass: 0.5
                            }
                          }}
                          onClick={() => setActiveView(item.id)}
                          className={cn(
                            "w-full flex items-center justify-center p-responsive-sm rounded-lg transition-colors",
                            activeView === item.id
                              ? "bg-sidebar-primary text-sidebar-primary-foreground"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                          )}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          transition={{ duration: 0.15 }}
                          title={item.label}
                        >
                          <Icon className="h-5 w-5 flex-shrink-0" weight="duotone" />
                        </motion.button>
                      )
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </nav>
          </div>
        </ScrollArea>

        {(sidebarExpanded || isHoveringsidebar) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ 
              type: "spring",
              stiffness: 340,
              damping: 28,
              mass: 0.7
            }}
            className="mt-auto p-4 border-t border-sidebar-border bg-sidebar space-y-3 flex-shrink-0"
          >
            <div className="text-[10px] font-bold tracking-wider text-sidebar-foreground/50 uppercase px-1">
              Data Management
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={handleSingleEntityBackup}
                className="flex items-center justify-center gap-2 h-9 text-xs font-medium rounded-lg border border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all shadow-sm"
                title="Backup current business/year only"
              >
                <DownloadSimple className="w-3.5 h-3.5" weight="bold" />
                Single
              </button>
              
              <button 
                onClick={handleMasterBackup}
                className="flex items-center justify-center gap-2 h-9 text-xs font-medium rounded-lg border border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all shadow-sm"
                title="Full Master Backup - All businesses/years"
              >
                <Database className="w-3.5 h-3.5" weight="bold" />
                Master
              </button>
            </div>

            <div className="w-full">
              <input
                type="file"
                id="sidebar-smart-restore"
                accept=".json"
                className="hidden"
                onChange={handleSmartRestore}
              />
              <label 
                htmlFor="sidebar-smart-restore" 
                className="flex items-center justify-center gap-2 w-full h-9 rounded-lg text-xs font-semibold bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 cursor-pointer transition-all shadow-sm text-center"
              >
                <UploadSimple className="w-3.5 h-3.5" weight="bold" />
                Restore Backup File
              </label>
            </div>
          </motion.div>
        )}
      </motion.aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-border bg-card/50 backdrop-blur-sm header-spacing-responsive flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-responsive-md overflow-hidden">
            <motion.button
              onClick={() => setSidebarExpanded(!sidebarExpanded)}
              className="w-9 h-9 bg-sidebar-primary text-sidebar-primary-foreground rounded-lg shadow-md flex items-center justify-center hover:bg-sidebar-primary/90 transition-colors flex-shrink-0"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              title={sidebarExpanded ? "Collapse sidebar (Ctrl+B)" : "Expand sidebar (Ctrl+B)"}
            >
              {sidebarExpanded ? (
                <CaretLeft className="h-4 w-4" weight="bold" />
              ) : (
                <CaretRight className="h-4 w-4" weight="bold" />
              )}
            </motion.button>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="flex-1 min-w-0"
              >
                <h2 className="text-responsive-xl font-bold text-foreground truncate leading-tight tracking-tight">{safeBusinessName}</h2>
                <p className="text-responsive-xs text-muted-foreground font-medium">Source-Driven Financial Management</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-responsive-md flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShortcutsDialogOpen(true)}
              className="gap-2 text-muted-foreground hover:text-foreground"
              title="Keyboard shortcuts (Ctrl+K)"
            >
              <Keyboard className="h-4 w-4" weight="duotone" />
              <span className="hidden sm:inline text-responsive-xs">Shortcuts</span>
            </Button>
            {safeIsLocked && (
              <Badge variant="secondary" className="text-responsive-xs px-3 py-1.5 font-semibold gap-1.5 bg-amber-50 text-amber-900 border border-amber-200 shadow-sm">
                <Lock className="h-3.5 w-3.5" weight="fill" />
                Read Only
              </Badge>
            )}
            <Badge variant="outline" className="text-responsive-xs px-3 py-1.5 font-mono font-semibold shadow-sm bg-muted/30">
              {safeCurrentFY}
            </Badge>
          </div>
        </header>

        <KeyboardShortcutsDialog
          open={shortcutsDialogOpen}
          onOpenChange={setShortcutsDialogOpen}
        />

        <Dialog open={addBusinessDialogOpen} onOpenChange={setAddBusinessDialogOpen}>
          <DialogContent className="modal-content max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-primary" />
                Add New Business
              </DialogTitle>
              <DialogDescription>
                Create a new business profile with a starting financial year
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-business-name">Business Name</Label>
                <Input
                  id="new-business-name"
                  value={newBusinessName}
                  onChange={(e) => setNewBusinessName(e.target.value)}
                  placeholder="Enter business name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-business-fy">Start Financial Year</Label>
                <select
                  id="new-business-fy"
                  value={newBusinessStartFY}
                  onChange={(e) => setNewBusinessStartFY(e.target.value)}
                  className="w-full border border-input bg-background px-3 py-2 text-sm rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {Array.from({ length: 19 }, (_, i) => {
                    const startYear = 2021 + i
                    const endYear = startYear + 1
                    const fy = `FY${startYear}-${endYear.toString().slice(2)}`
                    return (
                      <option key={fy} value={fy}>
                        {fy}
                      </option>
                    )
                  })}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddBusinessDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddBusiness}>
                Create Business
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={editBusinessDialogOpen} onOpenChange={setEditBusinessDialogOpen}>
          <DialogContent className="modal-content max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gear className="h-5 w-5 text-primary" />
                Edit/Delete Business
              </DialogTitle>
              <DialogDescription>
                Update the business name or delete this business profile
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-business-name">Business Name</Label>
                <Input
                  id="edit-business-name"
                  value={editBusinessName}
                  onChange={(e) => setEditBusinessName(e.target.value)}
                  placeholder="Enter business name"
                />
              </div>
              <div className="pt-4 border-t border-border">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="font-semibold text-destructive">Delete Business</Label>
                    <p className="text-xs text-muted-foreground">
                      Permanently delete this business and all its data. This action cannot be undone.
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        type="button"
                        variant="outline" 
                        size="sm"
                        className="w-full gap-2 justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={metadata.businesses.length === 1}
                      >
                        <Trash className="h-4 w-4" />
                        Delete Business
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <Trash className="h-5 w-5 text-destructive" />
                          Delete Business
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete "{activeCompany}"? This will permanently delete all data for this business. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeleteBusiness}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Delete Business
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditBusinessDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleEditBusiness}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
          <DialogContent className="modal-content max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gear className="h-5 w-5 text-primary" />
                Settings
              </DialogTitle>
              <DialogDescription>
                Update your business settings, financial year, GST, and chart colors
              </DialogDescription>
            </DialogHeader>
            
            <Tabs defaultValue="general" className="w-full">
              <TabsList className="grid w-full grid-cols-1">
                <TabsTrigger value="general">General</TabsTrigger>
              </TabsList>
              
              <TabsContent value="general" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="gst-percentage">GST Percentage (%)</Label>
                  <Input
                    id="gst-percentage"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={tempGstPercentage}
                    onChange={(e) => setTempGstPercentage(e.target.value)}
                    placeholder="Enter GST percentage (e.g., 18)"
                  />
                  <p className="text-xs text-muted-foreground">
                    Current: {safeGstPercentage}% • Used for calculating Rate from Basic Rate
                  </p>
                </div>

                <div className="pt-4 border-t border-border space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label className="font-semibold">Data Lock</Label>
                      <p className="text-xs text-muted-foreground">
                        {safeIsLocked ? 'Data is locked - Read-only mode' : 'Data is unlocked - Edit mode'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={safeIsLocked ? "destructive" : "default"}
                      size="sm"
                      onClick={handleToggleLock}
                      className="gap-2"
                    >
                      {safeIsLocked ? (
                        <>
                          <LockOpen className="h-4 w-4" />
                          Unlock
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          Lock
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="pt-4 border-t border-border">
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="font-semibold text-destructive">Clear All Data</Label>
                        <p className="text-xs text-muted-foreground">
                          Permanently delete all data from your system. This action cannot be undone.
                        </p>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button 
                            type="button"
                            variant="outline" 
                            size="sm"
                            className="w-full gap-2 justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={totalDataCount === 0}
                          >
                            <Trash className="h-4 w-4" />
                            Clear All Data
                            {totalDataCount > 0 && (
                              <Badge variant="secondary" className="ml-auto text-xs px-2 py-0 h-5">
                                {totalDataCount}
                              </Badge>
                            )}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle className="flex items-center gap-2">
                              <Trash className="h-5 w-5 text-destructive" />
                              Clear All Data
                            </AlertDialogTitle>
                            <AlertDialogDescription className="space-y-3">
                              <p>
                                This will permanently delete all data from your system. This action cannot be undone.
                              </p>
                              <div className="text-xs bg-muted p-3 rounded-md space-y-1">
                                <div className="flex justify-between">
                                  <span>Suppliers:</span>
                                  <span className="font-mono font-semibold">{dataCounts.suppliers}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Customers:</span>
                                  <span className="font-mono font-semibold">{dataCounts.customers}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Items:</span>
                                  <span className="font-mono font-semibold">{dataCounts.items}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Purchase Invoices:</span>
                                  <span className="font-mono font-semibold">{dataCounts.purchaseInvoices}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Sales Invoices:</span>
                                  <span className="font-mono font-semibold">{dataCounts.salesInvoices}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Payments:</span>
                                  <span className="font-mono font-semibold">{dataCounts.payments}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Cust. Payments:</span>
                                  <span className="font-mono font-semibold">{dataCounts.customerPayments}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Expense Types:</span>
                                  <span className="font-mono font-semibold">{dataCounts.expenseTypes}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Expense Entries:</span>
                                  <span className="font-mono font-semibold">{dataCounts.expenseEntries}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Received Discounts:</span>
                                  <span className="font-mono font-semibold">{dataCounts.receivedDiscounts}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Fixed Schemes:</span>
                                  <span className="font-mono font-semibold">{dataCounts.fixedSchemes}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>MT Bookings:</span>
                                  <span className="font-mono font-semibold">{dataCounts.mtBookings}</span>
                                </div>
                              </div>
                              <p className="text-destructive font-semibold">
                                This action cannot be undone!
                              </p>
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={handleClearAllData}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Clear All Data
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setSettingsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSettingsSave}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="flex-1 overflow-auto">
          <motion.div 
            className="px-responsive-xl py-responsive-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, delay: 0.1 }}
          >
            {renderContent()}
          </motion.div>
        </div>
      </main>
    </div>
    </>
  )
}

export default App
