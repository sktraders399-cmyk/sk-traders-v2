import { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { 
  PurchaseInvoice, 
  Payment, 
  PaymentAllocation, 
  Supplier,
  FixedScheme,
  ReceivedDiscount
} from '@/lib/types'
import { formatCurrency, formatMT, calculatePaymentAllocations, calculateExpectedDiscounts, isPaymentAdvance, getFYMonths } from '@/lib/calculations'
import { CreditCard, Calendar, FileText, Coins, CheckCircle, Clock, CaretDown, Check } from '@phosphor-icons/react'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

interface PaymentDetailsPageProps {
  payments: Payment[]
  invoices: PurchaseInvoice[]
  suppliers: Supplier[]
  fixedSchemes: FixedScheme[]
  receivedDiscounts: ReceivedDiscount[]
  currentFY: string
}

interface PaymentDetails {
  payment: Payment
  supplier: Supplier
  allocatedInvoices: Array<{
    invoice: PurchaseInvoice
    allocatedAmount: number
    days: number
    cdEarned: number
    cdPercentage: number
    cdPerMT: number
  }>
  allocatedAmount: number
  unallocatedAmount: number
  isAdvance: boolean
  totalCDEarned: number
}

export default function PaymentDetailsPage({
  payments,
  invoices,
  suppliers,
  fixedSchemes,
  receivedDiscounts,
  currentFY
}: PaymentDetailsPageProps) {
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all')
  const [selectedMode, setSelectedMode] = useState<string>('all')
  const [selectedType, setSelectedType] = useState<string>('all')
  const [selectedMonths, setSelectedMonths] = useState<Set<string>>(new Set(['all']))

  const supplierMap = useMemo(() => new Map(suppliers.map(s => [s.id, s])), [suppliers])

  const { allocations: paymentAllocations, paymentAdvanceInfo } = useMemo(
    () => calculatePaymentAllocations(payments, invoices),
    [payments, invoices]
  )

  const expectedDiscounts = useMemo(
    () => calculateExpectedDiscounts(invoices, payments, paymentAllocations, paymentAdvanceInfo, suppliers, fixedSchemes),
    [invoices, payments, paymentAllocations, paymentAdvanceInfo, suppliers, fixedSchemes]
  )

  const paymentDetails = useMemo((): PaymentDetails[] => {
    return payments
      .filter(pay => pay.fy === currentFY)
      .map(payment => {
        const supplier = supplierMap.get(payment.supplierId)!
        
        const isAdvancePayment = isPaymentAdvance(payment, paymentAllocations)
        
        const payAllocations = paymentAllocations.filter(a => a.paymentId === payment.id)
        const allocatedInvoices = payAllocations.map(alloc => {
          const invoice = invoices.find(i => i.id === alloc.invoiceId)!
          
          const invoiceTimestamp = invoice.createdAt || new Date(invoice.invoiceDate).getTime()
          const paymentTimestamp = payment.createdAt || new Date(payment.paymentDate).getTime()
          
          const invoiceDate = new Date(invoice.invoiceDate)
          const paymentDate = new Date(payment.paymentDate)
          invoiceDate.setHours(0, 0, 0, 0)
          paymentDate.setHours(0, 0, 0, 0)
          
          const calculatedDays = Math.floor(
            (paymentDate.getTime() - invoiceDate.getTime()) / 
            (1000 * 60 * 60 * 24)
          )
          const days = Math.max(0, calculatedDays)

          const paymentCDRule = supplier.paymentCDRules?.find(
            rule => days >= rule.minDays && days <= rule.maxDays
          )
          const cdPercentage = payment.doNotApplyCD ? 0 : (paymentCDRule?.percentageRate || 0)
          
          const cdEarned = payment.doNotApplyCD ? 0 : ((alloc.allocatedAmount * cdPercentage) / 100)

          const totalCDFromInvoice = payment.doNotApplyCD ? 0 : expectedDiscounts
            .filter(ed => ed.invoiceId === invoice.id)
            .reduce((sum, cd) => sum + cd.expectedAmount, 0)
          
          const cdPerMT = invoice.quantityMT > 0 ? totalCDFromInvoice / invoice.quantityMT : 0

          return {
            invoice,
            allocatedAmount: alloc.allocatedAmount,
            days,
            cdEarned,
            cdPercentage,
            cdPerMT
          }
        })

        const allocatedAmount = payAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0)
        const unallocatedAmount = payment.amount - allocatedAmount
        const totalCDEarned = allocatedInvoices.reduce((sum, ai) => sum + ai.cdEarned, 0)

        return {
          payment,
          supplier,
          allocatedInvoices,
          allocatedAmount,
          unallocatedAmount,
          isAdvance: isAdvancePayment,
          totalCDEarned
        }
      })
      .sort((a, b) => new Date(b.payment.paymentDate).getTime() - new Date(a.payment.paymentDate).getTime())
  }, [payments, invoices, paymentAllocations, suppliers, expectedDiscounts, currentFY, supplierMap])

  const filteredPaymentDetails = useMemo(() => {
    return paymentDetails.filter(detail => {
      if (selectedSupplier !== 'all' && detail.payment.supplierId !== selectedSupplier) return false
      if (selectedType === 'advance' && !detail.isAdvance) return false
      if (selectedType === 'allocated' && detail.isAdvance) return false
      if (!selectedMonths.has('all')) {
        const paymentMonth = detail.payment.paymentDate.substring(0, 7)
        if (!selectedMonths.has(paymentMonth)) return false
      }
      return true
    })
  }, [paymentDetails, selectedSupplier, selectedType, selectedMonths])

  const summaryStats = useMemo(() => {
    const totalPayments = filteredPaymentDetails.length
    const totalAmount = filteredPaymentDetails.reduce((sum, d) => sum + d.payment.amount, 0)
    const totalAllocated = filteredPaymentDetails.reduce((sum, d) => sum + d.allocatedAmount, 0)
    const totalUnallocated = filteredPaymentDetails.reduce((sum, d) => sum + d.unallocatedAmount, 0)
    const totalCDEarned = filteredPaymentDetails.reduce((sum, d) => sum + d.totalCDEarned, 0)
    const advancePayments = filteredPaymentDetails.filter(d => d.isAdvance).length
    const fullyAllocated = filteredPaymentDetails.filter(d => !d.isAdvance).length

    return {
      totalPayments,
      totalAmount,
      totalAllocated,
      totalUnallocated,
      totalCDEarned,
      advancePayments,
      fullyAllocated
    }
  }, [filteredPaymentDetails])

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="text-success" />
            Payment Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div>
              <Label>Supplier</Label>
              <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                <SelectTrigger>
                  <SelectValue />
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

            <div>
              <Label>Payment Type</Label>
              <Select value={selectedType} onValueChange={setSelectedType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="allocated">Fully Allocated</SelectItem>
                  <SelectItem value="advance">Advance/Partial</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Month</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                  >
                    <span className="truncate">
                      {selectedMonths.has('all') 
                        ? 'All Months' 
                        : `${selectedMonths.size} of ${getFYMonths(currentFY).length} selected`}
                    </span>
                    <CaretDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search months..." />
                    <CommandList>
                      <CommandEmpty>No month found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          key="all"
                          onSelect={() => {
                            setSelectedMonths(new Set(['all']))
                          }}
                          className="cursor-pointer"
                        >
                          <div className={cn(
                            "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                            selectedMonths.has('all')
                              ? "bg-primary text-primary-foreground"
                              : "opacity-50 [&_svg]:invisible"
                          )}>
                            <Check className="h-4 w-4" />
                          </div>
                          <span>All Months</span>
                        </CommandItem>
                        {getFYMonths(currentFY).map((month) => (
                          <CommandItem
                            key={month.value}
                            onSelect={() => {
                              setSelectedMonths(prev => {
                                const newSet = new Set(prev)
                                newSet.delete('all')
                                if (newSet.has(month.value)) {
                                  newSet.delete(month.value)
                                } else {
                                  newSet.add(month.value)
                                }
                                if (newSet.size === 0) {
                                  return new Set(['all'])
                                }
                                return newSet
                              })
                            }}
                            className="cursor-pointer"
                          >
                            <div className={cn(
                              "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                              selectedMonths.has(month.value)
                                ? "bg-primary text-primary-foreground"
                                : "opacity-50 [&_svg]:invisible"
                            )}>
                              <Check className="h-4 w-4" />
                            </div>
                            <span>{month.label}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-end gap-2 md:col-span-2">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => {
                  setSelectedSupplier('all')
                  setSelectedMode('all')
                  setSelectedType('all')
                  setSelectedMonths(new Set(['all']))
                }}
              >
                Clear Filters
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Total Payments</div>
                <div className="text-2xl font-bold">{summaryStats.totalPayments}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Total Amount</div>
                <div className="text-lg font-semibold text-primary">{formatCurrency(summaryStats.totalAmount)}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Allocated</div>
                <div className="text-lg font-semibold text-success">{formatCurrency(summaryStats.totalAllocated)}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Unallocated</div>
                <div className="text-lg font-semibold text-warning">{formatCurrency(summaryStats.totalUnallocated)}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Total CD Earned</div>
                <div className="text-lg font-semibold text-accent">{formatCurrency(summaryStats.totalCDEarned)}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Fully Allocated</div>
                <div className="text-lg font-semibold text-success">{summaryStats.fullyAllocated}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-muted-foreground mb-1">Advance</div>
                <div className="text-lg font-semibold text-warning">{summaryStats.advancePayments}</div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {filteredPaymentDetails.map(detail => (
              <Card key={detail.payment.id} className={`border-l-4 ${detail.isAdvance ? 'border-l-warning' : 'border-l-success'}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <CardTitle className="text-xl flex items-center gap-2">
                          <Calendar size={18} />
                          {format(new Date(detail.payment.paymentDate), 'dd MMM yyyy')}
                        </CardTitle>
                        {detail.isAdvance ? (
                          <Badge className="bg-warning text-warning-foreground">Advance/Partial</Badge>
                        ) : (
                          <Badge className="bg-success text-success-foreground">Fully Allocated</Badge>
                        )}
                        {detail.payment.doNotApplyCD && (
                          <Badge variant="outline" className="border-warning text-warning-foreground">
                            No CD
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        <span className="font-medium">{detail.supplier.name}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-primary">
                        {formatCurrency(detail.payment.amount)}
                      </div>
                      {detail.totalCDEarned > 0 && (
                        <div className="text-sm text-accent font-semibold flex items-center justify-end gap-1">
                          <Coins size={14} />
                          CD: {formatCurrency(detail.totalCDEarned)}
                        </div>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-sm text-muted-foreground mb-1">Payment Amount</div>
                      <div className="text-lg font-bold">{formatCurrency(detail.payment.amount)}</div>
                    </div>
                    <div className="bg-success/10 rounded-lg p-3">
                      <div className="text-sm text-muted-foreground mb-1">Allocated Amount</div>
                      <div className="text-lg font-bold text-success">{formatCurrency(detail.allocatedAmount)}</div>
                    </div>
                    <div className={`rounded-lg p-3 ${detail.unallocatedAmount > 0 ? 'bg-warning/10' : 'bg-muted'}`}>
                      <div className="text-sm text-muted-foreground mb-1">Unallocated Amount</div>
                      <div className={`text-lg font-bold ${detail.unallocatedAmount > 0 ? 'text-warning' : ''}`}>
                        {formatCurrency(detail.unallocatedAmount)}
                      </div>
                    </div>
                  </div>

                  {detail.allocatedInvoices.length > 0 ? (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <FileText size={16} className="text-primary" />
                        Invoice Allocations ({detail.allocatedInvoices.length})
                      </h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Invoice No</TableHead>
                            <TableHead>Invoice Date</TableHead>
                            <TableHead className="text-right">Invoice Amount</TableHead>
                            <TableHead className="text-right">Allocated Amount</TableHead>
                            <TableHead className="text-right">Days</TableHead>
                            <TableHead className="text-right">CD %</TableHead>
                            <TableHead className="text-right">CD/MT</TableHead>
                            <TableHead className="text-right">CD Earned</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detail.allocatedInvoices.map((ai, idx) => (
                            <TableRow key={idx}>
                              <TableCell className="font-medium">{ai.invoice.invoiceNo}</TableCell>
                              <TableCell>{format(new Date(ai.invoice.invoiceDate), 'dd MMM yyyy')}</TableCell>
                              <TableCell className="text-right">{formatCurrency(ai.invoice.invoiceAmount)}</TableCell>
                              <TableCell className="text-right font-semibold text-success">
                                {formatCurrency(ai.allocatedAmount)}
                              </TableCell>
                              <TableCell className="text-right">
                                <Badge variant={ai.days === 0 ? 'default' : 'secondary'}>
                                  {ai.days} days
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                {detail.payment.doNotApplyCD ? (
                                  <span className="text-muted-foreground">0%</span>
                                ) : ai.cdPercentage > 0 ? (
                                  <span className="font-semibold text-accent">{ai.cdPercentage}%</span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                {detail.payment.doNotApplyCD ? (
                                  <span className="text-muted-foreground">₹0</span>
                                ) : ai.cdPerMT > 0 ? (
                                  <span className="font-semibold text-accent">{formatCurrency(ai.cdPerMT)}</span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                {detail.payment.doNotApplyCD ? (
                                  <span className="text-muted-foreground">₹0</span>
                                ) : ai.cdEarned > 0 ? (
                                  <span className="font-semibold text-accent">{formatCurrency(ai.cdEarned)}</span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                          {detail.totalCDEarned > 0 && (
                            <TableRow className="bg-accent/5">
                              <TableCell colSpan={7} className="font-semibold">Total CD Earned from this Payment</TableCell>
                              <TableCell className="text-right font-bold text-accent">
                                {formatCurrency(detail.totalCDEarned)}
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="bg-warning/10 border border-warning/20 rounded-lg p-4 flex items-center gap-3">
                      <Clock size={24} className="text-warning" />
                      <div>
                        <div className="font-semibold text-warning">Advance Payment - Not Yet Allocated</div>
                        <div className="text-sm text-muted-foreground">
                          This payment will be automatically allocated when new invoices are added (0-day CD applicable)
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}

            {filteredPaymentDetails.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  No payments found matching the selected filters.
                </CardContent>
              </Card>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
