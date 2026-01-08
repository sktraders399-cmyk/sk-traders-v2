import { useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { PurchaseInvoice, Payment, Supplier } from '@/lib/types'
import { calculateCDAtRisk } from '@/lib/report-calculations'
import { calculatePaymentAllocations, formatCurrency, formatMT } from '@/lib/calculations'
import { Warning, Clock, TrendDown } from '@phosphor-icons/react'
import { format } from 'date-fns'

interface CDAtRiskReportPageProps {
  purchaseInvoices: PurchaseInvoice[]
  payments: Payment[]
  suppliers: Supplier[]
  currentFY: string
}

export default function CDAtRiskReportPage({
  purchaseInvoices,
  payments,
  suppliers,
  currentFY
}: CDAtRiskReportPageProps) {
  const paymentAllocations = useMemo(() => {
    return calculatePaymentAllocations(payments, purchaseInvoices)
  }, [payments, purchaseInvoices])

  const cdAtRiskData = useMemo(() => {
    return calculateCDAtRisk(purchaseInvoices, payments, paymentAllocations, suppliers)
  }, [purchaseInvoices, payments, paymentAllocations, suppliers])

  const summary = useMemo(() => {
    const totalAtRisk = cdAtRiskData.reduce((sum, d) => sum + d.totalCDAtRisk, 0)
    const totalPending = cdAtRiskData.reduce((sum, d) => sum + d.pendingAmount, 0)
    const criticalCount = cdAtRiskData.filter(d => d.totalCDAtRisk > 10000).length

    return {
      totalAtRisk,
      totalPending,
      criticalCount,
      totalInvoices: cdAtRiskData.length
    }
  }, [cdAtRiskData])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">CD at Risk Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Potential discount loss on pending payments
          </p>
        </div>
        <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
          {currentFY}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total CD at Risk</CardTitle>
            <Warning className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold text-warning">
              {formatCurrency(summary.totalAtRisk)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Potential discount loss
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Amount</CardTitle>
            <TrendDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">
              {formatCurrency(summary.totalPending)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Unpaid invoices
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
              {summary.criticalCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              CD at risk &gt; ₹10,000
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-mono font-semibold">{summary.totalInvoices}</div>
            <p className="text-xs text-muted-foreground mt-1">
              With pending payments
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invoice-wise CD at Risk</CardTitle>
          <CardDescription>Potential discount loss if payment delayed further</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Invoice Date</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead className="text-right">Pending Amt</TableHead>
                <TableHead className="text-right">Payment CD</TableHead>
                <TableHead className="text-right">Invoice CD</TableHead>
                <TableHead className="text-right">Total at Risk</TableHead>
                <TableHead className="text-right">Next Slab</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cdAtRiskData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                    No CD at risk - all invoices paid or no pending payments
                  </TableCell>
                </TableRow>
              ) : (
                cdAtRiskData.map((data) => (
                  <TableRow key={data.invoiceId}>
                    <TableCell className="font-medium font-mono">{data.invoiceNo}</TableCell>
                    <TableCell>{data.supplierName}</TableCell>
                    <TableCell>{format(new Date(data.invoiceDate), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="text-right font-mono">
                      <Badge variant={data.daysSinceInvoice > 60 ? 'destructive' : data.daysSinceInvoice > 30 ? 'default' : 'outline'}>
                        {data.daysSinceInvoice}d
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCurrency(data.pendingAmount)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <div className="flex flex-col items-end">
                        <span>{formatCurrency(data.potentialPaymentCD)}</span>
                        <span className="text-xs text-muted-foreground">
                          ({data.expectedPaymentCDRate}%)
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <div className="flex flex-col items-end">
                        <span>{formatCurrency(data.potentialInvoiceCloseCD)}</span>
                        <span className="text-xs text-muted-foreground">
                          (₹{data.expectedInvoiceCloseCDRate}/MT)
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      <span className={data.totalCDAtRisk > 10000 ? 'text-destructive' : 'text-warning'}>
                        {formatCurrency(data.totalCDAtRisk)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {data.nextSlabDays > 0 ? (
                        <div className="text-xs">
                          <div>{data.nextSlabDays}d</div>
                          <div className="text-muted-foreground">
                            {data.nextSlabPaymentCD > 0 && `${data.nextSlabPaymentCD}%`}
                            {data.nextSlabInvoiceCloseCD > 0 && ` / ₹${data.nextSlabInvoiceCloseCD}`}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Max slab</span>
                      )}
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
