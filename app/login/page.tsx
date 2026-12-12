'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Megaphone,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { AppMascot } from '@/components/app/AppMascot';
import ThemeToggle from '@/components/app/ThemeToggle';
import { soundFx } from '@/lib/soundEffects';

type AuthMode = 'signin' | 'signup' | 'forgot';

function sanitizeRedirectTarget(rawRedirect: string | null): string {
  if (!rawRedirect) return '/';
  const trimmed = rawRedirect.trim();
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\') &&
    !trimmed.startsWith('/login')
  ) {
    return trimmed;
  }
  return '/';
}

function LoginScreenContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentUser, authLoading, appSettings, login, signup, resetPassword } = useAuth();

  const redirectTarget = sanitizeRedirectTarget(searchParams.get('redirect'));
  const initialModeParam = searchParams.get('mode');
  const resolvedInitialMode: AuthMode =
    initialModeParam === 'signup' || initialModeParam === 'forgot' ? initialModeParam : 'signin';

  const [mode, setMode] = useState<AuthMode>(resolvedInitialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redirect already-authenticated active users directly into the requested screen
  useEffect(() => {
    if (!authLoading && currentUser && currentUser.status === 'active') {
      router.replace(redirectTarget);
    }
  }, [authLoading, currentUser, redirectTarget, router]);

  const switchMode = (nextMode: AuthMode) => {
    soundFx.playClick();
    setErrorMessage('');
    setResetSent(false);
    setMode(nextMode);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await login(email.trim(), password);
      if (success) {
        soundFx.playSuccess();
        router.replace(redirectTarget);
      } else {
        setErrorMessage('Invalid credentials or suspended account. Please verify and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!displayName.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('Full name, email address, and password are required.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('Please accept the learning terms and student privacy policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await signup(displayName.trim(), email.trim(), password);
      if (success) {
        soundFx.playSuccess();
        router.replace(redirectTarget);
      } else {
        setErrorMessage('Could not create your account. Please verify your details and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await resetPassword(email.trim());
      if (success) {
        soundFx.playSuccess();
        setResetSent(true);
      } else {
        setErrorMessage('No registered account was found with that email address.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || (currentUser && currentUser.status === 'active')) {
    return (
      <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] flex flex-col items-center justify-center p-6 text-center transition-colors">
        <div className="bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] rounded-3xl p-8 max-w-sm w-full space-y-4 shadow-sm">
          <AppMascot mood="cheering" size="md" className="mx-auto" />
          <div className="space-y-1.5">
            <h1 className="font-display font-extrabold text-base text-[#1E162B] dark:text-[#F4F1FA]">
              {currentUser ? 'Opening your workspace...' : 'Checking your session...'}
            </h1>
            <p className="text-xs text-[#6B607C] dark:text-[#A79BBF]">
              Verifying account access with {appSettings.schoolName}.
            </p>
          </div>
          <div className="w-full h-2 bg-[#F0EDF8] dark:bg-[#221C36] rounded-full overflow-hidden">
            <div className="h-full w-2/3 bg-[#6D28D9] rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] text-[#1E162B] dark:text-[#F4F1FA] flex flex-col justify-between p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] transition-colors">
      {/* Compact App Top Row */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between py-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <AppMascot mood="happy" size="sm" />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#6D28D9] dark:text-[#C4B5FD] truncate">
              {appSettings.schoolName}
            </div>
            <div className="text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF] truncate">
              Speech, Phonics &amp; Good Manners
            </div>
          </div>
        </div>

        <ThemeToggle variant="icon" />
      </header>

      {/* Main Auth App Card */}
      <main className="w-full max-w-md mx-auto my-auto py-4 space-y-3.5">
        {appSettings.announcementBanner?.trim() && (
          <div className="bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-amber-200/80 dark:border-[#B45309]/50 text-amber-900 dark:text-[#FCD34D] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold">
            <Megaphone className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="leading-snug">{appSettings.announcementBanner}</span>
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white dark:bg-[#171324] rounded-3xl border-2 border-[#E4DFEF] dark:border-[#2E2646] shadow-xl dark:shadow-black/40 overflow-hidden"
        >
          {/* Mode Switcher Tabs (Sign In / Create Account) */}
          {mode !== 'forgot' && (
            <div className="p-2 bg-[#FAF9FD] dark:bg-[#120F1D] border-b border-[#E4DFEF] dark:border-[#2E2646] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`min-h-[44px] py-2.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] border border-[#E4DFEF] dark:border-[#3D325B] shadow-xs'
                    : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] border border-transparent'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`min-h-[44px] py-2.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#221C36] text-[#6D28D9] dark:text-[#C4B5FD] border border-[#E4DFEF] dark:border-[#3D325B] shadow-xs'
                    : 'text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] border border-transparent'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <div className="p-5 sm:p-6 space-y-5">
            {/* Screen Greeting */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] dark:bg-[#2E1F5E] border border-[#C4B5FD]/60 dark:border-[#5B21B6] flex items-center justify-center shrink-0">
                {mode === 'forgot' ? (
                  <Lock className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                ) : (
                  <Sparkles className="w-5 h-5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-display font-extrabold text-lg sm:text-xl text-[#1E162B] dark:text-[#F4F1FA] leading-tight">
                  {mode === 'signin' && 'Sign in to continue'}
                  {mode === 'signup' && 'Start learning today'}
                  {mode === 'forgot' && 'Reset your password'}
                </h1>
                <p className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
                  {mode === 'signin' &&
                    (redirectTarget === '/admin'
                      ? 'Sign in with an authorized staff or owner account'
                      : 'Access your classes, lessons, Good Manners & games')}
                  {mode === 'signup' && 'Create your student profile to unlock lessons'}
                  {mode === 'forgot' && 'Enter your email to receive a reset link'}
                </p>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-[#BE123C]/50 text-rose-900 dark:text-[#FDA4AF] text-xs font-semibold rounded-2xl">
                {errorMessage}
              </div>
            )}

            <AnimatePresence mode="wait">
              {mode === 'signin' && (
                <motion.form
                  key="signin"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 6 }}
                  transition={{ duration: 0.14 }}
                  onSubmit={handleSignIn}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-11 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] py-3 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{isSubmitting ? 'Signing In...' : 'Sign In & Continue'}</span>
                    {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                  </button>
                </motion.form>
              )}

              {mode === 'signup' && (
                <motion.form
                  key="signup"
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.14 }}
                  onSubmit={handleSignUp}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                      Student / Parent Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3" />
                      <input
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Amina Bello"
                        className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3" />
                      <input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="amina@example.com"
                        className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                        Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                        Confirm
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-type"
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#6B607C] dark:text-[#A79BBF]">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="inline-flex items-center gap-1.5 font-semibold hover:text-[#1E162B] dark:hover:text-[#F4F1FA] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showPassword ? 'Hide Passwords' : 'Show Passwords'}</span>
                    </button>
                  </div>

                  <div className="flex items-start gap-2.5 pt-0.5">
                    <input
                      type="checkbox"
                      id="login-terms"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="mt-0.5 rounded border-[#E4DFEF] dark:border-[#3D325B] text-[#6D28D9] focus:ring-[#6D28D9]"
                    />
                    <label
                      htmlFor="login-terms"
                      className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] leading-snug"
                    >
                      I accept the learning guidelines and student privacy protections.
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] py-3 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    {isSubmitting ? 'Creating Account...' : 'Create Student Account'}
                  </button>
                </motion.form>
              )}

              {mode === 'forgot' && (
                <motion.div
                  key="forgot"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-4"
                >
                  {!resetSent ? (
                    <form onSubmit={handleForgot} className="space-y-4">
                      <div>
                        <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1.5">
                          Registered Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3.5" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C]/70 dark:placeholder:text-[#A79BBF]/60 border-2 border-[#E4DFEF] dark:border-[#2E2646] rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#1F1A30] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                            required
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full min-h-[48px] py-3 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                      >
                        {isSubmitting ? 'Sending Link...' : 'Send Reset Link'}
                      </button>
                    </form>
                  ) : (
                    <div className="text-center py-4 space-y-3">
                      <div className="w-12 h-12 bg-[#ECFDF5] dark:bg-[#064E3B]/45 text-[#10B981] dark:text-[#6EE7B7] rounded-2xl flex items-center justify-center mx-auto border-2 border-emerald-200 dark:border-[#059669]/50">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <h2 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-base">
                        Check Your Inbox
                      </h2>
                      <p className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                        We sent password reset instructions to{' '}
                        <strong className="text-[#1E162B] dark:text-[#F4F1FA]">{email}</strong>.
                      </p>
                    </div>
                  )}

                  <div className="text-center text-xs">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="text-[#6D28D9] dark:text-[#C4B5FD] hover:underline font-extrabold cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-[#6B607C] dark:text-[#A79BBF]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Protected by Firebase Authentication</span>
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F4FB] dark:bg-[#0D0B14] flex items-center justify-center p-6">
          <div className="w-full max-w-md h-80 rounded-3xl bg-white dark:bg-[#171324] border border-[#E4DFEF] dark:border-[#2E2646] animate-pulse" />
        </div>
      }
    >
      <LoginScreenContent />
    </Suspense>
  );
}
