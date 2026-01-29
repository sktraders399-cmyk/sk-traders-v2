import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog'
import { keyBindings } from '@/hooks/use-keyboard-shortcuts'
import { Keyboard } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'

interface KeyboardShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function KeyboardShortcutsDialog({ open, onOpenChange }: KeyboardShortcutsDialogProps) {
  const categories = Array.from(new Set(keyBindings.map(b => b.category)))

  const formatKey = (key: string) => {
    const keyMap: Record<string, string> = {
      ',': 'Comma',
      '.': 'Period',
      '/': 'Slash',
      '\\': 'Backslash',
      '[': 'Left Bracket',
      ']': 'Right Bracket',
      ';': 'Semicolon',
      "'": 'Quote',
      '`': 'Backtick',
      '-': 'Minus',
      '=': 'Equals',
    }
    return keyMap[key] || key.toUpperCase()
  }

  const getKeyLabel = (binding: typeof keyBindings[0]) => {
    const parts: string[] = []
    if (binding.ctrlKey) parts.push('Ctrl')
    if (binding.shiftKey) parts.push('Shift')
    if (binding.altKey) parts.push('Alt')
    parts.push(formatKey(binding.key))
    return parts
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-responsive-xl">
            <Keyboard className="h-5 w-5 text-primary" weight="duotone" />
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>
            Use these keyboard shortcuts to navigate and perform actions quickly
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 space-y-6 pr-2">
          {categories.map((category) => (
            <div key={category} className="space-y-3">
              <h3 className="text-responsive-sm font-semibold text-foreground border-b border-border pb-2">
                {category}
              </h3>
              <div className="space-y-2">
                {keyBindings
                  .filter(b => b.category === category)
                  .map((binding, idx) => (
                    <div 
                      key={idx}
                      className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <span className="text-responsive-sm text-foreground">
                        {binding.description}
                      </span>
                      <div className="flex items-center gap-1">
                        {getKeyLabel(binding).map((key, keyIdx) => (
                          <Badge
                            key={keyIdx}
                            variant="secondary"
                            className="text-xs font-mono px-2 py-1 bg-muted border border-border shadow-sm"
                          >
                            {key}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <Keyboard className="h-4 w-4" />
          <span>Press <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono font-semibold mx-1">Ctrl+K</kbd> to open this dialog anytime</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
