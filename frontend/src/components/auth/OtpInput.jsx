import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';

/**
 * OtpInput — 6-box OTP entry with:
 * - Auto-advance on digit entry
 * - Backspace to go back
 * - Arrow-key navigation
 * - Paste support (splits pasted digits across boxes)
 * - Filled-state highlight ring
 *
 * Props:
 *   length      — number of boxes (default 6)
 *   value       — controlled string value
 *   onChange    — (string) → void
 *   autoFocus   — boolean (default true)
 *   variant     — 'citizen' | 'authority'
 *   disabled    — boolean
 */
export default function OtpInput({
  length    = 6,
  value     = '',
  onChange,
  autoFocus = true,
  variant   = 'citizen',
  disabled  = false,
}) {
  const inputRefs = useRef([]);
  const [boxes,   setBoxes]   = useState(() => Array(length).fill(''));
  const [focused, setFocused] = useState(autoFocus ? 0 : null);

  // Sync external value → boxes (e.g. when parent resets)
  useEffect(() => {
    const chars = value.replace(/\D/g, '').split('').slice(0, length);
    const next  = Array(length).fill('');
    chars.forEach((c, i) => { next[i] = c; });
    setBoxes(next);
  }, [value, length]);

  const notify = (next) => onChange?.(next.join(''));

  const handleChange = (e, idx) => {
    const raw  = e.target.value.replace(/\D/g, '');
    const char = raw.slice(-1);
    const next = [...boxes];
    next[idx] = char;
    setBoxes(next);
    notify(next);
    if (char && idx < length - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (e, idx) => {
    if (e.key === 'Backspace') {
      if (boxes[idx]) {
        const next = [...boxes];
        next[idx] = '';
        setBoxes(next);
        notify(next);
      } else if (idx > 0) {
        inputRefs.current[idx - 1]?.focus();
        const next = [...boxes];
        next[idx - 1] = '';
        setBoxes(next);
        notify(next);
      }
    } else if (e.key === 'ArrowLeft'  && idx > 0)        inputRefs.current[idx - 1]?.focus();
    else if (e.key === 'ArrowRight' && idx < length - 1) inputRefs.current[idx + 1]?.focus();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const text   = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!text) return;
    const next   = Array(length).fill('');
    text.split('').forEach((c, i) => { next[i] = c; });
    setBoxes(next);
    notify(next);
    const lastIdx = Math.min(text.length, length - 1);
    setTimeout(() => inputRefs.current[lastIdx]?.focus(), 10);
  };

  const isAuthority = variant === 'authority';

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3">
      {boxes.map((val, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.04 }}
        >
          <input
            ref={el => { inputRefs.current[idx] = el; }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]"
            maxLength={1}
            value={val}
            disabled={disabled}
            autoFocus={autoFocus && idx === 0}
            onChange={e => handleChange(e, idx)}
            onKeyDown={e => handleKeyDown(e, idx)}
            onPaste={handlePaste}
            onFocus={() => setFocused(idx)}
            onBlur={() => setFocused(null)}
            aria-label={`OTP digit ${idx + 1}`}
            className={cn(
              'otp-box select-none',
              val && 'otp-box-filled',
              isAuthority && 'otp-box-authority',
              disabled && 'opacity-50 cursor-not-allowed',
            )}
          />
        </motion.div>
      ))}
    </div>
  );
}
