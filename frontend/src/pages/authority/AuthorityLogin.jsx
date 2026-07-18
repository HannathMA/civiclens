/**
 * AuthorityLogin — Screen 3: Government Staff Login
 *
 * Visually distinct from citizen login:
 *   - Dark navy gradient background (authority-gradient)
 *   - Solid AuthorityCard with top accent bar
 *   - No Register link
 *   - Routes to /authority/dashboard on success
 */
import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldAlert, RefreshCw, LayoutDashboard,
  ArrowRight, Badge,
} from 'lucide-react';

import { AuthorityCard } from '../../components/auth/AuthCard';
import PhoneInput        from '../../components/auth/PhoneInput';
import OtpInput          from '../../components/auth/OtpInput';
import PrimaryButton     from '../../components/auth/PrimaryButton';
import { authApi }       from '../../services/api';
import useAuthStore      from '../../store/authStore';

/* ── Authority badges ───────────────────────────────────────── */
const AUTHORITIES = [
  { icon: '🔥', label: 'Fire Force'  },
  { icon: '🚔', label: 'Police'      },
  { icon: '🏗️', label: 'PWD'         },
  { icon: '⚡', label: 'KSEB'        },
  { icon: '💧', label: 'Water Auth.' },
];

/* ── Step dots (navy variant) ──────────────────────────────── */
function NavyStepDots({ step }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-5">
      {[1, 2].map(n => (
        <div
          key={n}
          className={[
            'h-1 rounded-full transition-all duration-300',
            step === n ? 'w-6 bg-navy-700' : 'w-2.5 bg-slate-200',
          ].join(' ')}
        />
      ))}
    </div>
  );
}

