'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Eye, EyeOff, Lock, Mail, User as UserIcon, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { AppMascot } from '@/components/app/AppMascot';
import { soundFx } from '@/lib/soundEffects';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'signup' | 'forgot';
}

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = 'signin',
}: AuthModalProps) {
  const { login, signup, resetPassword } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await login(email.trim(), password.trim());
      if (success) {
        soundFx.playSuccess();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!displayName.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('All fields are required.');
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
      setErrorMessage('Please accept the learning terms and privacy policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await signup(displayName.trim(), email.trim(), password.trim());
      if (success) {
        soundFx.playSuccess();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please provide a valid registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await resetPassword(email.trim());
      if (success) {
        soundFx.playSuccess();
        setResetSent(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 36 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md bg-white dark:bg-[#171324] rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-[#E4DFEF] dark:border-[#2E2646] overflow-hidden max-h-[92dvh] flex flex-col"
        >
          {/* Mobile Sheet Handle */}
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="w-10 h-1 bg-[#D8D0E8] dark:bg-[#3D325B] rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DFEF] dark:border-[#2E2646] bg-[#FAF9FD] dark:bg-[#120F1D]">
            <div className="flex items-center gap-3">
              <AppMascot mood="happy" size="sm" />
              <div>
                <h3 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-base leading-tight">
                  {mode === 'signin' && 'Welcome Back'}
                  {mode === 'signup' && 'Create Learner Account'}
                  {mode === 'forgot' && 'Reset Password'}
                </h3>
                <p className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] mt-0.5">
                  {mode === 'signin' && 'Sync your XP, streak, and lessons'}
                  {mode === 'signup' && 'Save progress across every device'}
                  {mode === 'forgot' && 'Get a secure reset link via email'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] hover:bg-[#F0EDF8] dark:hover:bg-[#221C36] rounded-xl transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
            {errorMessage && (
              <div className="mb-4 p-3 bg-[#FFE4E6] dark:bg-[#881337]/40 border-2 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 text-xs font-semibold rounded-2xl">
                {errorMessage}
              </div>
            )}

            {mode === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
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
                      onClick={() => setMode('forgot')}
                      className="text-xs font-bold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-11 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#6B607C] dark:text-[#A79BBF] hover:text-[#1E162B] dark:hover:text-[#F4F1FA] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Signing In...' : 'Sign In'}
                </button>

                <div className="pt-1 text-center text-xs font-medium text-[#6B607C] dark:text-[#A79BBF]">
                  <span>New here? </span>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage('');
                      setMode('signup');
                    }}
                    className="font-extrabold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                  >
                    Create free account
                  </button>
                </div>
              </form>
            )}

            {mode === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                    Student / Parent Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#6B607C] dark:text-[#A79BBF] absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Amina Bello"
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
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
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="amina@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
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
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1">
                      Confirm
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-type"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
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

                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="terms"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 rounded border-[#E4DFEF] dark:border-[#3D325B] text-[#6D28D9] focus:ring-[#6D28D9]"
                  />
                  <label htmlFor="terms" className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] leading-snug">
                    I agree to the <span className="font-bold text-[#6D28D9] dark:text-[#C4B5FD]">Terms of Service</span> and acknowledge student privacy protection.
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3 bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white font-display text-sm font-extrabold rounded-2xl border-b-4 border-[#4C1D95] active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Creating Account...' : 'Create Account'}
                </button>

                <div className="text-center text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] pt-1">
                  <span>Already have an account? </span>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage('');
                      setMode('signin');
                    }}
                    className="font-extrabold text-[#6D28D9] dark:text-[#C4B5FD] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <div className="space-y-4">
                {!resetSent ? (
                  <form onSubmit={handleForgot} className="space-y-4">
                    <div>
                      <label className="block text-xs font-extrabold text-[#1E162B] dark:text-[#F4F1FA] mb-1.5">
                        Registered Email Address
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm font-medium bg-[#F6F4FB] dark:bg-[#221C36] border-2 border-[#E4DFEF] dark:border-[#3D325B] rounded-2xl text-[#1E162B] dark:text-[#F4F1FA] placeholder:text-[#6B607C] dark:placeholder:text-[#8E82A8] focus:outline-none focus:bg-white dark:focus:bg-[#1A152B] focus:border-[#6D28D9] dark:focus:border-[#8B5CF6]"
                        required
                      />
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
                    <div className="w-12 h-12 bg-[#ECFDF5] dark:bg-[#064E3B]/50 text-[#10B981] dark:text-[#6EE7B7] rounded-2xl flex items-center justify-center mx-auto border-2 border-emerald-200 dark:border-emerald-700/60">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h4 className="font-display font-extrabold text-[#1E162B] dark:text-[#F4F1FA] text-base">Check Your Inbox</h4>
                    <p className="text-xs font-medium text-[#6B607C] dark:text-[#A79BBF] leading-relaxed">
                      We dispatched password reset instructions to <strong className="text-[#1E162B] dark:text-[#F4F1FA]">{email}</strong>.
                    </p>
                  </div>
                )}

                <div className="text-center text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage('');
                      setResetSent(false);
                      setMode('signin');
                    }}
                    className="text-[#6D28D9] dark:text-[#C4B5FD] hover:underline font-extrabold cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
