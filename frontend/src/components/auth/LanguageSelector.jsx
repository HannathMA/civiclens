import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

const LANGUAGES = [
  { code: 'en',  label: 'English',  native: 'English' },
  { code: 'ml',  label: 'Malayalam', native: 'മലയാളം' },
  { code: 'ta',  label: 'Tamil',     native: 'தமிழ்'  },
  { code: 'hi',  label: 'Hindi',     native: 'हिन्दी' },
];

const STORAGE_KEY = 'civiclens_lang';

/**
 * LanguageSelector — dropdown that persists language in localStorage
 *   and exposes it via onChange(code).
 *
 * Props:
 *   onChange — (code: string) => void
 *   align    — 'left' | 'right'  (default 'right')
 */
export default function LanguageSelector({ onChange, align = 'right' }) {
  const [open,     setOpen]    = useState(false);
  const [selected, setSelected] = useState(
    () => localStorage.getItem(STORAGE_KEY) || 'en'
  );
  const ref = useRef(null);

  const current = LANGUAGES.find(l => l.code === selected) || LANGUAGES[0];

  const select = (lang) => {
    setSelected(lang.code);
    localStorage.setItem(STORAGE_KEY, lang.code);
    onChange?.(lang.code);
    setOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative z-50">
      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen(o => !o)}
        className={cn(
          'flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium',
          'bg-white/70 backdrop-blur-sm border border-white/50',
          'text-slate-700 hover:bg-white/90 transition-all duration-150 shadow-sm',
        )}
        aria-label="Select language"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Globe className="w-3.5 h-3.5 text-civic-500 shrink-0" />
        <span className="hidden xs:inline">{current.native}</span>
        <ChevronDown
          className={cn('w-3 h-3 transition-transform duration-200', open && 'rotate-180')}
        />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0,  scale: 1 }}
            exit={{   opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className={cn(
              'absolute top-full mt-2 min-w-[148px] py-1',
              'bg-white border border-slate-100 rounded-xl shadow-xl',
              align === 'right' ? 'right-0' : 'left-0',
            )}
          >
            {LANGUAGES.map(lang => (
              <li
                key={lang.code}
                role="option"
                aria-selected={lang.code === selected}
                onClick={() => select(lang)}
                className={cn(
                  'flex items-center justify-between px-4 py-2.5 cursor-pointer text-sm',
                  'hover:bg-civic-50 transition-colors duration-100',
                  lang.code === selected ? 'text-civic-600 font-semibold' : 'text-slate-700',
                )}
              >
                <span>{lang.native}</span>
                {lang.code === selected && <Check className="w-3.5 h-3.5" />}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