export default function AuthorityLogin() {
  const navigate = useNavigate();
  const login    = useAuthStore(s => s.login);

  const [phone,       setPhone]      = useState('');
  const [phoneValid,  setPhoneValid] = useState(false);
  const [otp,         setOtp]        = useState('');
  const [step,        setStep]       = useState(1);
  const [sendingOtp,  setSendingOtp] = useState(false);
  const [verifying,   setVerifying]  = useState(false);
  const [errorMsg,    setErrorMsg]   = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const startResendTimer = useCallback(() => {
    setResendTimer(30);
    const id = setInterval(() => {
      setResendTimer(t => { if (t <= 1) { clearInterval(id); return 0; } return t - 1; });
    }, 1000);
  }, []);

  const handleSendOtp = async () => {
    if (!phoneValid) return;
    setErrorMsg('');
    setSendingOtp(true);
    try {
      await authApi.sendOtp(`+91${phone}`);
      setStep(2);
      startResendTimer();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to send OTP. Try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleLogin = async () => {
    if (otp.length !== 6) return;
    setErrorMsg('');
    setVerifying(true);
    try {
      const res = await authApi.verifyOtp(`+91${phone}`, otp);
      const { user, token } = res.data;

      // Must be authority role
      if (user.role !== 'authority') {
        setErrorMsg('This portal is for government staff only. Citizens: use the citizen login.');
        setOtp('');
        return;
      }

      login(user, token);
      navigate('/authority/dashboard');
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Invalid OTP or unauthorized account.');
      setOtp('');
    } finally {
      setVerifying(false);
    }
  };

  const handleBack  = () => { setStep(1); setOtp(''); setErrorMsg(''); };
  const handleResend = () => { if (resendTimer > 0) return; setOtp(''); handleSendOtp(); };
  const otpComplete  = otp.length === 6;

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #1e40af 100%)' }}
    >
      {/* Subtle grid overlay */}
      <div
        aria-hidden
        className="fixed inset-0 -z-10 opacity-5"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Glow accent */}
      <motion.div
        className="fixed top-0 left-1/2 -translate-x-1/2 w-96 h-64 opacity-20 -z-10"
        style={{ background: 'radial-gradient(ellipse, #3b82f6 0%, transparent 70%)' }}
        animate={{ opacity: [0.15, 0.28, 0.15] }}
        transition={{ duration: 6, repeat: Infinity }}
      />

      {/* Government branding */}
      <motion.div
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8"
      >
        {/* Shield Icon */}
        <div className="w-16 h-16 mx-auto rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-xl mb-4">
          <ShieldAlert className="w-8 h-8 text-white" strokeWidth={1.5} />
        </div>

        <h1 className="text-2xl font-extrabold text-white tracking-tight">
          CivicLens <span className="text-blue-300">Authority</span>
        </h1>
        <p className="text-blue-200/80 text-sm mt-1 font-medium">
          Government Staff Portal · Kerala
        </p>

        {/* Authority badges */}
        <div className="flex items-center justify-center flex-wrap gap-2 mt-4">
          {AUTHORITIES.map(a => (
            <span
              key={a.label}
              className="text-xs px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-blue-100 font-medium"
            >
              {a.icon} {a.label}
            </span>
          ))}
        </div>
      </motion.div>

      {/* Authority Card */}
      <div className="w-full max-w-sm">
        <AuthorityCard>
          <NavyStepDots step={step} />

          <AnimatePresence mode="wait">
            {/* Step 1 — Phone */}
            {step === 1 && (
              <motion.div
                key="s1"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Authority Login</h2>
                  <p className="text-sm text-slate-500">Enter your registered mobile number</p>
                </div>

                <PhoneInput
                  value={phone}
                  onChange={setPhone}
                  onValidChange={setPhoneValid}
                  variant="authority"
                  autoFocus
                />

                {errorMsg && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2"
                  >{errorMsg}</motion.p>
                )}

                <PrimaryButton
                  onClick={handleSendOtp}
                  loading={sendingOtp}
                  loadingText="Sending OTP…"
                  disabled={!phoneValid}
                  variant="authority"
                >
                  Send OTP
                  <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              </motion.div>
            )}

            {/* Step 2 — OTP */}
            {step === 2 && (
              <motion.div
                key="s2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Enter OTP</h2>
                  <p className="text-sm text-slate-500">
                    Sent to <span className="font-semibold">+91 {phone}</span>{' '}
                    <button onClick={handleBack} className="text-navy-700 hover:underline text-xs">Change</button>
                  </p>
                </div>

                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  autoFocus
                  variant="authority"
                />

                <div className="text-center">
                  {resendTimer > 0 ? (
                    <p className="text-xs text-slate-400">Resend in <span className="font-semibold">{resendTimer}s</span></p>
                  ) : (
                    <button onClick={handleResend} className="text-xs text-navy-700 hover:underline flex items-center gap-1 mx-auto">
                      <RefreshCw className="w-3 h-3" /> Resend OTP
                    </button>
                  )}
                </div>

                {errorMsg && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2 text-center"
                  >{errorMsg}</motion.p>
                )}

                <PrimaryButton
                  onClick={handleLogin}
                  loading={verifying}
                  loadingText="Authenticating…"
                  disabled={!otpComplete}
                  variant="authority"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Open Dashboard
                </PrimaryButton>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer */}
          <p className="mt-5 text-center text-xs text-slate-400">
            Not an officer?{' '}
            <Link to="/login" className="text-navy-700 font-semibold hover:underline">
              Citizen Login →
            </Link>
          </p>

          <p className="mt-2 text-center text-xs text-slate-300 bg-slate-50 rounded-lg py-2 px-3">
            Authority accounts are pre-provisioned by the Administrator.
          </p>
        </AuthorityCard>

        {/* Government footer */}
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="mt-6 text-center"
        >
          <p className="text-blue-300/60 text-xs">
            Kerala State IT Mission · Secure Government Portal
          </p>
          <p className="text-blue-300/40 text-[10px] mt-1">
            Unauthorized access is prohibited and punishable under IT Act, 2000
          </p>
        </motion.div>
      </div>

      {/* Dev hint */}
      {import.meta.env.DEV && (
        <div className="mt-4 px-3 py-2 rounded-xl bg-white/10 text-xs text-blue-200 border border-white/10">
          <strong>Dev:</strong> +910000000000 · OTP <code className="bg-white/20 px-1 rounded">123456</code>
        </div>
      )}
    </div>
  );
}
