import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  PurchaseInvoice,
  SalesInvoice,
  Payment,
  CustomerPayment,
  Supplier,
  Customer,
  Item,
  ExpenseEntry,
  ExpenseType,
  FixedScheme,
  ReceivedDiscount
} from '@/lib/types'
import {
  calculatePaymentAllocations,
  calculateExpectedDiscounts,
  calculateDiscountAllocations,
  calculateExpectedAnnualDiscounts,
  calculateAnnualDiscountAllocations,
  formatCurrency,
  formatMT
} from '@/lib/calculations'
import {
  calculateInventoryReport,
  calculateCDAtRisk
} from '@/lib/report-calculations'
import {
  TrendUp,
  TrendDown,
  Package,
  CurrencyDollar,
  Receipt,
  Warning,
  ChartLine,
  Target,
  Wallet,
  ArrowRight,
  Trash
} from '@phosphor-icons/react'
import { toast } from 'sonner'

interface MasterDashboardPageProps {
  suppliers: Supplier[]
  customers: Customer[]
  items: Item[]
  purchaseInvoices: PurchaseInvoice[]
  salesInvoices: SalesInvoice[]
  payments: Payment[]
  customerPayments: CustomerPayment[]
  expenseEntries: ExpenseEntry[]
  expenseTypes: ExpenseType[]
  fixedSchemes: FixedScheme[]
  receivedDiscounts: ReceivedDiscount[]
  currentFY: string
  onNavigateToReport: (reportName: string) => void
}

