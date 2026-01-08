# Source-Driven Steel Trading ERP

A strict source-driven ERP system where all reports, balances, and KPIs are calculated live from raw source entries only. No report data is ever stored, and all changes to source entries reflect instantly across the entire system.

**Experience Qualities**:
1. **Precise** - Financial calculations must be exact, transparent, and instantly verifiable against source data
2. **Immediate** - All changes to source data propagate instantly through the system with no delay or caching
3. **Reliable** - Data persists across browser refreshes and sessions with zero data loss

**Complexity Level**: Complex Application (advanced functionality, likely with multiple views)
This is a full-featured ERP with multiple interconnected modules including purchase management, payment processing, FIFO allocation engines, and complex discount calculation logic across multiple categories.

### Item Reports with Invoice-wise Cost Analysis
- **Functionality**: View item-wise purchase/sales reports with detailed invoice-wise cost calculation including expenses, discounts (Payment CD, Invoice Close CD, Fixed Schemes), and net cost per MT
- **Purpose**: Understand true cost per item per invoice after all adjustments for accurate pricing and profitability analysis
- **Trigger**: Navigate to Item Reports page
- **Progression**: Select item → View all transactions → See invoice-wise breakdown → Cost includes: base amount + linked expenses - all discount types → Display final cost per MT
- **Success criteria**: Each invoice shows item cost with proportional expense allocation, all three discount types deducted proportionally, accurate net cost per MT displayed

### Inventory Report
- **Functionality**: Real-time stock position showing total purchases, sales, current balance, and stock valuation by item
- **Purpose**: Monitor inventory levels and value for operational planning
- **Trigger**: Navigate to Reports → Inventory
- **Progression**: Page load → Calculate from source invoices → Show item-wise summary → Display totals
- **Success criteria**: Balance = Purchases - Sales, stock value calculated using average purchase rate, all calculations live from source data

### Cost Trend Report
- **Functionality**: Month-wise analysis of average purchase cost, sales price, and margin trends after accounting for expenses and discounts
- **Purpose**: Track cost evolution and margin performance over time
- **Trigger**: Navigate to Reports → Cost Trend
- **Progression**: Page load → Group by month → Calculate net costs (purchases + expenses - discounts) → Compare with sales → Show margin
- **Success criteria**: Monthly aggregation accurate, margin calculated correctly, trends visible across FY

### Loss/Gain Day Report
- **Functionality**: Analyze financial impact of payment timing - early payments result in opportunity cost loss, late payments beyond optimal window result in working capital cost
- **Purpose**: Identify and quantify the financial impact of payment timing decisions
- **Trigger**: Navigate to Reports → Loss/Gain Days
- **Progression**: Page load → Calculate payment days for each allocation → Compare with optimal window (0-30 days) → Calculate impact using estimated rates → Show transaction-wise breakdown
- **Success criteria**: Early payments (negative days) show loss, late payments (>30 days) show gain/additional cost, totals summarized

### CD at Risk Report
- **Functionality**: Identify unpaid invoices with potential discount loss, showing current CD eligibility and next slab information
- **Purpose**: Alert management to payment urgency to secure maximum discounts
- **Trigger**: Navigate to Reports → CD at Risk
- **Progression**: Page load → Find all pending invoices → Calculate days since invoice → Determine current slab rates → Calculate potential CD on pending amount → Show next higher slab and days until it
- **Success criteria**: Only unpaid/partially paid invoices shown, current potential CD calculated accurately, next slab days displayed for action planning

### Master Dashboard
- **Functionality**: Comprehensive overview with key metrics across all modules - purchases, sales, payments, discounts, inventory, risks, profitability
- **Purpose**: Single-page executive summary of entire business status
- **Trigger**: Navigate to Dashboard tab (default landing page)
- **Progression**: Page load → Calculate all metrics live → Display in categorized cards → Show business overview, P&L, cash flow, discounts, inventory, risks
- **Success criteria**: All numbers calculated live from source data, metrics accurate, organized into logical sections, provides complete business snapshot

### Financial Year Management
- **Functionality**: Auto-selects current FY on login and locks all operations to selected FY
- **Purpose**: Ensures data integrity and proper accounting period segregation
- **Trigger**: Application initialization
- **Progression**: App loads → Current FY detected → FY locked → All transactions scoped to FY
- **Success criteria**: FY cannot be changed accidentally, all data filtered by active FY

