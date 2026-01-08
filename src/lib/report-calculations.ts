import {
  PurchaseInvoice,
  SalesInvoice,
  Payment,
  CustomerPayment,
  ExpenseEntry,
  ExpenseType,
  Supplier,
  Customer,
  Item,
  FixedScheme,
  ReceivedDiscount,
  PaymentAllocation
} from './types'
import {
  calculatePaymentAllocations,
  calculateExpectedDiscounts,
  calculateDiscountAllocations
} from './calculations'

export interface InventoryData {
  itemId: string
  itemName: string
  unit: string
  totalPurchaseMT: number
  totalSalesMT: number
  balanceMT: number
  avgPurchaseRate: number
  avgSalesRate: number
  currentStockValue: number
}

export interface InvoiceWiseCost {
  invoiceId: string
  invoiceNo: string
  invoiceDate: string
  supplierName: string
  items: InvoiceItemCost[]
  totalInvoiceAmount: number
  totalLinkedExpenses: number
  totalCost: number
  paymentCDDiscount: number
  invoiceCloseCDDiscount: number
  fixedSchemeDiscount: number
  totalDiscounts: number
  netCost: number
}

export interface InvoiceItemCost {
  itemId: string
  itemName: string
  quantity: number
  rate: number
  itemAmount: number
  linkedExpenses: number
  proportionalPaymentCD: number
  proportionalInvoiceCloseCD: number
  proportionalFixedScheme: number
  totalItemCost: number
  costPerMT: number
}

export interface CostTrendData {
  month: string
  avgPurchaseCost: number
  avgSalesCost: number
  margin: number
  volume: number
}

export interface LossGainDay {
  date: string
  invoiceNo: string
  supplierName: string
  paymentDate: string
  daysDifference: number
  quantityMT: number
  lossGainPerMT: number
  totalLossGain: number
  type: 'loss' | 'gain'
}

export interface CDAtRisk {
  invoiceId: string
  invoiceNo: string
  invoiceDate: string
  supplierName: string
  quantityMT: number
  invoiceAmount: number
  paidAmount: number
  pendingAmount: number
  daysSinceInvoice: number
  expectedPaymentCDRate: number
  expectedInvoiceCloseCDRate: number
  potentialPaymentCD: number
  potentialInvoiceCloseCD: number
  totalCDAtRisk: number
  nextSlabDays: number
  nextSlabPaymentCD: number
  nextSlabInvoiceCloseCD: number
}

export function calculateInventoryReport(
  items: Item[],
  purchaseInvoices: PurchaseInvoice[],
  salesInvoices: SalesInvoice[]
): InventoryData[] {
  const inventory: InventoryData[] = []

  items.forEach(item => {
    let totalPurchaseMT = 0
    let totalPurchaseAmount = 0
    let totalSalesMT = 0
    let totalSalesAmount = 0

    const purchaseBatches: { date: Date; quantityMT: number; rate: number; amount: number }[] = []

    purchaseInvoices.forEach(invoice => {
      if (invoice.items && Array.isArray(invoice.items)) {
        invoice.items.forEach(invItem => {
          if (invItem.itemId === item.id) {
            totalPurchaseMT += invItem.quantityMT
            totalPurchaseAmount += invItem.amount
            purchaseBatches.push({
              date: new Date(invoice.invoiceDate),
              quantityMT: invItem.quantityMT,
              rate: invItem.rate,
              amount: invItem.amount
            })
          }
        })
      }
    })

    salesInvoices.forEach(invoice => {
      if (invoice.items && Array.isArray(invoice.items)) {
        invoice.items.forEach(invItem => {
          if (invItem.itemId === item.id) {
            totalSalesMT += invItem.quantityMT
            totalSalesAmount += invItem.amount
          }
        })
      }
    })

    const balanceMT = totalPurchaseMT - totalSalesMT
    const avgPurchaseRate = totalPurchaseMT > 0 ? totalPurchaseAmount / totalPurchaseMT : 0
    const avgSalesRate = totalSalesMT > 0 ? totalSalesAmount / totalSalesMT : 0
    
    let currentStockValue = 0
    
    if (balanceMT > 0 && purchaseBatches.length > 0) {
      purchaseBatches.sort((a, b) => a.date.getTime() - b.date.getTime())
      
      let remainingSalesMT = totalSalesMT
      let calculatedBalance = 0
      
      for (const batch of purchaseBatches) {
        if (remainingSalesMT >= batch.quantityMT) {
          remainingSalesMT -= batch.quantityMT
        } else if (remainingSalesMT > 0) {
          const remainingQty = batch.quantityMT - remainingSalesMT
          currentStockValue += remainingQty * batch.rate
          calculatedBalance += remainingQty
          remainingSalesMT = 0
        } else {
          currentStockValue += batch.quantityMT * batch.rate
          calculatedBalance += batch.quantityMT
        }
      }
      
      if (calculatedBalance !== balanceMT && Math.abs(calculatedBalance - balanceMT) > 0.01) {
        currentStockValue = balanceMT * avgPurchaseRate
      }
    } else if (balanceMT <= 0) {
      currentStockValue = 0
    }

    inventory.push({
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      totalPurchaseMT,
      totalSalesMT,
      balanceMT,
      avgPurchaseRate,
      avgSalesRate,
      currentStockValue: isNaN(currentStockValue) || !isFinite(currentStockValue) ? 0 : Math.max(0, currentStockValue)
    })
  })

  return inventory.filter(inv => inv.totalPurchaseMT > 0 || inv.totalSalesMT > 0)
}

