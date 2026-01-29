/*
 * CALCULATION ENGINE
 * ==================
 * 
 * SOURCE-DRIVEN CALCULATION PRINCIPLE
 * 
 * All functions in this file calculate from source data in real-time.
 * These calculations NEVER modify source data - they only read and compute.
 * 
 * Source Data (Read-Only):
 *   - Invoices (orderDate, invoiceDate, items, amounts, createdAt timestamp)
 *   - Payments (paymentDate, amounts, doNotApplyCD flag, createdAt timestamp)
 *   - Suppliers (CD rules, annual targets, advance CD percentage)
 *   - Fixed Schemes (discount rules, date basis)
 * 
 * Computed Data (Live Calculation):
 *   - Payment allocations (FIFO, timestamp-aware)
 *   - Expected discounts (by type)
 *   - Pending discounts
 *   - Month-wise aggregations
 * 
 * TIMESTAMP-AWARE LOGIC:
 *   - Every Invoice and Payment has a createdAt timestamp (milliseconds)
 *   - FIFO sorting uses (date + timestamp), not date only
 *   - For same-day transactions, createdAt determines chronological order
 *   - Advance CD eligibility is determined at payment time using timestamp comparison
 *   - Once marked as Advance CD, never downgrades to regular CD
 * 
 * Date Usage Rules:
 *   - Fixed Scheme CD: Uses orderDate (or invoiceDate per scheme.dateCalculationBasis)
 *   - Payment CD: Uses paymentDate (day-based, invoice must exist before payment)
 *   - Advance CD: Uses paymentDate (applies to advance portion only, not day-based)
 *   - Invoice Close CD: Uses date when invoice is fully paid (FIFO)
 *   - Annual Discount: Uses orderDate for MT aggregation
 * 
 * Advance Payment CD Rules:
 *   - Advance is any payment amount not mapped to an invoice at payment time
 *   - Advance CD applies to advance portion only (separate slab, typically 3%)
 *   - Advance CD is NOT day-based
 *   - Same-day logic: payment before invoice (by timestamp) = Advance CD
 *   - Same-day logic: payment after invoice (by timestamp) = 0-day slab (regular CD)
 *   - System respects transaction timestamps for allocation priority
 *   - Outstanding balance is calculated from only earlier timestamps
 * 
 * All calculations respect month filters by filtering source data first,
 * then calculating. No pre-computed values are stored.
 */

import {
  PurchaseInvoice,
  Payment,
  PaymentAllocation,
  PaymentAdvanceInfo,
  ReceivedDiscount,
  ExpectedDiscount,
  PendingDiscount,
  Supplier,
  ExpectedAnnualDiscount,
  PendingAnnualDiscount,
  DiscountAllocation,
  FixedScheme
} from './types'

