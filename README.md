# همراه‌تیم (HamrahTeam) — مدیریت تسک و اشتراک رسانه برای تیم‌های ۴ نفره

یک برنامه وب مدرن (RTL فارسی) برای مدیریت کارهای تیمی و اشتراک‌گذاری هم‌زمان **ویس (پیام صوتی)**، **تصویر** و **متن** بین اعضای یک تیم حداکثر ۴ نفره، ساخته‌شده با React، TypeScript، Tailwind CSS و Firebase (Firestore + Google Auth).

## امکانات کلیدی
- **مدیریت تسک کانبان و لیست**: جابه‌جایی تسک‌ها بین ستون‌های «در صف انجام»، «در حال انجام»، «در حال بررسی» و «انجام‌شده» با درگ‌اندراپ و فیلتر بر اساس عضو تیم یا اولویت.
- **ضبط و پخش ویس مستقیم**: ضبط صدای مستقیم از میکروفون مرورگر، تایمر زنده، و پخش‌کننده با کنترل سرعت (`1x`, `1.5x`, `2x`).
- **اشتراک تصویر و متن**: ارسال تصویر (با انتخاب فایل یا Paste مستقیم از کلیپ‌بورد) و فشرده‌سازی خودکار قبل از ذخیره‌سازی، همراه با پیش‌نمایش تمام‌صفحه.
- **جریان رسانه تیمی**: فضای مجزا برای ارسال پیام‌های صوتی، تصاویر و گزارش‌های سریع تیمی (با قابلیت اتصال به تسک).
- **دعوت امن حداکثر ۴ عضو**: ساخت فضای کاری و تولید کد دعوت ۸ کاراکتری اختصاصی با اعمال محدودیت ۴ نفره در قوانین امنیتی Firestore (`firestore.rules`).

## اجرای محلی (Local Development)

```bash
npm install
npm run dev
```

برنامه روی `http://localhost:3000` اجرا می‌شود.

## انتشار در گیت‌هاب (GitHub)

```bash
git init
git add .
git commit -m "feat: initial 4-person team task and media manager"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

> **نکته امنیتی مهم:** پیش از انتشار عمومی مخزن در گیت‌هاب، فایل `firestore.rules` و دامنه مجاز احراز هویت (Authorized Domains) را در کنسول Firebase بررسی و متناسب با دامنه نهایی خود تنظیم کنید.

## ساخت نسخه نهایی (Production Build)

```bash
npm run lint
npm run build
```

## نصب روی گوشی اندروید (PWA و APK)

این برنامه دارای **PWA (Web App Manifest + Service Worker + آیکون‌های استاندارد)** است. پس از انتشار آنلاین (مثلاً روی Vercel)، لینک را با مرورگر Chrome گوشی باز کرده و گزینه **«نصب اپلیکیشن»** یا **Install app** را بزنید تا به‌صورت برنامه مستقل روی اندروید نصب شود.

در صورت نیاز به فایل `.apk` از طریق Capacitor و Android Studio:

```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "HamrahTeam" "com.team.hamrahteam" --web-dir=dist
npx cap add android
npx cap sync
npx cap open android
```