export function calculateInvoiceWiseCost(
  purchaseInvoices: PurchaseInvoice[],
  expenseEntries: ExpenseEntry[],
  expenseTypes: ExpenseType[],
  suppliers: Supplier[],
  items: Item[],
  payments: Payment[],
  fixedSchemes: FixedScheme[],
  receivedDiscounts: ReceivedDiscount[]
): InvoiceWiseCost[] {
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const itemMap = new Map(items.map(i => [i.id, i]))
  const expenseTypeMap = new Map(expenseTypes.map(e => [e.id, e]))

  const paymentAllocations = calculatePaymentAllocations(payments, purchaseInvoices)
  const expectedDiscounts = calculateExpectedDiscounts(
    purchaseInvoices,
    payments,
    paymentAllocations,
    suppliers,
    fixedSchemes
  )
  const { allocations: discountAllocations } = calculateDiscountAllocations(
    receivedDiscounts,
    expectedDiscounts
  )

  const invoiceCosts: InvoiceWiseCost[] = purchaseInvoices.map(invoice => {
    const supplier = supplierMap.get(invoice.supplierId)
    
    const linkedExpenses = expenseEntries
      .filter(exp => exp.linkedInvoiceId === invoice.id)
      .reduce((sum, exp) => sum + exp.amount, 0)

    const invoiceExpectedDiscounts = expectedDiscounts.filter(
      ed => ed.invoiceId === invoice.id
    )

    let paymentCDExpected = 0
    let invoiceCloseCDExpected = 0
    let fixedSchemeExpected = 0

    invoiceExpectedDiscounts.forEach(ed => {
      const allocatedAmount = discountAllocations
        .filter(da => da.expectedDiscountId === ed.id)
        .reduce((sum, da) => sum + da.allocatedAmount, 0)

      if (ed.type === 'paymentCD') {
        paymentCDExpected += allocatedAmount
      } else if (ed.type === 'invoiceCloseCD') {
        invoiceCloseCDExpected += allocatedAmount
      } else if (ed.type === 'fixedScheme') {
        fixedSchemeExpected += allocatedAmount
      }
    })

    const totalDiscounts = paymentCDExpected + invoiceCloseCDExpected + fixedSchemeExpected
    const totalCost = invoice.invoiceAmount + linkedExpenses
    const netCost = totalCost - totalDiscounts

    const itemCosts: InvoiceItemCost[] = []
    
    if (invoice.items && Array.isArray(invoice.items)) {
      invoice.items.forEach(invItem => {
        const item = itemMap.get(invItem.itemId)
        const itemProportion = invoice.invoiceAmount > 0 ? invItem.amount / invoice.invoiceAmount : 0
        
        const itemLinkedExpenses = linkedExpenses * itemProportion
        const itemPaymentCD = paymentCDExpected * itemProportion
        const itemInvoiceCloseCD = invoiceCloseCDExpected * itemProportion
        const itemFixedScheme = fixedSchemeExpected * itemProportion
        
        const totalItemCost = invItem.amount + itemLinkedExpenses - (itemPaymentCD + itemInvoiceCloseCD + itemFixedScheme)
        const costPerMT = invItem.quantityMT > 0 ? totalItemCost / invItem.quantityMT : 0

        itemCosts.push({
          itemId: invItem.itemId,
          itemName: item?.name || 'Unknown',
          quantity: invItem.quantityMT,
          rate: invItem.rate,
          itemAmount: invItem.amount,
          linkedExpenses: itemLinkedExpenses,
          proportionalPaymentCD: itemPaymentCD,
          proportionalInvoiceCloseCD: itemInvoiceCloseCD,
          proportionalFixedScheme: itemFixedScheme,
          totalItemCost,
          costPerMT
        })
      })
    }

    return {
      invoiceId: invoice.id,
      invoiceNo: invoice.invoiceNo,
      invoiceDate: invoice.invoiceDate,
      supplierName: supplier?.name || 'Unknown',
      items: itemCosts,
      totalInvoiceAmount: invoice.invoiceAmount,
      totalLinkedExpenses: linkedExpenses,
      totalCost,
      paymentCDDiscount: paymentCDExpected,
      invoiceCloseCDDiscount: invoiceCloseCDExpected,
      fixedSchemeDiscount: fixedSchemeExpected,
      totalDiscounts,
      netCost
    }
  })

  return invoiceCosts
}

