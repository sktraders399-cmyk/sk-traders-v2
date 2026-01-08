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
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, CurrencyDollar, Trash } from '@phosphor-icons/react'
import { formatCurrency, calculatePaymentAllocations } from '@/lib/calculations'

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
      isAdvance: formData.get('isAdvance') === 'true',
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
            Record payments with automatic FIFO allocation to invoices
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

              <div className="flex items-center space-x-2">
                <Checkbox id="isAdvance" name="isAdvance" value="true" />
                <Label htmlFor="isAdvance" className="text-sm font-normal cursor-pointer">
                  This is an advance payment (0-day CD)
                </Label>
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
                        
                        return (
                          <TableRow key={payment.id}>
                            <TableCell>{supplier?.name || 'Unknown'}</TableCell>
                            <TableCell>{new Date(payment.paymentDate).toLocaleDateString('en-IN')}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{payment.mode}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono">{formatCurrency(payment.amount)}</TableCell>
                            <TableCell>
                              {payment.isAdvance ? (
                                <Badge className="bg-accent text-accent-foreground">Advance</Badge>
                              ) : (
                                <Badge variant="secondary">Regular</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="text-sm space-y-1">
                                {paymentAllocations.length === 0 ? (
                                  <span className="text-muted-foreground">No allocation</span>
                                ) : (
                                  paymentAllocations.map(alloc => {
                                    const invoice = invoiceMap.get(alloc.invoiceId)
                                    return (
                                      <div key={alloc.id} className="flex items-center gap-2">
                                        <span className="text-muted-foreground">{invoice?.invoiceNo}</span>
                                        <span className="font-mono text-xs">{formatCurrency(alloc.allocatedAmount)}</span>
                                      </div>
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
