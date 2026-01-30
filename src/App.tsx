/*
 * SK TRADERS - Source-Driven Financial Management System
 * 
 * ARCHITECTURE PRINCIPLE: SOURCE-DRIVEN REPORTS
 * =============================================
 * 
 * This application follows a strict source-driven architecture:
 * 
 * 1. SOURCE DATA (Persisted via useKV):
 *    - Suppliers, Customers, Items
 *    - Purchase Invoices (with orderDate, invoiceDate, and createdAt timestamp)
 *    - Sales Invoices
 *    - Payments (with createdAt timestamp)
 *    - Received Discounts (IMMUTABLE once recorded - amounts never auto-change)
 *    - Expense Types & Entries
 *    - Fixed Schemes
 * 
 * 2. COMPUTED DATA (Live calculation via useMemo):
 *    - Payment Allocations (FIFO, timestamp-aware)
 *    - Expected Discounts
 *    - Pending Discounts
 *    - All Reports
 * 
 * 3. DATA INTEGRITY RULES:
 *    ✓ Source data is NEVER auto-modified after save
 *    ✓ Source data is preserved EXACTLY during restore/refresh
 *    ✓ All dates (orderDate, invoiceDate, paymentDate) are stored as entered
 *    ✓ All transactions store createdAt timestamp for chronological ordering
 *    ✓ No automatic recalculation that modifies stored data
 *    ✓ Reports always calculate fresh from source data
 *    ✓ User edits are the ONLY way to modify source data
 * 
 * 4. RECEIVED DISCOUNT IMMUTABILITY (CRITICAL):
 *    ✓ Received Discounts are LOCKED, REALIZED events
 *    ✓ Once recorded, received discount amounts NEVER change automatically
 *    ✓ If expected discount changes (invoice date edit), variance shows as:
 *      - Over-Received (received > expected)
 *      - Under-Received (received < expected)
 *    ✓ System shows adjustment/difference, NOT by modifying received amount
 *    ✓ Only manual user action can edit/delete received discount
 * 
 * 5. TIMESTAMP-AWARE LOGIC:
 *    - Every Invoice and Payment stores a createdAt timestamp (milliseconds)
 *    - FIFO allocation sorts by (date + timestamp), not date only
 *    - For same-day transactions, timestamp determines order
 *    - Advance CD eligibility is determined at payment creation time
 *    - Once a payment earns Advance CD, it never downgrades to regular CD
 *    - Ledger UI sorting respects timestamp for same-day entries
 * 
 * 6. DISCOUNT CALCULATION RULES:
 *    - Fixed Scheme CD: Uses orderDate (or invoiceDate per scheme config)
 *    - Payment CD: Uses paymentDate, day-based (invoice must exist before payment)
 *    - Advance CD: Uses paymentDate, applies to advance portion only (3%)
 *    - Invoice Close CD: Uses invoice close date (FIFO)
 *    - Annual Discount: Uses orderDate for MT calculation
 * 
 * 7. SAME-DAY TRANSACTION RULES:
 *    - Payment before invoice (by timestamp) → Advance CD
 *    - Invoice before payment (by timestamp) → Regular CD (0-7 days slab)
 *    - Timestamp comparison: payment.createdAt vs invoice.createdAt
 *    - Result: Payments entered before invoices on same day correctly earn Advance CD
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { useKV } from '@github/spark/hooks'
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
  BookBookmark
} from '@phosphor-icons/react'
import { toast, Toaster } from 'sonner'
import { getCurrentFY } from '@/lib/calculations'
import { cn } from '@/lib/utils'
import { createBackup, downloadBackup, validateBackup, BackupData } from '@/lib/backup-utils'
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
    ]
  }
]

function App() {
  const [currentFY, setCurrentFY] = useKV<string>('current-fy', getCurrentFY())
  
  const [suppliers, setSuppliersRaw] = useKV<Supplier[]>('suppliers', [])
  const [customers, setCustomersRaw] = useKV<Customer[]>('customers', [])
  const [items, setItemsRaw] = useKV<Item[]>('items', [])
  const [invoices, setInvoicesRaw] = useKV<PurchaseInvoice[]>('invoices', [])
  const [payments, setPaymentsRaw] = useKV<Payment[]>('payments', [])
  const [receivedDiscounts, setReceivedDiscountsRaw] = useKV<ReceivedDiscount[]>('received-discounts', [])
  const [salesInvoices, setSalesInvoicesRaw] = useKV<SalesInvoice[]>('sales-invoices', [])
  const [customerPayments, setCustomerPaymentsRaw] = useKV<CustomerPayment[]>('customer-payments', [])
  const [expenseTypes, setExpenseTypesRaw] = useKV<ExpenseType[]>('expense-types', [])
  const [expenseEntries, setExpenseEntriesRaw] = useKV<ExpenseEntry[]>('expense-entries', [])
  const [fixedSchemes, setFixedSchemesRaw] = useKV<FixedScheme[]>('fixed-schemes', [])
  const [mtBookings, setMTBookingsRaw] = useKV<MTBooking[]>('mt-bookings', [])
  const [businessName, setBusinessName] = useKV<string>('business-name', 'SK TRADERS')
  const [isLocked, setIsLocked] = useKV<boolean>('data-locked', false)
  const [gstPercentage, setGstPercentage] = useKV<number>('gst-percentage', 18)
  
  const [activeView, setActiveView] = useState('dashboard')
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Transactions': true,
    'Reports': false,
    'Masters': false
  })
  
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false)
  const [tempBusinessName, setTempBusinessName] = useState('')
  const [tempFY, setTempFY] = useState('')
  const [tempGstPercentage, setTempGstPercentage] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const [isHoveringsidebar, setIsHoveringsidebar] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const [shortcutsDialogOpen, setShortcutsDialogOpen] = useState(false)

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
  const safeCurrentFY = currentFY || getCurrentFY()
  const safeBusinessName = businessName || 'SK TRADERS'
  const safeIsLocked = isLocked || false
  const safeGstPercentage = gstPercentage || 18
  
  const setSuppliers = (updater: (prev: Supplier[]) => Supplier[]) => {
    setSuppliersRaw((prev) => updater(prev || []))
  }
  
  const setCustomers = (updater: (prev: Customer[]) => Customer[]) => {
    setCustomersRaw((prev) => updater(prev || []))
  }
  
  const setItems = (updater: (prev: Item[]) => Item[]) => {
    setItemsRaw((prev) => updater(prev || []))
  }
  
  const setInvoices = (updater: (prev: PurchaseInvoice[]) => PurchaseInvoice[]) => {
    setInvoicesRaw((prev) => updater(prev || []))
  }
  
  const setPayments = (updater: (prev: Payment[]) => Payment[]) => {
    setPaymentsRaw((prev) => updater(prev || []))
  }
  
  const setReceivedDiscounts = (updater: (prev: ReceivedDiscount[]) => ReceivedDiscount[]) => {
    setReceivedDiscountsRaw((prev) => updater(prev || []))
  }
  
  const setSalesInvoices = (updater: (prev: SalesInvoice[]) => SalesInvoice[]) => {
    setSalesInvoicesRaw((prev) => updater(prev || []))
  }
  
  const setCustomerPayments = (updater: (prev: CustomerPayment[]) => CustomerPayment[]) => {
    setCustomerPaymentsRaw((prev) => updater(prev || []))
  }
  
  const setExpenseTypes = (updater: (prev: ExpenseType[]) => ExpenseType[]) => {
    setExpenseTypesRaw((prev) => updater(prev || []))
  }
  
  const setExpenseEntries = (updater: (prev: ExpenseEntry[]) => ExpenseEntry[]) => {
    setExpenseEntriesRaw((prev) => updater(prev || []))
  }

  const setFixedSchemes = (updater: (prev: FixedScheme[]) => FixedScheme[]) => {
    setFixedSchemesRaw((prev) => updater(prev || []))
  }

  const setMTBookings = (updater: (prev: MTBooking[]) => MTBooking[]) => {
    setMTBookingsRaw((prev) => updater(prev || []))
  }

  const handleClearAllData = async () => {
    try {
      setSuppliersRaw([])
      setCustomersRaw([])
      setItemsRaw([])
      setInvoicesRaw([])
      setPaymentsRaw([])
      setReceivedDiscountsRaw([])
      setSalesInvoicesRaw([])
      setCustomerPaymentsRaw([])
      setExpenseTypesRaw([])
      setExpenseEntriesRaw([])
      setFixedSchemesRaw([])
      setMTBookingsRaw([])
      
      toast.success('All data cleared successfully')
    } catch (error) {
      toast.error('Failed to clear data')
    }
  }

  const handleBackup = useCallback(() => {
    const backup = createBackup(
      safeCurrentFY,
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
    downloadBackup(backup)
    toast.success('Backup downloaded successfully')
  }, [
    safeCurrentFY,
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
  ])

  const handleRestoreFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        
        if (!validateBackup(data)) {
          toast.error('Invalid backup file format')
          return
        }

        setSuppliersRaw(data.data.suppliers)
        setCustomersRaw(data.data.customers)
        setItemsRaw(data.data.items)
        setInvoicesRaw(data.data.invoices)
        setPaymentsRaw(data.data.payments)
        setReceivedDiscountsRaw(data.data.receivedDiscounts)
        setSalesInvoicesRaw(data.data.salesInvoices)
        setCustomerPaymentsRaw(data.data.customerPayments)
        setExpenseTypesRaw(data.data.expenseTypes)
        setExpenseEntriesRaw(data.data.expenseEntries)
        setFixedSchemesRaw(data.data.fixedSchemes)
        setMTBookingsRaw(data.data.mtBookings || [])

        setRestoreDialogOpen(false)
        toast.success(`Data restored from backup (FY ${data.fy})`)
      } catch (error) {
        toast.error('Failed to read backup file')
      }
    }
    reader.readAsText(file)
    
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const generateFYOptions = (): string[] => {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth() + 1
    
    const years: string[] = []
    
    for (let i = -5; i <= 5; i++) {
      const baseYear = currentYear + i
      const fy = `FY${baseYear}-${(baseYear + 1).toString().slice(2)}`
      years.push(fy)
    }
    
    return years
  }

  const handleSettingsOpen = useCallback(() => {
    setTempBusinessName(safeBusinessName)
    setTempFY(safeCurrentFY)
    setTempGstPercentage(safeGstPercentage.toString())
    setSettingsDialogOpen(true)
  }, [safeBusinessName, safeCurrentFY, safeGstPercentage])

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
    
    if (tempBusinessName.trim() && tempBusinessName !== businessName) {
      setBusinessName(tempBusinessName.trim())
      hasChanges = true
    }
    
    if (tempFY && tempFY !== currentFY) {
      if (totalDataCount > 0) {
        toast.error('Cannot change Financial Year after data entries exist')
        setSettingsDialogOpen(false)
        return
      }
      setCurrentFY(tempFY)
      hasChanges = true
    }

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
        if (totalDataCount > 0) {
          handleBackup()
        } else {
          toast.error('No data to backup')
        }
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
        }
        toast.success(`Navigating to ${viewNames[action]}`, { duration: 1500 })
        break
    }
  }, [totalDataCount, handleBackup, handleSettingsOpen])

  useKeyboardShortcuts(handleShortcut, !settingsDialogOpen && !restoreDialogOpen && !shortcutsDialogOpen)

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
          <div className="flex items-center gap-responsive-sm mb-1 group cursor-pointer" onClick={(sidebarExpanded || isHoveringsidebar) ? handleSettingsOpen : undefined}>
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
                  className="flex-1 min-w-0"
                >
                  <h1 className="text-responsive-lg font-semibold text-sidebar-foreground truncate leading-tight tracking-tight">{safeBusinessName}</h1>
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
                >
                  <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 hover:bg-sidebar-accent text-sidebar-foreground" title="Settings (Ctrl+,)">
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
            className="sidebar-spacing-responsive border-t border-sidebar-border space-y-responsive-sm flex-shrink-0"
          >
            <motion.div
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ 
                type: "spring",
                stiffness: 360,
                damping: 26,
                mass: 0.6,
                delay: 0.03
              }}
              className="flex gap-responsive-sm"
            >
              <Button 
                variant="outline" 
                size="sm"
                className="flex-1 gap-2 justify-start bg-sidebar-accent/30 border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                onClick={handleBackup}
                disabled={totalDataCount === 0}
                title="Backup data (Ctrl+Shift+S)"
              >
                <DownloadSimple className="h-4 w-4" />
                <span className="text-responsive-xs">Backup</span>
              </Button>
              
              <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
                <DialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="flex-1 gap-2 justify-start bg-sidebar-accent/30 border-sidebar-border text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    title="Restore data (Ctrl+Shift+R)"
                  >
                    <UploadSimple className="h-4 w-4" />
                    <span className="text-responsive-xs">Restore</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <UploadSimple className="h-5 w-5 text-primary" />
                      Restore from Backup
                    </DialogTitle>
                    <DialogDescription>
                      Select a backup file to restore your data. This will replace all current data.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json"
                        onChange={handleRestoreFile}
                        className="hidden"
                        id="backup-file"
                      />
                      <label htmlFor="backup-file" className="cursor-pointer">
                        <UploadSimple className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                        <p className="text-sm font-medium mb-1">Click to select backup file</p>
                        <p className="text-xs text-muted-foreground">JSON files only</p>
                      </label>
                    </div>
                    {totalDataCount > 0 && (
                      <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
                        <p className="text-sm text-warning-foreground">
                          <strong>Warning:</strong> Restoring will overwrite {totalDataCount} existing records.
                        </p>
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setRestoreDialogOpen(false)}>
                      Cancel
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </motion.div>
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
                  <Label htmlFor="business-name">Business Name</Label>
                  <Input
                    id="business-name"
                    value={tempBusinessName}
                    onChange={(e) => setTempBusinessName(e.target.value)}
                    placeholder="Enter business name"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="financial-year">Financial Year</Label>
                  <Select value={tempFY} onValueChange={setTempFY} disabled={totalDataCount > 0}>
                    <SelectTrigger id="financial-year">
                      <SelectValue placeholder="Select Financial Year" />
                    </SelectTrigger>
                    <SelectContent>
                      {generateFYOptions().map((fy) => (
                        <SelectItem key={fy} value={fy}>
                          {fy}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {totalDataCount > 0 
                      ? '⚠️ Cannot change FY after data entries exist'
                      : 'Financial year runs from April to March'
                    }
                  </p>
                </div>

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
