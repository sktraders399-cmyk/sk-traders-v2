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
  calculateCDAtRisk,
  calculateInvoiceWiseCost
} from '@/lib/report-calculations'
import {
  TrendUp,
  TrendDown,
  Package,
  CurrencyDollar,
  Receipt,
  Users,
  Warning,
  ChartLine,
  Target,
  Wallet
} from '@phosphor-icons/react'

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
  currentFY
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

  const invoiceCosts = useMemo(() => {
    return calculateInvoiceWiseCost(
      purchaseInvoices,
      expenseEntries,
      expenseTypes,
      suppliers,
      items,
      payments,
      fixedSchemes,
      receivedDiscounts
    )
  }, [purchaseInvoices, expenseEntries, expenseTypes, suppliers, items, payments, fixedSchemes, receivedDiscounts])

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

    const totalNetCost = invoiceCosts.reduce((sum, ic) => sum + ic.netCost, 0)
    const totalDiscountsReceived = invoiceCosts.reduce((sum, ic) => sum + ic.totalDiscounts, 0)

    const grossProfit = totalSales - totalNetCost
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
      netProfit,
      totalDiscountsReceived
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
    cdAtRiskData,
    invoiceCosts
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Master Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Complete business overview and key metrics
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold mb-3">Business Overview</h3>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Suppliers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">{suppliers.length}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Customers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">{customers.length}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Items</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">{items.length}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Fixed Schemes</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">{fixedSchemes.length}</div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Purchase & Sales</h3>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Purchases</CardTitle>
                <Receipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">
                  {formatCurrency(dashboardMetrics.totalPurchases)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {purchaseInvoices.length} invoices
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
                <TrendUp className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.totalSales)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {salesInvoices.length} invoices
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
                <ChartLine className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-mono font-semibold ${dashboardMetrics.grossProfit >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(dashboardMetrics.grossProfit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Sales - Net Cost
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
                <ChartLine className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-mono font-semibold ${dashboardMetrics.netProfit >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(dashboardMetrics.netProfit)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  After all expenses
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Cash Flow</h3>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Payments Made</CardTitle>
                <CurrencyDollar className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-destructive">
                  {formatCurrency(dashboardMetrics.totalPaymentsMade)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {payments.length} transactions
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Payments Received</CardTitle>
                <CurrencyDollar className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.totalPaymentsReceived)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {customerPayments.length} transactions
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Supplier Outstanding</CardTitle>
                <TrendDown className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-warning">
                  {formatCurrency(dashboardMetrics.supplierOutstanding)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Pending to suppliers
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Customer Outstanding</CardTitle>
                <TrendUp className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.customerOutstanding)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Receivable from customers
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Discounts</h3>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Expected CD</CardTitle>
                <Wallet className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">
                  {formatCurrency(dashboardMetrics.totalDiscountExpected)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Wallet discounts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Received CD</CardTitle>
                <Wallet className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-success">
                  {formatCurrency(dashboardMetrics.totalDiscountsReceived)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Allocated discounts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending CD</CardTitle>
                <Wallet className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-warning">
                  {formatCurrency(dashboardMetrics.totalDiscountPending)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Yet to receive
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Annual Discount</CardTitle>
                <Target className="h-4 w-4 text-accent" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-accent">
                  {formatCurrency(dashboardMetrics.totalAnnualExpected)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Expected based on volume
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Inventory & Risk</h3>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Stock Value</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">
                  {formatCurrency(dashboardMetrics.totalInventoryValue)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Current inventory
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Stock Quantity</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">
                  {formatMT(dashboardMetrics.totalStockMT)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Available stock
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">CD at Risk</CardTitle>
                <Warning className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-warning">
                  {formatCurrency(dashboardMetrics.totalCDAtRisk)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Potential loss
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Critical Invoices</CardTitle>
                <Warning className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-destructive">
                  {dashboardMetrics.criticalInvoices}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  High risk items
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3">Expenses</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
                <TrendDown className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold text-destructive">
                  {formatCurrency(dashboardMetrics.totalExpenses)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {expenseEntries.length} entries
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Expense Types</CardTitle>
                <Receipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">{expenseTypes.length}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Configured categories
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Linked to Invoices</CardTitle>
                <Receipt className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-mono font-semibold">
                  {expenseEntries.filter(exp => exp.linkedInvoiceId).length}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Invoice-specific costs
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
