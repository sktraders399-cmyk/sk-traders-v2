# FIFO Allocation System Guide

## Overview

The Steel Trading ERP implements a **complete chronological FIFO (First-In-First-Out) allocation system** that automatically allocates payments to invoices based on date order. The system processes all payments and invoices together, sorted by date, and allocates them in real-time regardless of the order they were entered.

## Key Principles

### 1. Chronological Processing
All payments and invoices are processed in strict date order, regardless of when they were entered into the system.

### 2. Complete Recalculation
Every time you add a new payment or invoice, the system recalculates **all allocations from scratch**, ensuring perfect accuracy based on the current data.

### 3. Advance Payment Detection
The system automatically detects advance payments (payments with no matching invoices or exceeding invoice amounts) without any manual input.

### 4. Source-Driven
All allocations are calculated live from source data. No allocation data is stored - it's always computed on-demand.

## How It Works

### Example 1: Basic Advance Payment Scenario

**Scenario:**
- Jan 1: Payment of ₹5,00,000
- Jan 3: Invoice of ₹10,00,000

**Result:**
- The ₹5L payment automatically allocates to the Jan 3 invoice (even though the invoice came later)
- Invoice shows ₹5L allocated, ₹5L pending
- Payment shows as "Regular" (not advance) because it found an invoice to allocate to

### Example 2: Partial Advance Scenario

**Scenario:**
- Jan 1: Payment of ₹15,00,000
- Jan 3: Invoice of ₹10,00,000

**Result:**
- ₹10L from payment allocates to the invoice (fully pays it)
- Remaining ₹5L stays as "Advance" (unallocated)
- Invoice shows fully paid
- Payment shows as "Advance" because part of it couldn't allocate

### Example 3: FIFO Recalculation with New Invoice

**Scenario:**
- Jan 1: Payment of ₹15,00,000
- Jan 3: Invoice of ₹10,00,000
- *Then you add:*
- Jan 2: Invoice of ₹8,00,000

**Result (after recalculation):**
The system reprocesses everything chronologically:
1. Jan 1: Payment ₹15L (pending)
2. Jan 2: Invoice ₹8L → Allocates ₹8L from payment, ₹7L remaining
3. Jan 3: Invoice ₹10L → Allocates remaining ₹7L from payment, ₹3L invoice balance remains

**Final State:**
- Jan 1 Payment: ₹8L to Jan 2 invoice, ₹7L to Jan 3 invoice (Fully allocated)
- Jan 2 Invoice: Fully paid
- Jan 3 Invoice: ₹7L paid, ₹3L pending

### Example 4: Multiple Payments and Invoices

**Scenario:**
- Jan 1: Payment ₹5L
- Jan 2: Invoice ₹3L
- Jan 3: Payment ₹4L
- Jan 4: Invoice ₹8L

**Result (chronological processing):**
1. Jan 1: Payment ₹5L (pending)
2. Jan 2: Invoice ₹3L → Allocates ₹3L from Jan 1 payment, ₹2L remains
3. Jan 3: Payment ₹4L (pending)
4. Jan 4: Invoice ₹8L → Allocates ₹2L from Jan 1 payment + ₹4L from Jan 3 payment = ₹6L, invoice ₹2L remains

**Final State:**
- Jan 1 Payment: ₹3L to Jan 2 invoice, ₹2L to Jan 4 invoice (Fully allocated)
- Jan 2 Invoice: Fully paid
- Jan 3 Payment: ₹4L to Jan 4 invoice (Fully allocated)
- Jan 4 Invoice: ₹6L paid, ₹2L pending

### Example 5: Per-Supplier FIFO

**Important:** FIFO is maintained separately for each supplier.

**Scenario:**
- Jan 1: Payment ₹5L to Supplier A
- Jan 2: Invoice ₹3L from Supplier B
- Jan 3: Invoice ₹4L from Supplier A

**Result:**
- Supplier A: Payment ₹5L allocates to Jan 3 invoice, ₹1L advance
- Supplier B: Jan 2 invoice remains unpaid (no payments for Supplier B)

