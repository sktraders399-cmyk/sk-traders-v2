import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Item, PurchaseInvoice, SalesInvoice } from '@/lib/types'
import { calculateInventoryReport, InventoryData } from '@/lib/report-calculations'
import { formatCurrency, formatMT } from '@/lib/calculations'
import { Package, TrendUp, TrendDown } from '@phosphor-icons/react'

interface InventoryReportPageProps {
  items: Item[]
  purchaseInvoices: PurchaseInvoice[]
  salesInvoices: SalesInvoice[]
  currentFY: string
}

export default function InventoryReportPage({
  items,
  purchaseInvoices,
  salesInvoices,
  currentFY
}: InventoryReportPageProps) {
  const inventoryData = useMemo(() => {
    return calculateInventoryReport(items, purchaseInvoices, salesInvoices)
  }, [items, purchaseInvoices, salesInvoices])

  const totals = useMemo(() => {
    return inventoryData.reduce(
      (acc, item) => ({
        totalPurchaseMT: acc.totalPurchaseMT + item.totalPurchaseMT,
        totalSalesMT: acc.totalSalesMT + item.totalSalesMT,
        balanceMT: acc.balanceMT + item.balanceMT,
        totalStockValue: acc.totalStockValue + item.currentStockValue
      }),
      { totalPurchaseMT: 0, totalSalesMT: 0, balanceMT: 0, totalStockValue: 0 }
    )
  }, [inventoryData])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Inventory Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Current stock position and valuation
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Purchases</CardTitle>
            <TrendUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{formatMT(totals.totalPurchaseMT)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
            <TrendDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{formatMT(totals.totalSalesMT)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Stock</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{formatMT(totals.balanceMT)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stock Value</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{formatCurrency(totals.totalStockValue)}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Item-wise Stock Summary</CardTitle>
          <CardDescription>Detailed inventory position by item</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item Name</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">Opening Stock</TableHead>
                <TableHead className="text-right">Purchased</TableHead>
                <TableHead className="text-right">Sold</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Avg Purchase Rate</TableHead>
                <TableHead className="text-right">Avg Sales Rate</TableHead>
                <TableHead className="text-right">Stock Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inventoryData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                    No inventory data available
                  </TableCell>
                </TableRow>
              ) : (
                inventoryData.map((item) => (
                  <TableRow key={item.itemId}>
                    <TableCell className="font-medium">{item.itemName}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{item.unit}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {item.openingStockMT > 0 ? formatMT(item.openingStockMT) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatMT(item.totalPurchaseMT)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatMT(item.totalSalesMT)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <span className={item.balanceMT < 0 ? 'text-destructive' : ''}>
                        {formatMT(item.balanceMT)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCurrency(item.avgPurchaseRate)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCurrency(item.avgSalesRate)}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {formatCurrency(item.currentStockValue)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
