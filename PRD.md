# Steel Trading ERP - UI Refinement PRD

## Mission Statement
Transform the Steel Trading ERP into a clean, professional, finance-grade application with consistent spacing, typography, and visual hierarchy while maintaining all existing business logic.

## Experience Qualities
1. **Professional** - Clean, business-appropriate design that inspires confidence in financial data
2. **Efficient** - Optimized for desktop users with clear information hierarchy and minimal visual distractions
3. **Consistent** - Uniform spacing, colors, and component styling across all pages

## Complexity Level
**Complex Application** (advanced functionality with multiple views) - This is a complete ERP system with multiple interconnected modules for purchase management, sales tracking, discount calculations, and financial reporting. The UI must support complex workflows while maintaining clarity.

## Essential Features

### Feature 1: Unified Visual Language
- **Functionality**: Consistent spacing (4px, 8px, 12px, 16px, 20px), typography sizes (xs, sm, base), and color usage across all pages
- **Purpose**: Creates a cohesive, professional experience that reduces cognitive load
- **Trigger**: Applied automatically across all pages and components
- **Progression**: Theme variables → Component styling → Page layouts
- **Success criteria**: All pages feel like parts of one unified application

### Feature 2: Professional Table Design
- **Functionality**: Fixed headers, alternating row hover states, compact sizing, clear column labels
- **Purpose**: Makes financial data easy to scan and compare
- **Trigger**: Applied to all data tables throughout the application
- **Progression**: Header styling → Row styling → Cell alignment → Hover states
- **Success criteria**: Tables are easy to read and navigate with professional appearance

### Feature 3: Consistent Status Badges
- **Functionality**: Standardized badge colors: Pending (amber/warning), Received/Paid (green/success), Advance (gray/muted)
- **Purpose**: Instant visual recognition of transaction states
- **Trigger**: Status display across all pages (invoices, payments, discounts)
- **Progression**: Define badge variants → Apply consistently → Test visibility
- **Success criteria**: Users can instantly identify status at a glance

### Feature 4: Streamlined Action Buttons
- **Functionality**: Compact sizing, consistent placement, non-distracting styling
- **Purpose**: Actions are accessible but don't dominate the interface
- **Trigger**: All CRUD operations (Add, Edit, Delete buttons)
- **Progression**: Size reduction → Icon sizing → Color refinement → Placement optimization
- **Success criteria**: Buttons are easy to find and use but don't compete with data

### Feature 5: Clean Modal Forms
- **Functionality**: Clear titles, required field indicators (*), labeled primary/secondary buttons, proper spacing
- **Purpose**: Makes data entry straightforward and reduces errors
- **Trigger**: All add/edit dialogs across the application
- **Progression**: Title sizing → Field labeling → Input styling → Button hierarchy
- **Success criteria**: Forms are easy to complete with clear guidance

### Feature 6: Dashboard Hierarchy
- **Functionality**: Filters at top → Summary cards → Data tables → Action logs (vertical flow)
- **Purpose**: Natural information flow that matches user mental models
- **Trigger**: Applied to all list/report pages
- **Progression**: Filter section → KPI cards → Detail tables → Secondary information
- **Success criteria**: Users can quickly find what they need without scrolling randomly

## Edge Case Handling
- **Empty States**: Clear messaging with icons, helpful next steps
- **Long Text**: Truncation with tooltips for table cells, wrapping in forms
- **Large Datasets**: Scrollable tables with fixed headers, pagination where needed
- **Narrow Screens**: Responsive grid layouts that stack appropriately (though desktop-optimized)

## Design Direction
The design should evoke **trust, clarity, and efficiency**. This is a financial system where accuracy matters - the UI should be calm, professional, and focused on data legibility. Avoid flashy elements, bright colors, or distracting animations. Think: Bloomberg Terminal meets modern SaaS - serious but not outdated.

## Color Selection

**Neutral Business Palette** with subtle color to maintain professional appearance:

- **Primary Color**: `oklch(0.35 0.05 240)` - Deep blue-gray for primary actions and emphasis. Communicates stability and professionalism.
- **Background**: `oklch(0.98 0.002 240)` - Barely-tinted off-white for reduced eye strain
- **Card**: `oklch(1 0 0)` - Pure white for content cards to create clear separation
- **Secondary Colors**: 
  - Muted: `oklch(0.96 0.003 240)` - Very light gray for secondary backgrounds
  - Border: `oklch(0.90 0.003 240)` - Soft gray borders that define without dominating
- **Accent Color**: `oklch(0.55 0.08 200)` - Muted teal for interactive elements and info callouts
- **Status Colors**:
  - Success/Received: `oklch(0.55 0.14 145)` - Professional green
  - Warning/Pending: `oklch(0.70 0.14 80)` - Amber/gold  
  - Destructive: `oklch(0.55 0.20 25)` - Restrained red