export default function MasterDashboardPage({
  suppliers,
  customers,
  items,
  purchaseInvoices,
  salesInvoices,
  payments,
  customerPayments,
  expenseEntries,
  expenseTypes,
  fixedSchemes,
  receivedDiscounts,
  currentFY,
  onNavigateToReport
}: MasterDashboardPageProps) {
  const paymentAllocations = useMemo(() => {
    return calculatePaymentAllocations(payments, purchaseInvoices)
  }, [payments, purchaseInvoices])

  const expectedDiscounts = useMemo(() => {
    return calculateExpectedDiscounts(
      purchaseInvoices,
      payments,
      paymentAllocations,
      suppliers,
      fixedSchemes
    )
  }, [purchaseInvoices, payments, paymentAllocations, suppliers, fixedSchemes])

  const { allocations: discountAllocations } = useMemo(() => {
    return calculateDiscountAllocations(receivedDiscounts, expectedDiscounts)
  }, [receivedDiscounts, expectedDiscounts])

  const expectedAnnual = useMemo(() => {
    return calculateExpectedAnnualDiscounts(purchaseInvoices, suppliers)
  }, [purchaseInvoices, suppliers])

  const { allocations: annualAllocations } = useMemo(() => {
    return calculateAnnualDiscountAllocations(receivedDiscounts, expectedAnnual)
  }, [receivedDiscounts, expectedAnnual])

  const inventoryData = useMemo(() => {
    return calculateInventoryReport(items, purchaseInvoices, salesInvoices)
  }, [items, purchaseInvoices, salesInvoices])

  const cdAtRiskData = useMemo(() => {
    return calculateCDAtRisk(purchaseInvoices, payments, paymentAllocations, suppliers)
  }, [purchaseInvoices, payments, paymentAllocations, suppliers])

  const dashboardMetrics = useMemo(() => {
    const totalPurchases = purchaseInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalSales = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalPaymentsMade = payments.reduce((sum, pay) => sum + pay.amount, 0)
    const totalPaymentsReceived = customerPayments.reduce((sum, pay) => sum + pay.amount, 0)

    const supplierOutstanding = purchaseInvoices.reduce((sum, inv) => {
      const allocated = paymentAllocations
        .filter(a => a.invoiceId === inv.id)
        .reduce((s, a) => s + a.allocatedAmount, 0)
      return sum + (inv.invoiceAmount - allocated)
    }, 0)

    const customerOutstanding = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0) - totalPaymentsReceived

    const totalExpenses = expenseEntries.reduce((sum, exp) => sum + exp.amount, 0)

    const totalDiscountExpected = expectedDiscounts.reduce((sum, ed) => sum + ed.expectedAmount, 0)
    const totalDiscountReceived = receivedDiscounts
      .filter(rd => rd.type === 'wallet')
      .reduce((sum, rd) => sum + rd.amount, 0)
    const totalDiscountPending = totalDiscountExpected - discountAllocations.reduce((sum, da) => sum + da.allocatedAmount, 0)

    const totalAnnualExpected = expectedAnnual.reduce((sum, ea) => sum + ea.expectedAmount, 0)
    const totalAnnualReceived = receivedDiscounts
      .filter(rd => rd.type === 'annual')
      .reduce((sum, rd) => sum + rd.amount, 0)
    const totalAnnualPending = totalAnnualExpected - annualAllocations.reduce((sum, aa) => sum + aa.allocatedAmount, 0)

    const totalInventoryValue = inventoryData.reduce((sum, inv) => sum + inv.currentStockValue, 0)
    const totalStockMT = inventoryData.reduce((sum, inv) => sum + inv.balanceMT, 0)

    const totalCDAtRisk = cdAtRiskData.reduce((sum, cd) => sum + cd.totalCDAtRisk, 0)
    const criticalInvoices = cdAtRiskData.filter(cd => cd.totalCDAtRisk > 10000).length

    const grossProfit = totalSales - totalPurchases
    const netProfit = grossProfit - expenseEntries
      .filter(exp => {
        const expType = expenseTypes.find(et => et.id === exp.expenseTypeId)
        return expType?.linkType === 'netprofit'
      })
      .reduce((sum, exp) => sum + exp.amount, 0)

    return {
      totalPurchases,
      totalSales,
      totalPaymentsMade,
      totalPaymentsReceived,
      supplierOutstanding,
      customerOutstanding,
      totalExpenses,
      totalDiscountExpected,
      totalDiscountReceived,
      totalDiscountPending,
      totalAnnualExpected,
      totalAnnualReceived,
      totalAnnualPending,
      totalInventoryValue,
      totalStockMT,
      totalCDAtRisk,
      criticalInvoices,
      grossProfit,
      netProfit
    }
  }, [
    purchaseInvoices,
    salesInvoices,
    payments,
    customerPayments,
    paymentAllocations,
    expenseEntries,
    expenseTypes,
    expectedDiscounts,
    receivedDiscounts,
    discountAllocations,
    expectedAnnual,
    annualAllocations,
    inventoryData,
    cdAtRiskData
  ])

  const dataCheck = useMemo(() => ({
    suppliers: suppliers.length,
    customers: customers.length,
    items: items.length,
    purchaseInvoices: purchaseInvoices.length,
    salesInvoices: salesInvoices.length,
    payments: payments.length,
    customerPayments: customerPayments.length,
    expenseEntries: expenseEntries.length,
    receivedDiscounts: receivedDiscounts.length,
    fixedSchemes: fixedSchemes.length
  }), [suppliers, customers, items, purchaseInvoices, salesInvoices, payments, customerPayments, expenseEntries, receivedDiscounts, fixedSchemes])

  const hasAnyData = Object.values(dataCheck).some(count => count > 0)

  return (
    <div className="space-y-6">
      {hasAnyData && (
        <Card className="border-accent bg-accent/5">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium">Data Source Status</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">All reports calculate LIVE from these source entries only</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-3 text-xs">
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Suppliers</span>
                <span className={`font-mono font-semibold ${dataCheck.suppliers > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.suppliers}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Customers</span>
                <span className={`font-mono font-semibold ${dataCheck.customers > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.customers}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Items</span>
                <span className={`font-mono font-semibold ${dataCheck.items > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.items}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Purchases</span>
                <span className={`font-mono font-semibold ${dataCheck.purchaseInvoices > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.purchaseInvoices}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Sales</span>
                <span className={`font-mono font-semibold ${dataCheck.salesInvoices > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.salesInvoices}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Payments</span>
                <span className={`font-mono font-semibold ${dataCheck.payments > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.payments}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Cust. Payments</span>
                <span className={`font-mono font-semibold ${dataCheck.customerPayments > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.customerPayments}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Expenses</span>
                <span className={`font-mono font-semibold ${dataCheck.expenseEntries > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.expenseEntries}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Received Disc.</span>
                <span className={`font-mono font-semibold ${dataCheck.receivedDiscounts > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.receivedDiscounts}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-muted-foreground">Fixed Schemes</span>
                <span className={`font-mono font-semibold ${dataCheck.fixedSchemes > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                  {dataCheck.fixedSchemes}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Business Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Key performance indicators and quick access to reports
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>
      
      {!hasAnyData && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="text-center space-y-2">
              <p className="text-lg font-medium text-muted-foreground">No Data Available</p>
              <p className="text-sm text-muted-foreground max-w-md">
                All source entries have been cleared. Add suppliers, items, invoices, and payments to see reports and analytics.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {hasAnyData && (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold mb-3">Financial Performance</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('sales-invoices')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Sales Revenue</CardTitle>
                <TrendUp className="h-5 w-5 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.totalSales)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {salesInvoices.length} invoices
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    View Details <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('invoices')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Purchase Cost</CardTitle>
                <TrendDown className="h-5 w-5 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-destructive">
                  {formatCurrency(dashboardMetrics.totalPurchases)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {purchaseInvoices.length} invoices
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    View Details <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Profit Analysis</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
                <ChartLine className="h-5 w-5 text-accent" />
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-mono font-semibold ${dashboardMetrics.grossProfit >= 0 ? 'text-accent' : 'text-destructive'}`}>
                  {formatCurrency(dashboardMetrics.grossProfit)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Sales - Purchase Cost
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                <ChartLine className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className={`text-3xl font-mono font-semibold ${dashboardMetrics.netProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                  {formatCurrency(dashboardMetrics.netProfit)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  After expenses
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Cash Flow & Outstanding</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('ledgers')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Supplier Outstanding</CardTitle>
                <CurrencyDollar className="h-5 w-5 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-warning">
                  {formatCurrency(dashboardMetrics.supplierOutstanding)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Pending to suppliers
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Total Purchases</span>
                    <span className="font-mono">{formatCurrency(dashboardMetrics.totalPurchases)}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-mono text-success">{formatCurrency(dashboardMetrics.totalPaymentsMade)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Supplier Ledger <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('ledgers')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Customer Outstanding</CardTitle>
                <CurrencyDollar className="h-5 w-5 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.customerOutstanding)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Receivable from customers
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Total Sales</span>
                    <span className="font-mono">{formatCurrency(dashboardMetrics.totalSales)}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Received</span>
                    <span className="font-mono text-success">{formatCurrency(dashboardMetrics.totalPaymentsReceived)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Customer Ledger <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Inventory & Stock</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('inventory')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Current Stock</CardTitle>
                <Package className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-primary">
                  {formatMT(dashboardMetrics.totalStockMT)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Available inventory
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Stock Value</span>
                    <span className="font-mono">{formatCurrency(dashboardMetrics.totalInventoryValue)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Inventory Report <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('item-reports')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Item Reports</CardTitle>
                <Receipt className="h-5 w-5 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold">
                  {items.length}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Active items
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Purchase Invoices</span>
                    <span className="font-mono">{purchaseInvoices.length}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Sales Invoices</span>
                    <span className="font-mono">{salesInvoices.length}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Item Analysis <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Discounts & Risk</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('wallet')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Discount Wallet</CardTitle>
                <Wallet className="h-5 w-5 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-accent">
                  {formatCurrency(dashboardMetrics.totalDiscountPending)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Pending to receive
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Expected</span>
                    <span className="font-mono">{formatCurrency(dashboardMetrics.totalDiscountExpected)}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Received</span>
                    <span className="font-mono text-success">{formatCurrency(dashboardMetrics.totalDiscountReceived)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Wallet Details <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('annual')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Annual Discount</CardTitle>
                <Target className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-primary">
                  {formatCurrency(dashboardMetrics.totalAnnualPending)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Pending annual discount
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Expected</span>
                    <span className="font-mono">{formatCurrency(dashboardMetrics.totalAnnualExpected)}</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-muted-foreground">Received</span>
                    <span className="font-mono text-success">{formatCurrency(dashboardMetrics.totalAnnualReceived)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Annual Report <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-destructive/50"
              onClick={() => onNavigateToReport('cd-risk')}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">CD at Risk</CardTitle>
                <Warning className="h-5 w-5 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-mono font-semibold text-destructive">
                  {formatCurrency(dashboardMetrics.totalCDAtRisk)}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Potential loss
                </p>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Critical Invoices</span>
                    <span className="font-mono text-destructive">{dashboardMetrics.criticalInvoices}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="ghost" size="sm" className="text-xs h-7 px-2">
                    Risk Analysis <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Additional Reports</h3>
          <div className="grid gap-4 md:grid-cols-1">
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-accent"
              onClick={() => onNavigateToReport('item-reports')}
            >
              <CardHeader>
                <CardTitle className="text-base">Item-wise Analysis</CardTitle>
                <CardDescription>
                  Detailed purchase and sales by item
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    Item profitability & trends
                  </div>
                  <Button variant="outline" size="sm">
                    View Report <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
