# របៀបភ្ជាប់ Supabase Phone SMS OTP & Cloud Backup (Invoice KH)

ដើម្បីឲ្យអ្នកប្រើប្រាស់ចូលដោយ **លេខទូរស័ព្ទ + ផ្ញើសារកូដ SMS OTP** និង **រក្សាទុក/ស្តារវិក្កយបត្រ ទម្រង់ ស្តុក និងអតិថិជនលើ Cloud អូតូ** សូមធ្វើតាម ៣ ជំហាននេះ៖

## ជំហានទី ១៖ បង្កើតតារាង Database ក្នុង Supabase
1. ចូលទៅ [Supabase Dashboard](https://supabase.com/dashboard) → បង្កើត Project ថ្មី (ឬជ្រើស Project ដែលមានស្រាប់)។
2. ចូល **SQL Editor** → Copy កូដទាំងអស់ពីឯកសារ `supabase/schema.sql` → ចុច **Run**។

## ជំហានទី ២៖ បើកមុខងារ Phone SMS OTP
1. ក្នុង Supabase Dashboard → ចូល **Authentication** → **Providers** → **Phone** → បើក **Enable Phone provider**។
2. ជ្រើសសេវាផ្ញើ SMS ណាមួយដែលអ្នកប្រើ៖
   - **Twilio / Vonage / MessageBird** (ដាក់ Account SID & Auth Token)
   - **ឬ PlasGate (កម្ពុជា)** តាមរយៈ Supabase **Auth Hooks → Send SMS Hook**
   - *(សម្រាប់សាកល្បងឥតគិតថ្លៃភ្លាមៗ៖ អ្នកអាចដាក់លេខសាកល្បងក្នុង **Test Phone Numbers and OTPs** ឧ. `+85512345678=123456`!)*

## ជំហានទី ៣៖ ដាក់ Environment Variables លើ Vercel (ឬ `.env.local`)
ចូល **Project Settings → API** ក្នុង Supabase រួចយកតម្លៃ ២ នេះទៅដាក់ក្នុង **Vercel → Project Settings → Environment Variables** (ហើយ Redeploy)៖
- `VITE_SUPABASE_URL` = Project URL របស់អ្នក
- `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable Key (ឬ `anon` public key) របស់អ្នក

> **ចំណាំសុវត្ថិភាព៖** ហាមដាក់ `service_role` key ក្នុង Frontend (`VITE_...`) ដាច់ខាត! ប្រើតែ Publishable/Anon key ប៉ុណ្ណោះ ព្រោះតារាងត្រូវបានការពារដោយ Row-Level Security (RLS) រួចជាស្រេច។
