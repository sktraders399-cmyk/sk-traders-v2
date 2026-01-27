import { useState, useMemo } from 'react'
import { SalesInvoice, Customer, Item, InvoiceItem } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Receipt, Trash, X, Info, PencilSimple, FunnelSimple, Warning } from '@phosphor-icons/react'
import { formatCurrency, formatMT, getFYMonths, getFYDateRange, formatDateForInput, isDateInFY } from '@/lib/calculations'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { startOfMonth, endOfMonth, isWithinInterval, parseISO, format } from 'date-fns'
import { toast } from 'sonner'

interface SalesInvoicesPageProps {
  salesInvoices: SalesInvoice[]
  setSalesInvoices: (updater: (prev: SalesInvoice[]) => SalesInvoice[]) => void
  customers: Customer[]
  items: Item[]
  currentFY: string
  isLocked?: boolean
}

export default function SalesInvoicesPage({ salesInvoices, setSalesInvoices, customers, items, currentFY, isLocked = false }: SalesInvoicesPageProps) {
  const [open, setOpen] = useState(false)
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([])
  const [editingInvoice, setEditingInvoice] = useState<SalesInvoice | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [invoiceToDelete, setInvoiceToDelete] = useState<SalesInvoice | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [selectedCustomer, setSelectedCustomer] = useState<string>('all')
  
  const fyInvoices = salesInvoices.filter(inv => inv.fy === currentFY)
  const fyMonths = getFYMonths(currentFY)
  
  const filteredInvoices = useMemo(() => {
    let result = fyInvoices
    
    if (selectedMonth !== 'all') {
      const monthStart = startOfMonth(parseISO(selectedMonth + '-01'))
      const monthEnd = endOfMonth(parseISO(selectedMonth + '-01'))
      
      result = result.filter(inv => {
        const invDate = parseISO(inv.invoiceDate)
        return isWithinInterval(invDate, { start: monthStart, end: monthEnd })
      })
    }
    
    if (selectedCustomer !== 'all') {
      result = result.filter(inv => inv.customerId === selectedCustomer)
    }
    
    return result
  }, [fyInvoices, selectedMonth, selectedCustomer])
  
  const totalMT = filteredInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  const totalAmount = filteredInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)

  const addInvoiceItem = () => {
    if (items.length === 0) return
    
    setInvoiceItems(prev => [...prev, {
      itemId: '',
      quantityMT: 0,
      rate: 0,
      amount: 0
    }])
  }

  const updateInvoiceItem = (index: number, field: keyof InvoiceItem, value: string | number) => {
    setInvoiceItems(prev => {
      const updated = [...prev]
      const item = { ...updated[index] }
      
      if (field === 'itemId') {
        item.itemId = value as string
      } else if (field === 'quantityMT') {
        item.quantityMT = parseFloat(value as string) || 0
        item.amount = item.quantityMT * item.rate
      } else if (field === 'rate') {
        item.rate = parseFloat(value as string) || 0
        item.amount = item.quantityMT * item.rate
      }
      
      updated[index] = item
      return updated
    })
  }

  const removeInvoiceItem = (index: number) => {
    setInvoiceItems(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    
    if (isLocked) {
      toast.error('Cannot save in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    
    const formData = new FormData(e.currentTarget)
    const invoiceDate = formData.get('invoiceDate') as string

    if (!isDateInFY(invoiceDate, currentFY)) {
      toast.error('Invalid invoice date', {
        description: `Date must be within ${currentFY} (April to March)`
      })
      return
    }

    if (invoiceItems.length === 0) {
      alert('Please add at least one item to the invoice')
      return
    }

    for (let i = 0; i < invoiceItems.length; i++) {
      const item = invoiceItems[i]
      if (!item.itemId) {
        alert(`Row ${i + 1}: Please select an item`)
        return
      }
      if (!item.quantityMT || item.quantityMT <= 0) {
        alert(`Row ${i + 1}: Please enter a valid quantity (greater than 0)`)
        return
      }
      if (!item.rate || item.rate <= 0) {
        alert(`Row ${i + 1}: Please enter a valid rate (greater than 0)`)
        return
      }
    }

    const totalQty = invoiceItems.reduce((sum, item) => sum + item.quantityMT, 0)
    const totalAmt = invoiceItems.reduce((sum, item) => sum + item.amount, 0)

    if (editingInvoice) {
      const updatedInvoice: SalesInvoice = {
        ...editingInvoice,
        customerId: formData.get('customerId') as string,
        invoiceNo: formData.get('invoiceNo') as string,
        invoiceDate: formData.get('invoiceDate') as string,
        items: invoiceItems,
        quantityMT: totalQty,
        invoiceAmount: totalAmt,
      }
      setSalesInvoices((prev) => prev.map(inv => inv.id === editingInvoice.id ? updatedInvoice : inv))
    } else {
      const invoice: SalesInvoice = {
        id: `sales-invoice-${Date.now()}`,
        customerId: formData.get('customerId') as string,
        invoiceNo: formData.get('invoiceNo') as string,
        invoiceDate: formData.get('invoiceDate') as string,
        items: invoiceItems,
        quantityMT: totalQty,
        invoiceAmount: totalAmt,
        fy: currentFY
      }
      setSalesInvoices((prev) => [...prev, invoice])
    }

    setOpen(false)
    setInvoiceItems([])
    setEditingInvoice(null)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (newOpen && !editingInvoice) {
      if (items.length > 0) {
        setInvoiceItems([{
          itemId: '',
          quantityMT: 0,
          rate: 0,
          amount: 0
        }])
      } else {
        setInvoiceItems([])
      }
    } else if (!newOpen) {
      setInvoiceItems([])
      setEditingInvoice(null)
    }
  }

  const handleEdit = (invoice: SalesInvoice) => {
    if (isLocked) {
      toast.error('Cannot edit in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setEditingInvoice(invoice)
    setInvoiceItems(invoice.items || [])
    setOpen(true)
  }

  const handleDeleteClick = (invoice: SalesInvoice) => {
    if (isLocked) {
      toast.error('Cannot delete in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setInvoiceToDelete(invoice)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = () => {
    if (invoiceToDelete) {
      setSalesInvoices((prev) => prev.filter((inv) => inv.id !== invoiceToDelete.id))
      toast.success('Sales invoice deleted successfully')
      setDeleteDialogOpen(false)
      setInvoiceToDelete(null)
    }
  }

  const handleAdd = () => {
    if (isLocked) {
      toast.error('Cannot add in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setEditingInvoice(null)
    setOpen(true)
  }

  const getCustomerName = (customerId: string) => {
    return customers.find(c => c.id === customerId)?.name || 'Unknown'
  }

  const getItemName = (itemId: string) => {
    return items.find(i => i.id === itemId)?.name || 'Unknown'
  }

  const fyDateRange = getFYDateRange(currentFY)
  const minDate = fyDateRange ? formatDateForInput(fyDateRange.startDate) : undefined
  const maxDate = fyDateRange ? formatDateForInput(fyDateRange.endDate) : undefined

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-accent/10 to-accent/5 border-accent/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Sales Invoices</p>
                <p className="text-3xl font-semibold text-foreground">{fyInvoices.length}</p>
              </div>
              <Receipt size={40} weight="duotone" className="text-accent" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-success/10 to-success/5 border-success/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Quantity Sold</p>
                <p className="text-3xl font-semibold text-foreground">{formatMT(totalMT)}</p>
              </div>
              <div className="text-success text-2xl font-mono">MT</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Sales Amount</p>
                <p className="text-3xl font-semibold text-foreground">{formatCurrency(totalAmount)}</p>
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
              <Receipt size={22} weight="duotone" className="text-primary" />
              Sales Invoice List
            </h3>
            <Dialog open={open} onOpenChange={handleOpenChange}>
              <DialogTrigger asChild>
                <Button onClick={handleAdd} disabled={customers.length === 0 || items.length === 0}>
                  <Plus size={18} weight="bold" />
                  Add Sales Invoice
                </Button>
              </DialogTrigger>
                <DialogContent className="max-w-4xl max-h-[92vh] bg-white p-0">
                  <DialogHeader className="pb-3 pt-5 px-5 border-b border-border/50">
                    <DialogTitle className="text-lg font-semibold text-foreground">
                      {editingInvoice ? 'Edit Sales Invoice' : 'Add Sales Invoice'}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground mt-1">Enter invoice header and add items</p>
                  </DialogHeader>
                  
                  <form onSubmit={handleSubmit} className="flex flex-col h-[calc(92vh-140px)]">
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                      <div className="bg-muted/20 p-3 rounded-lg space-y-3">
                        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">Invoice Header</h3>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="customerId" className="text-xs font-medium">Customer <span className="text-destructive">*</span></Label>
                            <Select name="customerId" required defaultValue={editingInvoice?.customerId}>
                              <SelectTrigger id="customerId" className="h-9 bg-background text-sm">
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

                          <div className="space-y-1.5">
                            <Label htmlFor="invoiceNo" className="text-xs font-medium">Invoice Number <span className="text-destructive">*</span></Label>
                            <Input
                              id="invoiceNo"
                              name="invoiceNo"
                              placeholder="SI-001"
                              className="h-9 bg-background text-sm"
                              defaultValue={editingInvoice?.invoiceNo}
                              required
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor="invoiceDate" className="text-xs font-medium">Invoice Date <span className="text-destructive">*</span></Label>
                            <Input
                              id="invoiceDate"
                              name="invoiceDate"
                              type="date"
                              className="h-9 bg-background text-sm"
                              defaultValue={editingInvoice?.invoiceDate}
                              min={minDate}
                              max={maxDate}
                              required
                            />
                            <p className="text-[10px] text-muted-foreground">Must be within {currentFY}</p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">
                            Invoice Items <span className="text-destructive">*</span>
                          </h3>
                          <Button 
                            type="button" 
                            size="sm" 
                            variant="outline"
                            className="h-8 gap-1.5 border-primary/30 text-primary hover:bg-primary/10 hover:text-primary text-xs px-3"
                            onClick={addInvoiceItem}
                            disabled={items.length === 0}
                          >
                            <Plus size={14} weight="bold" />
                            Add Item
                          </Button>
                        </div>

                        <div className="border border-border rounded-lg bg-background shadow-sm">
                          <div className="max-h-[320px] overflow-y-auto overflow-x-hidden">
                            <Table>
                              <TableHeader className="sticky top-0 bg-muted/50 z-10">
                                <TableRow className="hover:bg-muted/50">
                                  <TableHead className="font-semibold text-foreground text-xs w-[34%] px-2">
                                    Item <span className="text-destructive">*</span>
                                  </TableHead>
                                  <TableHead className="font-semibold text-foreground text-xs w-[18%] px-2">
                                    Qty (MT) <span className="text-destructive">*</span>
                                  </TableHead>
                                  <TableHead className="font-semibold text-foreground text-xs w-[18%] px-2">
                                    Rate <span className="text-destructive">*</span>
                                  </TableHead>
                                  <TableHead className="font-semibold text-foreground text-xs w-[22%] px-2">Amount</TableHead>
                                  <TableHead className="w-[8%] px-1"></TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {invoiceItems.map((item, index) => (
                                  <TableRow key={index} className="hover:bg-muted/30">
                                    <TableCell className="px-2 py-2">
                                      <Select 
                                        value={item.itemId}
                                        onValueChange={(value) => updateInvoiceItem(index, 'itemId', value)}
                                      >
                                        <SelectTrigger className="h-8 w-full border-border/60 text-xs">
                                          <SelectValue placeholder="Select an item" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {items.map((itm) => (
                                            <SelectItem key={itm.id} value={itm.id}>
                                              {itm.name} ({itm.unit})
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </TableCell>

                                    <TableCell className="px-2 py-2">
                                      <Input
                                        type="number"
                                        step="0.001"
                                        min="0"
                                        value={item.quantityMT || ''}
                                        onChange={(e) => updateInvoiceItem(index, 'quantityMT', e.target.value)}
                                        placeholder="0"
                                        className="h-8 font-mono text-right border-border/60 text-xs px-2"
                                      />
                                    </TableCell>

                                    <TableCell className="px-2 py-2">
                                      <Input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={item.rate || ''}
                                        onChange={(e) => updateInvoiceItem(index, 'rate', e.target.value)}
                                        placeholder="0"
                                        className="h-8 font-mono text-right border-border/60 text-xs px-2"
                                      />
                                    </TableCell>

                                    <TableCell className="px-2 py-2">
                                      <Input 
                                        type="text"
                                        value={formatCurrency(item.amount)}
                                        disabled
                                        className="h-8 font-mono text-right bg-muted/50 border-muted text-xs px-2"
                                      />
                                    </TableCell>

                                    <TableCell className="px-1 py-2 text-center">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md"
                                        onClick={() => removeInvoiceItem(index)}
                                        disabled={invoiceItems.length === 1}
                                      >
                                        <X size={16} weight="bold" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>

                        {invoiceItems.length > 0 && (
                          <div className="bg-muted/30 px-4 py-3 rounded-lg border border-border/50">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">Total Quantity:</span>
                                <span className="font-mono font-semibold text-foreground">{formatMT(invoiceItems.reduce((sum, item) => sum + item.quantityMT, 0))}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground font-medium">Total Invoice Amount:</span>
                                <span className="font-mono font-bold text-base text-primary">{formatCurrency(invoiceItems.reduce((sum, item) => sum + item.amount, 0))}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-border/50 px-5 py-3 bg-muted/10">
                      <div className="flex gap-3">
                        <Button 
                          type="button" 
                          variant="outline" 
                          className="flex-1 h-9 border-border hover:bg-muted text-muted-foreground text-sm" 
                          onClick={() => handleOpenChange(false)}
                        >
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          className="flex-1 h-9 bg-foreground text-background hover:bg-foreground/90 font-semibold text-sm" 
                          disabled={invoiceItems.length === 0}
                        >
                          {editingInvoice ? 'Update Invoice' : 'Create Invoice'}
                        </Button>
                      </div>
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
              {filteredInvoices.length} invoice{filteredInvoices.length !== 1 ? 's' : ''}
            </Badge>
          </div>

          {customers.length === 0 || items.length === 0 ? (
            <div className="border border-dashed border-warning rounded-lg p-8 text-center bg-warning/5">
              <Info size={32} weight="duotone" className="mx-auto mb-2 text-warning" />
              <p className="text-muted-foreground">
                {customers.length === 0 && 'Please add customers first. '}
                {items.length === 0 && 'Please add items first. '}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Invoice No</TableHead>
                    <TableHead className="font-semibold">Date</TableHead>
                    <TableHead className="font-semibold">Customer</TableHead>
                    <TableHead className="font-semibold">Items</TableHead>
                    <TableHead className="font-semibold text-right">Quantity (MT)</TableHead>
                    <TableHead className="font-semibold text-right">Amount</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fyInvoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No sales invoices found for FY {currentFY}. Add your first invoice to get started.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredInvoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-mono font-medium">{invoice.invoiceNo}</TableCell>
                        <TableCell>{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</TableCell>
                        <TableCell className="font-medium">{getCustomerName(invoice.customerId)}</TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {(invoice.items || []).map((item, idx) => (
                              <div key={idx} className="text-muted-foreground">
                                {getItemName(item.itemId)}: {formatMT(item.quantityMT)} @ {formatCurrency(item.rate)}/MT
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono">{formatMT(invoice.quantityMT)}</TableCell>
                        <TableCell className="text-right font-mono font-medium">{formatCurrency(invoice.invoiceAmount)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(invoice)}
                              className="text-primary hover:text-primary hover:bg-primary/10"
                            >
                              <PencilSimple size={16} weight="bold" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(invoice)}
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Warning className="h-5 w-5 text-destructive" weight="fill" />
              Delete Sales Invoice
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete sales invoice <strong>{invoiceToDelete?.invoiceNo}</strong> for <strong>{getCustomerName(invoiceToDelete?.customerId || '')}</strong>? 
              <br /><br />
              This action cannot be undone and will affect all related calculations and reports.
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
