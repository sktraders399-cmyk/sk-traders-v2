import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  CaretLeft,
  CaretRight,
  Keyboard,
  Lock,
} from '@phosphor-icons/react'

interface AppHeaderProps {
  sidebarExpanded: boolean
  setSidebarExpanded: (expanded: boolean) => void
  activeView: string
  safeBusinessName: string
  safeCurrentFY: string
  safeIsLocked: boolean
  setShortcutsDialogOpen: (open: boolean) => void
}

export function AppHeader({
  sidebarExpanded,
  setSidebarExpanded,
  activeView,
  safeBusinessName,
  safeCurrentFY,
  safeIsLocked,
  setShortcutsDialogOpen,
}: AppHeaderProps) {
  return (
    <header className="h-16 border-b border-border bg-card/50 backdrop-blur-sm header-spacing-responsive flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-responsive-md overflow-hidden">
        <motion.button
          onClick={() => setSidebarExpanded(!sidebarExpanded)}
          className="w-9 h-9 bg-sidebar-primary text-sidebar-primary-foreground rounded-lg shadow-md flex items-center justify-center hover:bg-sidebar-primary/90 transition-colors flex-shrink-0"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          title={sidebarExpanded ? "Collapse sidebar (Ctrl+B)" : "Expand sidebar (Ctrl+B)"}
        >
          {sidebarExpanded ? (
            <CaretLeft className="h-4 w-4" weight="bold" />
          ) : (
            <CaretRight className="h-4 w-4" weight="bold" />
          )}
        </motion.button>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.25 }}
            className="flex-1 min-w-0"
          >
            <h2 className="text-responsive-xl font-bold text-foreground truncate leading-tight tracking-tight">{safeBusinessName}</h2>
            <p className="text-responsive-xs text-muted-foreground font-medium">Source-Driven Financial Management</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-responsive-md flex-shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShortcutsDialogOpen(true)}
          className="gap-2 text-muted-foreground hover:text-foreground"
          title="Keyboard shortcuts (Ctrl+K)"
        >
          <Keyboard className="h-4 w-4" weight="duotone" />
          <span className="hidden sm:inline text-responsive-xs">Shortcuts</span>
        </Button>
        {safeIsLocked && (
          <Badge variant="secondary" className="text-responsive-xs px-3 py-1.5 font-semibold gap-1.5 bg-amber-50 text-amber-900 border border-amber-200 shadow-sm">
            <Lock className="h-3.5 w-3.5" weight="fill" />
            Read Only
          </Badge>
        )}
        <Badge variant="outline" className="text-responsive-xs px-3 py-1.5 font-mono font-semibold shadow-sm bg-muted/30">
          {safeCurrentFY}
        </Badge>
      </div>
    </header>
  )
}
