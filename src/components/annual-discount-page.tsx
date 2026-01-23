import { useState, useMemo } from 'react'
import { ReceivedDiscount, Supplier, PurchaseInvoice } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Target, Trash, FilePdf, FileText, FileXls } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { 
  formatCurrency,
  formatMT,
  calculateExpectedAnnualDiscounts,
  calculateAnnualDiscountAllocations,
  calculatePendingAnnualDiscounts,
  getFYDateRange,
  formatDateForInput,
  isDateInFY
} from '@/lib/calculations'
import { exportAnnualDiscountPDF, exportPendingStatementPDF } from '@/lib/pdf-export'
import { exportAnnualDiscountToExcel } from '@/lib/excel-export'

interface AnnualDiscountPageProps {
  suppliers: Supplier[]
  invoices: PurchaseInvoice[]
  receivedDiscounts: ReceivedDiscount[]
  setReceivedDiscounts: (updater: (prev: ReceivedDiscount[]) => ReceivedDiscount[]) => void
  currentFY: string
  businessName?: string
  isLocked?: boolean
}

export default function AnnualDiscountPage({
  suppliers,
  invoices,
  receivedDiscounts,
  setReceivedDiscounts,
  currentFY,
  businessName,
  isLocked = false
}: AnnualDiscountPageProps) {
  const [open, setOpen] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all')

  const fyInvoices = invoices.filter(inv => inv.fy === currentFY)
  const fyReceivedAnnual = receivedDiscounts.filter(rd => rd.fy === currentFY && rd.type === 'annual')

  const expectedAnnual = useMemo(() => 
    calculateExpectedAnnualDiscounts(fyInvoices, suppliers),
    [fyInvoices, suppliers]
  )

  const { allocations: annualAllocations, receivedStatus } = useMemo(() => 
    calculateAnnualDiscountAllocations(fyReceivedAnnual, expectedAnnual),
    [fyReceivedAnnual, expectedAnnual]
  )

  const pendingAnnual = useMemo(() => 
    calculatePendingAnnualDiscounts(expectedAnnual, annualAllocations),
    [expectedAnnual, annualAllocations]
  )

  const filteredExpected = expectedAnnual.filter(exp => {
    if (selectedSupplier !== 'all' && exp.supplierId !== selectedSupplier) return false
    return true
  })

  const filteredPending = pendingAnnual.filter(pd => {
    if (selectedSupplier !== 'all' && pd.supplierId !== selectedSupplier) return false
    return true
  })

  const filteredReceived = fyReceivedAnnual.filter(rd => {
    if (selectedSupplier !== 'all' && rd.supplierId !== selectedSupplier) return false
    return true
  })

  const totalExpected = filteredExpected.reduce((sum, exp) => sum + exp.expectedAmount, 0)
  const totalReceived = filteredReceived.reduce((sum, rd) => sum + rd.amount, 0)
  
  const totalAllocated = filteredReceived.reduce((sum, rd) => {
    const status = receivedStatus.get(rd.id)
    return sum + (status?.allocated || 0)
  }, 0)
  
  const totalAdvance = filteredReceived.reduce((sum, rd) => {
    const status = receivedStatus.get(rd.id)
    return sum + (status?.advance || 0)
  }, 0)
  
  const totalPending = filteredPending.reduce((sum, pd) => sum + pd.pendingAmount, 0)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    
    if (isLocked) {
      toast.error('Cannot save in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    
    const formData = new FormData(e.currentTarget)
    const discountReceivedDate = formData.get('discountReceivedDate') as string

    if (!isDateInFY(discountReceivedDate, currentFY)) {
      toast.error('Invalid discount received date', {
        description: `Date must be within ${currentFY} (April to March)`
      })
      return
    }

    const newReceived: ReceivedDiscount = {
      id: `received-annual-${Date.now()}`,
      supplierId: formData.get('supplierId') as string,
      discountReceivedDate: formData.get('discountReceivedDate') as string,
      amount: parseFloat(formData.get('amount') as string),
      notes: formData.get('notes') as string,
      status: 'Allocated',
      type: 'annual',
      fy: currentFY
    }

    setReceivedDiscounts((prev) => {
      const updated = [...prev, newReceived]
      const { receivedStatus: newStatus } = calculateAnnualDiscountAllocations(
        updated.filter(rd => rd.type === 'annual'),
        expectedAnnual
      )
      
      return updated.map(rd => {
        if (rd.id !== newReceived.id) return rd
        const status = newStatus.get(rd.id)
        if (!status) return { ...rd, status: 'Advance' }
        return { ...rd, status: status.advance > 0 ? 'Advance' : 'Allocated' }
      })
    })

    setOpen(false)
  }

  const handleDelete = (id: string) => {
    if (isLocked) {
      toast.error('Cannot delete in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    if (confirm('Are you sure you want to delete this received annual discount? This will recalculate all pending amounts.')) {
      setReceivedDiscounts((prev) => {
        const filtered = prev.filter(rd => rd.id !== id)
        const { receivedStatus: newStatus } = calculateAnnualDiscountAllocations(
          filtered.filter(rd => rd.type === 'annual'),
          expectedAnnual
        )
        
        return filtered.map(rd => {
          if (rd.type !== 'annual') return rd
          const status = newStatus.get(rd.id)
          if (!status) return { ...rd, status: 'Advance' }
          return { ...rd, status: status.advance > 0 ? 'Advance' : 'Allocated' }
        })
      })
    }
  }

  const handleAdd = () => {
    if (isLocked) {
      toast.error('Cannot add in locked mode', {
        description: 'Unlock the data in Settings to make changes'
      })
      return
    }
    setOpen(true)
  }

  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const suppliersWithTargets = suppliers.filter(s => s.annualTarget)

  const fyDateRange = getFYDateRange(currentFY)
  const minDate = fyDateRange ? formatDateForInput(fyDateRange.startDate) : undefined
  const maxDate = fyDateRange ? formatDateForInput(fyDateRange.endDate) : undefined

  const handleExportFullReport = () => {
    exportAnnualDiscountPDF(
      filteredPending,
      filteredReceived,
      suppliers,
      {
        title: 'Annual Discount Report',
        fy: currentFY,
        generatedDate: new Date().toLocaleString('en-IN'),
        businessName,
        filters: {
          supplier: selectedSupplier
        }
      }
    )
  }

  const handleExportPendingOnly = () => {
    exportPendingStatementPDF(
      'annual',
      filteredPending,
      suppliers,
      {
        title: 'Earned Annual Discounts Statement',
        fy: currentFY,
        generatedDate: new Date().toLocaleString('en-IN'),
        businessName,
        filters: {
          supplier: selectedSupplier
        }
      }
    )
  }

  const handleExportExcel = () => {
    exportAnnualDiscountToExcel(
      filteredPending,
      filteredReceived,
      suppliers,
      currentFY,
      businessName || 'Steel Trading ERP',
      selectedSupplier
    )
    toast.success('Excel exported successfully')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Annual Discount</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Volume-based annual rebates calculated from achieved MT
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleExportPendingOnly}
            disabled={filteredPending.length === 0}
          >
            <FileText className="mr-2" size={16} />
            Earned PDF
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleExportFullReport}
            disabled={filteredExpected.length === 0 && filteredReceived.length === 0}
          >
            <FilePdf className="mr-2" size={16} />
            Full PDF
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleExportExcel}
            disabled={filteredExpected.length === 0 && filteredReceived.length === 0}
          >
            <FileXls className="mr-2" size={16} />
            Export Excel
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={handleAdd} disabled={suppliersWithTargets.length === 0}>
                <Plus className="mr-2" size={16} />
                Receive Annual Discount
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record Received Annual Discount</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="supplierId">Supplier</Label>
                <Select name="supplierId" required>
                  <SelectTrigger id="supplierId">
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliersWithTargets.map(supplier => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="discountReceivedDate">Discount Received Date</Label>
                <Input 
                  id="discountReceivedDate" 
                  name="discountReceivedDate" 
                  type="date"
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
                  required 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea 
                  id="notes" 
                  name="notes" 
                  placeholder="Optional notes..."
                />
              </div>

              <Button type="submit" className="w-full">
                Record Annual Discount
              </Button>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      {suppliersWithTargets.length > 0 && (
        <Card className="border-accent/20">
          <CardContent className="pt-6">
            <div className="flex-1">
              <Label className="text-xs mb-2 block">Filter by Supplier</Label>
              <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Suppliers</SelectItem>
                  {suppliersWithTargets.map(supplier => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground mb-1">Expected Annual Discount</div>
            <div className="text-2xl font-mono font-semibold text-foreground">{formatCurrency(totalExpected)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground mb-1">Received (Allocated)</div>
            <div className="text-2xl font-mono font-semibold text-success">{formatCurrency(totalAllocated)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground mb-1">Advance (Unallocated)</div>
            <div className="text-2xl font-mono font-semibold text-accent">{formatCurrency(totalAdvance)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground mb-1">Pending Annual Discount</div>
            <div className="text-2xl font-mono font-semibold text-warning">{formatCurrency(totalPending)}</div>
          </CardContent>
        </Card>
      </div>

      {suppliersWithTargets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Target size={48} className="text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
              No suppliers with annual targets configured. Add annual targets to suppliers first.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div>
            <h3 className="text-lg font-semibold mb-3">Earned Annual Discounts</h3>
            {filteredPending.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-8">
                  <Target size={40} className="text-muted-foreground mb-3" />
                  <p className="text-muted-foreground text-center text-sm">
                    No earned annual discounts found for the selected filters.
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
                        <TableHead className="text-right">Target MT</TableHead>
                        <TableHead className="text-right">Achieved MT</TableHead>
                        <TableHead className="text-right">Rate/MT</TableHead>
                        <TableHead className="text-right">Expected</TableHead>
                        <TableHead className="text-right">Received</TableHead>
                        <TableHead className="text-right">Pending</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPending.map(pd => (
                        <TableRow key={pd.id}>
                          <TableCell className="font-medium">{pd.supplierName}</TableCell>
                          <TableCell className="text-right font-mono">{formatMT(pd.targetMT)}</TableCell>
                          <TableCell className="text-right font-mono">{formatMT(pd.achievedMT)}</TableCell>
                          <TableCell className="text-right font-mono">{formatCurrency(pd.ratePerMT)}</TableCell>
                          <TableCell className="text-right font-mono">{formatCurrency(pd.expectedAmount)}</TableCell>
                          <TableCell className="text-right font-mono text-success">{formatCurrency(pd.receivedAmount)}</TableCell>
                          <TableCell className="text-right font-mono text-warning">{formatCurrency(pd.pendingAmount)}</TableCell>
                          <TableCell>
                            {pd.status === 'Pending' && <Badge variant="outline" className="border-warning text-warning">Pending</Badge>}
                            {pd.status === 'Partially Received' && <Badge className="bg-warning text-warning-foreground">Partial</Badge>}
                            {pd.status === 'Received' && <Badge className="bg-success text-success-foreground">Received</Badge>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-3">Received Annual Discounts</h3>
            {filteredReceived.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-8">
                  <Target size={40} className="text-muted-foreground mb-3" />
                  <p className="text-muted-foreground text-center text-sm">
                    No annual discounts received yet. Record your first annual discount receipt.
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
                        <TableHead>Discount Received Date</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Total Amount</TableHead>
                        <TableHead className="text-right">Allocated</TableHead>
                        <TableHead className="text-right">Advance</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[80px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredReceived
                        .sort((a, b) => new Date(b.discountReceivedDate).getTime() - new Date(a.discountReceivedDate).getTime())
                        .map(rd => {
                          const supplier = supplierMap.get(rd.supplierId)
                          const status = receivedStatus.get(rd.id)
                          const allocatedAmt = status?.allocated || 0
                          const advanceAmt = status?.advance || 0
                          
                          return (
                            <TableRow key={rd.id}>
                              <TableCell>{supplier?.name || 'Unknown'}</TableCell>
                              <TableCell>{new Date(rd.discountReceivedDate).toLocaleDateString('en-IN')}</TableCell>
                              <TableCell className="max-w-xs truncate text-muted-foreground text-sm">{rd.notes || '-'}</TableCell>
                              <TableCell className="text-right font-mono font-semibold">{formatCurrency(rd.amount)}</TableCell>
                              <TableCell className="text-right font-mono text-success">{formatCurrency(allocatedAmt)}</TableCell>
                              <TableCell className="text-right font-mono text-accent">{formatCurrency(advanceAmt)}</TableCell>
                              <TableCell>
                                {advanceAmt > 0 ? (
                                  <Badge className="bg-accent text-accent-foreground">Advance</Badge>
                                ) : (
                                  <Badge className="bg-success text-success-foreground">Allocated</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => handleDelete(rd.id)}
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
          </div>
        </>
      )}
    </div>
  )
}
