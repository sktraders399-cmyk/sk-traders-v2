import { useState } from 'react'
import { PurchaseInvoice, Supplier, Item, InvoiceItem } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Receipt, Trash, X, Info } from '@phosphor-icons/react'
import { formatCurrency, formatMT } from '@/lib/calculations'
import { ScrollArea } from '@/components/ui/scroll-area'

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
  
  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  
  const totalMT = fyInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  const totalAmount = fyInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)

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
    setOpen(false)
    setInvoiceItems([])
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (newOpen) {
      setInvoiceItems([])
    }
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
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle className="text-lg">Add New Purchase Invoice</DialogTitle>
            </DialogHeader>
            <ScrollArea className="max-h-[calc(90vh-120px)]">
              <form onSubmit={handleSubmit} className="space-y-5 pr-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="supplierId" className="text-xs font-medium">Supplier <span className="text-destructive">*</span></Label>
                    <Select name="supplierId" required>
                      <SelectTrigger id="supplierId" className="h-9 text-sm">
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

                  <div className="space-y-1.5">
                    <Label htmlFor="invoiceNo" className="text-xs font-medium">Invoice Number <span className="text-destructive">*</span></Label>
                    <Input 
                      id="invoiceNo" 
                      name="invoiceNo"
                      className="h-9 text-sm"
                      required 
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="invoiceDate" className="text-xs font-medium">Invoice Date <span className="text-destructive">*</span></Label>
                  <Input 
                    id="invoiceDate" 
                    name="invoiceDate" 
                    type="date"
                    className="h-9 text-sm"
                    required 
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Invoice Items <span className="text-destructive">*</span></Label>
                    <Button 
                      type="button" 
                      size="sm" 
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={addInvoiceItem}
                      disabled={items.length === 0}
                    >
                      <Plus size={14} className="mr-1" />
                      Add Item
                    </Button>
                  </div>

                  {invoiceItems.length === 0 ? (
                    <Card className="border-border">
                      <CardContent className="flex flex-col items-center justify-center py-8">
                        <Receipt size={28} className="text-muted-foreground mb-2" />
                        <p className="text-xs text-muted-foreground">
                          No items added. Click "Add Item" to begin.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-2">
                      {invoiceItems.map((invoiceItem, index) => (
                        <Card key={index} className="border-border bg-muted/20">
                          <CardContent className="pt-3 pb-3">
                            <div className="grid grid-cols-[1fr,1fr,1fr,auto] gap-2 items-end">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium">Item</Label>
                                <Select 
                                  value={invoiceItem.itemId}
                                  onValueChange={(value) => updateInvoiceItem(index, 'itemId', value)}
                                >
                                  <SelectTrigger className="h-8 text-xs">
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
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium">Quantity (MT)</Label>
                                <Input 
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={invoiceItem.quantityMT || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'quantityMT', e.target.value)}
                                  placeholder="0.00"
                                  className="h-8 text-xs font-mono"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium">Rate (₹/MT)</Label>
                                <Input 
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={invoiceItem.rate || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'rate', e.target.value)}
                                  placeholder="0.00"
                                  className="h-8 text-xs font-mono"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium">Amount</Label>
                                <div className="flex items-center gap-1">
                                  <Input 
                                    type="text"
                                    value={formatCurrency(invoiceItem.amount)}
                                    disabled
                                    className="h-8 text-xs font-mono"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    onClick={() => removeInvoiceItem(index)}
                                  >
                                    <X size={14} />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                {invoiceItems.length > 0 && (
                  <Card className="bg-accent/5 border-accent/20">
                    <CardContent className="pt-3 pb-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div className="text-[11px] text-muted-foreground mb-0.5">Total Quantity</div>
                          <div className="text-lg font-mono font-semibold">{formatMT(totalInvoiceQty)}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-muted-foreground mb-0.5">Total Amount</div>
                          <div className="text-lg font-mono font-semibold">{formatCurrency(totalInvoiceAmount)}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Button type="submit" size="sm" className="w-full" disabled={invoiceItems.length === 0}>
                  Add Invoice
                </Button>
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

          {fyInvoices.length === 0 ? (
            <Card className="border-border">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Receipt size={40} className="text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground text-center">
                  No invoices yet. Add your first purchase invoice.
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
                        <TableHead className="h-9 w-[60px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {fyInvoices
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
                              <TableCell className="text-xs">{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</TableCell>
                              <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                                {itemNames}
                              </TableCell>
                              <TableCell className="text-xs text-right font-mono">{formatMT(invoice.quantityMT)}</TableCell>
                              <TableCell className="text-xs text-right font-mono">{formatCurrency(invoice.invoiceAmount)}</TableCell>
                              <TableCell>
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDelete(invoice.id)}
                                >
                                  <Trash size={14} />
                                </Button>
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
