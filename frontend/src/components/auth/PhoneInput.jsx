import { forwardRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../../lib/utils';

const COUNTRY_CODE = '+91';

/**
 * PhoneInput — Indian phone number field
 *   - Shows +91 prefix badge
 *   - Accepts only digits, max 10
 *   - Validates on blur
 *   - Shows green check when valid, red warning when invalid
 *
 * Props:
 *   value, onChange, onValidChange, placeholder, disabled, autoFocus
 *   variant — 'citizen' | 'authority'
 *   name    — input name attr
 */
const PhoneInput = forwardRef(function PhoneInput(
  {
    value       = '',
    onChange,
    onValidChange,
    placeholder = '9876 543 210',
    disabled    = false,
    autoFocus   = false,
    variant     = 'citizen',
    name        = 'phone',
    className,
  },
  ref
) {
  const [touched,  setTouched]  = useState(false);
  const [focused,  setFocused]  = useState(false);
  const isAuthority = variant === 'authority';
  const digits = value.replace(/\D/g, '').slice(0, 10);
  const isValid = digits.length === 10 && (isAuthority ? true : /^[6-9]/.test(digits));
  const showErr = touched && !focused && !isValid && digits.length > 0;
  const showOk  = touched && !focused && isValid;

  const handleChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 10);
    onChange?.(raw);
    const isTenDigits = raw.length === 10;
    const isValidPhone = isTenDigits && (isAuthority ? true : /^[6-9]/.test(raw));
    onValidChange?.(isValidPhone);
  };

  const handleBlur = () => {
    setTouched(true);
    setFocused(false);
  };

  return (
    <div className="w-full">
      <label className="field-label">Mobile Number</label>
      <div
        className={cn(
          'flex items-center gap-0 rounded-xl overflow-hidden transition-all duration-200',
          'border-2',
          focused
            ? isAuthority ? 'border-navy-600 ring-2 ring-navy-200' : 'border-civic-500 ring-2 ring-civic-200/60'
            : showErr ? 'border-red-400'
            : showOk  ? 'border-leaf-500'
            : 'border-slate-200',
          disabled && 'opacity-50',
          className,
        )}
      >
        {/* Country Code Badge */}
        <div className={cn(
          'flex items-center justify-center px-3 h-full py-3 border-r border-slate-200',
          'bg-slate-50 text-slate-600 font-semibold text-sm select-none shrink-0',
          showErr && 'border-red-300 bg-red-50',
          showOk  && 'border-leaf-300 bg-leaf-50',
        )}>
          🇮🇳 {COUNTRY_CODE}
        </div>

        {/* Number input */}
        <input
          ref={ref}
          type="tel"
          name={name}
          inputMode="numeric"
          value={digits}
          disabled={disabled}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onChange={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          className={cn(
            'flex-1 px-3 py-3 bg-white/80 text-slate-800 font-medium text-sm',
            'placeholder:text-slate-400 focus:outline-none',
          )}
        />

        {/* Validation icon */}
        <div className="pr-3 shrink-0">
          <AnimatePresence>
            {showOk && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                <CheckCircle2 className="w-4 h-4 text-leaf-500" />
              </motion.div>
            )}
            {showErr && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                <AlertCircle className="w-4 h-4 text-red-400" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {showErr && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="field-error"
          >
            <AlertCircle className="w-3 h-3" />
            Enter a valid 10-digit mobile number
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
});

export default PhoneInput;
