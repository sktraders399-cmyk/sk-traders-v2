import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { 
  Wallet, 
  Bank, 
  Plus, 
  TrendUp, 
  TrendDown,
  Coins,
  Buildings
} from '@phosphor-icons/react'
import { toast } from 'sonner'

interface Counter {
  id: string
  name: string
  type: 'Cash' | 'Bank'
  balance: number
}

interface Transaction {
  id: string
  date: string
  counterId: string
  counterName: string
  type: 'In' | 'Out'
  amount: number
  narration: string
}

export default function CashBankManagement() {
  const [counters, setCounters] = useState<Counter[]>([
    { id: 'c1', name: 'Office Cash Safe', type: 'Cash', balance: 45000 },
    { id: 'c2', name: 'Godown Counter', type: 'Cash', balance: 12500 },
    { id: 'c3', name: 'HDFC Business A/c', type: 'Bank', balance: 280000 },
  ])

  const [transactions, setTransactions] = useState<Transaction[]>([
    { 
      id: 't1', 
      date: '2026-01-15', 
      counterId: 'c2', 
      counterName: 'Godown Counter', 
      type: 'Out', 
      amount: 1500, 
      narration: 'Paid labor unloading charges' 
    },
    { 
      id: 't2', 
      date: '2026-01-15', 
      counterId: 'c3', 
      counterName: 'HDFC Business A/c', 
      type: 'In', 
      amount: 50000, 
      narration: 'Advance received from party' 
    },
  ])

  const [newCounterName, setNewCounterName] = useState('')
  const [newCounterType, setNewCounterType] = useState<'Cash' | 'Bank'>('Cash')
  const [initialBalance, setInitialBalance] = useState('')

  const [selectedCounterId, setSelectedCounterId] = useState('')
  const [txnType, setTxnType] = useState<'In' | 'Out'>('In')
  const [txnAmount, setTxnAmount] = useState('')
  const [txnNarration, setTxnNarration] = useState('')

  const handleAddCounter = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCounterName.trim()) {
      toast.error('Please enter a counter name')
      return
    }

    const newCounter: Counter = {
      id: 'c_' + Date.now(),
      name: newCounterName.trim(),
      type: newCounterType,
      balance: parseFloat(initialBalance) || 0,
    }

    setCounters([...counters, newCounter])
    setNewCounterName('')
    setInitialBalance('')
    toast.success(`Counter "${newCounter.name}" created successfully`)
  }

  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCounterId || !txnAmount) {
      toast.error('Please fill all required fields')
      return
    }

    const targetCounter = counters.find(c => c.id === selectedCounterId)
    if (!targetCounter) return

    const amt = parseFloat(txnAmount)
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid amount')
      return
    }

    setCounters(counters.map(c => {
      if (c.id === selectedCounterId) {
        const newBalance = txnType === 'In' ? c.balance + amt : c.balance - amt
        if (newBalance < 0) {
          toast.warning('Transaction will result in negative balance')
        }
        return {
          ...c,
          balance: newBalance
        }
      }
      return c
    }))

    const newTxn: Transaction = {
      id: 't_' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      counterId: selectedCounterId,
      counterName: targetCounter.name,
      type: txnType,
      amount: amt,
      narration: txnNarration.trim(),
    }

    setTransactions([newTxn, ...transactions])
    setTxnAmount('')
    setTxnNarration('')
    toast.success(`${txnType === 'In' ? 'Cash In' : 'Cash Out'} recorded successfully`)
  }

  const totalCash = counters
    .filter(c => c.type === 'Cash')
    .reduce((sum, c) => sum + c.balance, 0)

  const totalBank = counters
    .filter(c => c.type === 'Bank')
    .reduce((sum, c) => sum + c.balance, 0)

  const totalLiquid = totalCash + totalBank

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Cash & Bank Treasury</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure corporate counters, track physical cash-in-hand, and monitor bank liquid assets
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 border-emerald-200 dark:border-emerald-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" weight="duotone" />
              Total Cash
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              ₹{totalCash.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border-blue-200 dark:border-blue-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Bank className="h-4 w-4 text-blue-600 dark:text-blue-400" weight="duotone" />
              Total Bank
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-700 dark:text-blue-300">
              ₹{totalBank.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-950 dark:to-violet-900 border-violet-200 dark:border-violet-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Wallet className="h-4 w-4 text-violet-600 dark:text-violet-400" weight="duotone" />
              Total Liquid Assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-violet-700 dark:text-violet-300">
              ₹{totalLiquid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Buildings className="h-5 w-5 text-primary" weight="duotone" />
              Master Counter Configuration
            </CardTitle>
            <CardDescription>
              Register a new physical cash point or commercial bank account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddCounter} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="counter-type">Counter Type</Label>
                  <Select value={newCounterType} onValueChange={(value: 'Cash' | 'Bank') => setNewCounterType(value)}>
                    <SelectTrigger id="counter-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">
                        <div className="flex items-center gap-2">
                          <Coins className="h-4 w-4" />
                          Physical Cash
                        </div>
                      </SelectItem>
                      <SelectItem value="Bank">
                        <div className="flex items-center gap-2">
                          <Bank className="h-4 w-4" />
                          Bank Account
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="counter-name">Counter / Account Name</Label>
                  <Input
                    id="counter-name"
                    type="text"
                    placeholder="e.g., Office, Godown, Self, SBI A/c"
                    value={newCounterName}
                    onChange={(e) => setNewCounterName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="opening-balance">Opening Balance (₹)</Label>
                <Input
                  id="opening-balance"
                  type="number"
                  placeholder="0.00"
                  step="0.01"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4 mr-2" />
                Create Counter Entry
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendUp className="h-5 w-5 text-primary" weight="duotone" />
              Quick Treasury Entry
            </CardTitle>
            <CardDescription>
              Record direct cash flow or bank transfers manually
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="select-counter">Select Counter/A/c</Label>
                  <Select value={selectedCounterId} onValueChange={setSelectedCounterId}>
                    <SelectTrigger id="select-counter">
                      <SelectValue placeholder="-- Choose Account --" />
                    </SelectTrigger>
                    <SelectContent>
                      {counters.map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          <div className="flex items-center gap-2">
                            {c.type === 'Cash' ? (
                              <Coins className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Bank className="h-4 w-4 text-blue-600" />
                            )}
                            {c.name} ({c.type})
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Flow Direction</Label>
                  <div className="flex gap-2 h-10">
                    <Button
                      type="button"
                      variant={txnType === 'In' ? 'default' : 'outline'}
                      className={txnType === 'In' ? 'flex-1 bg-emerald-600 hover:bg-emerald-700' : 'flex-1'}
                      onClick={() => setTxnType('In')}
                    >
                      <TrendUp className="h-4 w-4 mr-1" />
                      Cash In
                    </Button>
                    <Button
                      type="button"
                      variant={txnType === 'Out' ? 'default' : 'outline'}
                      className={txnType === 'Out' ? 'flex-1 bg-rose-600 hover:bg-rose-700' : 'flex-1'}
                      onClick={() => setTxnType('Out')}
                    >
                      <TrendDown className="h-4 w-4 mr-1" />
                      Cash Out
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (₹)</Label>
                  <Input
                    id="amount"
                    type="number"
                    placeholder="5000"
                    step="0.01"
                    value={txnAmount}
                    onChange={(e) => setTxnAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="col-span-2 space-y-2">
                  <Label htmlFor="narration">Narration / Remarks</Label>
                  <Input
                    id="narration"
                    type="text"
                    placeholder="e.g., Office expense / tea / driver bhada"
                    value={txnNarration}
                    onChange={(e) => setTxnNarration(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
                Post Voucher Entry
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Live Balance Summary</CardTitle>
          <CardDescription>Real-time view of all counter balances</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {counters.map(counter => (
              <div 
                key={counter.id} 
                className="border border-border rounded-xl p-4 bg-card hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-3">
                  <span className="text-sm font-semibold text-foreground truncate pr-2">
                    {counter.name}
                  </span>
                  <Badge 
                    variant="outline"
                    className={
                      counter.type === 'Cash' 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800' 
                        : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-400 dark:border-blue-800'
                    }
                  >
                    {counter.type === 'Cash' ? (
                      <Coins className="h-3 w-3 mr-1" />
                    ) : (
                      <Bank className="h-3 w-3 mr-1" />
                    )}
                    {counter.type}
                  </Badge>
                </div>
                <div className="text-xl font-bold text-foreground">
                  ₹{counter.balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" weight="duotone" />
            Cash & Bank Book Report
          </CardTitle>
          <CardDescription>Detailed transaction ledger with all movements</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="font-semibold">Date</TableHead>
                  <TableHead className="font-semibold">Counter / Account</TableHead>
                  <TableHead className="font-semibold">Narration / Remarks</TableHead>
                  <TableHead className="text-right font-semibold">Cash In (Cr)</TableHead>
                  <TableHead className="text-right font-semibold">Cash Out (Dr)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No financial movements logged yet
                    </TableCell>
                  </TableRow>
                ) : (
                  transactions.map((txn) => (
                    <TableRow key={txn.id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {new Date(txn.date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-foreground">{txn.counterName}</span>
                      </TableCell>
                      <TableCell className="text-muted-foreground italic">
                        {txn.narration || '—'}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {txn.type === 'In' ? `₹${txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''}
                      </TableCell>
                      <TableCell className="text-right font-bold text-rose-600 dark:text-rose-400">
                        {txn.type === 'Out' ? `₹${txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
