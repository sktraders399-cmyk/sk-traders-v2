import { useState, useMemo } from 'react'
import { Payment, PurchaseInvoice, Supplier } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Plus, CurrencyDollar, Trash, Info, PencilSimple, FunnelSimple, Warning } from '@phosphor-icons/react'
import { formatCurrency, calculatePaymentAllocations, isPaymentAdvance, getFYMonths, getFYDateRange, formatDateForInput, isDateInFY } from '@/lib/calculations'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { startOfMonth, endOfMonth, isWithinInterval, parseISO, format } from 'date-fns'
import { toast } from 'sonner'

interface PaymentsPageProps {
  payments: Payment[]
  setPayments: (updater: (prev: Payment[]) => Payment[]) => void
  invoices: PurchaseInvoice[]
  suppliers: Supplier[]
  currentFY: string
  isLocked?: boolean
}

export default function PaymentsPage({ payments, setPayments, invoices, suppliers, currentFY, isLocked = false }: PaymentsPageProps) {
  const [open, setOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all')
  const [doNotApplyCD, setDoNotApplyCD] = useState(false)
  
  const fyPayments = payments.filter(p => p.fy === currentFY)
  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  const fyMonths = getFYMonths(currentFY)
  
  const { allocations, paymentAdvanceInfo } = useMemo(() => 
    calculatePaymentAllocations(fyPayments, fyInvoices),
    [fyPayments, fyInvoices]
  )
  
  const filteredPayments = useMemo(() => {
    let result = fyPayments
    
    if (selectedMonth !== 'all') {
      const monthStart = startOfMonth(parseISO(selectedMonth + '-01'))
      const monthEnd = endOfMonth(parseISO(selectedMonth + '-01'))
      
      result = result.filter(p => {
        const pDate = parseISO(p.paymentDate)
        return isWithinInterval(pDate, { start: monthStart, end: monthEnd })
      })
    }
    
    if (selectedSupplier !== 'all') {
      result = result.filter(p => p.supplierId === selectedSupplier)
    }
    
    return result
  }, [fyPayments, selectedMonth, selectedSupplier])
  
  const totalAmount = filteredPayments.reduce((sum, p) => sum + p.amount, 0)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    
    if (isLocked) {
      toast.error('Cannot save in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    
    const formData = new FormData(e.currentTarget)
    const paymentDate = formData.get('paymentDate') as string

    if (!isDateInFY(paymentDate, currentFY)) {
      toast.error('Invalid payment date', {
        description: `Date must be within ${currentFY} (April to March)`
      })
      return
    }

    if (editingPayment) {
      const updatedPayment: Payment = {
        ...editingPayment,
        supplierId: formData.get('supplierId') as string,
        paymentDate: formData.get('paymentDate') as string,
        amount: parseFloat(formData.get('amount') as string),
        doNotApplyCD: doNotApplyCD,
      }
      setPayments((prev) => prev.map(p => p.id === editingPayment.id ? updatedPayment : p))
    } else {
      const payment: Payment = {
        id: `payment-${Date.now()}`,
        supplierId: formData.get('supplierId') as string,
        paymentDate: formData.get('paymentDate') as string,
        amount: parseFloat(formData.get('amount') as string),
        isAdvance: false,
        doNotApplyCD: doNotApplyCD,
        fy: currentFY,
        createdAt: Date.now()
      }
      setPayments((prev) => [...prev, payment])
    }

    setOpen(false)
    setEditingPayment(null)
  }

  const handleEdit = (payment: Payment) => {
    if (isLocked) {
      toast.error('Cannot edit in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setEditingPayment(payment)
    setDoNotApplyCD(payment.doNotApplyCD || false)
    setOpen(true)
  }

  const handleDeleteClick = (payment: Payment) => {
    if (isLocked) {
      toast.error('Cannot delete in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setPaymentToDelete(payment)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = () => {
    if (paymentToDelete) {
      setPayments((prev) => prev.filter(p => p.id !== paymentToDelete.id))
      toast.success('Payment deleted successfully')
      setDeleteDialogOpen(false)
      setPaymentToDelete(null)
    }
  }

  const handleAdd = () => {
    if (isLocked) {
      toast.error('Cannot add in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setEditingPayment(null)
    setDoNotApplyCD(false)
    setOpen(true)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      setEditingPayment(null)
    }
  }

  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const invoiceMap = new Map(fyInvoices.map(inv => [inv.id, inv]))

  const fyDateRange = getFYDateRange(currentFY)
  const minDate = fyDateRange ? formatDateForInput(fyDateRange.startDate) : undefined
  const maxDate = fyDateRange ? formatDateForInput(fyDateRange.endDate) : undefined

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Payments</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Chronological FIFO allocation - advances auto-allocate to future invoices
          </p>
        </div>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button onClick={handleAdd} disabled={suppliers.length === 0}>
              <Plus className="mr-2" size={18} />
              Add Payment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingPayment ? 'Edit Payment' : 'Add New Payment'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="supplierId">Supplier</Label>
                <Select name="supplierId" required defaultValue={editingPayment?.supplierId}>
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
                  defaultValue={editingPayment?.paymentDate}
                  min={minDate}
                  max={maxDate}
                  required 
                />
                <p className="text-xs text-muted-foreground">Must be within {currentFY}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (₹)</Label>
                <Input 
                  id="amount" 
                  name="amount" 
                  type="number"
                  step="0.01"
                  defaultValue={editingPayment?.amount}
                  required 
                />
              </div>

              <div className="space-y-3 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="do-not-apply-cd" className="font-semibold">Do Not Apply CD</Label>
                    <p className="text-xs text-muted-foreground">
                      Skip Cash Discount calculation for this payment
                    </p>
                  </div>
                  <Switch 
                    id="do-not-apply-cd"
                    checked={doNotApplyCD}
                    onCheckedChange={setDoNotApplyCD}
                  />
                </div>
                {doNotApplyCD && (
                  <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
                    <p className="text-xs text-warning-foreground">
                      <strong>Note:</strong> No Payment-based CD or Invoice-closed CD will be calculated for this payment. Payment will still allocate via FIFO to invoices.
                    </p>
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full">
                {editingPayment ? 'Update Payment' : 'Add Payment'}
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

          <Card className="border-border">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <FunnelSimple size={18} className="text-muted-foreground" />
                  <Label htmlFor="supplier-filter" className="text-sm font-medium">Supplier:</Label>
                  <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                    <SelectTrigger id="supplier-filter" className="w-48 h-9">
                      <SelectValue placeholder="All Suppliers" />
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
                </div>
                
                <div className="flex items-center gap-2">
                  <Label htmlFor="month-filter" className="text-sm font-medium">Month:</Label>
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger id="month-filter" className="w-48 h-9">
                      <SelectValue placeholder="Select Month" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Months</SelectItem>
                      {fyMonths.map((month) => (
                        <SelectItem key={month.value} value={month.value}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <Badge variant="secondary" className="gap-1.5 ml-auto">
                  {filteredPayments.length} payment{filteredPayments.length !== 1 ? 's' : ''}
                </Badge>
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
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Allocated To</TableHead>
                      <TableHead className="w-[80px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments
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
                              {payment.doNotApplyCD && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge variant="outline" className="ml-2 border-warning text-warning-foreground cursor-help">
                                      No CD
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>Cash Discount calculation disabled for this payment</p>
                                  </TooltipContent>
                                </Tooltip>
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
                              <div className="flex items-center justify-end gap-1">
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => handleEdit(payment)}
                                  className="text-primary hover:text-primary hover:bg-primary/10"
                                >
                                  <PencilSimple size={16} />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => handleDeleteClick(payment)}
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                >
                                  <Trash size={16} />
                                </Button>
                              </div>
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Warning className="h-5 w-5 text-destructive" weight="fill" />
              Delete Payment
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this payment of <strong>{formatCurrency(paymentToDelete?.amount || 0)}</strong> to <strong>{supplierMap.get(paymentToDelete?.supplierId || '')?.name}</strong>? 
              <br /><br />
              This action cannot be undone and will affect all FIFO allocations and cash discount calculations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
