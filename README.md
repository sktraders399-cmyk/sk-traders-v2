# Steel Trading ERP - Source-Driven Financial Management

A comprehensive ERP system for steel trading businesses with complete FIFO allocation, discount management, and real-time financial tracking.

## 🚀 Key Features

- **Complete FIFO Allocation System** - Chronological payment-to-invoice allocation that recalculates automatically
- **Advance Payment Handling** - Automatic detection and allocation of advance payments to future invoices
- **Discount Wallet** - Track Payment CD (%), Invoice Close CD (₹/MT), and Fixed Schemes (₹/MT)
- **Annual Discount Management** - Volume-based rebate tracking
- **Multi-Item Invoices** - Support for line-item entry with automatic calculations
- **Source-Driven Architecture** - All reports calculated live from source data
- **PDF Export** - Professional discount reports and pending statements

## 📖 Documentation

- **[FIFO Allocation Guide](./FIFO-ALLOCATION-GUIDE.md)** - Complete guide to understanding the FIFO system with examples
- **[PRD](./PRD.md)** - Full product requirements and feature specifications
- **[Architecture](./ARCHITECTURE.md)** - Technical architecture documentation

## 🧠 How FIFO Works

The system processes all payments and invoices chronologically, regardless of entry order:

- **Payment Jan 1 (₹5L) + Invoice Jan 3 (₹10L)** → ₹5L auto-allocates to invoice
- **Payment Jan 1 (₹15L) + Invoice Jan 3 (₹10L)** → ₹10L to invoice, ₹5L advance
- **Adding Invoice Jan 2** → Complete recalculation in date order

See [FIFO-ALLOCATION-GUIDE.md](./FIFO-ALLOCATION-GUIDE.md) for detailed examples.

## 🎯 Quick Start

1. Navigate to **Suppliers** tab and add your suppliers with optional discount rules
2. Navigate to **Items** tab and add your steel products
3. Navigate to **Invoices** tab and enter purchase invoices with line items
4. Navigate to **Payments** tab and record payments (FIFO auto-allocates)
5. Check **Discount Wallet** for expected vs received discounts
6. Check **Annual Discount** for volume-based rebates

## 💡 Key Concepts

### Source-Driven
- Only raw transactions are stored (invoices, payments, received discounts)
- All reports, balances, and allocations calculated live
- Deleting source data instantly updates everything

### Automatic Advance Detection
- No manual checkbox for advance payments
- System detects advances when payment > available invoices
- Advances use 0-day CD calculation
- Auto-allocate to future invoices when added

### Discount Types
1. **Payment CD** - Percentage on payment amount based on payment days
2. **Invoice Close CD** - ₹/MT based on invoice close days
3. **Fixed Scheme** - ₹/MT for date-range based schemes
4. **Annual Target** - ₹/MT based on achieved volume

## 🔧 Technical Stack

- React 19 + TypeScript
- Tailwind CSS + shadcn/ui components
- Spark KV for persistence
- PDF generation with jsPDF
- Date-based calculations with date-fns

## 📄 License

The Spark Template files and resources from GitHub are licensed under the terms of the MIT license, Copyright GitHub, Inc.
