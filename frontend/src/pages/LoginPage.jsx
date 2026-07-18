/**
 * LoginPage — Screen 1: User Sign In
 *
 * Flow:
 *   1. Enter phone → validate → "Send OTP" button enabled
 *   2. Click "Send OTP" → OTP boxes animate in
 *   3. Enter 6-digit OTP → "Login" button enabled
 *   4. Click "Login" → verify OTP:
 *        - Known user: go to /home
 *        - New user (name=null): go to /register?phone=XXXX
 *        - Error: shake animation, show message
 */
import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck, Phone, Smartphone, MessageSquare,
  ArrowRight, RefreshCw, LogIn,
} from 'lucide-react';

import { AuthCard }       from '../components/auth/AuthCard';
import PhoneInput         from '../components/auth/PhoneInput';
import OtpInput           from '../components/auth/OtpInput';
import PrimaryButton      from '../components/auth/PrimaryButton';
import LanguageSelector   from '../components/auth/LanguageSelector';
import { authApi }        from '../services/api';
import useAuthStore       from '../store/authStore';

/* ── Animated background blobs ─────────────────────────────── */
function AuthBackground() {
  return (
    <>
      <div className="fixed inset-0 bg-auth-gradient -z-10" />
      <motion.div
        className="fixed -top-32 -right-32 w-80 h-80 rounded-full opacity-30 -z-10"
        style={{ background: 'radial-gradient(circle, #60a5fa 0%, transparent 70%)' }}
        animate={{ scale: [1, 1.15, 1], x: [0, 20, 0], y: [0, -15, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="fixed -bottom-32 -left-32 w-80 h-80 rounded-full opacity-25 -z-10"
        style={{ background: 'radial-gradient(circle, #34d399 0%, transparent 70%)' }}
        animate={{ scale: [1.1, 1, 1.1], x: [0, -10, 0], y: [0, 20, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
      />
      <motion.div
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full opacity-15 -z-10"
        style={{ background: 'radial-gradient(circle, #818cf8 0%, transparent 70%)' }}
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut', delay: 6 }}
      />
    </>
  );
}

/* ── CivicLens Logo ─────────────────────────────────────────── */
function Logo() {
  return (
    <motion.div
      className="flex flex-col items-center gap-3 mb-8"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
    >
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-civic-500 to-civic-700 flex items-center justify-center shadow-lg shadow-civic-500/30">
          <ShieldCheck className="w-9 h-9 text-white" strokeWidth={1.75} />
        </div>
        <motion.div
          className="absolute -bottom-1 -right-1 w-5 h-5 bg-leaf-500 rounded-full border-2 border-white"
          animate={{ scale: [1, 1.3, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>
      <div className="text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-800">
          Civic<span className="text-civic-600">Lens</span>
        </h1>
        <p className="text-xs font-medium text-slate-500 mt-0.5">
          AI Powered Civic Safety Reporting
        </p>
      </div>
    </motion.div>
  );
}

/* ── Step indicator ─────────────────────────────────────────── */
function StepDots({ step }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[1, 2].map(n => (
        <motion.div
          key={n}
          className={[
            'h-1.5 rounded-full transition-all duration-300',
            step === n ? 'w-8 bg-civic-500' : 'w-3 bg-slate-200',
          ].join(' ')}
          layout
        />
      ))}
    </div>
  );
}

/* ── Main component ─────────────────────────────────────────── */
export default function LoginPage() {
  const navigate    = useNavigate();
  const login       = useAuthStore(s => s.login);

  const [phone,         setPhone]         = useState('');
  const [phoneValid,    setPhoneValid]     = useState(false);
  const [otp,           setOtp]           = useState('');
  const [step,          setStep]          = useState(1); // 1 = phone, 2 = otp
  const [sendingOtp,    setSendingOtp]    = useState(false);
  const [verifying,     setVerifying]     = useState(false);
  const [errorMsg,      setErrorMsg]      = useState('');
  const [otpSent,       setOtpSent]       = useState(false);
  const [resendTimer,   setResendTimer]   = useState(0);

  // OTP resend countdown
  const startResendTimer = useCallback(() => {
    setResendTimer(30);
    const id = setInterval(() => {
      setResendTimer(t => {
        if (t <= 1) { clearInterval(id); return 0; }
        return t - 1;
      });
    }, 1000);
  }, []);

  // ── Send OTP ──────────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!phoneValid) return;
    setErrorMsg('');
    setSendingOtp(true);
    try {
      await authApi.sendOtp(`+91${phone}`);
      setOtpSent(true);
      setStep(2);
      startResendTimer();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to send OTP. Try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  // ── Verify OTP & Login ────────────────────────────────────
  const handleLogin = async () => {
    if (otp.length !== 6) return;
    setErrorMsg('');
    setVerifying(true);
    try {
      const res = await authApi.verifyOtp(`+91${phone}`, otp);
      login(res.data.user, res.data.token);

      // New user (no name set yet) → redirect to registration
      if (!res.data.user?.name) {
        navigate(`/register?phone=${encodeURIComponent(`+91${phone}`)}`);
      } else {
        navigate('/');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Invalid OTP. Please try again.');
      setOtp('');
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = () => {
    if (resendTimer > 0) return;
    setOtp('');
    handleSendOtp();
  };

  const handleBack = () => {
    setStep(1);
    setOtp('');
    setOtpSent(false);
    setErrorMsg('');
  };

  const otpComplete = otp.length === 6;

  return (
    <div className="min-h-screen flex flex-col items-center justify-start px-4 py-8 sm:justify-center">
      <AuthBackground />

      {/* Language selector — top right */}
      <div className="fixed top-4 right-4 z-40">
        <LanguageSelector align="right" />
      </div>

      {/* Logo */}
      <Logo />

      {/* Auth Card */}
      <div className="w-full max-w-sm">
        <AuthCard>
          <StepDots step={step} />

          {/* Step 1 — Phone number */}
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Welcome back</h2>
                  <p className="text-sm text-slate-500 mt-0.5">Enter your mobile number to continue</p>
                </div>

                <PhoneInput
                  value={phone}
                  onChange={setPhone}
                  onValidChange={setPhoneValid}
                  autoFocus
                />

                {errorMsg && (
                  <motion.p
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2"
                  >
                    {errorMsg}
                  </motion.p>
                )}

                <PrimaryButton
                  onClick={handleSendOtp}
                  loading={sendingOtp}
                  loadingText="Sending OTP…"
                  disabled={!phoneValid}
                  variant="civic"
                >
                  <Smartphone className="w-4 h-4" />
                  Send OTP
                  <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              </motion.div>
            )}

            {/* Step 2 — OTP verification */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
                className="space-y-5"
              >
                {/* Header */}
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Verify OTP</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Sent to&nbsp;
                    <span className="font-semibold text-slate-700">+91 {phone}</span>
                    &nbsp;
                    <button onClick={handleBack} className="text-civic-600 hover:underline text-xs">
                      Change
                    </button>
                  </p>
                </div>

                {/* 6-digit OTP boxes */}
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  autoFocus
                  variant="citizen"
                />

                {/* Resend */}
                <div className="text-center">
                  {resendTimer > 0 ? (
                    <p className="text-xs text-slate-400">
                      Resend in <span className="font-semibold text-slate-600">{resendTimer}s</span>
                    </p>
                  ) : (
                    <button
                      onClick={handleResendOtp}
                      className="text-xs text-civic-600 hover:underline flex items-center gap-1 mx-auto"
                    >
                      <RefreshCw className="w-3 h-3" /> Resend OTP
                    </button>
                  )}
                </div>

                {/* Error */}
                {errorMsg && (
                  <motion.p
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2 text-center"
                  >
                    {errorMsg}
                  </motion.p>
                )}

                {/* Login button */}
                <PrimaryButton
                  onClick={handleLogin}
                  loading={verifying}
                  loadingText="Verifying…"
                  disabled={!otpComplete}
                  variant="civic"
                >
                  <LogIn className="w-4 h-4" />
                  Login
                </PrimaryButton>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer */}
          <p className="mt-6 text-center text-xs text-slate-500">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-civic-600 font-semibold hover:underline">
              Register
            </Link>
          </p>

          {/* Authority login link */}
          <p className="mt-2 text-center text-xs text-slate-400">
            Are you an officer?{' '}
            <Link to="/authority/login" className="text-slate-500 hover:text-slate-700 hover:underline">
              Authority Login →
            </Link>
          </p>
        </AuthCard>

        {/* Dev hint */}
        {import.meta.env.DEV && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-700"
          >
            <strong>Dev mode:</strong> any number • OTP <code className="bg-amber-100 px-1 rounded">123456</code>
          </motion.div>
        )}
      </div>

      {/* Trust badges */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}
        className="mt-6 flex items-center gap-4 text-xs text-slate-400"
      >
        <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-leaf-500" /> Secure OTP</span>
        <span className="w-px h-3 bg-slate-200" />
        <span>Government of Kerala</span>
      </motion.div>
    </div>
  );
}
