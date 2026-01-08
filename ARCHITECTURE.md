# Steel Trading ERP - Architecture Implementation

## System Principle
✅ **Source-driven ERP**: No reports are stored. All reports are LIVE calculated from source tables. Only Received Discounts and Payments are stored.

## Frontend Architecture (Web UI)

| UI Layer | Purpose | Implementation Status |
|----------|---------|----------------------|
| Login + FY Selector | Auto-load current FY on login | ✅ Implemented in App.tsx |
| Supplier Master | Payment CD %, Invoice Close CD, Fixed Scheme, Annual Target | ✅ Implemented in suppliers-page.tsx |
| Item Master | Items for multi-item invoices | ❌ Not needed per requirements ("NO item-level stock tracking") |
| Invoice Entry | Multiple items, delete/edit | ✅ Implemented in invoices-page.tsx (amount/MT based) |
| Payment Entry | Auto FIFO + Auto Advance (0-day CD) | ✅ Implemented in payments-page.tsx |
| Discount Wallet | Expected LIVE, Received STORED | ✅ Implemented in discount-wallet-page.tsx |
| Annual Discount | Expected LIVE, Received STORED | ✅ Implemented in annual-discount-page.tsx |
| Reports | LIVE only, no storage | ✅ All calculations in calculations.ts |

## Data Storage (Source Tables)

### Stored in KV Store (useKV hook)
1. **Suppliers** - Master data with discount rules
2. **Customers** - Basic ledger support (prepared but not actively used)
3. **Purchase Invoices** - Supplier, Invoice No, Date, Quantity MT, Amount
4. **Payments** - Supplier, Date, Amount, Mode
5. **Received Discounts** - Supplier, Date, Amount, Notes, Status (Allocated/Advance), Type (wallet/annual)

### LIVE Calculated (Never Stored)
1. **Payment Allocations** - FIFO allocation from payments to invoices
2. **Expected Discounts** - From Payment CD, Invoice Close CD, Fixed Schemes
3. **Discount Allocations** - FIFO allocation from received to expected discounts
4. **Pending Discounts** - Expected - Allocated Received
5. **Expected Annual Discounts** - Achieved MT × Rate/MT
6. **Pending Annual Discounts** - Expected Annual - Allocated Received Annual

## Key Features

### ✅ Automatic Advance Detection
- Payment Entry does NOT have a manual "Advance Payment" checkbox
- System automatically detects advance when payment has unallocated amount after FIFO processing
- Advance payments automatically use **0 Days for Payment CD calculation**
- Advance payments auto-allocate to future invoices when added (complete recalculation)

### ✅ Complete Chronological FIFO Allocation System
- **Payment → Invoice allocation**: Processes ALL entries chronologically regardless of entry order
- **Algorithm**: 
  1. Combines all payments and invoices into single list
  2. Sorts by date (invoices before payments on same date)
  3. Maintains per-supplier queues of pending invoices and advance payments
  4. Processes chronologically: advances allocate to future invoices, payments allocate to pending invoices
- **Recalculation**: Every new payment/invoice triggers complete recalculation from scratch
- **Example**: Payment Jan 1 (₹5L) + Invoice Jan 3 (₹10L) = ₹5L allocated; Adding Invoice Jan 2 (₹3L) recalculates = ₹3L to Jan 2, ₹2L to Jan 3
- **Received Discount → Expected Discount allocation**: Oldest expected first
- **Partial allocations allowed**: Payment/receipt can partially cover invoice/expected discount

### ✅ Source-Driven Delete Behavior
- Deleting any source entry (invoice, payment, received discount) immediately:
  - Recalculates all FIFO allocations
  - Updates all pending balances
  - Reopens affected expected discounts
  - Reflects instantly across all UI components

### ✅ Data Persistence
- All data stored in Spark KV store via `useKV` hook
- Survives browser refresh, cache clear, logout
- NO localStorage or sessionStorage dependency
- NO server/backend needed beyond Spark's KV infrastructure

### ✅ PDF Export
- Export full discount reports
- Export pending-only statements
- Professionally formatted with summary totals
- Timestamped filenames

## Calculation Engines

### FIFO Payment Allocation Algorithm

The core of the system is the chronological FIFO allocation engine in `calculatePaymentAllocations()`:

```typescript
Algorithm Overview:
1. Combine all payments and invoices into a single chronological list
2. Sort by date (with invoices before payments on same date)
3. Process each entry in order:
   - For invoices: Allocate from advance payment queue, add remainder to pending invoice queue
   - For payments: Allocate to pending invoice queue, add remainder to advance payment queue
4. Maintain separate queues per supplier
5. Generate allocation records for all successful matches
```

**Key Characteristics:**
- **Stateless**: Always calculates from scratch, never stores intermediate state
- **Complete Recalculation**: Every new entry triggers full reprocessing
- **Per-Supplier**: Each supplier has independent FIFO queues
- **Partial Allocations**: Supports splitting payments/invoices across multiple allocations
- **Chronological**: Processes strictly by date regardless of entry order

