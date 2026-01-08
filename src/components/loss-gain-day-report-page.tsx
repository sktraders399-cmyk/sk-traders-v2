import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { PurchaseInvoice, Payment, PaymentAllocation, Supplier } from '@/lib/types'
import { calculateLossGainDays } from '@/lib/report-calculations'
import { calculatePaymentAllocations, formatCurrency, formatMT } from '@/lib/calculations'
import { TrendDown, TrendUp, Warning } from '@phosphor-icons/react'
import { format } from 'date-fns'

interface LossGainDayReportPageProps {
  purchaseInvoices: PurchaseInvoice[]
  payments: Payment[]
  suppliers: Supplier[]
  currentFY: string
}

export default function LossGainDayReportPage({
  purchaseInvoices,
  payments,
  suppliers,
  currentFY
}: LossGainDayReportPageProps) {
  const paymentAllocations = useMemo(() => {
    return calculatePaymentAllocations(payments, purchaseInvoices)
  }, [payments, purchaseInvoices])

  const lossGainData = useMemo(() => {
    return calculateLossGainDays(purchaseInvoices, payments, paymentAllocations, suppliers)
  }, [purchaseInvoices, payments, paymentAllocations, suppliers])

  const summary = useMemo(() => {
    const totalLoss = lossGainData
      .filter(d => d.type === 'loss')
      .reduce((sum, d) => sum + Math.abs(d.totalLossGain), 0)
    
    const totalGain = lossGainData
      .filter(d => d.type === 'gain')
      .reduce((sum, d) => sum + d.totalLossGain, 0)

    return {
      totalLoss,
      totalGain,
      netImpact: totalGain - totalLoss,
      lossCount: lossGainData.filter(d => d.type === 'loss').length,
      gainCount: lossGainData.filter(d => d.type === 'gain').length
    }
  }, [lossGainData])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Loss/Gain Day Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Financial impact of payment timing
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Loss</CardTitle>
            <TrendDown className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold text-destructive">
              {formatCurrency(summary.totalLoss)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.lossCount} transactions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Gain</CardTitle>
            <TrendUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold text-success">
              {formatCurrency(summary.totalGain)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.gainCount} transactions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Impact</CardTitle>
            <Warning className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-mono font-semibold ${summary.netImpact >= 0 ? 'text-success' : 'text-destructive'}`}>
              {formatCurrency(Math.abs(summary.netImpact))}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.netImpact >= 0 ? 'Net Gain' : 'Net Loss'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Transactions</CardTitle>
            <Warning className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{lossGainData.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              With timing impact
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction-wise Loss/Gain Analysis</CardTitle>
          <CardDescription>Impact of early/late payments on financial costs</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Invoice Date</TableHead>
                <TableHead>Payment Date</TableHead>
                <TableHead className="text-right">Days Diff</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Impact/MT</TableHead>
                <TableHead className="text-right">Total Impact</TableHead>
                <TableHead>Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lossGainData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                    No loss/gain data available
                  </TableCell>
                </TableRow>
              ) : (
                lossGainData.map((data, idx) => (
                  <TableRow key={`${data.invoiceNo}-${idx}`}>
                    <TableCell className="font-medium font-mono">{data.invoiceNo}</TableCell>
                    <TableCell>{data.supplierName}</TableCell>
                    <TableCell>{format(new Date(data.date), 'dd MMM yyyy')}</TableCell>
                    <TableCell>{format(new Date(data.paymentDate), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="text-right font-mono">
                      <span className={data.daysDifference < 0 ? 'text-destructive' : data.daysDifference > 30 ? 'text-warning' : ''}>
                        {data.daysDifference}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatMT(data.quantityMT)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <span className={data.lossGainPerMT < 0 ? 'text-destructive' : 'text-success'}>
                        {formatCurrency(data.lossGainPerMT)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      <span className={data.totalLossGain < 0 ? 'text-destructive' : 'text-success'}>
                        {formatCurrency(Math.abs(data.totalLossGain))}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={data.type === 'loss' ? 'destructive' : 'default'}>
                        {data.type === 'loss' ? 'Loss' : 'Gain'}
                      </Badge>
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
