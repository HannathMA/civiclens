/**
 * RegisterPage — Screen 2: User Registration
 *
 * Shown automatically when a verified OTP belongs to a phone
 * number with no existing account (user.name is null).
 *
 * Phone is pre-filled from URL param or auth store and is read-only.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck, User, MapPin, ChevronDown,
  ArrowLeft, UserPlus, CheckCircle2,
} from 'lucide-react';

import { AuthCard }      from '../components/auth/AuthCard';
import PrimaryButton     from '../components/auth/PrimaryButton';
import LanguageSelector  from '../components/auth/LanguageSelector';
import { authApi }       from '../services/api';
import useAuthStore      from '../store/authStore';
import { cn }            from '../lib/utils';

/* ── Kerala districts ──────────────────────────────────────── */
const KERALA_DISTRICTS = [
  'Thiruvananthapuram','Kollam','Pathanamthitta','Alappuzha',
  'Kottayam','Idukki','Ernakulam','Thrissur','Palakkad',
  'Malappuram','Kozhikode','Wayanad','Kannur','Kasaragod',
];

/* ── All Indian states ─────────────────────────────────────── */
const STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh',
  'Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka',
  'Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram',
  'Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu',
  'Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
  'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu',
  'Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry',
];

/* ── Reusable field wrapper ─────────────────────────────────── */
function Field({ label, error, children }) {
  return (
    <div className="space-y-1">
      <label className="field-label">{label}</label>
      {children}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="field-error"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Native select wrapper ──────────────────────────────────── */
function SelectInput({ value, onChange, placeholder, options, error }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className={cn(
          'field-input appearance-none pr-8',
          !value && 'text-slate-400',
          error && 'field-input-error',
        )}
      >
        <option value="" disabled>{placeholder}</option>
        {options.map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
    </div>
  );
}

/* ── Logo (small) ───────────────────────────────────────────── */
function SmallLogo() {
  return (
    <Link to="/login" className="flex items-center gap-2 mb-8">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-civic-500 to-civic-700 flex items-center justify-center shadow-md shadow-civic-500/25">
        <ShieldCheck className="w-5 h-5 text-white" />
      </div>
      <div>
        <span className="text-lg font-extrabold tracking-tight text-slate-800">
          Civic<span className="text-civic-600">Lens</span>
        </span>
        <p className="text-[10px] text-slate-400 -mt-0.5">AI Civic Safety Reporting</p>
      </div>
    </Link>
  );
}

/* ── Main component ─────────────────────────────────────────── */
export default function RegisterPage() {
  const navigate        = useNavigate();
  const [params]        = useSearchParams();
  const { user, login } = useAuthStore();

  // Pre-fill phone from URL query param or store
  const phoneFromUrl   = params.get('phone') || '';
  const prefillPhone   = phoneFromUrl || user?.phone || '';

  const [form, setForm] = useState({
    name:     '',
    phone:    prefillPhone,
    address:  '',
    district: '',
    state:    'Kerala',
  });
  const [errors,    setErrors]    = useState({});
  const [loading,   setLoading]   = useState(false);
  const [success,   setSuccess]   = useState(false);
  const [serverErr, setServerErr] = useState('');

  // Persist form in sessionStorage to survive accidental back navigation
  useEffect(() => {
    const saved = sessionStorage.getItem('cl_register_form');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setForm(prev => ({ ...prev, ...parsed, phone: prefillPhone }));
      } catch {}
    }
  }, []);

  const updateForm = (key, val) => {
    const next = { ...form, [key]: val };
    setForm(next);
    sessionStorage.setItem('cl_register_form', JSON.stringify(next));
    if (errors[key]) setErrors(e => ({ ...e, [key]: '' }));
  };

  // ── Validation ─────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.name.trim() || form.name.trim().length < 2)
      e.name = 'Full name must be at least 2 characters';
    if (!form.address.trim() || form.address.trim().length < 5)
      e.address = 'Please enter your residence / address';
    if (!form.district)
      e.district = 'Please select your district';
    if (!form.state)
      e.state = 'Please select your state';
    return e;
  };

  // ── Submit ─────────────────────────────────────────────────
  const handleRegister = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setServerErr('');
    setLoading(true);
    try {
      const res = await authApi.register({
        name:    form.name.trim(),
        phone:   form.phone,
        address: `${form.address}, ${form.district}, ${form.state}`,
      });
      login(res.data.user, res.data.token);
      setSuccess(true);
      sessionStorage.removeItem('cl_register_form');
      setTimeout(() => navigate('/'), 1200);
    } catch (err) {
      setServerErr(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-start px-4 py-8 sm:justify-center">
      {/* Background */}
      <div className="fixed inset-0 bg-auth-gradient -z-10" />
      <motion.div
        className="fixed -top-20 -right-20 w-72 h-72 rounded-full opacity-25 -z-10"
        style={{ background: 'radial-gradient(circle, #818cf8 0%, transparent 70%)' }}
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 12, repeat: Infinity }}
      />
      <motion.div
        className="fixed -bottom-20 -left-20 w-72 h-72 rounded-full opacity-20 -z-10"
        style={{ background: 'radial-gradient(circle, #34d399 0%, transparent 70%)' }}
        animate={{ scale: [1.1, 1, 1.1] }}
        transition={{ duration: 10, repeat: Infinity, delay: 2 }}
      />

      {/* Language selector */}
      <div className="fixed top-4 right-4 z-40">
        <LanguageSelector align="right" />
      </div>

      {/* Back button */}
      <div className="fixed top-4 left-4 z-40">
        <button
          onClick={() => navigate('/login')}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 px-3 py-2 rounded-xl bg-white/70 backdrop-blur-sm border border-white/50 shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm mt-4">
        <SmallLogo />

        <AuthCard>
          {/* Success overlay */}
          <AnimatePresence>
            {success && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-white/90 z-20"
              >
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}>
                  <CheckCircle2 className="w-16 h-16 text-leaf-500" />
                </motion.div>
                <p className="mt-4 text-lg font-bold text-slate-800">Registered!</p>
                <p className="text-sm text-slate-500">Taking you to your dashboard…</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-5">
            {/* Header */}
            <div>
              <h2 className="text-xl font-bold text-slate-800">Create your account</h2>
              <p className="text-sm text-slate-500 mt-0.5">Complete your profile to get started</p>
            </div>

            {/* Full Name */}
            <Field label="Full Name" error={errors.name}>
              <div className="relative">
                <input
                  type="text"
                  value={form.name}
                  onChange={e => updateForm('name', e.target.value)}
                  placeholder="Ravi Kumar"
                  autoFocus
                  className={cn('field-input pl-10', errors.name && 'field-input-error')}
                />
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              </div>
            </Field>

            {/* Phone (read-only) */}
            <Field label="Mobile Number">
              <div className="relative">
                <input
                  type="tel"
                  value={form.phone}
                  readOnly
                  className="field-input pl-10 bg-slate-50 cursor-not-allowed text-slate-500"
                />
                <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-leaf-500" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-leaf-100 text-leaf-700 font-semibold px-2 py-0.5 rounded-full">
                  Verified
                </span>
              </div>
            </Field>

            {/* Address */}
            <Field label="Residence / Address" error={errors.address}>
              <div className="relative">
                <textarea
                  value={form.address}
                  onChange={e => updateForm('address', e.target.value)}
                  placeholder="House No, Street, Ward…"
                  rows={2}
                  className={cn('field-input pl-10 resize-none', errors.address && 'field-input-error')}
                />
                <MapPin className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
              </div>
            </Field>

            {/* District */}
            <Field label="District" error={errors.district}>
              <SelectInput
                value={form.district}
                onChange={v => updateForm('district', v)}
                placeholder="Select District"
                options={KERALA_DISTRICTS}
                error={errors.district}
              />
            </Field>

            {/* State */}
            <Field label="State" error={errors.state}>
              <SelectInput
                value={form.state}
                onChange={v => updateForm('state', v)}
                placeholder="Select State"
                options={STATES}
                error={errors.state}
              />
            </Field>

            {/* Server error */}
            {serverErr && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2"
              >
                {serverErr}
              </motion.p>
            )}

            {/* Register button */}
            <PrimaryButton
              onClick={handleRegister}
              loading={loading}
              loadingText="Creating account…"
              variant="civic"
            >
              <UserPlus className="w-4 h-4" />
              Register
            </PrimaryButton>
          </div>

          {/* Footer */}
          <p className="mt-5 text-center text-xs text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-civic-600 font-semibold hover:underline">Sign in</Link>
          </p>
        </AuthCard>
      </div>
    </div>
  );
}
