import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Trash,
  Pencil,
  Gear,
  Lock,
  LockOpen,
  Plus,
} from '@phosphor-icons/react'
import { KeyboardShortcutsDialog } from '@/components/keyboard-shortcuts-dialog'
import { BusinessMetadata } from '@/lib/storage-utils'

interface DataCounts {
  suppliers: number
  customers: number
  items: number
  purchaseInvoices: number
  salesInvoices: number
  payments: number
  customerPayments: number
  expenseTypes: number
  expenseEntries: number
  receivedDiscounts: number
  fixedSchemes: number
  mtBookings: number
}

interface AppDialogsProps {
  shortcutsDialogOpen: boolean
  setShortcutsDialogOpen: (open: boolean) => void
  addBusinessDialogOpen: boolean
  setAddBusinessDialogOpen: (open: boolean) => void
  newBusinessName: string
  setNewBusinessName: (name: string) => void
  newBusinessStartFY: string
  setNewBusinessStartFY: (fy: string) => void
  handleAddBusiness: () => void
  editBusinessDialogOpen: boolean
  setEditBusinessDialogOpen: (open: boolean) => void
  editBusinessName: string
  setEditBusinessName: (name: string) => void
  handleEditBusiness: () => void
  handleDeleteBusiness: () => void
  activeCompany: string
  metadata: { businesses: BusinessMetadata[] }
  settingsDialogOpen: boolean
  setSettingsDialogOpen: (open: boolean) => void
  tempGstPercentage: string
  setTempGstPercentage: (value: string) => void
  safeGstPercentage: number
  safeIsLocked: boolean
  handleToggleLock: () => void
  handleSettingsSave: () => void
  totalDataCount: number
  dataCounts: DataCounts
  handleClearAllData: () => void
}