export function calculateCostTrend(
  purchaseInvoices: PurchaseInvoice[],
  salesInvoices: SalesInvoice[],
  expenseEntries: ExpenseEntry[],
  payments: Payment[],
  suppliers: Supplier[],
  fixedSchemes: FixedScheme[],
  receivedDiscounts: ReceivedDiscount[]
): CostTrendData[] {
  const monthlyData = new Map<string, {
    purchaseAmount: number
    purchaseQty: number
    salesAmount: number
    salesQty: number
    expenses: number
    discounts: number
  }>()

  const paymentAllocations = calculatePaymentAllocations(payments, purchaseInvoices)
  const expectedDiscounts = calculateExpectedDiscounts(
    purchaseInvoices,
    payments,
    paymentAllocations,
    suppliers,
    fixedSchemes
  )
  const { allocations: discountAllocations } = calculateDiscountAllocations(
    receivedDiscounts,
    expectedDiscounts
  )

  purchaseInvoices.forEach(invoice => {
    const date = new Date(invoice.invoiceDate)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    
    const existing = monthlyData.get(monthKey) || {
      purchaseAmount: 0,
      purchaseQty: 0,
      salesAmount: 0,
      salesQty: 0,
      expenses: 0,
      discounts: 0
    }

    const linkedExpenses = expenseEntries
      .filter(exp => exp.linkedInvoiceId === invoice.id)
      .reduce((sum, exp) => sum + exp.amount, 0)

    const invoiceDiscounts = expectedDiscounts
      .filter(ed => ed.invoiceId === invoice.id)
      .reduce((sum, ed) => {
        const allocated = discountAllocations
          .filter(da => da.expectedDiscountId === ed.id)
          .reduce((s, da) => s + da.allocatedAmount, 0)
        return sum + allocated
      }, 0)

    const invoiceQty = invoice.items && invoice.items.length > 0
      ? invoice.items.reduce((sum, item) => sum + item.quantityMT, 0)
      : invoice.quantityMT

    monthlyData.set(monthKey, {
      ...existing,
      purchaseAmount: existing.purchaseAmount + invoice.invoiceAmount,
      purchaseQty: existing.purchaseQty + invoiceQty,
      expenses: existing.expenses + linkedExpenses,
      discounts: existing.discounts + invoiceDiscounts
    })
  })

  salesInvoices.forEach(invoice => {
    const date = new Date(invoice.invoiceDate)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    
    const existing = monthlyData.get(monthKey) || {
      purchaseAmount: 0,
      purchaseQty: 0,
      salesAmount: 0,
      salesQty: 0,
      expenses: 0,
      discounts: 0
    }

    const invoiceQty = invoice.items && invoice.items.length > 0
      ? invoice.items.reduce((sum, item) => sum + item.quantityMT, 0)
      : invoice.quantityMT

    monthlyData.set(monthKey, {
      ...existing,
      salesAmount: existing.salesAmount + invoice.invoiceAmount,
      salesQty: existing.salesQty + invoiceQty
    })
  })

  const sortedMonths = Array.from(monthlyData.keys()).sort()

  return sortedMonths.map(month => {
    const data = monthlyData.get(month)!
    const netPurchaseCost = data.purchaseAmount + data.expenses - data.discounts
    const avgPurchaseCost = data.purchaseQty > 0 ? netPurchaseCost / data.purchaseQty : 0
    const avgSalesCost = data.salesQty > 0 ? data.salesAmount / data.salesQty : 0
    const margin = avgSalesCost - avgPurchaseCost

    return {
      month,
      avgPurchaseCost: isNaN(avgPurchaseCost) || !isFinite(avgPurchaseCost) ? 0 : avgPurchaseCost,
      avgSalesCost: isNaN(avgSalesCost) || !isFinite(avgSalesCost) ? 0 : avgSalesCost,
      margin: isNaN(margin) || !isFinite(margin) ? 0 : margin,
      volume: data.purchaseQty
    }
  })
}

