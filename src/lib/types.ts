export interface Item {
  id: string
  name: string
  unit: 'MT' | 'KG' | 'PCS' | 'TON'
  description?: string
}

export interface Supplier {
  id: string
  name: string
  paymentCDRules: PaymentCDRule[]
  invoiceCloseCDRules: InvoiceCloseCDRule[]
  fixedSchemes: FixedScheme[]
  annualTarget?: AnnualTarget
}

export interface PaymentCDRule {
  minDays: number
  maxDays: number
  percentageRate: number
}

export interface InvoiceCloseCDRule {
  minDays: number
  maxDays: number
  ratePerMT: number
}

export interface FixedScheme {
  id: string
  ratePerMT: number
  fromDate: string
  toDate: string
}

export interface AnnualTarget {
  targetMT: number
  ratePerMT: number
}

export interface Customer {
  id: string
  name: string
}

export interface InvoiceItem {
  itemId: string
  quantityMT: number
  rate: number
  amount: number
}

export interface PurchaseInvoice {
  id: string
  supplierId: string
  invoiceNo: string
  invoiceDate: string
  items: InvoiceItem[]
  quantityMT: number
  invoiceAmount: number
  fy: string
}

export interface Payment {
  id: string
  supplierId: string
  paymentDate: string
  amount: number
  mode: 'NEFT' | 'Cash' | 'Cheque' | 'UPI'
  isAdvance: boolean
  fy: string
}

export interface PaymentAllocation {
  id: string
  paymentId: string
  invoiceId: string
  allocatedAmount: number
  fy: string
}

export interface ReceivedDiscount {
  id: string
  supplierId: string
  discountReceivedDate: string
  amount: number
  notes: string
  status: 'Allocated' | 'Advance'
  type: 'wallet' | 'annual'
  fy: string
}

export interface DiscountAllocation {
  id: string
  receivedDiscountId: string
  expectedDiscountId: string
  allocatedAmount: number
}

export interface ExpectedDiscount {
  id: string
  supplierId: string
  invoiceId?: string
  schemeId?: string
  type: 'paymentCD' | 'invoiceCloseCD' | 'fixedScheme'
  earnedDate: string
  eligibleQuantityMT: number
  ratePerMT: number
  expectedAmount: number
  invoiceNo?: string
  schemeName?: string
}

export interface ExpectedAnnualDiscount {
  id: string
  supplierId: string
  supplierName: string
  targetMT: number
  achievedMT: number
  ratePerMT: number
  expectedAmount: number
}

export interface PendingDiscount extends ExpectedDiscount {
  receivedAmount: number
  pendingAmount: number
  status: 'Pending' | 'Partially Received' | 'Received'
}

export interface PendingAnnualDiscount extends ExpectedAnnualDiscount {
  receivedAmount: number
  pendingAmount: number
  status: 'Pending' | 'Partially Received' | 'Received'
}

export type DiscountCategory = 'paymentCD' | 'invoiceCloseCD' | 'fixedScheme' | 'all'