### Master Data Management (Suppliers, Items & Customers)
- **Functionality**: Create and manage supplier profiles with optional discount rules (Payment CD as % on payment amount, Invoice Close CD as ₹/MT, Fixed Schemes as ₹/MT), payment terms, and annual targets; manage item master with steel products; manage customer master with contact details
- **Purpose**: Foundation for all purchase/sales and discount calculations; all discount configurations are optional for maximum flexibility
- **Trigger**: User navigates to Masters section
- **Progression**: Masters menu → Supplier/Item/Customer form → Enter details → Configure discount rules (all optional for suppliers) → Save → Persisted to DB
- **Success criteria**: Data survives browser refresh, Payment CD calculates as percentage of payment amount (not per MT), other discount rules apply correctly as per MT rates, items available for invoice entry, suppliers can exist without any discount rules, customers available for sales invoices

### Item Master Management
- **Functionality**: Create and manage items (steel products) with name, unit (MT/KG/TON/PCS), and description
- **Purpose**: Maintain product catalog for purchase invoice line items
- **Trigger**: User clicks "Items" tab
- **Progression**: Click Items → Add Item → Enter name/unit/description → Save → Available for selection in invoices
- **Success criteria**: Items stored persistently, appear in invoice item dropdowns, support multiple units of measurement

### Purchase Invoice Entry with Item Selection
- **Functionality**: Record purchase invoices with supplier, date, and multiple line items (item, quantity, rate, amount)
- **Purpose**: Primary source data for all financial calculations with detailed item-level tracking
- **Trigger**: User clicks "New Purchase Invoice"
- **Progression**: Click New → Select supplier → Calendar date → Add items → For each: select item, enter quantity/rate → Auto-calculate amount → Total calculated → Save → FIFO allocations recalculated
- **Success criteria**: Invoice stored with multiple items, totals calculated correctly, appears in pending allocations, triggers discount expectations

### Payment Entry & Auto-Allocation (Complete FIFO System)
- **Functionality**: Record payments with true chronological FIFO allocation that processes all payments and invoices in date order, automatically handling advance payments and future invoices
- **Purpose**: Track payment status with accurate allocation regardless of entry timing
- **Trigger**: User clicks "New Payment"
- **Progression**: Click New → Select supplier → Enter amount/date/mode → Save → Complete FIFO recalculation from all entries → Advances auto-allocate to future invoices → Payment CD calculated (0 days for advances)
- **Success criteria**: 
  - Payment dated Jan 1 for ₹5L with invoice dated Jan 3 for ₹10L → ₹5L allocated to Jan 3 invoice
  - Payment dated Jan 1 for ₹15L with invoice dated Jan 3 for ₹10L → ₹10L to invoice, ₹5L remains unallocated (advance)
  - Adding invoice dated Jan 2 recalculates entire FIFO chain, reallocating existing payments correctly
  - All entries processed chronologically regardless of entry order, always calculating from source data

### Discount Wallet (Live Calculation Engine)
- **Functionality**: Calculate expected discounts from Payment CD (% on payment amount), Invoice Close CD (₹/MT), and Fixed Schemes (₹/MT); track received discounts with FIFO allocation
- **Purpose**: Real-time visibility into earned vs received discounts with different calculation methods per discount type
- **Trigger**: Navigate to Discount Wallet page
- **Progression**: Page load → Query source data → Calculate expected discounts (Payment CD as % of payment amount, others per MT) → Match with received → Display pending balance
- **Success criteria**: Payment CD calculated as (Payment Amount × Percentage) / 100, Invoice Close CD and Fixed Schemes calculated as Quantity MT × Rate per MT, Pending = Expected - Allocated Received, totals always accurate

### Received Discount Entry & FIFO Allocation
- **Functionality**: Record received discount amounts which auto-allocate FIFO to pending expected discounts
- **Purpose**: Track actual discount realization and identify unallocated advances
- **Trigger**: User clicks "Receive Discount" on Discount Wallet
- **Progression**: Click Receive → Enter supplier/date/amount/notes → Save → FIFO allocates to oldest pending → Excess becomes Advance → UI updates instantly
- **Success criteria**: Allocation follows FIFO, advances persist until future expected discounts arise, delete reverses allocations

### Annual Discount Management
- **Functionality**: Calculate expected annual discounts based on achieved MT vs target MT, track received amounts
- **Purpose**: Manage volume-based annual rebates
- **Trigger**: Navigate to Annual Discount page
- **Progression**: Page load → Calculate achieved MT from invoices → Apply rate/MT → Compare with received → Show pending
- **Success criteria**: Expected = Achieved MT × Rate, received amounts FIFO allocated, deletes work correctly

### Sales Invoice Entry with Item Selection
- **Functionality**: Record sales invoices with customer, date, and multiple line items (item, quantity, rate, amount) - same table format as purchase invoices
- **Purpose**: Track customer sales with detailed item-level tracking
- **Trigger**: User clicks "New Sales Invoice"
- **Progression**: Click New → Select customer → Calendar date → Add items → For each: select item, enter quantity/rate → Auto-calculate amount → Total calculated → Save
- **Success criteria**: Invoice stored with multiple items, totals calculated correctly, appears in customer ledger

