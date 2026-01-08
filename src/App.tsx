import { useState, useEffect } from 'react'
import { useKV } from '@github/spark/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { Trash, Database } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { getCurrentFY } from '@/lib/calculations'
import {
  Supplier,
  PurchaseInvoice,
  Payment,
  PaymentAllocation,
  ReceivedDiscount,
  Customer,
  Item,
  SalesInvoice,
  CustomerPayment,
  ExpenseType,
  ExpenseEntry,
  FixedScheme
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
import ItemReportsPage from '@/components/item-reports-page'
import ExpenseTypesPage from '@/components/expense-types-page'
import ExpenseEntriesPage from '@/components/expense-entries-page'
import FixedSchemesPage from '@/components/fixed-schemes-page'
import InventoryReportPage from '@/components/inventory-report-page'
import CDAtRiskReportPage from '@/components/cd-at-risk-report-page'
import MasterDashboardPage from '@/components/master-dashboard-page'
import PurchaseInvoiceDetailsPage from '@/components/purchase-invoice-details-page'
import PaymentDetailsPage from '@/components/payment-details-page'

function App() {
  const [currentFY] = useState(getCurrentFY())
  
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
  
  const [activeTab, setActiveTab] = useState('dashboard')
  const [activeReportTab, setActiveReportTab] = useState('inventory')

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
      
      toast.success('All data cleared successfully')
    } catch (error) {
      toast.error('Failed to clear data')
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
    fixedSchemes: safeFixedSchemes.length
  }
  
  const totalDataCount = Object.values(dataCounts).reduce((sum, count) => sum + count, 0)

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="container mx-auto px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                Steel Trading ERP
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Source-Driven Financial Management
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs px-2.5 py-1 font-mono font-normal">
                FY {currentFY}
              </Badge>
              
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="gap-2"
                    disabled={totalDataCount === 0}
                  >
                    <Database className="h-4 w-4" />
                    <span className="text-xs">Clear All Data</span>
                    {totalDataCount > 0 && (
                      <Badge variant="secondary" className="text-xs px-1.5 py-0 h-5">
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
                        This will permanently delete ALL data from the system:
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-xs bg-muted p-3 rounded-md">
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
                      Yes, Clear All Data
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-8 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <div className="flex flex-col gap-2">
            <TabsList className="grid grid-cols-2 w-full max-w-xl h-9">
              <TabsTrigger value="dashboard" className="text-sm">Dashboard</TabsTrigger>
              <TabsTrigger value="reports" className="text-sm">Reports</TabsTrigger>
            </TabsList>

            <TabsList className="grid grid-cols-3 w-full max-w-xl h-9">
              <TabsTrigger value="suppliers" className="text-sm">Suppliers</TabsTrigger>
              <TabsTrigger value="customers" className="text-sm">Customers</TabsTrigger>
              <TabsTrigger value="items" className="text-sm">Items</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-5 w-full max-w-4xl h-9">
              <TabsTrigger value="invoices" className="text-sm">Purchase Invoice</TabsTrigger>
              <TabsTrigger value="payments" className="text-sm">Supplier Payment</TabsTrigger>
              <TabsTrigger value="sales-invoices" className="text-sm">Sales Invoice</TabsTrigger>
              <TabsTrigger value="customer-payments" className="text-sm">Customer Payment</TabsTrigger>
              <TabsTrigger value="fixed-schemes" className="text-sm">Fixed Schemes</TabsTrigger>
            </TabsList>

            <TabsList className="grid grid-cols-2 w-full max-w-xl h-9">
              <TabsTrigger value="invoice-details" className="text-sm">Invoice Details</TabsTrigger>
              <TabsTrigger value="payment-details" className="text-sm">Payment Details</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-4 w-full max-w-3xl h-9">
              <TabsTrigger value="wallet" className="text-sm">Discount Wallet</TabsTrigger>
              <TabsTrigger value="annual" className="text-sm">Annual Discount</TabsTrigger>
              <TabsTrigger value="ledgers" className="text-sm">Ledgers</TabsTrigger>
              <TabsTrigger value="item-reports" className="text-sm">Item Reports</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-2 w-full max-w-xl h-9">
              <TabsTrigger value="expense-types" className="text-sm">Expense Types</TabsTrigger>
              <TabsTrigger value="expense-entries" className="text-sm">Expense Entries</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="dashboard" className="space-y-5">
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
              currentFY={currentFY}
              onNavigateToReport={(reportName) => {
                if (reportName === 'inventory' || reportName === 'cd-risk') {
                  setActiveReportTab(reportName)
                  setActiveTab('reports')
                } else {
                  setActiveTab(reportName)
                }
              }}
            />
          </TabsContent>

          <TabsContent value="reports" className="space-y-5">
            <Tabs value={activeReportTab} onValueChange={setActiveReportTab} className="space-y-5">
              <TabsList className="grid grid-cols-2 w-full max-w-xl h-9">
                <TabsTrigger value="inventory" className="text-sm">Inventory</TabsTrigger>
                <TabsTrigger value="cd-risk" className="text-sm">CD at Risk</TabsTrigger>
              </TabsList>

              <TabsContent value="inventory">
                <InventoryReportPage
                  items={safeItems}
                  purchaseInvoices={safeInvoices}
                  salesInvoices={safeSalesInvoices}
                  currentFY={currentFY}
                />
              </TabsContent>

              <TabsContent value="cd-risk">
                <CDAtRiskReportPage
                  purchaseInvoices={safeInvoices}
                  payments={safePayments}
                  suppliers={safeSuppliers}
                  currentFY={currentFY}
                />
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="suppliers" className="space-y-5">
            <SuppliersPage 
              suppliers={safeSuppliers}
              setSuppliers={setSuppliers}
            />
          </TabsContent>

          <TabsContent value="customers" className="space-y-5">
            <CustomersPage 
              customers={safeCustomers}
              setCustomers={setCustomers}
            />
          </TabsContent>

          <TabsContent value="items" className="space-y-5">
            <ItemsPage 
              items={safeItems}
              setItems={setItems}
            />
          </TabsContent>

          <TabsContent value="invoices" className="space-y-5">
            <InvoicesPage
              invoices={safeInvoices}
              setInvoices={setInvoices}
              suppliers={safeSuppliers}
              items={safeItems}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="payments" className="space-y-5">
            <PaymentsPage
              payments={safePayments}
              setPayments={setPayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="sales-invoices" className="space-y-5">
            <SalesInvoicesPage
              salesInvoices={safeSalesInvoices}
              setSalesInvoices={setSalesInvoices}
              customers={safeCustomers}
              items={safeItems}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="customer-payments" className="space-y-5">
            <CustomerPaymentsPage
              customerPayments={safeCustomerPayments}
              setCustomerPayments={setCustomerPayments}
              customers={safeCustomers}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="fixed-schemes" className="space-y-5">
            <FixedSchemesPage
              fixedSchemes={safeFixedSchemes}
              setFixedSchemes={setFixedSchemes}
              suppliers={safeSuppliers}
            />
          </TabsContent>

          <TabsContent value="wallet" className="space-y-5">
            <DiscountWalletPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              payments={safePayments}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              fixedSchemes={safeFixedSchemes}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="annual" className="space-y-5">
            <AnnualDiscountPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="ledgers" className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <SupplierLedgerPage
                suppliers={safeSuppliers}
                invoices={safeInvoices}
                payments={safePayments}
                currentFY={currentFY}
              />
              <CustomerLedgerPage
                customers={safeCustomers}
                salesInvoices={safeSalesInvoices}
                customerPayments={safeCustomerPayments}
                currentFY={currentFY}
              />
            </div>
          </TabsContent>

          <TabsContent value="item-reports" className="space-y-5">
            <ItemReportsPage
              items={safeItems}
              purchaseInvoices={safeInvoices}
              salesInvoices={safeSalesInvoices}
              suppliers={safeSuppliers}
              customers={safeCustomers}
              expenseEntries={safeExpenseEntries}
              expenseTypes={safeExpenseTypes}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="expense-types" className="space-y-5">
            <ExpenseTypesPage
              expenseTypes={safeExpenseTypes}
              setExpenseTypes={setExpenseTypes}
              expenseEntries={safeExpenseEntries}
            />
          </TabsContent>

          <TabsContent value="expense-entries" className="space-y-5">
            <ExpenseEntriesPage
              expenseEntries={safeExpenseEntries}
              setExpenseEntries={setExpenseEntries}
              expenseTypes={safeExpenseTypes}
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="invoice-details" className="space-y-5">
            <PurchaseInvoiceDetailsPage
              invoices={safeInvoices}
              payments={safePayments}
              suppliers={safeSuppliers}
              items={safeItems}
              fixedSchemes={safeFixedSchemes}
              receivedDiscounts={safeReceivedDiscounts}
              expenseEntries={safeExpenseEntries}
              expenseTypes={safeExpenseTypes}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="payment-details" className="space-y-5">
            <PaymentDetailsPage
              payments={safePayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              fixedSchemes={safeFixedSchemes}
              receivedDiscounts={safeReceivedDiscounts}
              currentFY={currentFY}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

export default App