**Example Flow:**
```
Initial State: Empty

Add: Payment P1 (Jan 1, ₹5L, Supplier A)
→ No invoices yet
→ P1 added to advance queue for Supplier A

Add: Invoice I1 (Jan 3, ₹10L, Supplier A)
→ Recalculate from scratch
→ Process Jan 1: P1 (₹5L) → advance queue
→ Process Jan 3: I1 (₹10L) → allocate ₹5L from P1, ₹5L remains pending
→ Allocations: [P1→I1: ₹5L]

Add: Invoice I2 (Jan 2, ₹3L, Supplier A)
→ Recalculate from scratch
→ Process Jan 1: P1 (₹5L) → advance queue
→ Process Jan 2: I2 (₹3L) → allocate ₹3L from P1, P1 has ₹2L left
→ Process Jan 3: I1 (₹10L) → allocate ₹2L from P1, ₹8L remains pending
→ Allocations: [P1→I2: ₹3L, P1→I1: ₹2L]
```

### Payment CD Calculation
```typescript
// For advance payments (auto-detected)
paymentDays = 0

// For normal payments
paymentDays = Math.floor((paymentDate - invoiceDate) / (1000 * 60 * 60 * 24))

// Find applicable CD rule
rule = paymentCDRules.find(r => paymentDays >= r.minDays && paymentDays <= r.maxDays)

// Calculate expected discount (IMPORTANT: % on payment amount, NOT per MT)
expectedAmount = (allocatedPaymentAmount * rule.percentageRate) / 100
```

### Invoice Close CD Calculation
```typescript
// Only when invoice is fully paid
isFullyPaid = sum(allocations) >= invoiceAmount

// Days from last payment to invoice date
daysSinceInvoice = Math.floor((lastPaymentDate - invoiceDate) / (1000 * 60 * 60 * 24))

// Find applicable rule and calculate
expectedAmount = quantityMT * rule.ratePerMT
```

### Fixed Scheme Calculation
```typescript
// Check if invoice date falls within scheme date range
if (invoiceDate >= scheme.fromDate && invoiceDate <= scheme.toDate) {
  expectedAmount = quantityMT * scheme.ratePerMT
}
```

### Annual Discount Calculation
```typescript
achievedMT = sum(invoice.quantityMT for all invoices of supplier)
expectedAmount = achievedMT * annualTarget.ratePerMT
```

## UI Structure

### Discount Wallet Page
1. **Filters at TOP**: Supplier, Discount Category
2. **Summary Cards (LIVE)**: Expected, Received (Allocated + Advance separately), Pending
3. **Pending Discounts List (TOP)**: Columns: Supplier, Invoice/Scheme, Type, Earned Date, Expected, Received, Pending, Status
4. **Received Discounts List (BOTTOM)**: Columns: Supplier, Date, Notes, Amount, Status, DELETE button

### Annual Discount Page
1. **Summary Cards**: Expected, Received, Pending
2. **Pending Annual Discounts (TOP)**: Supplier, Target MT, Achieved MT, Rate/MT, Expected, Received, Pending, Status
3. **Received Annual Discounts (BOTTOM)**: Supplier, Date, Notes, Amount, Status, DELETE button

## Validation Checklist
- ✅ Advance payment = 0-day CD (automatic detection)
- ✅ FIFO everywhere
- ✅ No double received entries
- ✅ Advance auto-allocates later
- ✅ Delete updates everything instantly
- ✅ Reports always mirror source data
- ✅ No stored reports, ever
- ✅ Data persists across browser refresh/logout
- ✅ All configs + received discounts stored in KV
- ✅ PDF export functionality

## Technology Stack
- **Frontend**: React 19 + TypeScript
- **UI Components**: shadcn/ui v4 (Radix UI primitives)
- **Styling**: Tailwind CSS v4
- **State Management**: React useState + useKV (Spark persistence)
- **Icons**: Phosphor Icons
- **PDF Export**: jsPDF + jspdf-autotable
- **Date Handling**: date-fns
- **Build Tool**: Vite

## File Structure
```
src/
├── App.tsx                          # Main app with tabs navigation
├── components/
│   ├── suppliers-page.tsx           # Supplier master CRUD
│   ├── invoices-page.tsx            # Invoice entry
│   ├── payments-page.tsx            # Payment entry with auto-advance
│   ├── discount-wallet-page.tsx     # Expected vs Received discounts
│   └── annual-discount-page.tsx     # Annual discount tracking
├── lib/
│   ├── types.ts                     # All TypeScript interfaces
│   ├── calculations.ts              # LIVE calculation engines (FIFO, discounts)
│   ├── pdf-export.ts                # PDF generation functions
│   └── utils.ts                     # Utility functions (cn, etc.)
├── index.css                        # Theme CSS variables
└── main.tsx                         # App entry point (DO NOT EDIT)
```

## Key Principles Followed
1. **Single Source of Truth**: Only source entries stored, everything else calculated
2. **Immutability**: All state updates use functional updaters
3. **Type Safety**: Full TypeScript coverage with strict interfaces
4. **Reactivity**: useKV ensures data persistence + React state ensures UI reactivity
5. **Performance**: useMemo for expensive calculations
6. **UX**: Immediate feedback, confirmation dialogs for destructive actions
7. **Accessibility**: Proper labels, keyboard navigation, WCAG AA contrast ratios

## Architecture Alignment with Diagram
The implemented system fully aligns with the provided architecture diagram, with one clarification:
- **Item Master**: Not implemented as the requirements explicitly state "NO item-level stock tracking (amount/MT based only)"
- All other layers match exactly as specified in the diagram