### Customer Payment Entry (Direct Ledger Impact)
- **Functionality**: Record customer payments directly affecting their ledger balance without FIFO allocation
- **Purpose**: Track customer payment receipts with simple ledger accounting
- **Trigger**: User clicks "New Customer Payment"
- **Progression**: Click New → Select customer → Enter amount/date/mode/notes → Save → Ledger balance updated directly
- **Success criteria**: Payment recorded, customer ledger balance reduced, no FIFO allocation needed

### Supplier and Customer Ledger
- **Functionality**: View complete transaction history and running balance for each supplier and customer
- **Purpose**: Track outstanding balances, payment history, and transaction details
- **Trigger**: Navigate to Ledgers page and select supplier/customer
- **Progression**: Select party → View all invoices and payments chronologically → See running balance → View summary totals
- **Success criteria**: All transactions shown in date order, running balance calculated correctly, debit/credit displayed properly, outstanding balance highlighted

### Source-Driven Delete Operations
- **Functionality**: Deleting any source entry instantly recalculates all dependent values across the system
- **Purpose**: Maintain data integrity and real-time accuracy
- **Trigger**: User clicks delete on any source record
- **Progression**: Click delete → Confirm → Remove from DB → All calculations rerun → UI updates instantly
- **Success criteria**: No orphaned data, pending balances recalculate, advances reopen if needed

### PDF Export for Discount Reports
- **Functionality**: Export discount wallet and annual discount reports as professionally formatted PDF documents
- **Purpose**: Enable sharing, printing, and archiving of discount statements for audit and reconciliation
- **Trigger**: User clicks "Export Full Report" or "Export Pending" buttons
- **Progression**: Click Export → Select report type → PDF generated with current filters → Auto-download with timestamped filename
- **Success criteria**: PDF includes summary totals, filtered data tables, current FY, generation timestamp, and respects active filters; pending-only export shows only unreceived amounts

## Edge Case Handling

**Advance Payments** - Automatically detected when payment amount exceeds available invoice balance or no invoices exist at that date; always treated as 0-day CD; advances automatically allocate to future dated invoices when added, with complete FIFO recalculation from all source entries

**FIFO Recalculation** - Every payment or invoice addition triggers complete recalculation from scratch; if payment on Jan 1, invoice on Jan 3, then invoice added on Jan 2, system recalculates entire allocation chain chronologically ensuring payment allocates to Jan 2 invoice first, then Jan 3

**Partial Allocations** - Payments or discounts can partially cover invoices/expected amounts, remainder stays pending

**Overpayment/Over-receipt** - Excess amounts beyond expected become unallocated advances, auto-allocate when new expected items arise

**Date-Range Schemes** - Fixed schemes with from-to dates correctly apply only to qualifying invoices

**Browser Data Clear** - All data stored in persistent KV store, survives cache clear and browser refresh

**Concurrent Calculations** - FIFO engine handles multiple pending items correctly, oldest first always

**Empty States** - Graceful handling when no suppliers, items, invoices, payments, or discounts exist yet

**Optional Discount Rules** - Suppliers can be created without any discount rules; Payment CD uses percentage on payment amount, Invoice Close CD and Fixed Schemes use per MT rates; rules are independent and any combination is valid including none at all

**Item Validation** - Invoice entry requires items to be added first, prevents creating invoices without item master data

**Customer Payments No FIFO** - Customer payments directly affect ledger balance, no FIFO allocation system needed unlike supplier payments which have discount CD calculations

**Separate Sales and Purchase** - Sales invoices and customer payments are tracked separately from purchase invoices and supplier payments; items are shared across both

## Design Direction

The design should evoke a sense of **precision, trustworthiness, and financial authority**. This is a serious business tool handling significant monetary transactions and must feel professional, data-dense yet scannable, and inspire confidence in accuracy. The aesthetic should be clean and structured with clear visual hierarchy separating live calculations from stored data.

## Color Selection

**Primary Color**: Deep Navy Blue (oklch(0.25 0.08 260)) - Communicates trust, stability, and financial professionalism; used for primary actions and key data points

**Secondary Colors**: 
- Slate Gray (oklch(0.55 0.015 260)) - Supporting backgrounds and secondary UI elements
- Light Steel (oklch(0.95 0.005 260)) - Card backgrounds and subtle separations

**Accent Color**: Electric Teal (oklch(0.65 0.15 200)) - Attention-grabbing highlight for CTAs, positive balances, and interactive elements; represents the "live calculation" aspect

**Supporting Colors**:
- Success Green (oklch(0.65 0.18 145)) - For received/allocated status
- Warning Amber (oklch(0.75 0.15 85)) - For partially received/pending status  
- Error Red (oklch(0.60 0.22 25)) - For overdue or critical items

