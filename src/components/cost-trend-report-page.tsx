import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import {
  PurchaseInvoice,
  SalesInvoice,
  Payment,
  Supplier,
  ExpenseEntry,
  FixedScheme,
  ReceivedDiscount
} from '@/lib/types'
import { calculateCostTrend } from '@/lib/report-calculations'
import { formatCurrency, formatMT } from '@/lib/calculations'
import { TrendUp, ChartLine } from '@phosphor-icons/react'

interface CostTrendReportPageProps {
  purchaseInvoices: PurchaseInvoice[]
  salesInvoices: SalesInvoice[]
  payments: Payment[]
  suppliers: Supplier[]
  expenseEntries: ExpenseEntry[]
  fixedSchemes: FixedScheme[]
  receivedDiscounts: ReceivedDiscount[]
  currentFY: string
}

export default function CostTrendReportPage({
  purchaseInvoices,
  salesInvoices,
  payments,
  suppliers,
  expenseEntries,
  fixedSchemes,
  receivedDiscounts,
  currentFY
}: CostTrendReportPageProps) {
  const costTrendData = useMemo(() => {
    return calculateCostTrend(
      purchaseInvoices,
      salesInvoices,
      expenseEntries,
      payments,
      suppliers,
      fixedSchemes,
      receivedDiscounts
    )
  }, [purchaseInvoices, salesInvoices, expenseEntries, payments, suppliers, fixedSchemes, receivedDiscounts])

  const avgMargin = useMemo(() => {
    if (costTrendData.length === 0) return 0
    const totalMargin = costTrendData.reduce((sum, d) => sum + (isNaN(d.margin) ? 0 : d.margin), 0)
    const result = totalMargin / costTrendData.length
    return isNaN(result) || !isFinite(result) ? 0 : result
  }, [costTrendData])

  const totalVolume = useMemo(() => {
    const result = costTrendData.reduce((sum, d) => sum + (isNaN(d.volume) ? 0 : d.volume), 0)
    return isNaN(result) || !isFinite(result) ? 0 : result
  }, [costTrendData])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Cost Trend Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Month-wise cost analysis and margin trends
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Margin</CardTitle>
            <TrendUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">
              {formatCurrency(avgMargin)}/MT
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Across all months
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Volume</CardTitle>
            <ChartLine className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{formatMT(totalVolume)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Cumulative purchases
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Months Tracked</CardTitle>
            <ChartLine className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{costTrendData.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active trading periods
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Month-wise Cost Analysis</CardTitle>
          <CardDescription>Purchase cost vs sales price with margin calculation</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Volume (MT)</TableHead>
                <TableHead className="text-right">Avg Purchase Cost</TableHead>
                <TableHead className="text-right">Avg Sales Price</TableHead>
                <TableHead className="text-right">Margin/MT</TableHead>
                <TableHead className="text-right">Margin %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {costTrendData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No cost trend data available
                  </TableCell>
                </TableRow>
              ) : (
                costTrendData.map((data) => {
                  const marginPercent = data.avgPurchaseCost > 0
                    ? ((data.margin / data.avgPurchaseCost) * 100)
                    : 0

                  return (
                    <TableRow key={data.month}>
                      <TableCell className="font-medium">{data.month}</TableCell>
                      <TableCell className="text-right font-mono">
                        {formatMT(data.volume)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatCurrency(data.avgPurchaseCost)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatCurrency(data.avgSalesCost)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        <span className={data.margin >= 0 ? 'text-success' : 'text-destructive'}>
                          {formatCurrency(data.margin)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        <span className={marginPercent >= 0 ? 'text-success' : 'text-destructive'}>
                          {marginPercent.toFixed(2)}%
                        </span>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