## Impact on Discount Calculations

### Payment CD (Cash Discount)
- **Advance Payments:** Always treated as **0 days** for CD calculation, regardless of actual dates
- **Regular Payments:** Days calculated as (Payment Date - Invoice Date)
- **Rate:** Applied as **percentage on payment amount** (not per MT)

**Example:**
- Payment ₹10L on Jan 1 (advance, no invoices)
- Invoice ₹8L on Jan 5
- Payment CD rule: 0-7 days = 2%

**Calculation after invoice added:**
- ₹8L allocates from payment to invoice
- Days = Jan 5 - Jan 1 = 4 days
- Expected CD = ₹8,00,000 × 2% = ₹16,000

### Invoice Close CD
- Applied when invoice is **fully paid**
- Days calculated from invoice date to last payment date
- Rate applied as **₹/MT on quantity**

### Fixed Schemes
- Applied to invoices within scheme date range
- Rate applied as **₹/MT on quantity**
- Not affected by payment allocation

## User Interface Indicators

### Payment Status Badges
- **Regular:** Payment fully allocated to invoices
- **Advance:** Payment partially or fully unallocated

### Invoice Status (in Payments tab)
Shows which invoices each payment is allocated to with amounts.

### Info Cards
Both Payments and Invoices pages show info cards explaining the FIFO system behavior.

## Best Practices

### 1. Enter Transactions in Any Order
Don't worry about entering payments and invoices in chronological order - the system handles the allocation automatically.

### 2. Use Correct Dates
Always use the actual transaction dates. The FIFO system relies on accurate dates for proper allocation.

### 3. Review After Adding
After adding a payment or invoice with an earlier date, review the allocations to see how the system redistributed them.

### 4. Delete with Caution
Deleting a payment or invoice triggers complete recalculation. All dependent allocations and discount calculations will update immediately.

## Technical Implementation

### Algorithm
```
1. Combine all payments and invoices into a single list
2. Sort by date (invoices before payments on same date)
3. Process each entry chronologically:
   - For invoices: Try to allocate from existing advance payments, 
     if any remains, add to pending invoices queue
   - For payments: Try to allocate to pending invoices in queue,
     if any remains, add to advance payments queue
4. Generate allocation records from successful matches
```

### Data Flow
```
Source Data (Payments + Invoices)
    ↓
calculatePaymentAllocations() - FIFO Engine
    ↓
Payment Allocations (calculated)
    ↓
calculateExpectedDiscounts() - Uses allocations
    ↓
Expected Discounts (calculated)
```

### Key Functions
- `calculatePaymentAllocations()` - Main FIFO engine in `/src/lib/calculations.ts`
- `isPaymentAdvance()` - Checks if payment has unallocated amount
- All functions are pure and stateless - always calculate from source data

## Verification

### How to Test FIFO System
1. Add a supplier
2. Add a payment on Jan 1 for ₹500,000
3. Verify payment shows as "Advance" with no allocations
4. Add an invoice on Jan 3 for ₹1,000,000
5. Verify payment now shows ₹500,000 allocated to invoice
6. Add another invoice on Jan 2 for ₹300,000
7. Verify allocations recalculated: ₹300,000 to Jan 2, ₹200,000 to Jan 3

## Common Questions

**Q: What happens if I delete an invoice that has payments allocated to it?**
A: The payment amounts become advance payments and will automatically allocate to the next available invoice(s) in FIFO order.

**Q: Can I manually adjust allocations?**
A: No. All allocations are automatic and calculated from source data to ensure accuracy and consistency.

**Q: Do advances expire?**
A: No. Advances remain until there are invoices available to allocate them to.

**Q: How do I see which payments allocated to which invoices?**
A: In the Payments page, each payment row shows all allocations with invoice numbers and amounts.

**Q: What if I have payments and invoices on the same date?**
A: The system processes invoices before payments on the same date, ensuring payments can allocate to same-day invoices.

## Support

For issues or questions about the FIFO allocation system, refer to the PRD.md file or check the source code in `/src/lib/calculations.ts`.