**Foreground/Background Pairings**:
- Background (`oklch(0.98 0.002 240)`): Foreground (`oklch(0.20 0.01 240)`) - Ratio 14.5:1 ✓
- Card (`oklch(1 0 0)`): Card Foreground (`oklch(0.20 0.01 240)`) - Ratio 15.8:1 ✓
- Primary (`oklch(0.35 0.05 240)`): Primary Foreground (`oklch(1 0 0)`) - Ratio 8.9:1 ✓
- Success (`oklch(0.55 0.14 145)`): White (`oklch(1 0 0)`) - Ratio 5.2:1 ✓
- Warning (`oklch(0.70 0.14 80)`): Dark text (`oklch(0.20 0.01 240)`) - Ratio 8.1:1 ✓

## Font Selection

Professional, readable typefaces appropriate for financial data:

- **Primary Font**: IBM Plex Sans - Modern, professional sans-serif with excellent readability
- **Monospace Font**: JetBrains Mono - Clear, distinct characters perfect for numbers and data

### Typographic Hierarchy
- **Page Titles (H1)**: IBM Plex Sans Semibold / 20px / tight letter-spacing
- **Section Headers (H2)**: IBM Plex Sans Semibold / 16px / normal spacing
- **Card Titles (H3)**: IBM Plex Sans Semibold / 14px / normal spacing
- **Body Text**: IBM Plex Sans Regular / 13px / normal line-height
- **Table Headers**: IBM Plex Sans Semibold / 12px / uppercase / wide letter-spacing
- **Table Cells**: IBM Plex Sans Regular / 12px / normal spacing
- **Form Labels**: IBM Plex Sans Medium / 11px / normal spacing
- **Small Text/Hints**: IBM Plex Sans Regular / 11px / relaxed line-height
- **Data/Numbers**: JetBrains Mono Medium / 12-13px / tabular numerals

## Animations

**Minimal and purposeful** - this is a desktop business application, not a consumer app:

- **Hover States**: Instant background color transitions (no delay) on table rows and buttons
- **Page Transitions**: None - instant switching between tabs
- **Modal Entry**: Subtle fade-in (100ms) for dialogs
- **No animations**: Loading spinners, success notifications, or decorative effects

The application should feel **immediate and responsive**, not animated.

## Responsive Spacing System

**Viewport-Scaled Spacing** - All spacing automatically adjusts based on viewport size to ensure optimal density and readability across screen sizes:

### Core Spacing Utilities

The application uses `clamp()` CSS functions to create fluid spacing that scales between minimum and maximum values based on viewport width:

- **spacing-responsive-xs**: `clamp(0.25rem, 0.5vw, 0.375rem)` - Extra small spacing (4-6px)
- **spacing-responsive-sm**: `clamp(0.375rem, 0.75vw, 0.5rem)` - Small spacing (6-8px)
- **spacing-responsive-base**: `clamp(0.5rem, 1vw, 0.75rem)` - Base spacing (8-12px)
- **spacing-responsive-md**: `clamp(0.75rem, 1.5vw, 1rem)` - Medium spacing (12-16px)
- **spacing-responsive-lg**: `clamp(1rem, 2vw, 1.5rem)` - Large spacing (16-24px)
- **spacing-responsive-xl**: `clamp(1.25rem, 2.5vw, 2rem)` - Extra large spacing (20-32px)
- **spacing-responsive-2xl**: `clamp(1.5rem, 3vw, 2.5rem)` - 2X large spacing (24-40px)

### Directional Spacing

**Gap Utilities** (for flexbox/grid spacing):
- `gap-responsive-xs` through `gap-responsive-xl` - Fluid gap spacing

**Padding Utilities**:
- `px-responsive-sm`, `px-responsive-md`, `px-responsive-lg`, `px-responsive-xl` - Horizontal padding
- `py-responsive-sm`, `py-responsive-md`, `py-responsive-lg`, `py-responsive-xl` - Vertical padding

**Margin Utilities**:
- `mt-responsive-sm`, `mt-responsive-md`, `mt-responsive-lg` - Top margin
- `mb-responsive-sm`, `mb-responsive-md`, `mb-responsive-lg` - Bottom margin
- `margin-responsive-xs` through `margin-responsive-xl` - All-sides margin

**Space Between Utilities**:
- `space-y-responsive-sm`, `space-y-responsive-md`, `space-y-responsive-lg` - Vertical spacing between children
- `space-x-responsive-sm`, `space-x-responsive-md`, `space-x-responsive-lg` - Horizontal spacing between children

### Context-Specific Spacing

**Semantic spacing utilities for common UI patterns**:

