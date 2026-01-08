import { useState } from 'react'
import { PurchaseInvoice, Supplier } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Receipt, Trash } from '@phosphor-icons/react'
import { formatCurrency, formatMT } from '@/lib/calculations'

interface InvoicesPageProps {
  invoices: PurchaseInvoice[]
  setInvoices: (updater: (prev: PurchaseInvoice[]) => PurchaseInvoice[]) => void
  suppliers: Supplier[]
  currentFY: string
}

export default function InvoicesPage({ invoices, setInvoices, suppliers, currentFY }: InvoicesPageProps) {
  const [open, setOpen] = useState(false)
  
  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  
  const totalMT = fyInvoices.reduce((sum, inv) => sum + inv.quantityMT, 0)
  const totalAmount = fyInvoices.reduce((sum, inv) => sum + inv.invoiceAmount, 0)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)

    const invoice: PurchaseInvoice = {
      id: `invoice-${Date.now()}`,
      supplierId: formData.get('supplierId') as string,
      invoiceNo: formData.get('invoiceNo') as string,
      invoiceDate: formData.get('invoiceDate') as string,
      quantityMT: parseFloat(formData.get('quantityMT') as string),
      invoiceAmount: parseFloat(formData.get('invoiceAmount') as string),
      fy: currentFY
    }

    setInvoices((prev) => [...prev, invoice])
    setOpen(false)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this invoice? This will affect all related calculations.')) {
      setInvoices((prev) => prev.filter(inv => inv.id !== id))
    }
  }

  const supplierMap = new Map(suppliers.map(s => [s.id, s]))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Purchase Invoices</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Record all purchase transactions for {currentFY}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button disabled={suppliers.length === 0}>
              <Plus className="mr-2" size={18} />
              Add Invoice
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Purchase Invoice</DialogTitle>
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
                <Label htmlFor="invoiceNo">Invoice Number</Label>
                <Input 
                  id="invoiceNo" 
                  name="invoiceNo" 
                  required 
                />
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

              <div className="space-y-2">
                <Label htmlFor="quantityMT">Quantity (MT)</Label>
                <Input 
                  id="quantityMT" 
                  name="quantityMT" 
                  type="number"
                  step="0.01"
                  required 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="invoiceAmount">Invoice Amount (₹)</Label>
                <Input 
                  id="invoiceAmount" 
                  name="invoiceAmount" 
                  type="number"
                  step="0.01"
                  required 
                />
              </div>

              <Button type="submit" className="w-full">
                Add Invoice
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {suppliers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Receipt size={48} className="text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
              Please add suppliers first before creating invoices.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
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
                        return (
                          <TableRow key={invoice.id}>
                            <TableCell className="font-medium">{invoice.invoiceNo}</TableCell>
                            <TableCell>{supplier?.name || 'Unknown'}</TableCell>
                            <TableCell>{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</TableCell>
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
