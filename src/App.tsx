import { useState, useEffect } from 'react'
import { useKV } from '@github/spark/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { getCurrentFY } from '@/lib/calculations'
import {
  Supplier,
  PurchaseInvoice,
  Payment,
  PaymentAllocation,
  ReceivedDiscount,
  Customer,
  Item
} from '@/lib/types'
import SuppliersPage from '@/components/suppliers-page'
import ItemsPage from '@/components/items-page'
import InvoicesPage from '@/components/invoices-page'
import PaymentsPage from '@/components/payments-page'
import DiscountWalletPage from '@/components/discount-wallet-page'
import AnnualDiscountPage from '@/components/annual-discount-page'

function App() {
  const [currentFY] = useState(getCurrentFY())
  
  const [suppliers, setSuppliersRaw] = useKV<Supplier[]>('suppliers', [])
  const [customers, setCustomersRaw] = useKV<Customer[]>('customers', [])
  const [items, setItemsRaw] = useKV<Item[]>('items', [])
  const [invoices, setInvoicesRaw] = useKV<PurchaseInvoice[]>('invoices', [])
  const [payments, setPaymentsRaw] = useKV<Payment[]>('payments', [])
  const [receivedDiscounts, setReceivedDiscountsRaw] = useKV<ReceivedDiscount[]>('received-discounts', [])
  
  const [activeTab, setActiveTab] = useState('suppliers')

  const safeSuppliers = suppliers || []
  const safeItems = items || []
  const safeInvoices = invoices || []
  const safePayments = payments || []
  const safeReceivedDiscounts = receivedDiscounts || []
  
  const setSuppliers = (updater: (prev: Supplier[]) => Supplier[]) => {
    setSuppliersRaw((prev) => updater(prev || []))
  }
  
  const setItems = (updater: (prev: Item[]) => Item[]) => {
    setItemsRaw((prev) => updater(prev || []))
  }
  
  const setInvoices = (updater: (prev: PurchaseInvoice[]) => PurchaseInvoice[]) => {
    setInvoicesRaw((prev) => updater(prev || []))
  }
  
  const setPayments = (updater: (prev: Payment[]) => Payment[]) => {
    setPaymentsRaw((prev) => updater(prev || []))
  }
  
  const setReceivedDiscounts = (updater: (prev: ReceivedDiscount[]) => ReceivedDiscount[]) => {
    setReceivedDiscountsRaw((prev) => updater(prev || []))
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                Steel Trading ERP
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Source-Driven Financial Management System
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-sm px-3 py-1.5 font-mono">
                {currentFY}
              </Badge>
              <Badge className="bg-accent text-accent-foreground animate-pulse-subtle text-xs px-2.5 py-1">
                LIVE
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-6 w-full max-w-4xl mx-auto">
            <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
            <TabsTrigger value="items">Items</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="wallet">Discount Wallet</TabsTrigger>
            <TabsTrigger value="annual">Annual Discount</TabsTrigger>
          </TabsList>

          <TabsContent value="suppliers" className="space-y-6">
            <SuppliersPage 
              suppliers={safeSuppliers}
              setSuppliers={setSuppliers}
            />
          </TabsContent>

          <TabsContent value="items" className="space-y-6">
            <ItemsPage 
              items={safeItems}
              setItems={setItems}
            />
          </TabsContent>

          <TabsContent value="invoices" className="space-y-6">
            <InvoicesPage
              invoices={safeInvoices}
              setInvoices={setInvoices}
              suppliers={safeSuppliers}
              items={safeItems}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="payments" className="space-y-6">
            <PaymentsPage
              payments={safePayments}
              setPayments={setPayments}
              invoices={safeInvoices}
              suppliers={safeSuppliers}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="wallet" className="space-y-6">
            <DiscountWalletPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              payments={safePayments}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              currentFY={currentFY}
            />
          </TabsContent>

          <TabsContent value="annual" className="space-y-6">
            <AnnualDiscountPage
              suppliers={safeSuppliers}
              invoices={safeInvoices}
              receivedDiscounts={safeReceivedDiscounts}
              setReceivedDiscounts={setReceivedDiscounts}
              currentFY={currentFY}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

export default App