- **card-spacing-responsive**: `clamp(1rem, 2vw, 1.5rem)` padding with `clamp(0.75rem, 1.5vw, 1rem)` gap
- **header-spacing-responsive**: `clamp(1rem, 2vw, 1.5rem)` vertical, `clamp(1.25rem, 2.5vw, 2rem)` horizontal
- **sidebar-spacing-responsive**: `clamp(0.75rem, 1.5vw, 1rem)` all sides
- **modal-spacing-responsive**: `clamp(1.25rem, 2.5vw, 2rem)` padding with `clamp(1rem, 2vw, 1.5rem)` gap
- **table-cell-spacing-responsive**: `clamp(0.5rem, 1vw, 0.75rem)` vertical, `clamp(0.625rem, 1.25vw, 1rem)` horizontal
- **button-spacing-responsive**: `clamp(0.375rem, 0.75vw, 0.5rem)` vertical, `clamp(0.75rem, 1.5vw, 1rem)` horizontal
- **form-spacing-responsive**: `clamp(0.75rem, 1.5vw, 1rem)` gap between form elements

### Responsive Breakpoints

**Tablet (≤1024px)**: Spacing values lock to their minimum values for tighter layouts
**Mobile (≤768px)**: Spacing is further compressed for smaller screens:
- Cards: 0.75rem padding, 0.5rem gap
- Headers: 0.75rem vertical, 1rem horizontal
- Sidebars: 0.5rem padding
- Modals: 1rem padding, 0.75rem gap
- Table cells: 0.375rem vertical, 0.5rem horizontal
- Buttons: 0.375rem vertical, 0.75rem horizontal

### Application in Components

**All UI components use responsive spacing**:
- Card: `gap-responsive-md`, `py-responsive-lg`, `px-responsive-lg`
- Dialog: `modal-spacing-responsive`, `gap-responsive-md`
- Table: `table-cell-spacing-responsive`
- Button: `button-spacing-responsive`, `gap-responsive-sm`
- Form: `form-spacing-responsive`, `gap-responsive-sm`
- Sidebar navigation: `sidebar-spacing-responsive`, `space-y-responsive-lg`
- Dashboard grids: `gap-responsive-md`, `gap-responsive-lg`

### Benefits

1. **Automatic Density Adjustment**: Spacing increases on larger screens for better visual breathing room, and decreases on smaller screens for efficiency
2. **Consistent Proportions**: All spacing scales proportionally, maintaining visual harmony
3. **Reduced Maintenance**: Change viewport behavior once, affects all components
4. **Better Readability**: Optimal spacing for each screen size improves scannability
5. **Professional Feel**: Sophisticated spacing that adapts to user's context

## Component Selection

### Components from Shadcn Used:
- **Tables**: Clean data display with sticky headers
- **Cards**: Content grouping with subtle borders
- **Buttons**: Compact sizing with clear visual states (default, outline, ghost, destructive)
- **Dialogs**: Modal forms with proper backdrop
- **Select/Input**: Form controls with consistent height (h-9 for main inputs, h-8 for nested)
- **Labels**: Clear field identification with required indicators
- **Badge**: Status display with semantic colors
- **Tabs**: Navigation between views
- **Separator**: Visual dividers where needed

### Customizations:
- **Compact Sizing**: Default button height reduced to h-9 (36px), nested to h-7-8 (28-32px)
- **Table Styling**: Headers with bg-muted/30, rows with hover:bg-muted/20, smaller text (text-xs)
- **Badge Variants**: Custom classes for warning/success status display
- **Form Spacing**: Tighter vertical rhythm (space-y-1.5, space-y-2.5 instead of space-y-4, space-y-6)
- **Card Headers**: Optional border-bottom for visual separation

### States:
- **Buttons**: 
  - Default: Solid background, clear affordance
  - Hover: Slightly lighter/darker
  - Disabled: 50% opacity, not-allowed cursor
- **Inputs**: 
  - Default: Light border
  - Focus: Accent-colored ring
  - Error: Red border (validation)
- **Table Rows**: 
  - Default: White/transparent
  - Hover: Light muted background
  - Selected: Slightly stronger background (if needed)

### Icon Selection (Phosphor Icons):
- **Add Actions**: Plus (16px for buttons)
- **Delete**: Trash (14px for icon buttons)
- **Filters**: FunnelSimple (18px for section headers)
- **Reports**: FileText, FilePdf (16px for export)
- **Info**: Info (18px for callouts)
- **Empty States**: Contextual icons at 40px (Building, Receipt, etc.)

### Spacing:
- **Page Level**: px-8 (horizontal), py-6 (vertical)
- **Component Spacing**: gap-3, gap-4 (between cards/sections), gap-5 (major sections)
- **Card Padding**: pt-3 pb-3 for compact cards, pt-4 pb-4 for content cards
- **Form Fields**: space-y-1.5 (label to input), gap-2/gap-3 (between fields)
- **Tables**: Default padding, no custom spacing needed

### Mobile:
This is a **desktop-first ERP** - mobile optimization is not a priority. Layouts may scroll horizontally on small screens. Focus on 1280px+ viewports where business users will operate.