export function calculatePaymentAllocations(
  payments: Payment[],
  invoices: PurchaseInvoice[]
): { allocations: PaymentAllocation[]; paymentAdvanceInfo: Map<string, PaymentAdvanceInfo> } {
  const allocations: PaymentAllocation[] = []
  const paymentAdvanceInfo = new Map<string, PaymentAdvanceInfo>()
  const allocationIsAdvanceGlobal = new Map<string, boolean>()
  
  type Entry = 
    | { type: 'invoice'; date: Date; timestamp: number; data: PurchaseInvoice }
    | { type: 'payment'; date: Date; timestamp: number; data: Payment }
  
  const entries: Entry[] = [
    ...invoices.map(inv => {
      const dateTimestamp = new Date(inv.invoiceDate).getTime()
      const timestamp = inv.createdAt || dateTimestamp
      return { 
        type: 'invoice' as const, 
        date: new Date(inv.invoiceDate),
        timestamp,
        data: inv 
      }
    }),
    ...payments.map(pay => {
      const dateTimestamp = new Date(pay.paymentDate).getTime()
      const timestamp = pay.createdAt || dateTimestamp
      return { 
        type: 'payment' as const, 
        date: new Date(pay.paymentDate),
        timestamp,
        data: pay 
      }
    })
  ]
  
  entries.sort((a, b) => {
    const dateA = a.date.toISOString().split('T')[0]
    const dateB = b.date.toISOString().split('T')[0]
    
    if (dateA !== dateB) {
      return a.timestamp - b.timestamp
    }
    
    const timeDiff = a.timestamp - b.timestamp
    if (timeDiff !== 0) return timeDiff
    
    if (a.type === 'invoice' && b.type === 'payment') return -1
    if (a.type === 'payment' && b.type === 'invoice') return 1
    return 0
  })
  
  const supplierState = new Map<string, {
    pendingInvoices: { invoice: PurchaseInvoice; balance: number }[]
    advancePayments: { payment: Payment; balance: number }[]
    totalOutstanding: number
  }>()
  
  for (const entry of entries) {
    if (entry.type === 'invoice') {
      const invoice = entry.data
      const supplierId = invoice.supplierId
      
      if (!supplierState.has(supplierId)) {
        supplierState.set(supplierId, { pendingInvoices: [], advancePayments: [], totalOutstanding: 0 })
      }
      
      const state = supplierState.get(supplierId)!
      let remainingInvoice = invoice.invoiceAmount
      
      while (state.advancePayments.length > 0 && remainingInvoice > 0) {
        const advancePayment = state.advancePayments[0]
        const allocationAmount = Math.min(remainingInvoice, advancePayment.balance)
        
        const allocationId = `${advancePayment.payment.id}-${invoice.id}-${allocations.length}`
        
        allocations.push({
          id: allocationId,
          paymentId: advancePayment.payment.id,
          invoiceId: invoice.id,
          allocatedAmount: allocationAmount,
          fy: invoice.fy
        })
        
        const paymentTimestamp = advancePayment.payment.createdAt || new Date(advancePayment.payment.paymentDate).getTime()
        const invoiceTimestamp = invoice.createdAt || new Date(invoice.invoiceDate).getTime()
        const isAdvanceAllocation = paymentTimestamp < invoiceTimestamp
        
        allocationIsAdvanceGlobal.set(allocationId, isAdvanceAllocation)
        
        remainingInvoice -= allocationAmount
        advancePayment.balance -= allocationAmount
        
        if (advancePayment.balance <= 0) {
          state.advancePayments.shift()
        }
      }
      
      if (remainingInvoice > 0) {
        state.pendingInvoices.push({
          invoice,
          balance: remainingInvoice
        })
        state.totalOutstanding += remainingInvoice
      }
      
    } else {
      const payment = entry.data
      const supplierId = payment.supplierId
      
      if (!supplierState.has(supplierId)) {
        supplierState.set(supplierId, { pendingInvoices: [], advancePayments: [], totalOutstanding: 0 })
      }
      
      const state = supplierState.get(supplierId)!
      const outstandingAtPaymentTime = state.totalOutstanding
      let remainingPayment = payment.amount
      let allocatedAmount = 0
      
      while (state.pendingInvoices.length > 0 && remainingPayment > 0) {
        const pendingInvoice = state.pendingInvoices[0]
        const allocationAmount = Math.min(remainingPayment, pendingInvoice.balance)
        
        const allocationId = `${payment.id}-${pendingInvoice.invoice.id}-${allocations.length}`
        
        allocations.push({
          id: allocationId,
          paymentId: payment.id,
          invoiceId: pendingInvoice.invoice.id,
          allocatedAmount: allocationAmount,
          fy: payment.fy
        })
        
        allocationIsAdvanceGlobal.set(allocationId, false)
        
        remainingPayment -= allocationAmount
        pendingInvoice.balance -= allocationAmount
        state.totalOutstanding -= allocationAmount
        allocatedAmount += allocationAmount
        
        if (pendingInvoice.balance <= 0) {
          state.pendingInvoices.shift()
        }
      }
      
      const advanceAmount = remainingPayment
      
      paymentAdvanceInfo.set(payment.id, {
        paymentId: payment.id,
        advanceAmount: advanceAmount,
        allocatedAmount: allocatedAmount,
        outstandingAtPaymentTime: outstandingAtPaymentTime,
        allocationIsAdvanceMap: allocationIsAdvanceGlobal
      })
      
      if (remainingPayment > 0) {
        state.advancePayments.push({
          payment,
          balance: remainingPayment
        })
      }
    }
  }
  
  return { allocations, paymentAdvanceInfo }
}

export function isPaymentAdvance(
  payment: Payment,
  paymentAllocations: PaymentAllocation[]
): boolean {
  const allocatedAmount = paymentAllocations
    .filter(a => a.paymentId === payment.id)
    .reduce((sum, a) => sum + a.allocatedAmount, 0)
  
  return allocatedAmount < payment.amount
}

