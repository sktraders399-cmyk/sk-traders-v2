import { useState } from 'react'
import { SalesInvoice, Customer, Item, InvoiceItem } from '@/lib/types'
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

interface SalesInvoicesPageProps {
  salesInvoices: SalesInvoice[]
  setSalesInvoices: (updater: (prev: SalesInvoice[]) => SalesInvoice[]) => void
  customers: Customer[]
  items: Item[]
  currentFY: string
}

export default function SalesInvoicesPage({ salesInvoices, setSalesInvoices, customers, items, currentFY }: SalesInvoicesPageProps) {
  const [open, setOpen] = useState(false)
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([])
  
  const fyInvoices = salesInvoices.filter(inv => inv.fy === currentFY)
  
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
    setOpen(false)
    setInvoiceItems([])
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      setInvoiceItems([])
    }
  }

  const deleteInvoice = (id: string) => {
    if (confirm('Are you sure you want to delete this sales invoice?')) {
      setSalesInvoices((prev) => prev.filter((inv) => inv.id !== id))
    }
  }

  const getCustomerName = (customerId: string) => {
    return customers.find(c => c.id === customerId)?.name || 'Unknown'
  }

  const getItemName = (itemId: string) => {
    return items.find(i => i.id === itemId)?.name || 'Unknown'
  }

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
                <Button disabled={customers.length === 0 || items.length === 0}>
                  <Plus size={18} weight="bold" />
                  Add Sales Invoice
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-5xl max-h-[90vh]">
                <DialogHeader>
                  <DialogTitle>Add Sales Invoice</DialogTitle>
                </DialogHeader>
                <ScrollArea className="max-h-[calc(90vh-8rem)] pr-4">
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="customerId">Customer *</Label>
                        <Select name="customerId" required>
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

                      <div className="space-y-2">
                        <Label htmlFor="invoiceNo">Invoice No *</Label>
                        <Input
                          id="invoiceNo"
                          name="invoiceNo"
                          placeholder="e.g., SI-001"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="invoiceDate">Invoice Date *</Label>
                        <Input
                          id="invoiceDate"
                          name="invoiceDate"
                          type="date"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <Label className="text-base font-semibold">Invoice Items</Label>
                        <Button type="button" variant="outline" size="sm" onClick={addInvoiceItem}>
                          <Plus size={16} weight="bold" />
                          Add Item
                        </Button>
                      </div>

                      {invoiceItems.length === 0 ? (
                        <div className="border border-dashed border-border rounded-lg p-8 text-center text-muted-foreground">
                          <Info size={32} weight="duotone" className="mx-auto mb-2 opacity-50" />
                          <p>No items added yet. Click "Add Item" to start.</p>
                        </div>
                      ) : (
                        <div className="border border-border rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead className="font-semibold">Item</TableHead>
                                <TableHead className="font-semibold">Quantity (MT)</TableHead>
                                <TableHead className="font-semibold">Rate (₹/MT)</TableHead>
                                <TableHead className="font-semibold">Amount (₹)</TableHead>
                                <TableHead className="text-center font-semibold w-20">Action</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {invoiceItems.map((item, index) => (
                                <TableRow key={index}>
                                  <TableCell>
                                    <Select 
                                      value={item.itemId}
                                      onValueChange={(value) => updateInvoiceItem(index, 'itemId', value)}
                                    >
                                      <SelectTrigger>
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {items.map((itm) => (
                                          <SelectItem key={itm.id} value={itm.id}>
                                            {itm.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </TableCell>
                                  <TableCell>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.quantityMT || ''}
                                      onChange={(e) => updateInvoiceItem(index, 'quantityMT', e.target.value)}
                                      placeholder="0.00"
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.rate || ''}
                                      onChange={(e) => updateInvoiceItem(index, 'rate', e.target.value)}
                                      placeholder="0.00"
                                    />
                                  </TableCell>
                                  <TableCell className="font-mono font-medium">
                                    {formatCurrency(item.amount)}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => removeInvoiceItem(index)}
                                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                    >
                                      <X size={16} weight="bold" />
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                              <TableRow className="bg-muted/30 font-semibold">
                                <TableCell>Total</TableCell>
                                <TableCell className="font-mono">
                                  {formatMT(invoiceItems.reduce((sum, item) => sum + item.quantityMT, 0))}
                                </TableCell>
                                <TableCell></TableCell>
                                <TableCell className="font-mono">
                                  {formatCurrency(invoiceItems.reduce((sum, item) => sum + item.amount, 0))}
                                </TableCell>
                                <TableCell></TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-3 justify-end pt-4 border-t">
                      <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                        Cancel
                      </Button>
                      <Button type="submit">Save Sales Invoice</Button>
                    </div>
                  </form>
                </ScrollArea>
              </DialogContent>
            </Dialog>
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
                    fyInvoices.map((invoice) => (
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
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteInvoice(invoice.id)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash size={16} weight="bold" />
                          </Button>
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
