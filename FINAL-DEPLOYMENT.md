# انتشار نهایی Guitar Class Manager

## 1) آماده‌سازی محلی

1. فایل `.env.example` را به `.env` کپی کنید.
2. مقدارهای `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` را در فایل `.env` محلی قرار دهید.
3. در ترمینال پوشه پروژه اجرا کنید:

```bash
npm ci
npm run build
```

خروجی نهایی باید در پوشه `dist` ساخته شود.

**فایل `.env` را هرگز در GitHub قرار ندهید.** کلید Service Role فقط باید در Secrets سمت سرور Supabase باشد و نباید با پیشوند `VITE_` در فرانت‌اند قرار بگیرد.

## 2) بررسی فایل‌های حساس پیش از Git

```bash
git status
git check-ignore -v .env
git ls-files .env
```

اگر دستور آخر `.env` را نمایش داد، یعنی فایل قبلاً track شده است؛ آن را از تاریخچه فعلی Git index خارج کنید:

```bash
git rm --cached .env
```

این دستور فایل محلی `.env` را حذف نمی‌کند؛ فقط آن را از نسخه بعدی Git خارج می‌کند. اگر قبلاً کلید محرمانه‌ای در مخزن عمومی push شده، حذف فایل از commit جدید کافی نیست و باید آن کلید در سرویس مربوطه تعویض شود.

## 3) ارسال به GitHub

در پوشه اصلی پروژه:

```bash
git add -A
git status
git commit -m "Finalize Guitar Class Manager PWA"
git push
```

پس از push، اگر Cloudflare Pages به مخزن و شاخه انتشار متصل باشد، build و deploy به‌صورت خودکار شروع می‌شود.

## 4) تنظیم Cloudflare Pages

در تنظیمات پروژه Pages:

- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: پوشه اصلی پروژه

در بخش Environment variables، این دو متغیر را برای Production و در صورت نیاز Preview تعریف کنید:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

مقدارهای واقعی را فقط در تنظیمات محیطی Cloudflare و فایل محلی `.env` قرار دهید؛ نه در کد، نه در این فایل راهنما و نه در GitHub.

## 5) پایگاه داده Supabase

قبل از اجرای هر SQL، از داده‌های فعلی پشتیبان بگیرید. سپس فایل `supabase/finalize-deployment.sql` را در SQL Editor همان پروژه Supabase اجرا کنید. این migration فقط ستون وضعیت فعال‌بودن کلاس و دسترسی خواندن تراکنش‌های مربوط به خود هنرجو را اضافه می‌کند؛ داده‌های موجود را حذف نمی‌کند.

فایل `supabase/complete-migration.sql` برای نصب اولیه/تکمیلی ساختار پنل است؛ آن را روی دیتابیس زنده بدون بررسی وضعیت migrationها دوباره اجرا نکنید.

Edge Function `manage-student-account` باید در همان پروژه Supabase deploy شده باشد و Secret سمت سرور با نام `SERVICE_ROLE_KEY` تنظیم باشد. این Secret هرگز نباید در `.env` فرانت‌اند قرار بگیرد.

## 6) نصب اپلیکیشن روی گوشی

پس از انتشار روی دامنه HTTPS:

- Android: سایت را با Chrome باز کنید و «نصب برنامه» را از پیشنهاد داخل سایت یا منوی مرورگر انتخاب کنید.
- iPhone: سایت را با Safari باز کنید، Share و سپس Add to Home Screen را انتخاب کنید.

PWA پوسته و فایل‌های ثابت سایت را cache می‌کند؛ ورود، دیتابیس، رسیدها و عملیات پنل همچنان به اینترنت و Supabase نیاز دارند. این برنامه در حالت آفلاین امکان ثبت یا همگام‌سازی داده‌ها را ندارد.

## 7) محدودیت پشتیبان

فایل JSON شامل رکوردهای هنرجو، کلاس، ترم، جلسه، شهریه، درخواست، رسیدهای ارسالی، تراکنش‌ها و تنظیمات پرداخت است. فایل‌های واقعی تصویر/PDF رسیدها در Supabase Storage قرار دارند و داخل JSON کپی نمی‌شوند؛ برای آرشیو کامل رسیدها باید از Storage نیز جداگانه نسخه پشتیبان تهیه شود.
