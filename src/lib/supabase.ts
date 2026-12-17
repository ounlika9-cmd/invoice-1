import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import type { AppData } from '../types/invoice'
import { normalizeAppData } from '../utils/storage'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  ''

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null

/**
 * Normalizes Cambodian & international phone numbers to E.164 format.
 * Examples:
 *  - "012 345 678" -> "+85512345678"
 *  - "855 96 889 900" -> "+85596889900"
 *  - "+85512345678" -> "+85512345678"
 */
export function normalizeCambodiaPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '')
  if (!cleaned) return ''
  if (cleaned.startsWith('+')) {
    return `+${cleaned.slice(1).replace(/\D/g, '')}`
  }
  const digits = cleaned.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('855')) {
    return `+${digits}`
  }
  if (digits.startsWith('0')) {
    return `+855${digits.slice(1)}`
  }
  return `+855${digits}`
}

export function formatDisplayPhone(e164: string): string {
  if (!e164) return ''
  const clean = e164.trim()
  if (clean.startsWith('+855')) {
    const local = `0${clean.slice(4)}`
    if (local.length === 9) {
      return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
    }
    if (local.length === 10) {
      return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
    }
    return local
  }
  return clean
}

export async function sendPhoneOtp(rawPhone: string): Promise<{ phone: string }> {
  if (!supabase) {
    throw new Error('មិនទាន់បានភ្ជាប់ Supabase នៅលើ Server ទេ (សូមដាក់ VITE_SUPABASE_URL & KEY)')
  }
  const phone = normalizeCambodiaPhone(rawPhone)
  if (phone.length < 10) {
    throw new Error('សូមបញ្ចូលលេខទូរស័ព្ទឲ្យបានត្រឹមត្រូវ (ឧ. 012 345 678)')
  }

  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: {
      shouldCreateUser: true,
    },
  })

  if (error) {
    throw new Error(error.message || 'មិនអាចផ្ញើសារ SMS OTP បានទេ')
  }

  return { phone }
}

export async function verifyPhoneOtp(
  rawPhone: string,
  token: string
): Promise<{ user: User; phone: string }> {
  if (!supabase) {
    throw new Error('មិនទាន់បានភ្ជាប់ Supabase ទេ')
  }
  const phone = normalizeCambodiaPhone(rawPhone)
  const cleanToken = token.replace(/\D/g, '').trim()
  if (cleanToken.length < 4) {
    throw new Error('សូមបញ្ចូលលេខកូដ SMS ៦ ខ្ទង់ឲ្យបានត្រឹមត្រូវ')
  }

  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token: cleanToken,
    type: 'sms',
  })

  if (error || !data.user) {
    throw new Error(error?.message || 'លេខកូដ SMS មិនត្រឹមត្រូវ ឬហួសសុពលភាព')
  }

  return { user: data.user, phone }
}

export async function signOutCloudAccount(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}

export interface CloudWorkspaceRow {
  user_id: string
  phone: string
  business: AppData['business']
  template: AppData['template']
  products: AppData['products']
  customers: AppData['customers']
  documents: AppData['documents']
  updated_at: string
}

export async function fetchCloudWorkspace(
  userId: string
): Promise<{ data: AppData; updatedAt: string } | null> {
  if (!supabase) return null

  const { data, error } = await supabase
    .from('merchant_workspaces')
    .select('user_id, phone, business, template, products, customers, documents, updated_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }
  if (!data) return null

  const row = data as CloudWorkspaceRow
  return {
    data: normalizeAppData({
      business: row.business,
      template: row.template,
      products: row.products,
      customers: row.customers,
      documents: row.documents,
    }),
    updatedAt: row.updated_at,
  }
}

export async function saveCloudWorkspace(
  userId: string,
  phone: string,
  appData: AppData
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase not configured')
  }

  const payload = {
    user_id: userId,
    phone,
    business: appData.business,
    template: appData.template,
    products: appData.products,
    customers: appData.customers,
    documents: appData.documents,
  }

  const { data, error } = await supabase
    .from('merchant_workspaces')
    .upsert(payload, { onConflict: 'user_id' })
    .select('updated_at')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return (data as { updated_at?: string })?.updated_at || new Date().toISOString()
}

export function hasAnyMerchantData(data: AppData): boolean {
  return Boolean(
    data.business.name.trim() ||
      data.business.phone.trim() ||
      data.products.length > 0 ||
      data.customers.length > 0 ||
      data.documents.length > 0
  )
}