export function calculateExpectedDiscounts(
  invoices: PurchaseInvoice[],
  payments: Payment[],
  paymentAllocations: PaymentAllocation[],
  paymentAdvanceInfo: Map<string, PaymentAdvanceInfo>,
  suppliers: Supplier[],
  fixedSchemes: FixedScheme[] = []
): ExpectedDiscount[] {
  const expectedDiscounts: ExpectedDiscount[] = []
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const invoiceMap = new Map(invoices.map(inv => [inv.id, inv]))
  const paymentMap = new Map(payments.map(pay => [pay.id, pay]))
  
  type PaymentAllocationWithTracking = {
    allocation: PaymentAllocation
    advanceRemaining: number
    regularRemaining: number
  }
  
  const paymentAllocationTracking = new Map<string, PaymentAllocationWithTracking[]>()
  
  for (const payment of payments) {
    const supplier = supplierMap.get(payment.supplierId)
    if (!supplier || payment.doNotApplyCD) continue
    
    const advanceInfo = paymentAdvanceInfo.get(payment.id)
    if (!advanceInfo) continue
    
    const paymentAllocsForThisPayment = paymentAllocations.filter(a => a.paymentId === payment.id)
    
    const trackingList: PaymentAllocationWithTracking[] = []
    
    for (const allocation of paymentAllocsForThisPayment) {
      const invoice = invoiceMap.get(allocation.invoiceId)
      if (!invoice) continue
      
      const isAdvanceAllocation = advanceInfo.allocationIsAdvanceMap.get(allocation.id) || false
      
      let advancePortionForThisAlloc = 0
      let regularPortionForThisAlloc = 0
      
      if (isAdvanceAllocation) {
        advancePortionForThisAlloc = allocation.allocatedAmount
        regularPortionForThisAlloc = 0
      } else {
        advancePortionForThisAlloc = 0
        regularPortionForThisAlloc = allocation.allocatedAmount
      }
      
      trackingList.push({
        allocation,
        advanceRemaining: advancePortionForThisAlloc,
        regularRemaining: regularPortionForThisAlloc
      })
    }
    
    paymentAllocationTracking.set(payment.id, trackingList)
  }
  
  for (const payment of payments) {
    const supplier = supplierMap.get(payment.supplierId)
    if (!supplier || payment.doNotApplyCD) continue
    
    const trackingList = paymentAllocationTracking.get(payment.id)
    if (!trackingList) continue
    
    for (const tracking of trackingList) {
      const allocation = tracking.allocation
      const invoice = invoiceMap.get(allocation.invoiceId)
      if (!invoice) continue
      
      if (tracking.advanceRemaining > 0) {
        if (supplier.advanceCDPercentage && supplier.advanceCDPercentage > 0) {
          const discountAmount = (tracking.advanceRemaining * supplier.advanceCDPercentage) / 100
          
          expectedDiscounts.push({
            id: `advanceCD-${allocation.id}`,
            supplierId: supplier.id,
            paymentId: payment.id,
            invoiceId: invoice.id,
            type: 'advanceCD',
            earnedDate: payment.paymentDate,
            invoiceDate: invoice.invoiceDate,
            eligibleQuantityMT: 0,
            ratePerMT: 0,
            expectedAmount: discountAmount,
            schemeName: `Advance Payment (${supplier.advanceCDPercentage}%)`,
            invoiceNo: invoice.invoiceNo
          })
        }
      }
      
      if (tracking.regularRemaining > 0) {
        const invoiceDate = new Date(invoice.invoiceDate)
        const paymentDate = new Date(payment.paymentDate)
        invoiceDate.setHours(0, 0, 0, 0)
        paymentDate.setHours(0, 0, 0, 0)
        
        const calculatedDays = Math.floor(
          (paymentDate.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24)
        )
        
        const paymentDays = Math.max(0, calculatedDays)
        
        const paymentCDRule = supplier.paymentCDRules?.find(
          rule => paymentDays >= rule.minDays && paymentDays <= rule.maxDays
        )
        
        if (paymentCDRule) {
          const discountAmount = (tracking.regularRemaining * paymentCDRule.percentageRate) / 100
          
          expectedDiscounts.push({
            id: `paymentCD-${allocation.id}`,
            supplierId: supplier.id,
            invoiceId: invoice.id,
            paymentId: payment.id,
            type: 'paymentCD',
            earnedDate: payment.paymentDate,
            invoiceDate: invoice.invoiceDate,
            eligibleQuantityMT: 0,
            ratePerMT: 0,
            expectedAmount: discountAmount,
            invoiceNo: invoice.invoiceNo
          })
        }
      }
    }
  }
  
  for (const payment of payments) {
    const supplier = supplierMap.get(payment.supplierId)
    if (!supplier || payment.doNotApplyCD) continue
    
    const advanceInfo = paymentAdvanceInfo.get(payment.id)
    if (!advanceInfo || advanceInfo.advanceAmount <= 0) continue
    
    const paymentAllocsForThisPayment = paymentAllocations.filter(a => a.paymentId === payment.id)
    if (paymentAllocsForThisPayment.length > 0) continue
    
    if (supplier.advanceCDPercentage && supplier.advanceCDPercentage > 0) {
      const discountAmount = (advanceInfo.advanceAmount * supplier.advanceCDPercentage) / 100
      
      expectedDiscounts.push({
        id: `advanceCD-unallocated-${payment.id}`,
        supplierId: supplier.id,
        paymentId: payment.id,
        type: 'advanceCD',
        earnedDate: payment.paymentDate,
        eligibleQuantityMT: 0,
        ratePerMT: 0,
        expectedAmount: discountAmount,
        schemeName: `Advance Payment (${supplier.advanceCDPercentage}%)`
      })
    }
  }
  
  for (const invoice of invoices) {
    const supplier = supplierMap.get(invoice.supplierId)
    if (!supplier) continue
    
    const invoiceAllocations = paymentAllocations.filter(
      a => a.invoiceId === invoice.id
    )
    
    const totalAllocated = invoiceAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0)
    const isFullyPaid = totalAllocated >= invoice.invoiceAmount
    
    if (isFullyPaid && supplier.invoiceCloseCDRules && supplier.invoiceCloseCDRules.length > 0) {
      const lastPayment = payments
        .filter(p => invoiceAllocations.some(a => a.paymentId === p.id))
        .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())[0]
      
      if (lastPayment && !lastPayment.doNotApplyCD) {
        const calculatedDaysSinceInvoice = Math.floor(
          (new Date(lastPayment.paymentDate).getTime() - 
           new Date(invoice.invoiceDate).getTime()) / 
          (1000 * 60 * 60 * 24)
        )
        
        const daysSinceInvoice = Math.max(0, calculatedDaysSinceInvoice)
        
        const maxSlabDays = Math.max(...supplier.invoiceCloseCDRules.map(rule => rule.maxDays))
        
        if (daysSinceInvoice <= maxSlabDays) {
          const invoiceCloseCDRule = supplier.invoiceCloseCDRules.find(
            rule => daysSinceInvoice >= rule.minDays && daysSinceInvoice <= rule.maxDays
          )
          
          if (invoiceCloseCDRule) {
            expectedDiscounts.push({
              id: `invoiceCloseCD-${invoice.id}`,
              supplierId: supplier.id,
              invoiceId: invoice.id,
              type: 'invoiceCloseCD',
              earnedDate: lastPayment.paymentDate,
              invoiceDate: invoice.invoiceDate,
              eligibleQuantityMT: invoice.quantityMT,
              ratePerMT: invoiceCloseCDRule.ratePerMT,
              expectedAmount: invoice.quantityMT * invoiceCloseCDRule.ratePerMT,
              invoiceNo: invoice.invoiceNo
            })
          }
        }
      }
    }
    
    const applicableSchemes = fixedSchemes.filter(scheme => scheme.supplierId === supplier.id)
    
    for (const scheme of applicableSchemes) {
      const dateBasis = scheme.dateBasis || 'orderDate'
      const dateForSchemeEligibility = dateBasis === 'invoiceDate' 
        ? invoice.invoiceDate 
        : (invoice.orderDate || invoice.invoiceDate)
      
      const checkDate = new Date(dateForSchemeEligibility)
      const fromDate = new Date(scheme.fromDate)
      const toDate = new Date(scheme.toDate)
      
      if (checkDate >= fromDate && checkDate <= toDate) {
        expectedDiscounts.push({
          id: `fixedScheme-${invoice.id}-${scheme.id}`,
          supplierId: supplier.id,
          invoiceId: invoice.id,
          schemeId: scheme.id,
          type: 'fixedScheme',
          earnedDate: dateForSchemeEligibility,
          invoiceDate: invoice.invoiceDate,
          eligibleQuantityMT: invoice.quantityMT,
          ratePerMT: scheme.ratePerMT,
          expectedAmount: invoice.quantityMT * scheme.ratePerMT,
          invoiceNo: invoice.invoiceNo,
          schemeName: scheme.schemeName
        })
      }
    }
  }
  
  return expectedDiscounts
}

