import { useMemo, useEffect, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { AnimatedValue, AnimatedCard } from '@/components/animated-value'
import { motion, AnimatePresence } from 'framer-motion'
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
  calculateExpectedAnnualDiscounts,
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
  ArrowRight,
  Wallet,
  Percent
} from '@phosphor-icons/react'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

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

  const expectedAnnual = useMemo(() => {
    return calculateExpectedAnnualDiscounts(purchaseInvoices, suppliers)
  }, [purchaseInvoices, suppliers])

  const inventoryData = useMemo(() => {
    return calculateInventoryReport(items, purchaseInvoices, salesInvoices)
  }, [items, purchaseInvoices, salesInvoices])

  const cdAtRiskData = useMemo(() => {
    return calculateCDAtRisk(purchaseInvoices, payments, paymentAllocations, suppliers)
  }, [purchaseInvoices, payments, paymentAllocations, suppliers])

  const totalPayables = useMemo(() => {
    const totalInvoiceAmount = purchaseInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalPaid = paymentAllocations.reduce((sum, alloc) => sum + alloc.allocatedAmount, 0)
    return totalInvoiceAmount - totalPaid
  }, [purchaseInvoices, paymentAllocations])

  const totalReceivables = useMemo(() => {
    const totalSalesAmount = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalReceived = customerPayments.reduce((sum, payment) => sum + payment.amount, 0)
    return totalSalesAmount - totalReceived
  }, [salesInvoices, customerPayments])

  const totalStockMT = useMemo(() => {
    return inventoryData.reduce((sum, item) => sum + item.balanceMT, 0)
  }, [inventoryData])

  const totalStockValue = useMemo(() => {
    return inventoryData.reduce((sum, item) => sum + item.currentStockValue, 0)
  }, [inventoryData])

  const netProfit = useMemo(() => {
    const totalSalesRevenue = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalPurchaseCost = purchaseInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    const totalExpenses = expenseEntries
      .filter(entry => {
        const expType = expenseTypes.find(t => t.id === entry.expenseTypeId)
        return expType?.linkType === 'netprofit'
      })
      .reduce((sum, entry) => sum + entry.amount, 0)
    
    return totalSalesRevenue - totalPurchaseCost - totalExpenses
  }, [salesInvoices, purchaseInvoices, expenseEntries, expenseTypes])

  const cdAtRisk48Hours = useMemo(() => {
    const now = new Date()
    
    return cdAtRiskData.filter(item => {
      const supplier = suppliers.find(s => s.id === purchaseInvoices.find(inv => inv.id === item.invoiceId)?.supplierId)
      if (!supplier) return false
      
      const invoiceDate = new Date(item.invoiceDate)
      const maxDays = Math.max(
        ...(supplier.paymentCDRules || []).map(rule => rule.maxDays),
        ...(supplier.invoiceCloseCDRules || []).map(rule => rule.maxDays)
      )
      
      const lastDateForCD = new Date(invoiceDate.getTime() + maxDays * 24 * 60 * 60 * 1000)
      const hoursUntilLastDate = (lastDateForCD.getTime() - now.getTime()) / (1000 * 60 * 60)
      
      return hoursUntilLastDate > 0 && hoursUntilLastDate <= 48
    }).slice(0, 10)
  }, [cdAtRiskData, suppliers, purchaseInvoices])

  const salesVsPurchaseData = useMemo(() => {
    const monthlyData: { [key: string]: { sales: number; purchase: number } } = {}
    
    salesInvoices.forEach(inv => {
      const month = inv.invoiceDate.substring(0, 7)
      if (!monthlyData[month]) monthlyData[month] = { sales: 0, purchase: 0 }
      monthlyData[month].sales += inv.invoiceAmount
    })
    
    purchaseInvoices.forEach(inv => {
      const month = inv.invoiceDate.substring(0, 7)
      if (!monthlyData[month]) monthlyData[month] = { sales: 0, purchase: 0 }
      monthlyData[month].purchase += inv.invoiceAmount
    })
    
    return Object.entries(monthlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, data]) => ({
        month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        Sales: Math.round(data.sales / 100000),
        Purchase: Math.round(data.purchase / 100000)
      }))
  }, [salesInvoices, purchaseInvoices])

  const expenseDistribution = useMemo(() => {
    const expenseByType: { [key: string]: number } = {}
    
    expenseEntries.forEach(entry => {
      const expType = expenseTypes.find(t => t.id === entry.expenseTypeId)
      if (expType) {
        expenseByType[expType.name] = (expenseByType[expType.name] || 0) + entry.amount
      }
    })
    
    return Object.entries(expenseByType)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
  }, [expenseEntries, expenseTypes])

  const COLORS = [
    'oklch(0.45 0.12 240)',
    'oklch(0.55 0.15 200)',
    'oklch(0.60 0.10 180)',
    'oklch(0.50 0.08 220)',
    'oklch(0.65 0.12 260)'
  ]

  const totalDiscountsPending = useMemo(() => {
    const totalExpected = expectedDiscounts.reduce((sum, disc) => sum + disc.expectedAmount, 0)
    const allocatedReceived = receivedDiscounts
      .filter(rd => rd.type === 'wallet' && rd.status === 'Allocated')
      .reduce((sum, rd) => sum + rd.amount, 0)
    return totalExpected - allocatedReceived
  }, [expectedDiscounts, receivedDiscounts])

  const totalDiscountsReceived = useMemo(() => {
    return receivedDiscounts
      .filter(rd => rd.type === 'wallet')
      .reduce((sum, rd) => sum + rd.amount, 0)
  }, [receivedDiscounts])

  const totalAnnualDiscountPending = useMemo(() => {
    const totalExpected = expectedAnnual.reduce((sum, disc) => sum + disc.expectedAmount, 0)
    const allocatedReceived = receivedDiscounts
      .filter(rd => rd.type === 'annual' && rd.status === 'Allocated')
      .reduce((sum, rd) => sum + rd.amount, 0)
    return totalExpected - allocatedReceived
  }, [expectedAnnual, receivedDiscounts])

  const profitMargin = useMemo(() => {
    const totalSalesRevenue = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    if (totalSalesRevenue === 0) return 0
    return (netProfit / totalSalesRevenue) * 100
  }, [netProfit, salesInvoices])

  const totalPurchaseVolume = useMemo(() => {
    return purchaseInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  }, [purchaseInvoices])

  const totalSalesVolume = useMemo(() => {
    return salesInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  }, [salesInvoices])

  const avgPurchaseRate = useMemo(() => {
    if (totalPurchaseVolume === 0) return 0
    const totalAmount = purchaseInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    return totalAmount / totalPurchaseVolume
  }, [purchaseInvoices, totalPurchaseVolume])

  const avgSalesRate = useMemo(() => {
    if (totalSalesVolume === 0) return 0
    const totalAmount = salesInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)
    return totalAmount / totalSalesVolume
  }, [salesInvoices, totalSalesVolume])

  const recentTransactions = useMemo(() => {
    const allTransactions: Array<{
      date: string
      type: string
      description: string
      amount: number
      status: string
    }> = []

    purchaseInvoices.slice(-10).forEach(inv => {
      const supplier = suppliers.find(s => s.id === inv.supplierId)
      allTransactions.push({
        date: inv.invoiceDate,
        type: 'Purchase Invoice',
        description: `${supplier?.name || 'Unknown'} - ${inv.invoiceNo}`,
        amount: inv.invoiceAmount,
        status: 'Credit'
      })
    })

    salesInvoices.slice(-10).forEach(inv => {
      const customer = customers.find(c => c.id === inv.customerId)
      allTransactions.push({
        date: inv.invoiceDate,
        type: 'Sales Invoice',
        description: `${customer?.name || 'Unknown'} - ${inv.invoiceNo}`,
        amount: inv.invoiceAmount,
        status: 'Debit'
      })
    })

    payments.slice(-10).forEach(payment => {
      const supplier = suppliers.find(s => s.id === payment.supplierId)
      allTransactions.push({
        date: payment.paymentDate,
        type: 'Supplier Payment',
        description: `${supplier?.name || 'Unknown'}`,
        amount: payment.amount,
        status: 'Debit'
      })
    })

    customerPayments.slice(-10).forEach(payment => {
      const customer = customers.find(c => c.id === payment.customerId)
      allTransactions.push({
        date: payment.paymentDate,
        type: 'Customer Payment',
        description: `${customer?.name || 'Unknown'}`,
        amount: payment.amount,
        status: 'Credit'
      })
    })

    return allTransactions
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10)
  }, [purchaseInvoices, salesInvoices, payments, customerPayments, suppliers, customers])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedCard className="border-l-4 border-l-[oklch(0.65_0.20_160)] bg-gradient-to-br from-[oklch(0.65_0.20_160)]/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Payables</CardTitle>
              <CurrencyDollar className="h-5 w-5 text-[oklch(0.65_0.20_160)]" weight="duotone" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalPayables} 
              formatFn={formatCurrency}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={`${purchaseInvoices.length}-${payments.length}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {purchaseInvoices.length} invoices • {payments.length} payments
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className="border-l-4 border-l-[oklch(0.58_0.16_145)] bg-gradient-to-br from-[oklch(0.58_0.16_145)]/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Receivables</CardTitle>
              <Receipt className="h-5 w-5 text-[oklch(0.58_0.16_145)]" weight="duotone" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalReceivables} 
              formatFn={formatCurrency}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={`${salesInvoices.length}-${customerPayments.length}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {salesInvoices.length} invoices • {customerPayments.length} payments
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className="border-l-4 border-l-[oklch(0.75_0.15_280)] bg-gradient-to-br from-[oklch(0.75_0.15_280)]/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Stock on Hand</CardTitle>
              <Package className="h-5 w-5 text-[oklch(0.75_0.15_280)]" weight="duotone" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalStockMT} 
              formatFn={formatMT}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={totalStockValue}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Value: {formatCurrency(totalStockValue)}
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className={cn(
          "border-l-4 rounded-lg border border-border bg-card text-card-foreground shadow-sm",
          netProfit >= 0 ? "border-l-[oklch(0.58_0.16_145)] bg-gradient-to-br from-[oklch(0.58_0.16_145)]/5 to-transparent" : "border-l-destructive bg-gradient-to-br from-destructive/5 to-transparent"
        )}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Net Profit</CardTitle>
              {netProfit >= 0 ? (
                <TrendUp className="h-5 w-5 text-[oklch(0.58_0.16_145)]" weight="duotone" />
              ) : (
                <TrendDown className="h-5 w-5 text-destructive" weight="duotone" />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={netProfit} 
              formatFn={formatCurrency}
              className={cn(
                "text-2xl font-bold",
                netProfit >= 0 ? "text-[oklch(0.58_0.16_145)]" : "text-destructive"
              )}
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={profitMargin}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Margin: {profitMargin.toFixed(2)}%
            </motion.p>
          </CardContent>
        </AnimatedCard>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedCard className="border-l-4 border-l-[oklch(0.70_0.12_320)] bg-gradient-to-br from-[oklch(0.70_0.12_320)]/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Discounts Pending</CardTitle>
              <Wallet className="h-5 w-5 text-[oklch(0.70_0.12_320)]" weight="duotone" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalDiscountsPending} 
              formatFn={formatCurrency}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={totalDiscountsReceived}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Received: {formatCurrency(totalDiscountsReceived)}
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className="border-l-4 border-l-[oklch(0.60_0.15_40)] bg-gradient-to-br from-[oklch(0.60_0.15_40)]/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Annual Discount</CardTitle>
              <Percent className="h-5 w-5 text-[oklch(0.60_0.15_40)]" weight="duotone" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalAnnualDiscountPending} 
              formatFn={formatCurrency}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Pending from target achievement
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className="bg-gradient-to-br from-primary/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Purchase Volume</CardTitle>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalPurchaseVolume} 
              formatFn={formatMT}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={avgPurchaseRate}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Avg Rate: {formatCurrency(avgPurchaseRate)}/MT
            </motion.p>
          </CardContent>
        </AnimatedCard>

        <AnimatedCard className="bg-gradient-to-br from-accent/5 to-transparent rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sales Volume</CardTitle>
          </CardHeader>
          <CardContent>
            <AnimatedValue 
              value={totalSalesVolume} 
              formatFn={formatMT}
              className="text-2xl font-bold text-foreground"
            />
            <motion.p 
              className="text-xs text-muted-foreground mt-1"
              key={avgSalesRate}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              Avg Rate: {formatCurrency(avgSalesRate)}/MT
            </motion.p>
          </CardContent>
        </AnimatedCard>
      </div>

      <AnimatePresence mode="wait">
        {cdAtRisk48Hours.length > 0 && (
          <motion.div
            key="cd-risk-card"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
          >
            <Card className="border-warning bg-warning/5">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Warning className="h-5 w-5 text-warning" weight="duotone" />
                    <CardTitle className="text-base">CD at Risk - Action Required</CardTitle>
                  </div>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  >
                    <Badge variant="outline" className="bg-warning/10 text-warning border-warning">
                      {cdAtRisk48Hours.length} Invoice{cdAtRisk48Hours.length > 1 ? 's' : ''}
                    </Badge>
                  </motion.div>
                </div>
                <CardDescription>
                  Pay within 48 hours to save cash discounts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {cdAtRisk48Hours.slice(0, 5).map((item, index) => {
                      const invoice = purchaseInvoices.find(inv => inv.id === item.invoiceId)
                      const supplier = suppliers.find(s => s.id === invoice?.supplierId)
                      const invoiceDate = new Date(item.invoiceDate)
                      const maxDays = Math.max(
                        ...(supplier?.paymentCDRules || []).map(rule => rule.maxDays),
                        ...(supplier?.invoiceCloseCDRules || []).map(rule => rule.maxDays)
                      )
                      const lastDateForCD = new Date(invoiceDate.getTime() + maxDays * 24 * 60 * 60 * 1000)
                      const daysRemaining = Math.ceil((lastDateForCD.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                      
                      return (
                        <motion.div 
                          key={item.invoiceId} 
                          className="flex items-center justify-between p-3 bg-card rounded-lg border border-border"
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          transition={{ 
                            delay: index * 0.05,
                            duration: 0.3,
                            ease: "easeOut"
                          }}
                          layout
                        >
                          <div className="flex-1">
                            <div className="font-medium text-sm">{item.supplierName}</div>
                            <div className="text-xs text-muted-foreground">Invoice: {item.invoiceNo} • {item.invoiceDate}</div>
                          </div>
                          <div className="text-right mr-4">
                            <div className="font-semibold text-sm">{formatCurrency(item.pendingAmount)}</div>
                            <div className="text-xs text-muted-foreground">Pending</div>
                          </div>
                          <div className="text-right">
                            <Badge variant={daysRemaining <= 1 ? "destructive" : "secondary"}>
                              {daysRemaining}d left
                            </Badge>
                            <div className="text-xs text-muted-foreground mt-1">{formatCurrency(item.totalCDAtRisk)} at risk</div>
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                  {cdAtRisk48Hours.length > 5 && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full mt-2"
                      onClick={() => onNavigateToReport('cd-risk')}
                    >
                      View All {cdAtRisk48Hours.length} Items
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sales vs Purchase</CardTitle>
            <CardDescription>Last 6 months trend (in Lakhs)</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={salesVsPurchaseData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={{ stroke: 'hsl(var(--border))' }}
                />
                <YAxis 
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                  tickLine={{ stroke: 'hsl(var(--border))' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '6px'
                  }}
                />
                <Legend />
                <Bar dataKey="Sales" fill="oklch(0.50 0.15 220)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Purchase" fill="oklch(0.45 0.12 240)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Expense Distribution</CardTitle>
            <CardDescription>Top 5 expense categories</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              {expenseDistribution.length > 0 ? (
                <PieChart>
                  <Pie
                    data={expenseDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={90}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {expenseDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: any) => formatCurrency(value)}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '6px'
                    }}
                  />
                </PieChart>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No expense data available
                </div>
              )}
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Transactions</CardTitle>
          <CardDescription>Last 10 transactions across all modules</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence mode="popLayout">
                  {recentTransactions.length > 0 ? (
                    recentTransactions.map((txn, idx) => (
                      <motion.tr 
                        key={`${txn.date}-${txn.type}-${idx}`}
                        className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ 
                          delay: idx * 0.03,
                          duration: 0.2,
                          ease: "easeOut"
                        }}
                        layout
                      >
                        <TableCell className="font-mono text-xs">
                          {new Date(txn.date).toLocaleDateString('en-GB')}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {txn.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-xs truncate">{txn.description}</TableCell>
                        <TableCell className="text-right font-mono text-sm font-medium">
                          {formatCurrency(txn.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge 
                            variant={txn.status === 'Credit' ? 'default' : 'secondary'}
                            className={cn(
                              txn.status === 'Credit' && 'bg-success/10 text-success border-success',
                              txn.status === 'Debit' && 'bg-destructive/10 text-destructive border-destructive'
                            )}
                          >
                            {txn.status}
                          </Badge>
                        </TableCell>
                      </motion.tr>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        No transactions available
                      </TableCell>
                    </TableRow>
                  )}
                </AnimatePresence>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