export function AppDialogs({
  shortcutsDialogOpen,
  setShortcutsDialogOpen,
  addBusinessDialogOpen,
  setAddBusinessDialogOpen,
  newBusinessName,
  setNewBusinessName,
  newBusinessStartFY,
  setNewBusinessStartFY,
  handleAddBusiness,
  editBusinessDialogOpen,
  setEditBusinessDialogOpen,
  editBusinessName,
  setEditBusinessName,
  handleEditBusiness,
  handleDeleteBusiness,
  activeCompany,
  metadata,
  settingsDialogOpen,
  setSettingsDialogOpen,
  tempGstPercentage,
  setTempGstPercentage,
  safeGstPercentage,
  safeIsLocked,
  handleToggleLock,
  handleSettingsSave,
  totalDataCount,
  dataCounts,
  handleClearAllData,
}: AppDialogsProps) {
  return (
    <>
      <KeyboardShortcutsDialog
        open={shortcutsDialogOpen}
        onOpenChange={setShortcutsDialogOpen}
      />

      <Dialog open={addBusinessDialogOpen} onOpenChange={setAddBusinessDialogOpen}>
        <DialogContent className="modal-content max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" />
              Add New Business
            </DialogTitle>
            <DialogDescription>
              Create a new business profile with a starting financial year
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-business-name">Business Name</Label>
              <Input
                id="new-business-name"
                value={newBusinessName}
                onChange={(e) => setNewBusinessName(e.target.value)}
                placeholder="Enter business name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-business-fy">Start Financial Year</Label>
              <select
                id="new-business-fy"
                value={newBusinessStartFY}
                onChange={(e) => setNewBusinessStartFY(e.target.value)}
                className="w-full border border-input bg-background px-3 py-2 text-sm rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {Array.from({ length: 19 }, (_, i) => {
                  const startYear = 2021 + i
                  const endYear = startYear + 1
                  const fy = `FY${startYear}-${endYear.toString().slice(2)}`
                  return (
                    <option key={fy} value={fy}>
                      {fy}
                    </option>
                  )
                })}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddBusinessDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddBusiness}>
              Create Business
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editBusinessDialogOpen} onOpenChange={setEditBusinessDialogOpen}>
        <DialogContent className="modal-content max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gear className="h-5 w-5 text-primary" />
              Edit/Delete Business
            </DialogTitle>
            <DialogDescription>
              Update the business name or delete this business profile
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-business-name">Business Name</Label>
              <Input
                id="edit-business-name"
                value={editBusinessName}
                onChange={(e) => setEditBusinessName(e.target.value)}
                placeholder="Enter business name"
              />
            </div>
            <div className="pt-4 border-t border-border">
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="font-semibold text-destructive">Delete Business</Label>
                  <p className="text-xs text-muted-foreground">
                    Permanently delete this business and all its data. This action cannot be undone.
                  </p>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      type="button"
                      variant="outline" 
                      size="sm"
                      className="w-full gap-2 justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={metadata.businesses.length === 1}
                    >
                      <Trash className="h-4 w-4" />
                      Delete Business
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="flex items-center gap-2">
                        <Trash className="h-5 w-5 text-destructive" />
                        Delete Business
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete "{activeCompany}"? This will permanently delete all data for this business. This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteBusiness}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete Business
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditBusinessDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEditBusiness}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
        <DialogContent className="modal-content max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gear className="h-5 w-5 text-primary" />
              Settings
            </DialogTitle>
            <DialogDescription>
              Update your business settings, financial year, GST, and chart colors
            </DialogDescription>
          </DialogHeader>
          
          <Tabs defaultValue="general" className="w-full">
            <TabsList className="grid w-full grid-cols-1">
              <TabsTrigger value="general">General</TabsTrigger>
            </TabsList>
            
            <TabsContent value="general" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="gst-percentage">GST Percentage (%)</Label>
                <Input
                  id="gst-percentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={tempGstPercentage}
                  onChange={(e) => setTempGstPercentage(e.target.value)}
                  placeholder="Enter GST percentage (e.g., 18)"
                />
                <p className="text-xs text-muted-foreground">
                  Current: {safeGstPercentage}% • Used for calculating Rate from Basic Rate
                </p>
              </div>

              <div className="pt-4 border-t border-border space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="font-semibold">Data Lock</Label>
                    <p className="text-xs text-muted-foreground">
                      {safeIsLocked ? 'Data is locked - Read-only mode' : 'Data is unlocked - Edit mode'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant={safeIsLocked ? "destructive" : "default"}
                    size="sm"
                    onClick={handleToggleLock}
                    className="gap-2"
                  >
                    {safeIsLocked ? (
                      <>
                        <LockOpen className="h-4 w-4" />
                        Unlock
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" />
                        Lock
                      </>
                    )}
                  </Button>
                </div>

                <div className="pt-4 border-t border-border">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <Label className="font-semibold text-destructive">Clear All Data</Label>
                      <p className="text-xs text-muted-foreground">
                        Permanently delete all data from your system. This action cannot be undone.
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button 
                          type="button"
                          variant="outline" 
                          size="sm"
                          className="w-full gap-2 justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={totalDataCount === 0}
                        >
                          <Trash className="h-4 w-4" />
                          Clear All Data
                          {totalDataCount > 0 && (
                            <Badge variant="secondary" className="ml-auto text-xs px-2 py-0 h-5">
                              {totalDataCount}
                            </Badge>
                          )}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle className="flex items-center gap-2">
                            <Trash className="h-5 w-5 text-destructive" />
                            Clear All Data
                          </AlertDialogTitle>
                          <AlertDialogDescription className="space-y-3">
                            <p>
                              This will permanently delete all data from your system. This action cannot be undone.
                            </p>
                            <div className="text-xs bg-muted p-3 rounded-md space-y-1">
                              <div className="flex justify-between">
                                <span>Suppliers:</span>
                                <span className="font-mono font-semibold">{dataCounts.suppliers}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Customers:</span>
                                <span className="font-mono font-semibold">{dataCounts.customers}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Items:</span>
                                <span className="font-mono font-semibold">{dataCounts.items}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Purchase Invoices:</span>
                                <span className="font-mono font-semibold">{dataCounts.purchaseInvoices}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Sales Invoices:</span>
                                <span className="font-mono font-semibold">{dataCounts.salesInvoices}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Payments:</span>
                                <span className="font-mono font-semibold">{dataCounts.payments}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Cust. Payments:</span>
                                <span className="font-mono font-semibold">{dataCounts.customerPayments}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Expense Types:</span>
                                <span className="font-mono font-semibold">{dataCounts.expenseTypes}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Expense Entries:</span>
                                <span className="font-mono font-semibold">{dataCounts.expenseEntries}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Received Discounts:</span>
                                <span className="font-mono font-semibold">{dataCounts.receivedDiscounts}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Fixed Schemes:</span>
                                <span className="font-mono font-semibold">{dataCounts.fixedSchemes}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>MT Bookings:</span>
                                <span className="font-mono font-semibold">{dataCounts.mtBookings}</span>
                              </div>
                            </div>
                            <p className="text-destructive font-semibold">
                              This action cannot be undone!
                            </p>
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleClearAllData}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Clear All Data
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSettingsSave}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