export function calculateDiscountAllocations(
  receivedDiscounts: ReceivedDiscount[],
  expectedDiscounts: ExpectedDiscount[]
): { allocations: DiscountAllocation[]; receivedStatus: Map<string, { allocated: number; advance: number }> } {
  const allocations: DiscountAllocation[] = []
  const receivedStatus = new Map<string, { allocated: number; advance: number }>()
  
  const sortedReceived = [...receivedDiscounts]
    .filter(rd => rd.type === 'wallet')
    .sort((a, b) => 
      new Date(a.discountReceivedDate).getTime() - new Date(b.discountReceivedDate).getTime()
    )
  
  const sortedExpected = [...expectedDiscounts].sort((a, b) => 
    new Date(a.earnedDate).getTime() - new Date(b.earnedDate).getTime()
  )
  
  const expectedBalances = new Map(
    sortedExpected.map(exp => [exp.id, exp.expectedAmount])
  )
  
  for (const received of sortedReceived) {
    let remainingReceived = received.amount
    let allocatedAmount = 0
    
    for (const expected of sortedExpected) {
      if (expected.supplierId !== received.supplierId) continue
      
      if (received.allocateToDiscountType && expected.type !== received.allocateToDiscountType) continue
      
      if (received.allocateToSchemeName && expected.schemeName !== received.allocateToSchemeName) continue
      
      const expectedBalance = expectedBalances.get(expected.id) || 0
      if (expectedBalance <= 0) continue
      
      const allocationAmount = Math.min(remainingReceived, expectedBalance)
      
      allocations.push({
        id: `${received.id}-${expected.id}-${allocations.length}`,
        receivedDiscountId: received.id,
        expectedDiscountId: expected.id,
        allocatedAmount: allocationAmount
      })
      
      expectedBalances.set(expected.id, expectedBalance - allocationAmount)
      remainingReceived -= allocationAmount
      allocatedAmount += allocationAmount
      
      if (remainingReceived <= 0) break
    }
    
    receivedStatus.set(received.id, {
      allocated: allocatedAmount,
      advance: remainingReceived
    })
  }
  
  return { allocations, receivedStatus }
}

