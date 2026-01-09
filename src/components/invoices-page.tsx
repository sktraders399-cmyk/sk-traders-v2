import { useState, useMemo } from 'react'
import { PurchaseInvoice, Supplier, Item, InvoiceItem } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Receipt, Trash, X, Info, PencilSimple, FunnelSimple } from '@phosphor-icons/react'
import { formatCurrency, formatMT, getFYMonths } from '@/lib/calculations'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'

interface InvoicesPageProps {
  invoices: PurchaseInvoice[]
  setInvoices: (updater: (prev: PurchaseInvoice[]) => PurchaseInvoice[]) => void
  suppliers: Supplier[]
  items: Item[]
  currentFY: string
}

export default function InvoicesPage({ invoices, setInvoices, suppliers, items, currentFY }: InvoicesPageProps) {
  const [open, setOpen] = useState(false)
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([])
  const [editingInvoice, setEditingInvoice] = useState<PurchaseInvoice | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all')
  
  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  const fyMonths = getFYMonths(currentFY)
  
  const filteredInvoices = useMemo(() => {
    let result = fyInvoices
    
    if (selectedMonth !== 'all') {
      result = result.filter(inv => {
        const invDate = new Date(inv.invoiceDate)
        const invMonth = `${invDate.getFullYear()}-${String(invDate.getMonth() + 1).padStart(2, '0')}`
        return invMonth === selectedMonth
      })
    }
    
    if (selectedSupplier !== 'all') {
      result = result.filter(inv => inv.supplierId === selectedSupplier)
    }
    
    return result
  }, [fyInvoices, selectedMonth, selectedSupplier])
  
  const totalMT = filteredInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  const totalAmount = filteredInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)

  const addInvoiceItem = () => {
    if (items.length === 0) return
    
    setInvoiceItems(prev => [...prev, {
      itemId: items[0].id,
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
    const formData = new FormData(e.currentTarget)

    const totalQty = invoiceItems.reduce((sum, item) => sum + item.quantityMT, 0)
    const totalAmt = invoiceItems.reduce((sum, item) => sum + item.amount, 0)

    if (invoiceItems.length === 0) {
      alert('Please add at least one item to the invoice')
      return
    }

    if (totalQty <= 0 || totalAmt <= 0) {
      alert('Please enter valid quantities and rates')
      return
    }

    if (editingInvoice) {
      const updated: PurchaseInvoice = {
        ...editingInvoice,
        supplierId: formData.get('supplierId') as string,
        invoiceNo: formData.get('invoiceNo') as string,
        invoiceDate: formData.get('invoiceDate') as string,
        items: invoiceItems,
        quantityMT: totalQty,
        invoiceAmount: totalAmt,
      }
      setInvoices((prev) => prev.map(inv => inv.id === editingInvoice.id ? updated : inv))
    } else {
      const invoice: PurchaseInvoice = {
        id: `invoice-${Date.now()}`,
        supplierId: formData.get('supplierId') as string,
        invoiceNo: formData.get('invoiceNo') as string,
        invoiceDate: formData.get('invoiceDate') as string,
        items: invoiceItems,
        quantityMT: totalQty,
        invoiceAmount: totalAmt,
        fy: currentFY
      }
      setInvoices((prev) => [...prev, invoice])
    }

    setOpen(false)
    setInvoiceItems([])
    setEditingInvoice(null)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (newOpen) {
      setInvoiceItems([])
      setEditingInvoice(null)
    }
  }

  const handleEdit = (invoice: PurchaseInvoice) => {
    setEditingInvoice(invoice)
    setInvoiceItems(invoice.items || [])
    setOpen(true)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this invoice? This will affect all related calculations.')) {
      setInvoices((prev) => prev.filter(inv => inv.id !== id))
    }
  }

  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const itemMap = new Map(items.map(i => [i.id, i]))

  const totalInvoiceAmount = invoiceItems.reduce((sum, item) => sum + item.amount, 0)
  const totalInvoiceQty = invoiceItems.reduce((sum, item) => sum + item.quantityMT, 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Purchase Invoices</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Record all purchase transactions for {currentFY}
          </p>
        </div>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button disabled={suppliers.length === 0 || items.length === 0} size="sm">
              <Plus className="mr-1.5" size={16} />
              Add Invoice
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-5xl max-h-[95vh]">
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold">
                {editingInvoice ? 'Edit Invoice' : 'Add New Invoice'}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">Enter invoice header and add items</p>
            </DialogHeader>
            <ScrollArea className="max-h-[calc(95vh-140px)]">
              <form onSubmit={handleSubmit} className="space-y-6 pr-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="supplierId" className="text-sm font-medium">Supplier <span className="text-destructive">*</span></Label>
                    <Select name="supplierId" required defaultValue={editingInvoice?.supplierId}>
                      <SelectTrigger id="supplierId" className="h-11">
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
                    <Label htmlFor="invoiceNo" className="text-sm font-medium">Invoice Number <span className="text-destructive">*</span></Label>
                    <Input 
                      id="invoiceNo" 
                      name="invoiceNo"
                      defaultValue={editingInvoice?.invoiceNo}
                      placeholder="INV-001"
                      className="h-11"
                      required 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="invoiceDate" className="text-sm font-medium">Invoice Date <span className="text-destructive">*</span></Label>
                  <Input 
                    id="invoiceDate" 
                    name="invoiceDate" 
                    type="date"
                    defaultValue={editingInvoice?.invoiceDate}
                    className="h-11"
                    required 
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Invoice Items <span className="text-destructive">*</span></Label>
                    <Button 
                      type="button" 
                      size="sm" 
                      variant="ghost"
                      className="h-8 gap-1.5"
                      onClick={addInvoiceItem}
                      disabled={items.length === 0}
                    >
                      <Plus size={16} weight="bold" />
                      Add Item
                    </Button>
                  </div>

                  <div className="border border-border rounded-lg bg-card overflow-hidden">
                    <div className="max-h-[280px] overflow-y-auto">
                      <Table>
                        <TableHeader className="sticky top-0 bg-muted/30 z-10">
                          <TableRow className="hover:bg-muted/30">
                            <TableHead className="font-semibold">Item</TableHead>
                            <TableHead className="font-semibold w-[160px]">Quantity (MT)</TableHead>
                            <TableHead className="font-semibold w-[160px]">Rate (₹)</TableHead>
                            <TableHead className="font-semibold w-[160px]">Amount (₹)</TableHead>
                            <TableHead className="w-12"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {invoiceItems.map((invoiceItem, index) => (
                            <TableRow key={index}>
                              <TableCell className="p-2">
                                <Select 
                                  value={invoiceItem.itemId}
                                  onValueChange={(value) => updateInvoiceItem(index, 'itemId', value)}
                                >
                                  <SelectTrigger className="h-9 w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {items.map(item => (
                                      <SelectItem key={item.id} value={item.id}>
                                        {item.name} ({item.unit})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>

                              <TableCell className="p-2">
                                <Input 
                                  type="number"
                                  step="0.001"
                                  min="0"
                                  value={invoiceItem.quantityMT || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'quantityMT', e.target.value)}
                                  placeholder="0.000"
                                  className="h-9 font-mono text-right"
                                />
                              </TableCell>

                              <TableCell className="p-2">
                                <Input 
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={invoiceItem.rate || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'rate', e.target.value)}
                                  placeholder="0.00"
                                  className="h-9 font-mono text-right"
                                />
                              </TableCell>

                              <TableCell className="p-2">
                                <Input 
                                  type="text"
                                  value={formatCurrency(invoiceItem.amount)}
                                  disabled
                                  className="h-9 font-mono text-right bg-muted"
                                />
                              </TableCell>

                              <TableCell className="p-2 text-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => removeInvoiceItem(index)}
                                >
                                  <X size={18} />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                          
                          {invoiceItems.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                                <Receipt size={32} className="mx-auto mb-2 opacity-50" />
                                <p className="text-sm">No items added yet. Click "Add Item" above.</p>
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>

                  {invoiceItems.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border">
                      <div className="flex items-center justify-between text-sm px-2">
                        <div>
                          <span className="text-muted-foreground">Total Quantity (MT):</span>
                          <span className="ml-3 font-mono font-semibold">{formatMT(totalInvoiceQty)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground font-semibold">Total Invoice Amount:</span>
                          <span className="ml-3 font-mono font-bold text-lg">{formatCurrency(totalInvoiceAmount)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-4">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => handleOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1 bg-foreground text-background hover:bg-foreground/90" disabled={invoiceItems.length === 0}>
                    {editingInvoice ? 'Update Invoice' : 'Create Invoice'}
                  </Button>
                </div>
              </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

      {suppliers.length === 0 || items.length === 0 ? (
        <Card className="border-border">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Receipt size={40} className="text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground text-center max-w-md">
              {suppliers.length === 0 && items.length === 0 
                ? 'Please add suppliers and items first before creating invoices.'
                : suppliers.length === 0
                ? 'Please add suppliers first before creating invoices.'
                : 'Please add items first before creating invoices.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="bg-accent/5 border-accent/20">
            <CardContent className="pt-3 pb-3">
              <div className="flex gap-2.5">
                <Info size={18} className="text-accent mt-0.5 flex-shrink-0" />
                <div className="space-y-1 text-xs">
                  <p className="font-medium text-foreground">FIFO Allocation Updates Automatically</p>
                  <p className="text-muted-foreground leading-relaxed">
                    Adding an invoice with an earlier date will trigger complete FIFO recalculation. 
                    All existing payments and invoices are reprocessed chronologically, ensuring advances 
                    allocate to the earliest available invoices.
                  </p>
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
                  {filteredInvoices.length} invoice{filteredInvoices.length !== 1 ? 's' : ''}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card className="border-border">
              <CardContent className="pt-4 pb-4">
                <div className="text-xs text-muted-foreground mb-1">Total Quantity</div>
                <div className="text-xl font-mono font-semibold">{formatMT(totalMT)}</div>
              </CardContent>
            </Card>
            <Card className="border-border">
              <CardContent className="pt-4 pb-4">
                <div className="text-xs text-muted-foreground mb-1">Total Amount</div>
                <div className="text-xl font-mono font-semibold">{formatCurrency(totalAmount)}</div>
              </CardContent>
            </Card>
          </div>

          {filteredInvoices.length === 0 ? (
            <Card className="border-border">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Receipt size={40} className="text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground text-center">
                  No invoices found for the selected month.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/30">
                      <TableRow className="hover:bg-muted/30">
                        <TableHead className="h-9 text-xs font-semibold">Invoice No</TableHead>
                        <TableHead className="h-9 text-xs font-semibold">Supplier</TableHead>
                        <TableHead className="h-9 text-xs font-semibold">Date</TableHead>
                        <TableHead className="h-9 text-xs font-semibold">Items</TableHead>
                        <TableHead className="h-9 text-xs font-semibold text-right">Quantity</TableHead>
                        <TableHead className="h-9 text-xs font-semibold text-right">Amount</TableHead>
                        <TableHead className="h-9 w-[80px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInvoices
                        .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime())
                        .map(invoice => {
                          const supplier = supplierMap.get(invoice.supplierId)
                          const itemNames = (invoice.items || [])
                            .map(item => itemMap.get(item.itemId)?.name || 'Unknown')
                            .join(', ')
                          
                          return (
                            <TableRow key={invoice.id} className="hover:bg-muted/20">
                              <TableCell className="text-xs font-medium">{invoice.invoiceNo}</TableCell>
                              <TableCell className="text-xs">{supplier?.name || 'Unknown'}</TableCell>
                              <TableCell className="text-xs font-mono">{new Date(invoice.invoiceDate).toLocaleDateString()}</TableCell>
                              <TableCell className="text-xs max-w-[200px] truncate" title={itemNames}>
                                {itemNames || 'No items'}
                              </TableCell>
                              <TableCell className="text-xs font-mono text-right">{formatMT(invoice.quantityMT)}</TableCell>
                              <TableCell className="text-xs font-mono text-right">{formatCurrency(invoice.invoiceAmount)}</TableCell>
                              <TableCell className="text-xs">
                                <div className="flex items-center gap-1 justify-end">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                    onClick={() => handleEdit(invoice)}
                                  >
                                    <PencilSimple size={16} />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                    onClick={() => handleDelete(invoice.id)}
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
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}