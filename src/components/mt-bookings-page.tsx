import { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash, BookBookmark, Lock, Funnel, X, FilePdf, PencilLine } from '@phosphor-icons/react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { toast } from 'sonner'
import { MTBooking, Supplier, FixedScheme, PurchaseInvoice } from '@/lib/types'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const formatCurrency = (value: number): string => {
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatCurrencyForPDF = (value: number): string => {
  return `Rs. ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

interface MTBookingsPageProps {
  mtBookings: MTBooking[]
  setMTBookings: (updater: (prev: MTBooking[]) => MTBooking[]) => void
  suppliers: Supplier[]
  fixedSchemes: FixedScheme[]
  invoices: PurchaseInvoice[]
  currentFY: string
  isLocked: boolean
}

interface BookingFormData {
  supplierId: string
  orderDate: string
  consumeStartDate: string
  bookedMT: string
  notes: string
  rateMode: 'auto' | 'manual'
  manualRate: string
  editableSchemes: Array<{ schemeId: string; schemeName: string; ratePerMT: number }>
}

export default function MTBookingsPage({
  mtBookings,
  setMTBookings,
  suppliers,
  fixedSchemes,
  invoices,
  currentFY,
  isLocked
}: MTBookingsPageProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<MTBooking | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [bookingToDelete, setBookingToDelete] = useState<MTBooking | null>(null)

  const [filterSupplier, setFilterSupplier] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')

  const [formData, setFormData] = useState<BookingFormData>({
    supplierId: '',
    orderDate: '',
    consumeStartDate: '',
    bookedMT: '',
    notes: '',
    rateMode: 'auto',
    manualRate: '',
    editableSchemes: []
  })

  const getSupplierName = (supplierId: string) => {
    const supplier = suppliers.find(s => s.id === supplierId)
    return supplier?.name || 'Unknown'
  }

  const getActiveSchemesForDate = (supplierId: string, orderDate: string): { schemes: any[], totalRate: number } => {
    const supplierSchemes = fixedSchemes.filter(fs => 
      fs.supplierId === supplierId && 
      (fs.applyInMTBooking !== false)
    )
    const activeSchemes: any[] = []
    
    for (const scheme of supplierSchemes) {
      const schemeFrom = new Date(scheme.fromDate)
      const schemeTo = new Date(scheme.toDate)
      const order = new Date(orderDate)
      
      if (order >= schemeFrom && order <= schemeTo) {
        activeSchemes.push({
          schemeId: scheme.id,
          schemeName: scheme.schemeName,
          ratePerMT: scheme.ratePerMT
        })
      }
    }
    
    const totalRate = activeSchemes.reduce((sum, s) => sum + s.ratePerMT, 0)
    return { schemes: activeSchemes, totalRate }
  }

  const calculateConsumedMT = (bookingId: string): number => {
    const booking = mtBookings.find(b => b.id === bookingId)
    if (!booking) return 0

    const eligibleInvoices = invoices
      .filter(inv => {
        const invDate = new Date(inv.invoiceDate)
        const consumeStart = new Date(booking.consumeStartDate)
        return inv.supplierId === booking.supplierId && invDate >= consumeStart
      })
      .sort((a, b) => {
        const dateA = new Date(a.invoiceDate).getTime()
        const dateB = new Date(b.invoiceDate).getTime()
        return dateA - dateB
      })

    let totalConsumed = 0
    for (const inv of eligibleInvoices) {
      const remainingInBooking = booking.bookedMT - totalConsumed
      if (remainingInBooking <= 0) break
      
      const mtFromThisInvoice = Math.min(inv.quantityMT, remainingInBooking)
      totalConsumed += mtFromThisInvoice
    }

    return totalConsumed
  }

  const enrichedBookings = useMemo(() => {
    return mtBookings.map(booking => {
      const consumedMT = calculateConsumedMT(booking.id)
      const remainingMT = booking.bookedMT - consumedMT
      
      return {
        ...booking,
        consumedMT,
        remainingMT,
        status: remainingMT > 0 ? 'Active' : 'Consumed'
      }
    })
  }, [mtBookings, invoices])

  const handleOpenAddDialog = () => {
    setEditingBooking(null)
    setFormData({
      supplierId: '',
      orderDate: '',
      consumeStartDate: '',
      bookedMT: '',
      notes: '',
      rateMode: 'auto',
      manualRate: '',
      editableSchemes: []
    })
    setDialogOpen(true)
  }

  const handleOpenEditDialog = (booking: MTBooking) => {
    setEditingBooking(booking)
    setFormData({
      supplierId: booking.supplierId,
      orderDate: booking.orderDate,
      consumeStartDate: booking.consumeStartDate,
      bookedMT: booking.bookedMT.toString(),
      notes: booking.notes || '',
      rateMode: booking.rateMode || 'auto',
      manualRate: booking.manualRate?.toString() || '',
      editableSchemes: booking.lockedSchemes ? booking.lockedSchemes.map(s => ({
        schemeId: s.schemeId,
        schemeName: s.schemeName,
        ratePerMT: s.ratePerMT
      })) : []
    })
    setDialogOpen(true)
  }

  const handleOrderDateChange = (orderDate: string) => {
    setFormData(prev => {
      const consumeStart = orderDate ? getNextDay(orderDate) : ''
      
      if (prev.rateMode === 'auto' && prev.supplierId && orderDate) {
        const { schemes } = getActiveSchemesForDate(prev.supplierId, orderDate)
        return {
          ...prev,
          orderDate,
          consumeStartDate: consumeStart,
          editableSchemes: schemes
        }
      }
      
      return {
        ...prev,
        orderDate,
        consumeStartDate: consumeStart
      }
    })
  }

  const getNextDay = (dateStr: string): string => {
    const date = new Date(dateStr)
    date.setDate(date.getDate() + 1)
    return date.toISOString().split('T')[0]
  }

  const handleSaveBooking = () => {
    if (!formData.supplierId || !formData.orderDate || !formData.consumeStartDate || !formData.bookedMT) {
      toast.error('Please fill all required fields')
      return
    }

    const bookedMT = parseFloat(formData.bookedMT)
    if (isNaN(bookedMT) || bookedMT <= 0) {
      toast.error('Please enter a valid Booked MT value')
      return
    }

    if (formData.rateMode === 'manual') {
      const manualRate = parseFloat(formData.manualRate)
      if (!formData.manualRate || isNaN(manualRate) || manualRate <= 0) {
        toast.error('Please enter a valid manual rate per MT')
        return
      }

      if (editingBooking) {
        setMTBookings(prev => prev.map(booking =>
          booking.id === editingBooking.id
            ? {
                ...booking,
                supplierId: formData.supplierId,
                orderDate: formData.orderDate,
                consumeStartDate: formData.consumeStartDate,
                bookedMT,
                notes: formData.notes,
                rateMode: 'manual',
                manualRate: manualRate,
                lockedSchemes: undefined,
                totalLockedRate: manualRate
              }
            : booking
        ))
        toast.success('MT Booking updated successfully')
      } else {
        const newBooking: MTBooking = {
          id: `booking-${Date.now()}`,
          supplierId: formData.supplierId,
          orderDate: formData.orderDate,
          consumeStartDate: formData.consumeStartDate,
          bookedMT,
          notes: formData.notes,
          fy: currentFY,
          rateMode: 'manual',
          manualRate: manualRate,
          totalLockedRate: manualRate
        }
        setMTBookings(prev => [...prev, newBooking])
        toast.success('MT Booking created successfully')
      }
    } else {
      const lockedSchemes = formData.editableSchemes.map(s => ({
        schemeId: s.schemeId,
        schemeName: s.schemeName,
        ratePerMT: s.ratePerMT
      }))
      
      const totalRate = lockedSchemes.reduce((sum, s) => sum + s.ratePerMT, 0)
      
      if (editingBooking) {
        setMTBookings(prev => prev.map(booking =>
          booking.id === editingBooking.id
            ? {
                ...booking,
                supplierId: formData.supplierId,
                orderDate: formData.orderDate,
                consumeStartDate: formData.consumeStartDate,
                bookedMT,
                notes: formData.notes,
                rateMode: 'auto',
                lockedSchemes,
                totalLockedRate: totalRate,
                manualRate: undefined
              }
            : booking
        ))
        toast.success('MT Booking updated successfully')
      } else {
        const newBooking: MTBooking = {
          id: `booking-${Date.now()}`,
          supplierId: formData.supplierId,
          orderDate: formData.orderDate,
          consumeStartDate: formData.consumeStartDate,
          bookedMT,
          notes: formData.notes,
          fy: currentFY,
          rateMode: 'auto',
          lockedSchemes,
          totalLockedRate: totalRate
        }
        setMTBookings(prev => [...prev, newBooking])
        toast.success('MT Booking created successfully')
      }
    }

    setDialogOpen(false)
  }

  const handleDeleteClick = (booking: MTBooking) => {
    setBookingToDelete(booking)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = () => {
    if (!bookingToDelete) return

    setMTBookings(prev => prev.filter(b => b.id !== bookingToDelete.id))
    toast.success('MT Booking deleted successfully')
    setDeleteDialogOpen(false)
    setBookingToDelete(null)
  }

  const filteredBookings = useMemo(() => {
    let filtered = [...enrichedBookings]

    if (filterSupplier !== 'all') {
      filtered = filtered.filter(b => b.supplierId === filterSupplier)
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(b => b.status === filterStatus)
    }

    return filtered
  }, [enrichedBookings, filterSupplier, filterStatus])

  const sortedBookings = useMemo(() => {
    return [...filteredBookings].sort((a, b) => {
      const dateA = new Date(a.orderDate).getTime()
      const dateB = new Date(b.orderDate).getTime()
      return dateB - dateA
    })
  }, [filteredBookings])

  const handleClearFilters = () => {
    setFilterSupplier('all')
    setFilterStatus('all')
  }

  const activeFiltersCount = useMemo(() => {
    let count = 0
    if (filterSupplier !== 'all') count++
    if (filterStatus !== 'all') count++
    return count
  }, [filterSupplier, filterStatus])

  const handleExportPDF = () => {
    const doc = new jsPDF('landscape')
    const pageWidth = doc.internal.pageSize.getWidth()
    
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('MT Booking Report', pageWidth / 2, 15, { align: 'center' })
    
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.text(`Financial Year: ${currentFY}`, pageWidth / 2, 22, { align: 'center' })
    
    let yPos = 30
    
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.text('Filters Applied:', 14, yPos)
    yPos += 5
    
    doc.setFont('helvetica', 'normal')
    const supplierName = filterSupplier === 'all' ? 'All Suppliers' : getSupplierName(filterSupplier)
    doc.text(`Supplier: ${supplierName}`, 14, yPos)
    yPos += 5
    doc.text(`Status: ${filterStatus === 'all' ? 'All Status' : filterStatus}`, 14, yPos)
    yPos += 8
    
    const tableData = sortedBookings.map(booking => {
      let schemeNames = 'No scheme'
      if (booking.rateMode === 'manual') {
        schemeNames = 'Manual Entry'
      } else if (booking.lockedSchemes && booking.lockedSchemes.length > 0) {
        schemeNames = booking.lockedSchemes.map(s => s.schemeName).join(', ')
      }
      
      return [
        getSupplierName(booking.supplierId),
        formatDate(booking.orderDate),
        formatDate(booking.consumeStartDate),
        booking.bookedMT.toFixed(3),
        booking.consumedMT.toFixed(3),
        booking.remainingMT.toFixed(3),
        schemeNames,
        booking.totalLockedRate ? formatCurrencyForPDF(booking.totalLockedRate) : '-',
        booking.status
      ]
    })
    
    autoTable(doc, {
      startY: yPos,
      head: [['Supplier', 'Order Date', 'Consume From', 'Booked MT', 'Consumed MT', 'Remaining MT', 'Locked Scheme', 'Rate per MT', 'Status']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center'
      },
      bodyStyles: {
        fontSize: 8
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 35 },
        1: { halign: 'center', cellWidth: 22 },
        2: { halign: 'center', cellWidth: 22 },
        3: { halign: 'right', cellWidth: 20 },
        4: { halign: 'right', cellWidth: 20 },
        5: { halign: 'right', cellWidth: 20 },
        6: { halign: 'left', cellWidth: 45 },
        7: { halign: 'right', cellWidth: 25 },
        8: { halign: 'center', cellWidth: 18 }
      },
      margin: { left: 14, right: 14 }
    })
    
    const finalY = (doc as any).lastAutoTable.finalY || yPos + 20
    
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.text(`Total Bookings: ${sortedBookings.length}`, 14, finalY + 10)
    doc.text(`Active: ${sortedBookings.filter(b => b.status === 'Active').length}`, 14, finalY + 15)
    doc.text(`Consumed: ${sortedBookings.filter(b => b.status === 'Consumed').length}`, 14, finalY + 20)
    
    const totalBookedMT = sortedBookings.reduce((sum, b) => sum + b.bookedMT, 0)
    const totalConsumedMT = sortedBookings.reduce((sum, b) => sum + b.consumedMT, 0)
    const totalRemainingMT = sortedBookings.reduce((sum, b) => sum + b.remainingMT, 0)
    
    doc.text(`Total Booked MT: ${totalBookedMT.toFixed(3)}`, pageWidth - 80, finalY + 10)
    doc.text(`Total Consumed MT: ${totalConsumedMT.toFixed(3)}`, pageWidth - 80, finalY + 15)
    doc.text(`Total Remaining MT: ${totalRemainingMT.toFixed(3)}`, pageWidth - 80, finalY + 20)
    
    const fileName = `MT_Booking_Report_${currentFY}_${new Date().toISOString().split('T')[0]}.pdf`
    doc.save(fileName)
    toast.success('PDF report downloaded successfully')
  }

  const handleExportExcel = () => {
    const headers = ['Supplier', 'Order Date', 'Consume From', 'Booked MT', 'Consumed MT', 'Remaining MT', 'Locked Scheme', 'Rate per MT', 'Status', 'Notes']
    
    const rows = sortedBookings.map(booking => {
      const schemeNames = booking.lockedSchemes && booking.lockedSchemes.length > 0
        ? booking.lockedSchemes.map(s => `${s.schemeName} (${formatCurrency(s.ratePerMT)}/MT)`).join('; ')
        : 'No scheme'
      
      return [
        getSupplierName(booking.supplierId),
        formatDate(booking.orderDate),
        formatDate(booking.consumeStartDate),
        booking.bookedMT.toFixed(3),
        booking.consumedMT.toFixed(3),
        booking.remainingMT.toFixed(3),
        schemeNames,
        booking.totalLockedRate ? booking.totalLockedRate.toFixed(2) : '0.00',
        booking.status,
        booking.notes || ''
      ]
    })
    
    const supplierName = filterSupplier === 'all' ? 'All Suppliers' : getSupplierName(filterSupplier)
    const statusFilter = filterStatus === 'all' ? 'All Status' : filterStatus
    
    const totalBookedMT = sortedBookings.reduce((sum, b) => sum + b.bookedMT, 0)
    const totalConsumedMT = sortedBookings.reduce((sum, b) => sum + b.consumedMT, 0)
    const totalRemainingMT = sortedBookings.reduce((sum, b) => sum + b.remainingMT, 0)
    
    let csvContent = 'MT Booking Report\n'
    csvContent += `Financial Year: ${currentFY}\n`
    csvContent += `Generated on: ${new Date().toLocaleDateString('en-IN')} ${new Date().toLocaleTimeString('en-IN')}\n\n`
    csvContent += 'Filters Applied:\n'
    csvContent += `Supplier: ${supplierName}\n`
    csvContent += `Status: ${statusFilter}\n\n`
    csvContent += `${headers.join(',')}\n`
    
    rows.forEach(row => {
      const escapedRow = row.map(cell => {
        const cellStr = String(cell)
        if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
          return `"${cellStr.replace(/"/g, '""')}"`
        }
        return cellStr
      })
      csvContent += `${escapedRow.join(',')}\n`
    })
    
    csvContent += '\nSummary:\n'
    csvContent += `Total Bookings,${sortedBookings.length}\n`
    csvContent += `Active Bookings,${sortedBookings.filter(b => b.status === 'Active').length}\n`
    csvContent += `Consumed Bookings,${sortedBookings.filter(b => b.status === 'Consumed').length}\n`
    csvContent += `Total Booked MT,${totalBookedMT.toFixed(3)}\n`
    csvContent += `Total Consumed MT,${totalConsumedMT.toFixed(3)}\n`
    csvContent += `Total Remaining MT,${totalRemainingMT.toFixed(3)}\n`
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    const fileName = `MT_Booking_Report_${currentFY}_${new Date().toISOString().split('T')[0]}.csv`
    
    link.setAttribute('href', url)
    link.setAttribute('download', fileName)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    
    toast.success('Excel report downloaded successfully')
  }

  return (
    <div className="space-y-responsive-lg">
      <Card className="card-spacing-responsive shadow-professional">
        <div className="flex items-center justify-between mb-responsive-md">
          <div className="flex items-center gap-responsive-sm">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary via-accent to-primary/80 flex items-center justify-center shadow-md">
              <BookBookmark className="h-6 w-6 text-primary-foreground" weight="duotone" />
            </div>
            <div>
              <h2 className="text-responsive-xl font-bold text-foreground">MT Booking Master</h2>
              <p className="text-responsive-sm text-muted-foreground">
                Manage booked MT with locked discount schemes
              </p>
            </div>
          </div>
          <Button
            onClick={handleOpenAddDialog}
            disabled={isLocked}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Booking
          </Button>
        </div>

        {isLocked && (
          <div className="mb-responsive-md p-responsive-sm bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-900" weight="fill" />
            <span className="text-responsive-sm text-amber-900 font-medium">
              Data is locked - Read-only mode
            </span>
          </div>
        )}

        <div className="mb-responsive-md flex flex-wrap items-center gap-responsive-sm">
          <div className="flex items-center gap-2">
            <Funnel className="h-4 w-4 text-muted-foreground" weight="duotone" />
            <span className="text-responsive-sm font-semibold text-foreground">Filters:</span>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-responsive-xs text-muted-foreground">Supplier:</Label>
            <Select value={filterSupplier} onValueChange={setFilterSupplier}>
              <SelectTrigger className="w-48 h-9 text-responsive-sm">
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

          <div className="flex items-center gap-2">
            <Label className="text-responsive-xs text-muted-foreground">Status:</Label>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 h-9 text-responsive-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Consumed">Consumed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {activeFiltersCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="gap-2 h-9"
            >
              <X className="h-3.5 w-3.5" />
              Clear Filters
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                {activeFiltersCount}
              </Badge>
            </Button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-responsive-xs text-muted-foreground">
              Showing <strong>{sortedBookings.length}</strong> of <strong>{enrichedBookings.length}</strong> bookings
            </span>
            
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPDF}
                disabled={sortedBookings.length === 0}
                className="gap-2 h-9"
                title="Export to PDF"
              >
                <FilePdf className="h-4 w-4" weight="duotone" />
                <span className="hidden sm:inline text-responsive-xs">PDF</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-responsive-sm">Supplier</TableHead>
                <TableHead className="text-responsive-sm">Order Date</TableHead>
                <TableHead className="text-responsive-sm">Consume From</TableHead>
                <TableHead className="text-responsive-sm text-right">Booked MT</TableHead>
                <TableHead className="text-responsive-sm text-right">Consumed MT</TableHead>
                <TableHead className="text-responsive-sm text-right">Remaining MT</TableHead>
                <TableHead className="text-responsive-sm">Locked Scheme</TableHead>
                <TableHead className="text-responsive-sm text-right">Rate per MT</TableHead>
                <TableHead className="text-responsive-sm">Status</TableHead>
                <TableHead className="text-responsive-sm text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedBookings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center py-8 text-muted-foreground text-responsive-sm">
                    No MT bookings found. Click "Add Booking" to create one.
                  </TableCell>
                </TableRow>
              ) : (
                sortedBookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="font-medium text-responsive-sm">
                      {getSupplierName(booking.supplierId)}
                    </TableCell>
                    <TableCell className="text-responsive-sm">
                      {formatDate(booking.orderDate)}
                    </TableCell>
                    <TableCell className="text-responsive-sm">
                      {formatDate(booking.consumeStartDate)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-responsive-sm">
                      {booking.bookedMT.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-responsive-sm">
                      {booking.consumedMT.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-responsive-sm">
                      {booking.remainingMT.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-responsive-sm">
                      {booking.rateMode === 'manual' ? (
                        <div className="flex items-center gap-1">
                          <PencilLine className="h-3.5 w-3.5 text-accent" weight="duotone" />
                          <span className="text-accent font-medium">Manual Entry</span>
                        </div>
                      ) : booking.lockedSchemes && booking.lockedSchemes.length > 0 ? (
                        <div className="flex flex-col gap-0.5">
                          {booking.lockedSchemes.map((scheme, idx) => (
                            <div key={idx} className="flex items-center gap-1">
                              <Lock className="h-3 w-3 text-primary" weight="fill" />
                              <span>{scheme.schemeName}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">No scheme</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-responsive-sm">
                      {booking.totalLockedRate ? formatCurrency(booking.totalLockedRate) : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={booking.status === 'Active' ? 'default' : 'secondary'}
                        className="text-responsive-xs"
                      >
                        {booking.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleOpenEditDialog(booking)}
                          disabled={isLocked}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => handleDeleteClick(booking)}
                          disabled={isLocked}
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="mt-responsive-md pt-responsive-md border-t border-border">
          <p className="text-responsive-sm text-muted-foreground">
            <strong>Total Bookings:</strong> {sortedBookings.length} |{' '}
            <strong>Active:</strong> {sortedBookings.filter(b => b.status === 'Active').length} |{' '}
            <strong>Consumed:</strong> {sortedBookings.filter(b => b.status === 'Consumed').length}
          </p>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="modal-content max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookBookmark className="h-5 w-5 text-primary" weight="duotone" />
              {editingBooking ? 'Edit MT Booking' : 'Add New MT Booking'}
            </DialogTitle>
            <DialogDescription>
              Book MT with locked scheme discount rates for future invoices
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-responsive-md">
            <div className="space-y-2">
              <Label htmlFor="supplier" className="modal-label">
                Supplier <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.supplierId}
                onValueChange={(value) => {
                  setFormData(prev => {
                    if (prev.rateMode === 'auto' && prev.orderDate) {
                      const { schemes } = getActiveSchemesForDate(value, prev.orderDate)
                      return { ...prev, supplierId: value, editableSchemes: schemes }
                    }
                    return { ...prev, supplierId: value }
                  })
                }}
              >
                <SelectTrigger id="supplier" className="modal-input">
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.length === 0 ? (
                    <SelectItem value="no-suppliers" disabled>
                      No suppliers available
                    </SelectItem>
                  ) : (
                    suppliers.map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="order-date" className="modal-label">
                Order Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="order-date"
                type="date"
                value={formData.orderDate}
                onChange={(e) => handleOrderDateChange(e.target.value)}
                className="modal-input"
              />
            </div>

            <div className="space-y-2">
              <Label className="modal-label">
                Rate Mode <span className="text-destructive">*</span>
              </Label>
              <RadioGroup
                value={formData.rateMode}
                onValueChange={(value: 'auto' | 'manual') => {
                  if (value === 'auto' && formData.supplierId && formData.orderDate) {
                    const { schemes } = getActiveSchemesForDate(formData.supplierId, formData.orderDate)
                    setFormData(prev => ({ ...prev, rateMode: value, manualRate: '', editableSchemes: schemes }))
                  } else {
                    setFormData(prev => ({ ...prev, rateMode: value, manualRate: '', editableSchemes: [] }))
                  }
                }}
                className="flex flex-col gap-3"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="auto" id="auto-mode" />
                  <Label htmlFor="auto-mode" className="text-responsive-sm font-normal cursor-pointer">
                    Auto (Order Date Based) - Fetch scheme automatically
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="manual" id="manual-mode" />
                  <Label htmlFor="manual-mode" className="text-responsive-sm font-normal cursor-pointer">
                    Manual Rate Entry - Enter rate manually
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {formData.rateMode === 'manual' && (
              <div className="space-y-2">
                <Label htmlFor="manual-rate" className="modal-label">
                  Manual Rate per MT <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="manual-rate"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.manualRate}
                  onChange={(e) => setFormData(prev => ({ ...prev, manualRate: e.target.value }))}
                  className="modal-input font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  Enter the fixed rate per MT for this booking. This rate will be locked permanently.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="consume-start-date" className="modal-label">
                Consume Start Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="consume-start-date"
                type="date"
                value={formData.consumeStartDate}
                onChange={(e) => setFormData(prev => ({ ...prev, consumeStartDate: e.target.value }))}
                className="modal-input"
              />
              <p className="text-xs text-muted-foreground">
                Only invoices from this date onwards can consume this booking
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="booked-mt" className="modal-label">
                Booked MT <span className="text-destructive">*</span>
              </Label>
              <Input
                id="booked-mt"
                type="number"
                step="0.001"
                placeholder="0.000"
                value={formData.bookedMT}
                onChange={(e) => setFormData(prev => ({ ...prev, bookedMT: e.target.value }))}
                className="modal-input font-mono"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="modal-label">
                Notes (Optional)
              </Label>
              <Textarea
                id="notes"
                placeholder="Add any additional notes..."
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                className="modal-input resize-none"
                rows={3}
              />
            </div>

            {formData.rateMode === 'auto' && formData.supplierId && formData.orderDate && (
              <div className="p-3 bg-muted/50 rounded-lg space-y-2">
                <p className="text-xs font-semibold text-foreground">Locked Scheme Rates (Editable):</p>
                {formData.editableSchemes.length > 0 ? (
                  <div className="space-y-2">
                    {formData.editableSchemes.map((scheme, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Lock className="h-3 w-3 text-primary flex-shrink-0" weight="fill" />
                        <span className="text-xs flex-1">{scheme.schemeName}:</span>
                        <Input
                          type="number"
                          step="0.01"
                          value={scheme.ratePerMT}
                          onChange={(e) => {
                            const newRate = parseFloat(e.target.value) || 0
                            setFormData(prev => ({
                              ...prev,
                              editableSchemes: prev.editableSchemes.map((s, i) =>
                                i === idx ? { ...s, ratePerMT: newRate } : s
                              )
                            }))
                          }}
                          className="h-7 w-32 text-xs font-mono"
                          placeholder="0.00"
                        />
                        <span className="text-xs text-muted-foreground">/MT</span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-border">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground">Total Rate:</span>
                        <span className="text-sm font-bold text-primary font-mono">
                          {formatCurrency(formData.editableSchemes.reduce((sum, s) => sum + s.ratePerMT, 0))}/MT
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-warning">
                    ⚠️ No active schemes found for this supplier on {formatDate(formData.orderDate)}
                  </p>
                )}
              </div>
            )}

            {formData.rateMode === 'manual' && formData.manualRate && parseFloat(formData.manualRate) > 0 && (
              <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg space-y-1">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary" weight="fill" />
                  <p className="text-xs font-semibold text-foreground">Manual Rate Locked:</p>
                </div>
                <p className="text-sm font-bold text-primary">{formatCurrency(parseFloat(formData.manualRate))}/MT</p>
                <p className="text-xs text-muted-foreground">
                  This rate will be permanently locked for this booking
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveBooking}>
              {editingBooking ? 'Update' : 'Create'} Booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash className="h-5 w-5 text-destructive" />
              Delete MT Booking
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this MT booking?
              {bookingToDelete && (
                <div className="mt-3 p-3 bg-muted rounded-lg space-y-1 text-xs">
                  <p><strong>Supplier:</strong> {getSupplierName(bookingToDelete.supplierId)}</p>
                  <p><strong>Order Date:</strong> {formatDate(bookingToDelete.orderDate)}</p>
                  <p><strong>Booked MT:</strong> {bookingToDelete.bookedMT.toFixed(3)}</p>
                </div>
              )}
              <p className="mt-3 text-destructive font-semibold">
                This action cannot be undone and will affect discount calculations.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