export function calculatePendingDiscounts(
  expectedDiscounts: ExpectedDiscount[],
  discountAllocations: DiscountAllocation[],
  suppliers: Supplier[]
): PendingDiscount[] {
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  
  return expectedDiscounts.map(expected => {
    const allocations = discountAllocations.filter(
      a => a.expectedDiscountId === expected.id
    )
    
    const receivedAmount = allocations.reduce((sum, a) => sum + a.allocatedAmount, 0)
    const pendingAmount = expected.expectedAmount - receivedAmount
    
    let status: 'Pending' | 'Partially Received' | 'Received' = 'Pending'
    if (receivedAmount >= expected.expectedAmount) {
      status = 'Received'
    } else if (receivedAmount > 0) {
      status = 'Partially Received'
    }
    
    const supplier = supplierMap.get(expected.supplierId)
    
    return {
      ...expected,
      receivedAmount,
      pendingAmount,
      status
    }
  })
}

export function calculateExpectedAnnualDiscounts(
  invoices: PurchaseInvoice[],
  suppliers: Supplier[]
): ExpectedAnnualDiscount[] {
  const expectedAnnual: ExpectedAnnualDiscount[] = []
  
  const supplierAchievedMT = new Map<string, number>()
  
  for (const invoice of invoices) {
    const current = supplierAchievedMT.get(invoice.supplierId) || 0
    supplierAchievedMT.set(invoice.supplierId, current + invoice.quantityMT)
  }
  
  for (const supplier of suppliers) {
    if (!supplier.annualTarget) continue
    
    const achievedMT = supplierAchievedMT.get(supplier.id) || 0
    const expectedAmount = achievedMT * supplier.annualTarget.ratePerMT
    
    expectedAnnual.push({
      id: `annual-${supplier.id}`,
      supplierId: supplier.id,
      supplierName: supplier.name,
      targetMT: supplier.annualTarget.targetMT,
      achievedMT,
      ratePerMT: supplier.annualTarget.ratePerMT,
      expectedAmount
    })
  }
  
  return expectedAnnual
}

