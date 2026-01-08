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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Purchase Invoices</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Record all purchase transactions for {currentFY}
          </p>
        </div>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button disabled={suppliers.length === 0 || items.length === 0}>
              <Plus className="mr-2" size={18} />
              Add Invoice
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>Add New Purchase Invoice</DialogTitle>
            </DialogHeader>
            <ScrollArea className="max-h-[calc(90vh-120px)]">
              <form onSubmit={handleSubmit} className="space-y-6 pr-4">
                <div className="grid grid-cols-2 gap-4">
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
                    <Label htmlFor="invoiceNo">Invoice Number</Label>
                    <Input 
                      id="invoiceNo" 
                      name="invoiceNo" 
                      required 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="invoiceDate">Invoice Date</Label>
                  <Input 
                    id="invoiceDate" 
                    name="invoiceDate" 
                    type="date"
                    required 
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>Invoice Items</Label>
                    <Button 
                      type="button" 
                      size="sm" 
                      variant="outline"
                      onClick={addInvoiceItem}
                      disabled={items.length === 0}
                    >
                      <Plus size={16} className="mr-1" />
                      Add Item
                    </Button>
                  </div>

                  {invoiceItems.length === 0 ? (
                    <Card>
                      <CardContent className="flex flex-col items-center justify-center py-8">
                        <Receipt size={32} className="text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">
                          No items added. Click "Add Item" to begin.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-3">
                      {invoiceItems.map((invoiceItem, index) => (
                        <Card key={index}>
                          <CardContent className="pt-4">
                            <div className="grid grid-cols-[1fr,1fr,1fr,auto] gap-3 items-end">
                              <div className="space-y-2">
                                <Label className="text-xs">Item</Label>
                                <Select 
                                  value={invoiceItem.itemId}
                                  onValueChange={(value) => updateInvoiceItem(index, 'itemId', value)}
                                >
                                  <SelectTrigger>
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

                              <div className="space-y-2">
                                <Label className="text-xs">Quantity (MT)</Label>
                                <Input 
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={invoiceItem.quantityMT || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'quantityMT', e.target.value)}
                                  placeholder="0.00"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label className="text-xs">Rate (₹/MT)</Label>
                                <Input 
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={invoiceItem.rate || ''}
                                  onChange={(e) => updateInvoiceItem(index, 'rate', e.target.value)}
                                  placeholder="0.00"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label className="text-xs">Amount</Label>
                                <div className="flex items-center gap-2">
                                  <Input 
                                    type="text"
                                    value={formatCurrency(invoiceItem.amount)}
                                    disabled
                                    className="font-mono"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeInvoiceItem(index)}
                                  >
                                    <X size={16} className="text-destructive" />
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
                  <Card className="bg-accent/10 border-accent">
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">Total Quantity</div>
                          <div className="text-xl font-mono font-semibold">{formatMT(totalInvoiceQty)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">Total Amount</div>
                          <div className="text-xl font-mono font-semibold">{formatCurrency(totalInvoiceAmount)}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Button type="submit" className="w-full" disabled={invoiceItems.length === 0}>
                  Add Invoice
                </Button>
              </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

      {suppliers.length === 0 || items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Receipt size={48} className="text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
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
          <Card className="bg-accent/10 border-accent/20">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <Info size={20} className="text-accent mt-0.5 flex-shrink-0" />
                <div className="space-y-2 text-sm">
                  <p className="font-medium text-foreground">FIFO Allocation Updates Automatically</p>
                  <p className="text-muted-foreground">
                    Adding an invoice with an earlier date will trigger complete FIFO recalculation. 
                    All existing payments and invoices are reprocessed chronologically, ensuring advances 
                    allocate to the earliest available invoices.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Total Quantity</div>
                <div className="text-2xl font-mono font-semibold">{formatMT(totalMT)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Total Amount</div>
                <div className="text-2xl font-mono font-semibold">{formatCurrency(totalAmount)}</div>
              </CardContent>
            </Card>
          </div>

          {fyInvoices.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Receipt size={48} className="text-muted-foreground mb-4" />
                <p className="text-muted-foreground text-center">
                  No invoices yet. Add your first purchase invoice.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice No</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-[80px]"></TableHead>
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
                          <TableRow key={invoice.id}>
                            <TableCell className="font-medium">{invoice.invoiceNo}</TableCell>
                            <TableCell>{supplier?.name || 'Unknown'}</TableCell>
                            <TableCell>{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                              {itemNames}
                            </TableCell>
                            <TableCell className="text-right font-mono">{formatMT(invoice.quantityMT)}</TableCell>
                            <TableCell className="text-right font-mono">{formatCurrency(invoice.invoiceAmount)}</TableCell>
                            <TableCell>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => handleDelete(invoice.id)}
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
