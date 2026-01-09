import { useState, useMemo } from 'react'
import { CustomerPayment, Customer } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Plus, CurrencyInr, Trash, Info, PencilSimple, FunnelSimple } from '@phosphor-icons/react'
import { formatCurrency, getFYMonths } from '@/lib/calculations'
import { startOfMonth, endOfMonth, isWithinInterval, parseISO, format } from 'date-fns'

interface CustomerPaymentsPageProps {
  customerPayments: CustomerPayment[]
  setCustomerPayments: (updater: (prev: CustomerPayment[]) => CustomerPayment[]) => void
  customers: Customer[]
  currentFY: string
}

export default function CustomerPaymentsPage({ customerPayments, setCustomerPayments, customers, currentFY }: CustomerPaymentsPageProps) {
  const [open, setOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<CustomerPayment | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [selectedCustomer, setSelectedCustomer] = useState<string>('all')

  const fyPayments = customerPayments.filter(p => p.fy === currentFY)
  const fyMonths = getFYMonths(currentFY)
  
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
    
    if (selectedCustomer !== 'all') {
      result = result.filter(p => p.customerId === selectedCustomer)
    }
    
    return result
  }, [fyPayments, selectedMonth, selectedCustomer])
  
  const totalReceived = filteredPayments.reduce((sum, p) => sum + p.amount, 0)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)

    if (editingPayment) {
      const updatedPayment: CustomerPayment = {
        ...editingPayment,
        customerId: formData.get('customerId') as string,
        paymentDate: formData.get('paymentDate') as string,
        amount: parseFloat(formData.get('amount') as string),
        mode: formData.get('mode') as 'NEFT' | 'Cash' | 'Cheque' | 'UPI',
        notes: formData.get('notes') as string || undefined,
      }
      setCustomerPayments((prev) => prev.map(p => p.id === editingPayment.id ? updatedPayment : p))
    } else {
      const payment: CustomerPayment = {
        id: `customer-payment-${Date.now()}`,
        customerId: formData.get('customerId') as string,
        paymentDate: formData.get('paymentDate') as string,
        amount: parseFloat(formData.get('amount') as string),
        mode: formData.get('mode') as 'NEFT' | 'Cash' | 'Cheque' | 'UPI',
        notes: formData.get('notes') as string || undefined,
        fy: currentFY
      }
      setCustomerPayments((prev) => [...prev, payment])
    }

    setOpen(false)
    setEditingPayment(null)
  }

  const handleEdit = (payment: CustomerPayment) => {
    setEditingPayment(payment)
    setOpen(true)
  }

  const deletePayment = (id: string) => {
    if (confirm('Are you sure you want to delete this payment?')) {
      setCustomerPayments((prev) => prev.filter((p) => p.id !== id))
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      setEditingPayment(null)
    }
  }

  const getCustomerName = (customerId: string) => {
    return customers.find(c => c.id === customerId)?.name || 'Unknown'
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Payments Received</p>
                <p className="text-3xl font-semibold text-foreground">{fyPayments.length}</p>
              </div>
              <CurrencyInr size={40} weight="duotone" className="text-success" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Amount Received</p>
                <p className="text-3xl font-semibold text-foreground">{formatCurrency(totalReceived)}</p>
              </div>
              <div className="text-primary text-xl font-mono">₹</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <CurrencyInr size={22} weight="duotone" className="text-primary" />
              Customer Payments Received
            </h3>
            <Dialog open={open} onOpenChange={handleOpenChange}>
              <DialogTrigger asChild>
                <Button disabled={customers.length === 0}>
                  <Plus size={18} weight="bold" />
                  Add Payment
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingPayment ? 'Edit Customer Payment' : 'Record Customer Payment'}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="customerId">Customer *</Label>
                    <Select name="customerId" required defaultValue={editingPayment?.customerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select customer" />
                      </SelectTrigger>
                      <SelectContent>
                        {customers.map((customer) => (
                          <SelectItem key={customer.id} value={customer.id}>
                            {customer.name}
                          </SelectItem>
                        ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="paymentDate">Payment Date *</Label>
                        <Input
                          id="paymentDate"
                          name="paymentDate"
                          type="date"
                          defaultValue={editingPayment?.paymentDate}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="amount">Amount (₹) *</Label>
                        <Input
                          id="amount"
                          name="amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          defaultValue={editingPayment?.amount}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="mode">Payment Mode *</Label>
                      <Select name="mode" required defaultValue={editingPayment?.mode}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payment mode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NEFT">NEFT</SelectItem>
                          <SelectItem value="Cash">Cash</SelectItem>
                          <SelectItem value="Cheque">Cheque</SelectItem>
                          <SelectItem value="UPI">UPI</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="notes">Notes</Label>
                      <Textarea
                        id="notes"
                        name="notes"
                        placeholder="Add any payment notes or reference"
                        rows={3}
                        defaultValue={editingPayment?.notes}
                      />
                    </div>

                    <div className="flex gap-3 justify-end pt-4">
                      <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                        Cancel
                      </Button>
                      <Button type="submit">{editingPayment ? 'Update Payment' : 'Record Payment'}</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
          </div>
          
          <div className="flex items-center gap-4 flex-wrap mb-4">
            <div className="flex items-center gap-2">
              <FunnelSimple size={18} className="text-muted-foreground" />
              <Label htmlFor="customer-filter" className="text-sm font-medium">Customer:</Label>
              <Select value={selectedCustomer} onValueChange={setSelectedCustomer}>
                <SelectTrigger id="customer-filter" className="w-48 h-9">
                  <SelectValue placeholder="All Customers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Customers</SelectItem>
                  {customers.map(customer => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name}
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

          {customers.length === 0 ? (
            <div className="border border-dashed border-warning rounded-lg p-8 text-center bg-warning/5">
              <Info size={32} weight="duotone" className="mx-auto mb-2 text-warning" />
              <p className="text-muted-foreground">Please add customers first to record payments.</p>
            </div>
          ) : (
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Date</TableHead>
                    <TableHead className="font-semibold">Customer</TableHead>
                    <TableHead className="font-semibold text-right">Amount</TableHead>
                    <TableHead className="font-semibold">Mode</TableHead>
                    <TableHead className="font-semibold">Notes</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fyPayments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No customer payments recorded for FY {currentFY}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPayments
                      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
                      .map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{new Date(payment.paymentDate).toLocaleDateString('en-IN')}</TableCell>
                          <TableCell className="font-medium">{getCustomerName(payment.customerId)}</TableCell>
                          <TableCell className="text-right font-mono font-medium text-success">
                            {formatCurrency(payment.amount)}
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                              {payment.mode}
                            </span>
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                            {payment.notes || '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEdit(payment)}
                                className="text-primary hover:text-primary hover:bg-primary/10"
                              >
                                <PencilSimple size={16} weight="bold" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deletePayment(payment.id)}
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash size={16} weight="bold" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
