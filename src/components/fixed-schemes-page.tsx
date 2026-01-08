import { useState } from 'react'
import { FixedScheme, Supplier } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Trash, Tag } from '@phosphor-icons/react'
import { formatCurrency } from '@/lib/calculations'
import { toast } from 'sonner'

interface FixedSchemesPageProps {
  fixedSchemes: FixedScheme[]
  setFixedSchemes: (updater: (prev: FixedScheme[]) => FixedScheme[]) => void
  suppliers: Supplier[]
}

export default function FixedSchemesPage({ fixedSchemes, setFixedSchemes, suppliers }: FixedSchemesPageProps) {
  const [open, setOpen] = useState(false)
  const [editingScheme, setEditingScheme] = useState<FixedScheme | null>(null)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    const supplierId = formData.get('supplierId') as string
    const schemeName = formData.get('schemeName') as string
    const ratePerMT = parseFloat(formData.get('ratePerMT') as string)
    const fromDate = formData.get('fromDate') as string
    const toDate = formData.get('toDate') as string

    if (!supplierId || !schemeName || !ratePerMT || !fromDate || !toDate) {
      toast.error('Please fill all required fields')
      return
    }

    if (new Date(fromDate) > new Date(toDate)) {
      toast.error('From Date must be before To Date')
      return
    }

    const scheme: FixedScheme = {
      id: editingScheme?.id || `scheme-${Date.now()}`,
      supplierId,
      schemeName,
      ratePerMT,
      fromDate,
      toDate
    }

    if (editingScheme) {
      setFixedSchemes((prev) => prev.map(s => s.id === editingScheme.id ? scheme : s))
      toast.success('Fixed scheme updated successfully')
    } else {
      setFixedSchemes((prev) => [...prev, scheme])
      toast.success('Fixed scheme added successfully')
    }

    setOpen(false)
    setEditingScheme(null)
  }

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this fixed scheme? This will affect all discount calculations.')) {
      setFixedSchemes((prev) => prev.filter(s => s.id !== id))
      toast.success('Fixed scheme deleted successfully')
    }
  }

  const getSupplierName = (supplierId: string) => {
    return suppliers.find(s => s.id === supplierId)?.name || 'Unknown Supplier'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Fixed Schemes</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage fixed discount schemes by supplier and date range
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingScheme(null)}>
              <Plus className="mr-2" size={18} />
              Add Fixed Scheme
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingScheme ? 'Edit Fixed Scheme' : 'Add New Fixed Scheme'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="supplierId">Supplier *</Label>
                <Select name="supplierId" defaultValue={editingScheme?.supplierId} required>
                  <SelectTrigger>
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
                <Label htmlFor="schemeName">Scheme Name *</Label>
                <Input 
                  id="schemeName" 
                  name="schemeName" 
                  defaultValue={editingScheme?.schemeName}
                  placeholder="e.g. Summer Discount, Bulk Purchase Scheme"
                  required 
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fromDate">From Date *</Label>
                  <Input 
                    id="fromDate" 
                    name="fromDate" 
                    type="date"
                    defaultValue={editingScheme?.fromDate}
                    required 
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="toDate">To Date *</Label>
                  <Input 
                    id="toDate" 
                    name="toDate" 
                    type="date"
                    defaultValue={editingScheme?.toDate}
                    required 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ratePerMT">Discount Rate (₹/MT) *</Label>
                <Input 
                  id="ratePerMT" 
                  name="ratePerMT" 
                  type="number"
                  step="0.01"
                  defaultValue={editingScheme?.ratePerMT}
                  placeholder="0.00"
                  required 
                />
              </div>

              <div className="flex gap-2 justify-end pt-4">
                <Button type="button" variant="outline" onClick={() => {
                  setOpen(false)
                  setEditingScheme(null)
                }}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingScheme ? 'Update' : 'Add'} Scheme
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">All Fixed Schemes</CardTitle>
        </CardHeader>
        <CardContent>
          {fixedSchemes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Tag size={48} className="text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-center">
                No fixed schemes yet. Add your first scheme to get started.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Scheme Name</TableHead>
                    <TableHead>From Date</TableHead>
                    <TableHead>To Date</TableHead>
                    <TableHead className="text-right">Rate/MT</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fixedSchemes.map(scheme => (
                    <TableRow key={scheme.id}>
                      <TableCell className="font-medium">
                        {getSupplierName(scheme.supplierId)}
                      </TableCell>
                      <TableCell>{scheme.schemeName}</TableCell>
                      <TableCell>{scheme.fromDate}</TableCell>
                      <TableCell>{scheme.toDate}</TableCell>
                      <TableCell className="text-right font-mono">
                        {formatCurrency(scheme.ratePerMT)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              setEditingScheme(scheme)
                              setOpen(true)
                            }}
                          >
                            Edit
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleDelete(scheme.id)}
                          >
                            <Trash size={16} className="text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
