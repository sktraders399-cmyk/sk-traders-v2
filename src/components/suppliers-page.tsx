import { useState } from 'react'
import { Supplier, PaymentCDRule, InvoiceCloseCDRule, FixedScheme } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Trash, Building } from '@phosphor-icons/react'
import { formatCurrency } from '@/lib/calculations'

interface SuppliersPageProps {
  suppliers: Supplier[]
  setSuppliers: (updater: (prev: Supplier[]) => Supplier[]) => void
}

export default function SuppliersPage({ suppliers, setSuppliers }: SuppliersPageProps) {
  const [open, setOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    const paymentCDRules: PaymentCDRule[] = []
    const paymentCDCount = parseInt(formData.get('paymentCDCount') as string) || 0
    for (let i = 0; i < paymentCDCount; i++) {
      paymentCDRules.push({
        minDays: parseInt(formData.get(`paymentCD${i}MinDays`) as string) || 0,
        maxDays: parseInt(formData.get(`paymentCD${i}MaxDays`) as string) || 0,
        percentageRate: parseFloat(formData.get(`paymentCD${i}Rate`) as string) || 0
      })
    }

    const invoiceCloseCDRules: InvoiceCloseCDRule[] = []
    const invoiceCloseCDCount = parseInt(formData.get('invoiceCloseCDCount') as string) || 0
    for (let i = 0; i < invoiceCloseCDCount; i++) {
      invoiceCloseCDRules.push({
        minDays: parseInt(formData.get(`invoiceCloseCD${i}MinDays`) as string) || 0,
        maxDays: parseInt(formData.get(`invoiceCloseCD${i}MaxDays`) as string) || 0,
        ratePerMT: parseFloat(formData.get(`invoiceCloseCD${i}Rate`) as string) || 0
      })
    }

    const fixedSchemes: FixedScheme[] = []
    const fixedSchemeCount = parseInt(formData.get('fixedSchemeCount') as string) || 0
    for (let i = 0; i < fixedSchemeCount; i++) {
      fixedSchemes.push({
        id: `scheme-${Date.now()}-${i}`,
        ratePerMT: parseFloat(formData.get(`fixedScheme${i}Rate`) as string) || 0,
        fromDate: formData.get(`fixedScheme${i}FromDate`) as string,
        toDate: formData.get(`fixedScheme${i}ToDate`) as string
      })
    }

    const annualTargetMT = parseFloat(formData.get('annualTargetMT') as string) || 0
    const annualTargetRate = parseFloat(formData.get('annualTargetRate') as string) || 0

    const supplier: Supplier = {
      id: editingSupplier?.id || `supplier-${Date.now()}`,
      name: formData.get('name') as string,
      paymentCDRules,
      invoiceCloseCDRules,
      fixedSchemes,
      annualTarget: annualTargetMT > 0 ? {
        targetMT: annualTargetMT,
        ratePerMT: annualTargetRate
      } : undefined
    }

    if (editingSupplier) {
      setSuppliers((prev) => prev.map(s => s.id === editingSupplier.id ? supplier : s))
    } else {
      setSuppliers((prev) => [...prev, supplier])
    }

    setOpen(false)
    setEditingSupplier(null)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this supplier?')) {
      setSuppliers((prev) => prev.filter(s => s.id !== id))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Suppliers</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage supplier master data and discount configurations
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingSupplier(null)}>
              <Plus className="mr-2" size={18} />
              Add Supplier
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
              </DialogTitle>
            </DialogHeader>
            <SupplierForm 
              onSubmit={handleSubmit} 
              supplier={editingSupplier}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {suppliers.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Building size={48} className="text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-center">
                No suppliers yet. Add your first supplier to get started.
              </p>
            </CardContent>
          </Card>
        ) : (
          suppliers.map(supplier => (
            <Card key={supplier.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-xl">{supplier.name}</CardTitle>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setEditingSupplier(supplier)
                        setOpen(true)
                      }}
                    >
                      Edit
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={() => handleDelete(supplier.id)}
                    >
                      <Trash size={16} />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {supplier.paymentCDRules && supplier.paymentCDRules.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Payment CD Rules (% on Payment Amount)</h4>
                    <div className="space-y-1 text-sm">
                      {supplier.paymentCDRules.map((rule, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          {rule.minDays}-{rule.maxDays} days: {rule.percentageRate}%
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {supplier.invoiceCloseCDRules && supplier.invoiceCloseCDRules.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Invoice Close CD Rules</h4>
                    <div className="space-y-1 text-sm">
                      {supplier.invoiceCloseCDRules.map((rule, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          {rule.minDays}-{rule.maxDays} days: {formatCurrency(rule.ratePerMT)}/MT
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {supplier.fixedSchemes && supplier.fixedSchemes.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Fixed Schemes</h4>
                    <div className="space-y-1 text-sm">
                      {supplier.fixedSchemes.map((scheme, idx) => (
                        <div key={idx} className="text-muted-foreground">
                          {formatCurrency(scheme.ratePerMT)}/MT ({scheme.fromDate} to {scheme.toDate})
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {supplier.annualTarget && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Annual Target</h4>
                    <div className="text-sm text-muted-foreground">
                      {supplier.annualTarget.targetMT} MT @ {formatCurrency(supplier.annualTarget.ratePerMT)}/MT
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

function SupplierForm({ onSubmit, supplier }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void, supplier: Supplier | null }) {
  const [paymentCDCount, setPaymentCDCount] = useState(supplier?.paymentCDRules?.length || 0)
  const [invoiceCloseCDCount, setInvoiceCloseCDCount] = useState(supplier?.invoiceCloseCDRules?.length || 0)
  const [fixedSchemeCount, setFixedSchemeCount] = useState(supplier?.fixedSchemes?.length || 0)

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <input type="hidden" name="paymentCDCount" value={paymentCDCount} />
      <input type="hidden" name="invoiceCloseCDCount" value={invoiceCloseCDCount} />
      <input type="hidden" name="fixedSchemeCount" value={fixedSchemeCount} />

      <div className="space-y-2">
        <Label htmlFor="name">Supplier Name</Label>
        <Input 
          id="name" 
          name="name" 
          defaultValue={supplier?.name}
          required 
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Payment CD Rules (% on Payment Amount)</Label>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => setPaymentCDCount(paymentCDCount + 1)}
          >
            <Plus size={16} />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Payment CD is always calculated as a percentage of the payment amount, not per MT</p>
        {Array.from({ length: paymentCDCount }).map((_, idx) => (
          <div key={idx} className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Min Days</Label>
              <Input 
                name={`paymentCD${idx}MinDays`}
                type="number"
                defaultValue={supplier?.paymentCDRules[idx]?.minDays}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">Max Days</Label>
              <Input 
                name={`paymentCD${idx}MaxDays`}
                type="number"
                defaultValue={supplier?.paymentCDRules[idx]?.maxDays}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">Percentage (%)</Label>
              <Input 
                name={`paymentCD${idx}Rate`}
                type="number"
                step="0.01"
                defaultValue={supplier?.paymentCDRules[idx]?.percentageRate}
              />
            </div>
            {paymentCDCount > 1 && (
              <Button 
                type="button" 
                variant="ghost" 
                size="sm"
                onClick={() => setPaymentCDCount(paymentCDCount - 1)}
              >
                <Trash size={16} />
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Invoice Close CD Rules (Optional)</Label>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => setInvoiceCloseCDCount(invoiceCloseCDCount + 1)}
          >
            <Plus size={16} />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Invoice Close CD is calculated per MT based on days to close the invoice</p>
        {Array.from({ length: invoiceCloseCDCount }).map((_, idx) => (
          <div key={idx} className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Min Days</Label>
              <Input 
                name={`invoiceCloseCD${idx}MinDays`}
                type="number"
                defaultValue={supplier?.invoiceCloseCDRules[idx]?.minDays}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">Max Days</Label>
              <Input 
                name={`invoiceCloseCD${idx}MaxDays`}
                type="number"
                defaultValue={supplier?.invoiceCloseCDRules[idx]?.maxDays}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">Rate/MT (₹)</Label>
              <Input 
                name={`invoiceCloseCD${idx}Rate`}
                type="number"
                step="0.01"
                defaultValue={supplier?.invoiceCloseCDRules[idx]?.ratePerMT}
              />
            </div>
            {invoiceCloseCDCount > 1 && (
              <Button 
                type="button" 
                variant="ghost" 
                size="sm"
                onClick={() => setInvoiceCloseCDCount(invoiceCloseCDCount - 1)}
              >
                <Trash size={16} />
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Fixed Schemes (Optional)</Label>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => setFixedSchemeCount(fixedSchemeCount + 1)}
          >
            <Plus size={16} />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Fixed discount schemes based on date ranges</p>
        {Array.from({ length: fixedSchemeCount }).map((_, idx) => (
          <div key={idx} className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Rate/MT (₹)</Label>
              <Input 
                name={`fixedScheme${idx}Rate`}
                type="number"
                step="0.01"
                defaultValue={supplier?.fixedSchemes[idx]?.ratePerMT}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">From Date</Label>
              <Input 
                name={`fixedScheme${idx}FromDate`}
                type="date"
                defaultValue={supplier?.fixedSchemes[idx]?.fromDate}
              />
            </div>
            <div className="flex-1">
              <Label className="text-xs">To Date</Label>
              <Input 
                name={`fixedScheme${idx}ToDate`}
                type="date"
                defaultValue={supplier?.fixedSchemes[idx]?.toDate}
              />
            </div>
            {fixedSchemeCount > 1 && (
              <Button 
                type="button" 
                variant="ghost" 
                size="sm"
                onClick={() => setFixedSchemeCount(Math.max(0, fixedSchemeCount - 1))}
              >
                <Trash size={16} />
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <Label>Annual Target (Optional)</Label>
        <div className="flex gap-2">
          <div className="flex-1">
            <Label className="text-xs">Target MT</Label>
            <Input 
              name="annualTargetMT"
              type="number"
              step="0.01"
              defaultValue={supplier?.annualTarget?.targetMT}
            />
          </div>
          <div className="flex-1">
            <Label className="text-xs">Rate/MT (₹)</Label>
            <Input 
              name="annualTargetRate"
              type="number"
              step="0.01"
              defaultValue={supplier?.annualTarget?.ratePerMT}
            />
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full">
        {supplier ? 'Update Supplier' : 'Add Supplier'}
      </Button>
    </form>
  )
}
