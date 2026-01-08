import { useState, useEffect } from 'react'
import { useKV } from '@github/spark/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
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
import CostTrendReportPage from '@/components/cost-trend-report-page'
import LossGainDayReportPage from '@/components/loss-gain-day-report-page'
import CDAtRiskReportPage from '@/components/cd-at-risk-report-page'
import MasterDashboardPage from '@/components/master-dashboard-page'
import InvoiceWiseCostReportPage from '@/components/invoice-wise-cost-report-page'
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

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                Steel Trading ERP
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Source-Driven Financial Management System
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
                {currentFY}
              </Badge>
              <Badge className="bg-accent text-accent-foreground animate-pulse-subtle text-xs px-2.5 py-1">
                LIVE
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="flex flex-col gap-3">
            <TabsList className="grid grid-cols-2 w-full max-w-2xl mx-auto">
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              <TabsTrigger value="reports">Reports</TabsTrigger>
            </TabsList>

            <TabsList className="grid grid-cols-3 w-full max-w-2xl mx-auto">
              <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
              <TabsTrigger value="customers">Customers</TabsTrigger>
              <TabsTrigger value="items">Items</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-5 w-full max-w-5xl mx-auto">
              <TabsTrigger value="invoices">Purchase Invoice</TabsTrigger>
              <TabsTrigger value="payments">Supplier Payment</TabsTrigger>
              <TabsTrigger value="sales-invoices">Sales Invoice</TabsTrigger>
              <TabsTrigger value="customer-payments">Customer Payment</TabsTrigger>
              <TabsTrigger value="fixed-schemes">Fixed Schemes</TabsTrigger>
            </TabsList>

            <TabsList className="grid grid-cols-2 w-full max-w-2xl mx-auto">
              <TabsTrigger value="invoice-details">Invoice Details</TabsTrigger>
              <TabsTrigger value="payment-details">Payment Details</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-4 w-full max-w-4xl mx-auto">
              <TabsTrigger value="wallet">Discount Wallet</TabsTrigger>
              <TabsTrigger value="annual">Annual Discount</TabsTrigger>
              <TabsTrigger value="ledgers">Ledgers</TabsTrigger>
              <TabsTrigger value="item-reports">Item Reports</TabsTrigger>
            </TabsList>
            
            <TabsList className="grid grid-cols-2 w-full max-w-2xl mx-auto">
              <TabsTrigger value="expense-types">Expense Types</TabsTrigger>
              <TabsTrigger value="expense-entries">Expense Entries</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="dashboard" className="space-y-6">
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
                if (reportName === 'inventory' || reportName === 'cost-trend' || reportName === 'loss-gain' || reportName === 'cd-risk' || reportName === 'item-cost') {
                  setActiveReportTab(reportName)
                  setActiveTab('reports')
                } else {
                  setActiveTab(reportName)
                }
              }}
            />
          </TabsContent>

          <TabsContent value="reports" className="space-y-6">
            <Tabs value={activeReportTab} onValueChange={setActiveReportTab} className="space-y-6">
              <TabsList className="grid grid-cols-5 w-full max-w-5xl mx-auto">
                <TabsTrigger value="inventory">Inventory</TabsTrigger>
                <TabsTrigger value="cost-trend">Cost Trend</TabsTrigger>
                <TabsTrigger value="loss-gain">Loss/Gain Days</TabsTrigger>
                <TabsTrigger value="cd-risk">CD at Risk</TabsTrigger>
                <TabsTrigger value="item-cost">Item Cost</TabsTrigger>
              </TabsList>

              <TabsContent value="inventory">
                <InventoryReportPage
                  items={safeItems}
                  purchaseInvoices={safeInvoices}
                  salesInvoices={safeSalesInvoices}
                  currentFY={currentFY}
                />
              </TabsContent>

              <TabsContent value="cost-trend">
                <CostTrendReportPage
                  purchaseInvoices={safeInvoices}
                  salesInvoices={safeSalesInvoices}
                  payments={safePayments}
                  suppliers={safeSuppliers}
                  expenseEntries={safeExpenseEntries}
                  fixedSchemes={safeFixedSchemes}
                  receivedDiscounts={safeReceivedDiscounts}
                  currentFY={currentFY}
                />
              </TabsContent>

              <TabsContent value="loss-gain">
                <LossGainDayReportPage
                  purchaseInvoices={safeInvoices}
                  payments={safePayments}
                  suppliers={safeSuppliers}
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

              <TabsContent value="item-cost">
                <InvoiceWiseCostReportPage
                  purchaseInvoices={safeInvoices}
                  payments={safePayments}
                  expenseEntries={safeExpenseEntries}
                  expenseTypes={safeExpenseTypes}
                  suppliers={safeSuppliers}
                  items={safeItems}
                  fixedSchemes={safeFixedSchemes}
                  receivedDiscounts={safeReceivedDiscounts}
                  currentFY={currentFY}
                />
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="suppliers" className="space-y-6">
            <SuppliersPage 
              suppliers={safeSuppliers}
              setSuppliers={setSuppliers}
            />
          </TabsContent>

          <TabsContent value="customers" className="space-y-6">
            <CustomersPage 
              customers={safeCustomers}
              setCustomers={setCustomers}
            />
          </TabsContent>

          <TabsContent value="items" className="space-y-6">
            <ItemsPage 
              items={safeItems}
              setItems={setItems}
            />
          </TabsContent>

          <TabsContent value="invoices" className="space-y-6">
            <InvoicesPage
              invoices={safeInvoices}
              setInvoices={setInvoices}
              suppliers={safeSuppliers}
              items={safeItems}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="payments" className="space-y-6">
            <PaymentsPage
              payments={safePayments}
              setPayments={setPayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="sales-invoices" className="space-y-6">
            <SalesInvoicesPage
              salesInvoices={safeSalesInvoices}
              setSalesInvoices={setSalesInvoices}
              customers={safeCustomers}
              items={safeItems}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="customer-payments" className="space-y-6">
            <CustomerPaymentsPage
              customerPayments={safeCustomerPayments}
              setCustomerPayments={setCustomerPayments}
              customers={safeCustomers}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="fixed-schemes" className="space-y-6">
            <FixedSchemesPage
              fixedSchemes={safeFixedSchemes}
              setFixedSchemes={setFixedSchemes}
              suppliers={safeSuppliers}
            />
          </TabsContent>

          <TabsContent value="wallet" className="space-y-6">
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

          <TabsContent value="annual" className="space-y-6">
            <AnnualDiscountPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="ledgers" className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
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

          <TabsContent value="item-reports" className="space-y-6">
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

          <TabsContent value="expense-types" className="space-y-6">
            <ExpenseTypesPage
              expenseTypes={safeExpenseTypes}
              setExpenseTypes={setExpenseTypes}
              expenseEntries={safeExpenseEntries}
            />
          </TabsContent>

          <TabsContent value="expense-entries" className="space-y-6">
            <ExpenseEntriesPage
              expenseEntries={safeExpenseEntries}
              setExpenseEntries={setExpenseEntries}
              expenseTypes={safeExpenseTypes}
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="invoice-details" className="space-y-6">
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

          <TabsContent value="payment-details" className="space-y-6">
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
