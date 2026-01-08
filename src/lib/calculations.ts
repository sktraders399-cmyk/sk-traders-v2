import {
  PurchaseInvoice,
  Payment,
  PaymentAllocation,
  ReceivedDiscount,
  ExpectedDiscount,
  PendingDiscount,
  Supplier,
  ExpectedAnnualDiscount,
  PendingAnnualDiscount,
  DiscountAllocation
} from './types'

export function calculatePaymentAllocations(
  payments: Payment[],
  invoices: PurchaseInvoice[]
): PaymentAllocation[] {
  const allocations: PaymentAllocation[] = []
  
  const sortedPayments = [...payments].sort((a, b) => 
    new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
  )
  
  const sortedInvoices = [...invoices].sort((a, b) => 
    new Date(a.invoiceDate).getTime() - new Date(b.invoiceDate).getTime()
  )
  
  const invoiceBalances = new Map(
    sortedInvoices.map(inv => [inv.id, inv.invoiceAmount])
  )
  
  for (const payment of sortedPayments) {
    let remainingPayment = payment.amount
    
    for (const invoice of sortedInvoices) {
      if (invoice.supplierId !== payment.supplierId) continue
      if (new Date(invoice.invoiceDate) > new Date(payment.paymentDate)) continue
      
      const invoiceBalance = invoiceBalances.get(invoice.id) || 0
      if (invoiceBalance <= 0) continue
      
      const allocationAmount = Math.min(remainingPayment, invoiceBalance)
      
      allocations.push({
        id: `${payment.id}-${invoice.id}-${allocations.length}`,
        paymentId: payment.id,
        invoiceId: invoice.id,
        allocatedAmount: allocationAmount,
        fy: payment.fy
      })
      
      invoiceBalances.set(invoice.id, invoiceBalance - allocationAmount)
      remainingPayment -= allocationAmount
      
      if (remainingPayment <= 0) break
    }
  }
  
  return allocations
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
  suppliers: Supplier[]
): ExpectedDiscount[] {
  const expectedDiscounts: ExpectedDiscount[] = []
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  
  for (const invoice of invoices) {
    const supplier = supplierMap.get(invoice.supplierId)
    if (!supplier) continue
    
    const invoiceAllocations = paymentAllocations.filter(
      a => a.invoiceId === invoice.id
    )
    
    for (const allocation of invoiceAllocations) {
      const payment = payments.find(p => p.id === allocation.paymentId)
      if (!payment) continue
      
      const isAdvance = isPaymentAdvance(payment, paymentAllocations)
      
      const paymentDays = isAdvance 
        ? 0 
        : Math.floor(
            (new Date(payment.paymentDate).getTime() - 
             new Date(invoice.invoiceDate).getTime()) / 
            (1000 * 60 * 60 * 24)
          )
      
      const paymentCDRule = supplier.paymentCDRules.find(
        rule => paymentDays >= rule.minDays && paymentDays <= rule.maxDays
      )
      
      if (paymentCDRule) {
        const allocatedQtyMT = (allocation.allocatedAmount / invoice.invoiceAmount) * invoice.quantityMT
        
        expectedDiscounts.push({
          id: `paymentCD-${allocation.id}`,
          supplierId: supplier.id,
          invoiceId: invoice.id,
          type: 'paymentCD',
          earnedDate: payment.paymentDate,
          eligibleQuantityMT: allocatedQtyMT,
          ratePerMT: paymentCDRule.ratePerMT,
          expectedAmount: allocatedQtyMT * paymentCDRule.ratePerMT,
          invoiceNo: invoice.invoiceNo
        })
      }
    }
    
    const isFullyPaid = invoiceAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0) >= invoice.invoiceAmount
    
    if (isFullyPaid) {
      const lastPayment = payments
        .filter(p => invoiceAllocations.some(a => a.paymentId === p.id))
        .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())[0]
      
      if (lastPayment) {
        const daysSinceInvoice = Math.floor(
          (new Date(lastPayment.paymentDate).getTime() - 
           new Date(invoice.invoiceDate).getTime()) / 
          (1000 * 60 * 60 * 24)
        )
        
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
            eligibleQuantityMT: invoice.quantityMT,
            ratePerMT: invoiceCloseCDRule.ratePerMT,
            expectedAmount: invoice.quantityMT * invoiceCloseCDRule.ratePerMT,
            invoiceNo: invoice.invoiceNo
          })
        }
      }
    }
    
    for (const scheme of supplier.fixedSchemes) {
      const invoiceDate = new Date(invoice.invoiceDate)
      const fromDate = new Date(scheme.fromDate)
      const toDate = new Date(scheme.toDate)
      
      if (invoiceDate >= fromDate && invoiceDate <= toDate) {
        expectedDiscounts.push({
          id: `fixedScheme-${invoice.id}-${scheme.id}`,
          supplierId: supplier.id,
          invoiceId: invoice.id,
          schemeId: scheme.id,
          type: 'fixedScheme',
          earnedDate: invoice.invoiceDate,
          eligibleQuantityMT: invoice.quantityMT,
          ratePerMT: scheme.ratePerMT,
          expectedAmount: invoice.quantityMT * scheme.ratePerMT,
          invoiceNo: invoice.invoiceNo,
          schemeName: `Fixed Scheme ₹${scheme.ratePerMT}/MT`
        })
      }
    }
  }
  
  return expectedDiscounts
}

export function calculateDiscountAllocations(
  receivedDiscounts: ReceivedDiscount[],
  expectedDiscounts: ExpectedDiscount[]
): DiscountAllocation[] {
  const allocations: DiscountAllocation[] = []
  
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
    
    for (const expected of sortedExpected) {
      if (expected.supplierId !== received.supplierId) continue
      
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
      
      if (remainingReceived <= 0) break
    }
  }
  
  return allocations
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
): DiscountAllocation[] {
  const allocations: DiscountAllocation[] = []
  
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
      
      if (remainingReceived <= 0) break
    }
  }
  
  return allocations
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