export function calculateLossGainDays(
  purchaseInvoices: PurchaseInvoice[],
  payments: Payment[],
  paymentAllocations: PaymentAllocation[],
  suppliers: Supplier[]
): LossGainDay[] {
  const lossGainDays: LossGainDay[] = []
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))

  purchaseInvoices.forEach(invoice => {
    const supplier = supplierMap.get(invoice.supplierId)
    if (!supplier) return

    const invoiceAllocations = paymentAllocations.filter(a => a.invoiceId === invoice.id)
    
    invoiceAllocations.forEach(allocation => {
      const payment = payments.find(p => p.id === allocation.paymentId)
      if (!payment) return

      const invoiceDate = new Date(invoice.invoiceDate)
      const paymentDate = new Date(payment.paymentDate)
      const daysDifference = Math.floor(
        (paymentDate.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24)
      )

      let lossGainPerMT = 0

      if (daysDifference < 0) {
        const daysEarly = Math.abs(daysDifference)
        const estimatedRate = 0.5
        lossGainPerMT = -daysEarly * estimatedRate
      } else if (daysDifference > 30) {
        const daysLate = daysDifference - 30
        const estimatedRate = 0.3
        lossGainPerMT = daysLate * estimatedRate
      }

      if (lossGainPerMT !== 0) {
        const totalLossGain = lossGainPerMT * invoice.quantityMT

        lossGainDays.push({
          date: invoice.invoiceDate,
          invoiceNo: invoice.invoiceNo,
          supplierName: supplier.name,
          paymentDate: payment.paymentDate,
          daysDifference,
          quantityMT: invoice.quantityMT,
          lossGainPerMT,
          totalLossGain,
          type: lossGainPerMT < 0 ? 'loss' : 'gain'
        })
      }
    })
  })

  return lossGainDays.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}

export function calculateCDAtRisk(
  purchaseInvoices: PurchaseInvoice[],
  payments: Payment[],
  paymentAllocations: PaymentAllocation[],
  suppliers: Supplier[]
): CDAtRisk[] {
  const cdAtRisk: CDAtRisk[] = []
  const supplierMap = new Map(suppliers.map(s => [s.id, s]))
  const today = new Date()

  purchaseInvoices.forEach(invoice => {
    const supplier = supplierMap.get(invoice.supplierId)
    if (!supplier) return

    const allocatedAmount = paymentAllocations
      .filter(a => a.invoiceId === invoice.id)
      .reduce((sum, a) => sum + a.allocatedAmount, 0)

    const pendingAmount = invoice.invoiceAmount - allocatedAmount

    if (pendingAmount > 0) {
      const invoiceDate = new Date(invoice.invoiceDate)
      const daysSinceInvoice = Math.floor(
        (today.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24)
      )

      const currentPaymentCDRule = supplier.paymentCDRules?.find(
        rule => daysSinceInvoice >= rule.minDays && daysSinceInvoice <= rule.maxDays
      )
      const currentInvoiceCloseCDRule = supplier.invoiceCloseCDRules?.find(
        rule => daysSinceInvoice >= rule.minDays && daysSinceInvoice <= rule.maxDays
      )

      const expectedPaymentCDRate = currentPaymentCDRule?.percentageRate || 0
      const expectedInvoiceCloseCDRate = currentInvoiceCloseCDRule?.ratePerMT || 0

      const potentialPaymentCD = (pendingAmount * expectedPaymentCDRate) / 100
      const potentialInvoiceCloseCD = invoice.quantityMT * expectedInvoiceCloseCDRate

      const nextPaymentCDSlab = supplier.paymentCDRules
        ?.filter(rule => rule.minDays > daysSinceInvoice)
        .sort((a, b) => a.minDays - b.minDays)[0]

      const nextInvoiceCloseCDSlab = supplier.invoiceCloseCDRules
        ?.filter(rule => rule.minDays > daysSinceInvoice)
        .sort((a, b) => a.minDays - b.minDays)[0]

      const nextSlabDays = nextPaymentCDSlab?.minDays || nextInvoiceCloseCDSlab?.minDays || 0

      cdAtRisk.push({
        invoiceId: invoice.id,
        invoiceNo: invoice.invoiceNo,
        invoiceDate: invoice.invoiceDate,
        supplierName: supplier.name,
        quantityMT: invoice.quantityMT,
        invoiceAmount: invoice.invoiceAmount,
        paidAmount: allocatedAmount,
        pendingAmount,
        daysSinceInvoice,
        expectedPaymentCDRate,
        expectedInvoiceCloseCDRate,
        potentialPaymentCD,
        potentialInvoiceCloseCD,
        totalCDAtRisk: potentialPaymentCD + potentialInvoiceCloseCD,
        nextSlabDays,
        nextSlabPaymentCD: nextPaymentCDSlab?.percentageRate || 0,
        nextSlabInvoiceCloseCD: nextInvoiceCloseCDSlab?.ratePerMT || 0
      })
    }
  })

  return cdAtRisk.sort((a, b) => b.totalCDAtRisk - a.totalCDAtRisk)
}
