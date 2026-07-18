import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

const cardVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  visible: {
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
};

/**
 * AuthCard — glassmorphism card for citizen auth screens.
 * Wraps content in a frosted-glass panel on the gradient background.
 *
 * Props:
 *   className  — extra classes
 *   children   — ReactNode
 */
export function AuthCard({ children, className }) {
  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className={cn('auth-card', className)}
    >
      {/* Inner shine overlay */}
      <div
        aria-hidden
        className="absolute inset-0 rounded-3xl pointer-events-none"
        style={{
          background: 'linear-gradient(135deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.1) 100%)',
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

/**
 * AuthorityCard — formal solid card for authority login.
 * More structured, government-grade appearance with navy accent.
 *
 * Props:
 *   className  — extra classes
 *   children   — ReactNode
 */
export function AuthorityCard({ children, className }) {
  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className={cn('authority-card', className)}
    >
      {/* Top accent bar */}
      <div
        aria-hidden
        className="absolute top-0 inset-x-0 h-1 rounded-t-2xl"
        style={{
          background: 'linear-gradient(90deg, #1e3a8a 0%, #3b82f6 50%, #059669 100%)',
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
