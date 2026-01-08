import { useState, useMemo } from 'react'
import { Payment, PurchaseInvoice, Supplier } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Plus, CurrencyDollar, Trash, Info } from '@phosphor-icons/react'
import { formatCurrency, calculatePaymentAllocations, isPaymentAdvance } from '@/lib/calculations'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'

interface PaymentsPageProps {
  payments: Payment[]
  setPayments: (updater: (prev: Payment[]) => Payment[]) => void
  invoices: PurchaseInvoice[]
  suppliers: Supplier[]
  currentFY: string
}

export default function PaymentsPage({ payments, setPayments, invoices, suppliers, currentFY }: PaymentsPageProps) {
  const [open, setOpen] = useState(false)
  
  const fyPayments = payments.filter(p => p.fy === currentFY)
  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  
  const allocations = useMemo(() => 
    calculatePaymentAllocations(fyPayments, fyInvoices),
    [fyPayments, fyInvoices]
  )
  
  const totalAmount = fyPayments.reduce((sum, p) => sum + p.amount, 0)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)

    const payment: Payment = {
      id: `payment-${Date.now()}`,
      supplierId: formData.get('supplierId') as string,
      paymentDate: formData.get('paymentDate') as string,
      amount: parseFloat(formData.get('amount') as string),
      mode: formData.get('mode') as Payment['mode'],
      isAdvance: false,
      fy: currentFY
    }

    setPayments((prev) => [...prev, payment])
    setOpen(false)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this payment? This will affect all FIFO allocations.')) {
      setPayments((prev) => prev.filter(p => p.id !== id))
    }
  }

  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const invoiceMap = new Map(fyInvoices.map(inv => [inv.id, inv]))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Payments</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Chronological FIFO allocation - advances auto-allocate to future invoices
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button disabled={suppliers.length === 0}>
              <Plus className="mr-2" size={18} />
              Add Payment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Payment</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="supplierId">Supplier</Label>
                <Select name="supplierId" required>
                  <SelectTrigger id="supplierId">
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map(supplier => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="paymentDate">Payment Date</Label>
                <Input 
                  id="paymentDate" 
                  name="paymentDate" 
                  type="date"
                  required 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (₹)</Label>
                <Input 
                  id="amount" 
                  name="amount" 
                  type="number"
                  step="0.01"
                  required 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mode">Payment Mode</Label>
                <Select name="mode" required>
                  <SelectTrigger id="mode">
                    <SelectValue placeholder="Select mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NEFT">NEFT</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="Cheque">Cheque</SelectItem>
                    <SelectItem value="UPI">UPI</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full">
                Add Payment
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {suppliers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CurrencyDollar size={48} className="text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
              Please add suppliers first before creating payments.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="bg-accent/10 border-accent/20">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <Info size={20} className="text-accent mt-0.5 flex-shrink-0" />
                <div className="space-y-2 text-sm">
                  <p className="font-medium text-foreground">Complete FIFO Allocation System</p>
                  <ul className="text-muted-foreground space-y-1">
                    <li>• Payment on Jan 1 (₹5L) + Invoice on Jan 3 (₹10L) = ₹5L auto-allocated to invoice</li>
                    <li>• Payment on Jan 1 (₹15L) + Invoice on Jan 3 (₹10L) = ₹10L to invoice, ₹5L advance</li>
                    <li>• Adding invoice on Jan 2 recalculates everything chronologically</li>
                    <li>• All allocations always calculated from source data in date order</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground mb-1">Total Payments</div>
              <div className="text-2xl font-mono font-semibold">{formatCurrency(totalAmount)}</div>
            </CardContent>
          </Card>

          {fyPayments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CurrencyDollar size={48} className="text-muted-foreground mb-4" />
                <p className="text-muted-foreground text-center">
                  No payments yet. Add your first payment.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Allocated To</TableHead>
                      <TableHead className="w-[80px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fyPayments
                      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
                      .map(payment => {
                        const supplier = supplierMap.get(payment.supplierId)
                        const paymentAllocations = allocations.filter(a => a.paymentId === payment.id)
                        const totalAllocated = paymentAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0)
                        const unallocated = payment.amount - totalAllocated
                        const isAdvance = isPaymentAdvance(payment, allocations)
                        
                        return (
                          <TableRow key={payment.id}>
                            <TableCell>{supplier?.name || 'Unknown'}</TableCell>
                            <TableCell>{new Date(payment.paymentDate).toLocaleDateString('en-IN')}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{payment.mode}</Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="space-y-1">
                                <div className="font-mono">{formatCurrency(payment.amount)}</div>
                                {isAdvance && unallocated > 0 && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="text-xs text-muted-foreground">
                                        Allocated: {formatCurrency(totalAllocated)} | 
                                        <span className="text-accent font-medium"> Advance: {formatCurrency(unallocated)}</span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Unallocated amount will auto-allocate to future invoices</p>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              {isAdvance ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge className="bg-accent text-accent-foreground cursor-help">Advance</Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Payment has unallocated amount (treated as 0-day CD)</p>
                                  </TooltipContent>
                                </Tooltip>
                              ) : (
                                <Badge variant="secondary">Regular</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="text-sm space-y-1.5 max-w-xs">
                                {paymentAllocations.length === 0 ? (
                                  <span className="text-muted-foreground text-xs">No allocation yet</span>
                                ) : (
                                  paymentAllocations
                                    .sort((a, b) => {
                                      const invA = invoiceMap.get(a.invoiceId)
                                      const invB = invoiceMap.get(b.invoiceId)
                                      if (!invA || !invB) return 0
                                      return new Date(invA.invoiceDate).getTime() - new Date(invB.invoiceDate).getTime()
                                    })
                                    .map((alloc, idx) => {
                                      const invoice = invoiceMap.get(alloc.invoiceId)
                                      return (
                                        <Tooltip key={alloc.id}>
                                          <TooltipTrigger asChild>
                                            <div className="flex items-center gap-2 hover:bg-muted/50 rounded px-2 py-1 cursor-help">
                                              <Badge variant="outline" className="text-xs font-mono">#{idx + 1}</Badge>
                                              <span className="text-muted-foreground text-xs">{invoice?.invoiceNo}</span>
                                              <span className="font-mono text-xs ml-auto">{formatCurrency(alloc.allocatedAmount)}</span>
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <div className="space-y-1">
                                              <p className="font-medium">FIFO Allocation #{idx + 1}</p>
                                              <p className="text-xs">Invoice Date: {invoice?.invoiceDate && new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</p>
                                              <p className="text-xs">Amount: {formatCurrency(alloc.allocatedAmount)}</p>
                                            </div>
                                          </TooltipContent>
                                        </Tooltip>
                                      )
                                    })
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleDelete(payment.id)}
                              >
                                <Trash size={16} className="text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
