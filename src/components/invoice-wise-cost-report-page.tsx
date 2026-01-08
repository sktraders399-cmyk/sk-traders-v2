import { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  PurchaseInvoice,
  Payment,
  ExpenseEntry,
  ExpenseType,
  Supplier,
  Item,
  FixedScheme,
  ReceivedDiscount
} from '@/lib/types'
import { calculateInvoiceWiseCost } from '@/lib/report-calculations'
import { formatCurrency, formatMT } from '@/lib/calculations'
import { CaretDown, CaretUp, Receipt } from '@phosphor-icons/react'
import { format } from 'date-fns'

interface InvoiceWiseCostReportPageProps {
  purchaseInvoices: PurchaseInvoice[]
  payments: Payment[]
  expenseEntries: ExpenseEntry[]
  expenseTypes: ExpenseType[]
  suppliers: Supplier[]
  items: Item[]
  fixedSchemes: FixedScheme[]
  receivedDiscounts: ReceivedDiscount[]
  currentFY: string
}

export default function InvoiceWiseCostReportPage({
  purchaseInvoices,
  payments,
  expenseEntries,
  expenseTypes,
  suppliers,
  items,
  fixedSchemes,
  receivedDiscounts,
  currentFY
}: InvoiceWiseCostReportPageProps) {
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all')
  const [expandedInvoices, setExpandedInvoices] = useState<Set<string>>(new Set())

  const invoiceCosts = useMemo(() => {
    const costs = calculateInvoiceWiseCost(
      purchaseInvoices,
      expenseEntries,
      expenseTypes,
      suppliers,
      items,
      payments,
      fixedSchemes,
      receivedDiscounts
    )

    if (selectedSupplier === 'all') return costs

    return costs.filter(ic => {
      const invoice = purchaseInvoices.find(inv => inv.id === ic.invoiceId)
      return invoice?.supplierId === selectedSupplier
    })
  }, [
    purchaseInvoices,
    expenseEntries,
    expenseTypes,
    suppliers,
    items,
    payments,
    fixedSchemes,
    receivedDiscounts,
    selectedSupplier
  ])

  const summary = useMemo(() => {
    return invoiceCosts.reduce(
      (acc, ic) => ({
        totalInvoiceAmount: acc.totalInvoiceAmount + ic.totalInvoiceAmount,
        totalExpenses: acc.totalExpenses + ic.totalLinkedExpenses,
        totalPaymentCD: acc.totalPaymentCD + ic.paymentCDDiscount,
        totalInvoiceCloseCD: acc.totalInvoiceCloseCD + ic.invoiceCloseCDDiscount,
        totalFixedScheme: acc.totalFixedScheme + ic.fixedSchemeDiscount,
        totalNetCost: acc.totalNetCost + ic.netCost
      }),
      {
        totalInvoiceAmount: 0,
        totalExpenses: 0,
        totalPaymentCD: 0,
        totalInvoiceCloseCD: 0,
        totalFixedScheme: 0,
        totalNetCost: 0
      }
    )
  }, [invoiceCosts])

  const toggleInvoice = (invoiceId: string) => {
    setExpandedInvoices(prev => {
      const newSet = new Set(prev)
      if (newSet.has(invoiceId)) {
        newSet.delete(invoiceId)
      } else {
        newSet.add(invoiceId)
      }
      return newSet
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Invoice-Wise Cost Report</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Detailed cost breakdown including expenses and all discount types
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
            <SelectTrigger className="w-[250px]">
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Suppliers</SelectItem>
              {suppliers.map(supplier => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
            {currentFY}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Invoice Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold">
              {formatCurrency(summary.totalInvoiceAmount)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">+ Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold text-destructive">
              {formatCurrency(summary.totalExpenses)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">- Payment CD</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold text-success">
              {formatCurrency(summary.totalPaymentCD)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">- Invoice CD</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold text-success">
              {formatCurrency(summary.totalInvoiceCloseCD)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">- Fixed Scheme</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold text-success">
              {formatCurrency(summary.totalFixedScheme)}
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">= Net Cost</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-mono font-semibold text-primary">
              {formatCurrency(summary.totalNetCost)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invoice-wise Cost Breakdown</CardTitle>
          <CardDescription>Click on invoice to see item-wise cost details</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {invoiceCosts.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                No invoice cost data available
              </div>
            ) : (
              invoiceCosts.map((invoice) => (
                <Collapsible
                  key={invoice.invoiceId}
                  open={expandedInvoices.has(invoice.invoiceId)}
                  onOpenChange={() => toggleInvoice(invoice.invoiceId)}
                >
                  <Card>
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            {expandedInvoices.has(invoice.invoiceId) ? (
                              <CaretUp className="h-5 w-5 text-muted-foreground" />
                            ) : (
                              <CaretDown className="h-5 w-5 text-muted-foreground" />
                            )}
                            <div className="text-left">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-semibold">{invoice.invoiceNo}</span>
                                <Badge variant="outline">{invoice.supplierName}</Badge>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(invoice.invoiceDate), 'dd MMM yyyy')}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-6 text-right">
                            <div>
                              <div className="text-xs text-muted-foreground">Invoice Amount</div>
                              <div className="font-mono font-semibold">
                                {formatCurrency(invoice.totalInvoiceAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-muted-foreground">+ Expenses</div>
                              <div className="font-mono font-semibold text-destructive">
                                {formatCurrency(invoice.totalLinkedExpenses)}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-muted-foreground">- Total CD</div>
                              <div className="font-mono font-semibold text-success">
                                {formatCurrency(invoice.totalDiscounts)}
                              </div>
                            </div>
                            <div className="min-w-[120px]">
                              <div className="text-xs text-muted-foreground">Net Cost</div>
                              <div className="font-mono font-bold text-primary text-lg">
                                {formatCurrency(invoice.netCost)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="space-y-4">
                          <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg">
                            <div>
                              <div className="text-xs text-muted-foreground mb-1">Payment CD</div>
                              <div className="font-mono text-success">
                                {formatCurrency(invoice.paymentCDDiscount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-muted-foreground mb-1">Invoice Close CD</div>
                              <div className="font-mono text-success">
                                {formatCurrency(invoice.invoiceCloseCDDiscount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-muted-foreground mb-1">Fixed Scheme</div>
                              <div className="font-mono text-success">
                                {formatCurrency(invoice.fixedSchemeDiscount)}
                              </div>
                            </div>
                          </div>

                          {invoice.items.length > 0 && (
                            <div>
                              <h4 className="text-sm font-semibold mb-3">Item-wise Cost Breakdown</h4>
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Item</TableHead>
                                    <TableHead className="text-right">Qty</TableHead>
                                    <TableHead className="text-right">Rate</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead className="text-right">+ Expenses</TableHead>
                                    <TableHead className="text-right">- Payment CD</TableHead>
                                    <TableHead className="text-right">- Invoice CD</TableHead>
                                    <TableHead className="text-right">- Fixed CD</TableHead>
                                    <TableHead className="text-right">Net Cost</TableHead>
                                    <TableHead className="text-right">Cost/MT</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {invoice.items.map((item, idx) => (
                                    <TableRow key={idx}>
                                      <TableCell className="font-medium">{item.itemName}</TableCell>
                                      <TableCell className="text-right font-mono">
                                        {formatMT(item.quantity)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono">
                                        {formatCurrency(item.rate)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono">
                                        {formatCurrency(item.itemAmount)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-destructive">
                                        {formatCurrency(item.linkedExpenses)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-success">
                                        {formatCurrency(item.proportionalPaymentCD)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-success">
                                        {formatCurrency(item.proportionalInvoiceCloseCD)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-success">
                                        {formatCurrency(item.proportionalFixedScheme)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono font-semibold">
                                        {formatCurrency(item.totalItemCost)}
                                      </TableCell>
                                      <TableCell className="text-right font-mono font-bold text-primary">
                                        {formatCurrency(item.costPerMT)}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