**Foreground/Background Pairings**:
- Background (Light Cream oklch(0.98 0.01 85)): Navy text (oklch(0.25 0.08 260)) - Ratio 10.2:1 ✓
- Primary Navy (oklch(0.25 0.08 260)): White text (oklch(1 0 0)) - Ratio 12.8:1 ✓
- Accent Teal (oklch(0.65 0.15 200)): Navy text (oklch(0.25 0.08 260)) - Ratio 4.6:1 ✓
- Card Background (oklch(1 0 0)): Navy text (oklch(0.25 0.08 260)) - Ratio 13.5:1 ✓

## Font Selection

The typefaces should convey clarity, precision, and modern professionalism suitable for financial data display.

- **Primary Font**: IBM Plex Sans - Clean, technical aesthetic with excellent readability for dense data tables
- **Monospace Font**: JetBrains Mono - For numerical values and amounts to ensure proper alignment

**Typographic Hierarchy**:
- H1 (Page Titles): IBM Plex Sans SemiBold/32px/tight letter spacing/-0.02em
- H2 (Section Headers): IBM Plex Sans SemiBold/24px/normal spacing
- H3 (Card Titles): IBM Plex Sans Medium/18px/normal spacing
- Body Text: IBM Plex Sans Regular/15px/1.5 line height
- Table Headers: IBM Plex Sans Medium/14px/uppercase/0.05em tracking
- Data Values: JetBrains Mono Medium/14px/tabular numbers
- Labels: IBM Plex Sans Regular/13px/muted foreground
- Small Text: IBM Plex Sans Regular/12px/0.03em tracking

## Animations

Animations should emphasize **live recalculation and data flow** through the system. Use subtle motion to indicate when calculations update, data saves, or allocations occur. Key moments: (1) number changes should animate smoothly to new values, (2) successful saves should show a brief confirmation pulse, (3) FIFO allocations should show a subtle flow from payment/receipt to invoice, (4) deletes should fade out with immediate recalculation of dependent values.

## Component Selection

**Components**:
- **Navigation**: Tabs component for main sections (Suppliers, Items, Invoices, Payments, Discount Wallet, Annual Discount)
- **Forms**: Dialog with Form fields for all data entry (Supplier, Item, Invoice with line items, Payment, Discount Receipt)
- **Data Display**: Table component with sortable columns for all list views
- **Summary Cards**: Card component with custom styling for KPI display
- **Filters**: Select and Calendar components at page top
- **Actions**: Button with variants (default for primary, outline for secondary, destructive for delete)
- **Status Badges**: Badge component with color variants
- **Alerts**: Alert component for validation messages
- **Confirmations**: AlertDialog for delete confirmations
- **Date Selection**: Calendar with Popover for all date inputs
- **Scrollable Content**: ScrollArea for long forms with multiple items

**Customizations**:
- Custom calculation badge component showing "LIVE" indicator with pulse animation
- Custom FIFO flow visualization (simple arrow/line indicators)
- Enhanced table rows with expandable detail views
- Custom currency formatting component using JetBrains Mono
- Dynamic invoice item rows with add/remove functionality
- Real-time total calculation display in invoice forms

**States**:
- Buttons: Distinct hover (scale 102%), active (scale 98%), disabled (opacity 50%)
- Inputs: Focus state with teal ring, error state with red border
- Table rows: Hover with subtle background change, selected with accent border
- Status badges: Pending (amber), Allocated (green), Advance (teal), Partially Received (amber with pattern)

**Icon Selection**:
- Receipt (Invoice icon)
- Package (Item/Product icon)
- CurrencyDollar (Payment icon)
- TrendingUp (Discount wallet icon)
- Target (Annual target icon)
- Plus (Add new entries)
- Trash (Delete)
- X (Remove item from list)
- FunnelSimple (Filters)
- CalendarBlank (Date selection)
- ArrowRight (FIFO allocation indicator)
- CheckCircle (Received status)
- Clock (Pending status)
- FilePdf (Export full PDF report)
- FileText (Export pending statement PDF)

**Spacing**:
- Page padding: p-6 (24px)
- Card spacing: gap-4 (16px between cards)
- Form fields: gap-4 within forms
- Table cell padding: px-4 py-3
- Section margins: mb-6 between major sections
- Button padding: px-4 py-2 (default), px-6 py-3 (large)

**Mobile**:
- Tables switch to stacked card layout below 768px
- Summary cards stack vertically on mobile
- Forms remain full-width dialogs with scrollable content
- Multi-item invoice forms scroll within dialog
- Filters collapse into a sheet drawer
- Navigation tabs scroll horizontally with swipe (6 tabs total)
- Touch targets minimum 44px height
- Reduced padding (p-4 instead of p-6)
- Item selection dropdowns adapt to mobile width
