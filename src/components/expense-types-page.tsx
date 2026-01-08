import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ExpenseType } from '@/lib/types'
import { Plus, Trash, Receipt } from '@phosphor-icons/react'
import { toast } from 'sonner'

interface ExpenseTypesPageProps {
  expenseTypes: ExpenseType[]
  setExpenseTypes: (updater: (prev: ExpenseType[]) => ExpenseType[]) => void
}

export default function ExpenseTypesPage({ expenseTypes, setExpenseTypes }: ExpenseTypesPageProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const handleAddExpenseType = () => {
    if (!name.trim()) {
      toast.error('Please enter expense type name')
      return
    }

    const newExpenseType: ExpenseType = {
      id: `exp-type-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || undefined
    }

    setExpenseTypes((prev) => [...prev, newExpenseType])
    
    setName('')
    setDescription('')
    setIsAddDialogOpen(false)
    toast.success('Expense type added successfully')
  }

  const handleDeleteExpenseType = (id: string) => {
    setExpenseTypes((prev) => prev.filter(et => et.id !== id))
    toast.success('Expense type deleted')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/20">
            <Receipt className="text-accent" weight="duotone" size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Expense Types</h2>
            <p className="text-sm text-muted-foreground">Manage expense categories for cost tracking</p>
          </div>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2" size={18} weight="bold" />
              Add Expense Type
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Expense Type</DialogTitle>
              <DialogDescription>Create a new expense category</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Expense Type Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Transportation, Labour, Commission"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Optional description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddExpenseType}>
                Add Expense Type
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Expense Types List</CardTitle>
          <CardDescription>All configured expense categories</CardDescription>
        </CardHeader>
        <CardContent>
          {expenseTypes.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Receipt size={48} className="mx-auto mb-4 opacity-50" />
              <p>No expense types created yet</p>
              <p className="text-sm mt-1">Add expense types to track costs</p>
            </div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Expense Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenseTypes.map((expenseType) => (
                    <TableRow key={expenseType.id}>
                      <TableCell className="font-medium">{expenseType.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {expenseType.description || '-'}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteExpenseType(expenseType.id)}
                        >
                          <Trash size={16} className="text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
