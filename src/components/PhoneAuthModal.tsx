import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  KeyRound,
  Loader2,
  Phone,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import {
  formatDisplayPhone,
  isSupabaseConfigured,
  normalizeCambodiaPhone,
  sendPhoneOtp,
  verifyPhoneOtp,
} from '../lib/supabase'

interface PhoneAuthModalProps {
  onClose: () => void
  onAuthenticated: (user: User, phone: string) => Promise<void> | void
}

export const PhoneAuthModal: React.FC<PhoneAuthModalProps> = ({
  onClose,
  onAuthenticated,
}) => {
  const [step, setStep] = useState<'phone' | 'otp'>('phone')
  const [rawPhone, setRawPhone] = useState('')
  const [normalizedPhone, setNormalizedPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)
    try {
      const { phone } = await sendPhoneOtp(rawPhone)
      setNormalizedPhone(phone)
      setOtpCode('')
      setStep('otp')
      setCountdown(60)
    } catch (err) {
      setErrorMsg((err as Error).message || 'មិនអាចផ្ញើសារ SMS OTP បានទេ')
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (countdown > 0 || loading) return
    setErrorMsg('')
    setLoading(true)
    try {
      await sendPhoneOtp(normalizedPhone || rawPhone)
      setCountdown(60)
    } catch (err) {
      setErrorMsg((err as Error).message || 'មិនអាចផ្ញើលេខកូដឡើងវិញបានទេ')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)
    try {
      const { user, phone } = await verifyPhoneOtp(normalizedPhone || rawPhone, otpCode)
      await onAuthenticated(user, phone)
      onClose()
    } catch (err) {
      setErrorMsg((err as Error).message || 'លេខកូដ SMS មិនត្រឹមត្រូវទេ')
    } finally {
      setLoading(false)
    }
  }

  const previewE164 = normalizeCambodiaPhone(rawPhone)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-slate-900">
                ភ្ជាប់លេខទូរស័ព្ទ (SMS Cloud Backup)
              </h3>
              <p className="text-[11.5px] text-slate-500">
                ការពារបាត់វិក្កយបត្រ ទម្រង់ ស្តុក និងអតិថិជន
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Protection Benefits Card */}
        <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-[12px] leading-relaxed text-blue-950">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              ប្រព័ន្ធនឹងផ្ញើសារលេខកូដ <strong>SMS OTP</strong> ទៅលេខទូរស័ព្ទអ្នក។ ថ្ងៃក្រោយបើអ្នក
              <strong>លុបអេប ឬប្តូរទូរស័ព្ទថ្មី</strong> គ្រាន់តែចូលលេខទូរស័ព្ទដដែល
              ទម្រង់វិក្កយបត្រ និងទិន្នន័យទាំងអស់នឹងត្រឡប់មកវិញភ្លាម!
            </div>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[12.5px] leading-relaxed text-amber-950">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>ត្រូវភ្ជាប់ Supabase Key លើ Vercel ជាមុនសិន</span>
            </div>
            <p className="text-[12px]">
              ប្រព័ន្ធ SMS OTP និង Cloud Backup ត្រូវបានបង្កើតកូដរួចរាល់ហើយ! ដើម្បីឲ្យផ្ញើសារ SMS
              ពិតបាន សូមបន្ថែម Environment Variables ២ នេះក្នុង Vercel (ឬ <code>.env.local</code>)៖
            </p>
            <div className="font-sku space-y-1 rounded-xl bg-white p-2.5 text-[11px] text-slate-800 ring-1 ring-amber-200">
              <div>VITE_SUPABASE_URL</div>
              <div>VITE_SUPABASE_PUBLISHABLE_KEY</div>
            </div>
            <p className="text-[11.5px] text-amber-800">
              រួច Run ឯកសារ <code>supabase/schema.sql</code> និងបើក Phone SMS Provider
              (Twilio/PlasGate) ក្នុង Supabase Dashboard (មើលការណែនាំលម្អិតក្នុង{' '}
              <code>SUPABASE_SMS_SETUP.md</code>)។
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-[13.5px] font-bold text-white hover:bg-blue-700"
            >
              បន្តប្រើប្រាស់ Offline សិន
            </button>
          </div>
        ) : step === 'phone' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-slate-700">
                <Phone className="h-3.5 w-3.5 text-blue-600" />
                <span>លេខទូរស័ព្ទម្ចាស់អាជីវកម្ម</span>
              </label>
              <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/15">
                <span className="flex items-center border-r border-slate-200 bg-blue-50 px-3 text-[13.5px] font-bold text-blue-700">
                  +855
                </span>
                <input
                  type="tel"
                  required
                  autoFocus
                  value={rawPhone}
                  onChange={(e) => setRawPhone(e.target.value)}
                  placeholder="012 345 678"
                  className="w-full bg-transparent px-3.5 py-3 text-[15px] font-semibold text-slate-900 placeholder-slate-400 outline-none"
                />
              </div>
              {previewE164 && (
                <p className="mt-1 text-[11px] text-slate-500">
                  ប្រព័ន្ធនឹងផ្ញើសារ SMS ទៅលេខ៖{' '}
                  <strong className="font-sku text-blue-700">{previewE164}</strong>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !rawPhone.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>កំពុងផ្ញើសារ SMS...</span>
                </>
              ) : (
                <>
                  <Phone className="h-4 w-4" />
                  <span>ផ្ញើលេខកូដ SMS (Send OTP)</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12.5px] text-slate-700 ring-1 ring-slate-200">
              បានផ្ញើលេខកូដ SMS ទៅលេខ{' '}
              <strong className="text-blue-700">{formatDisplayPhone(normalizedPhone)}</strong> (
              <span className="font-sku text-[11.5px]">{normalizedPhone}</span>)
              <button
                type="button"
                onClick={() => {
                  setStep('phone')
                  setErrorMsg('')
                }}
                className="ml-2 font-bold text-blue-600 underline"
              >
                ប្តូរលេខ
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-blue-600" />
                <span>បញ្ចូលលេខកូដ ៦ ខ្ទង់ពីសារ SMS</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="● ● ● ● ● ●"
                className="font-sku w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-[22px] font-extrabold tracking-[0.4em] text-blue-700 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length < 4}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-[14.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>កំពុងផ្ទៀងផ្ទាត់ និងស្តារទិន្នន័យ...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>ផ្ទៀងផ្ទាត់ និងចូលគណនី</span>
                </>
              )}
            </button>

            <div className="text-center">
              <button
                type="button"
                disabled={countdown > 0 || loading}
                onClick={() => void handleResendOtp()}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {countdown > 0
                    ? `ផ្ញើសារម្តងទៀតក្នុង ${countdown} វិនាទី`
                    : 'មិនទទួលបានសារ? ផ្ញើលេខកូដម្តងទៀត'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