export function calculateAnnualDiscountAllocations(
  receivedDiscounts: ReceivedDiscount[],
  expectedAnnual: ExpectedAnnualDiscount[]
): { allocations: DiscountAllocation[]; receivedStatus: Map<string, { allocated: number; advance: number }> } {
  const allocations: DiscountAllocation[] = []
  const receivedStatus = new Map<string, { allocated: number; advance: number }>()
  
  const sortedReceived = [...receivedDiscounts]
    .filter(rd => rd.type === 'annual')
    .sort((a, b) => 
      new Date(a.discountReceivedDate).getTime() - new Date(b.discountReceivedDate).getTime()
    )
  
  const expectedBalances = new Map(
    expectedAnnual.map(exp => [exp.id, exp.expectedAmount])
  )
  
  for (const received of sortedReceived) {
    let remainingReceived = received.amount
    let allocatedAmount = 0
    
    for (const expected of expectedAnnual) {
      if (expected.supplierId !== received.supplierId) continue
      
      const expectedBalance = expectedBalances.get(expected.id) || 0
      if (expectedBalance <= 0) continue
      
      const allocationAmount = Math.min(remainingReceived, expectedBalance)
      
      allocations.push({
        id: `annual-${received.id}-${expected.id}-${allocations.length}`,
        receivedDiscountId: received.id,
        expectedDiscountId: expected.id,
        allocatedAmount: allocationAmount
      })
      
      expectedBalances.set(expected.id, expectedBalance - allocationAmount)
      remainingReceived -= allocationAmount
      allocatedAmount += allocationAmount
      
      if (remainingReceived <= 0) break
    }
    
    receivedStatus.set(received.id, {
      allocated: allocatedAmount,
      advance: remainingReceived
    })
  }
  
  return { allocations, receivedStatus }
}

export function calculatePendingAnnualDiscounts(
  expectedAnnual: ExpectedAnnualDiscount[],
  annualAllocations: DiscountAllocation[]
): PendingAnnualDiscount[] {
  return expectedAnnual.map(expected => {
    const allocations = annualAllocations.filter(
      a => a.expectedDiscountId === expected.id
    )
    
    const receivedAmount = allocations.reduce((sum, a) => sum + a.allocatedAmount, 0)
    const pendingAmount = expected.expectedAmount - receivedAmount
    
    let status: 'Pending' | 'Partially Received' | 'Received' = 'Pending'
    if (receivedAmount >= expected.expectedAmount) {
      status = 'Received'
    } else if (receivedAmount > 0) {
      status = 'Partially Received'
    }
    
    return {
      ...expected,
      receivedAmount,
      pendingAmount,
      status
    }
  })
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount)
}

export function formatMT(mt: number): string {
  return `${mt.toFixed(2)} MT`
}

export function getCurrentFY(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  
  if (month >= 4) {
    return `FY${year}-${(year + 1).toString().slice(2)}`
  } else {
    return `FY${year - 1}-${year.toString().slice(2)}`
  }
}

export function getFYMonths(fy: string): { value: string; label: string }[] {
  const yearMatch = fy.match(/FY(\d{4})-(\d{2})/)
  if (!yearMatch) return []
  
  const startYear = parseInt(yearMatch[1])
  const endYear = parseInt('20' + yearMatch[2])
  
  const months: { value: string; label: string }[] = []
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  
  for (let m = 3; m < 15; m++) {
    const monthIndex = m % 12
    const year = m < 12 ? startYear : endYear
    const monthValue = `${year}-${String(monthIndex + 1).padStart(2, '0')}`
    const shortYear = year.toString().slice(2)
    const monthLabel = `${monthNames[monthIndex]} ${shortYear}`
    months.push({ value: monthValue, label: monthLabel })
  }
  
  return months
}

export function getFYDateRange(fy: string): { startDate: Date; endDate: Date } | null {
  const yearMatch = fy.match(/FY(\d{4})-(\d{2})/)
  if (!yearMatch) return null
  
  const startYear = parseInt(yearMatch[1])
  const endYear = parseInt('20' + yearMatch[2])
  
  const startDate = new Date(startYear, 3, 1)
  const endDate = new Date(endYear, 2, 31, 23, 59, 59, 999)
  
  return { startDate, endDate }
}

export function isDateInFY(date: string | Date, fy: string): boolean {
  const range = getFYDateRange(fy)
  if (!range) return false
  
  const checkDate = new Date(date)
  return checkDate >= range.startDate && checkDate <= range.endDate
}

export function formatDateForInput(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
