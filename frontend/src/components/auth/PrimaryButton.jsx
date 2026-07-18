import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * PrimaryButton — full-width button with built-in loading state
 *
 * Props:
 *   variant    — 'civic' | 'authority' | 'outline'
 *   loading    — boolean — shows spinner, disables interaction
 *   disabled   — boolean
 *   loadingText— string (shown while loading)
 *   children   — ReactNode
 *   type       — 'submit' | 'button' | 'reset'
 *   onClick    — handler
 *   className  — extra classes
 */
export default function PrimaryButton({
  variant     = 'civic',
  loading     = false,
  disabled    = false,
  loadingText = 'Please wait…',
  children,
  type        = 'button',
  onClick,
  className,
  ...props
}) {
  const base = {
    civic:     'btn-civic',
    authority: 'btn-authority',
    outline:   'btn-outline',
  }[variant] || 'btn-civic';

  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={loading || disabled}
      whileTap={loading || disabled ? {} : { scale: 0.98 }}
      whileHover={loading || disabled ? {} : { y: -1 }}
      className={cn(base, 'flex items-center justify-center gap-2.5', className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </motion.button>
  );
}
