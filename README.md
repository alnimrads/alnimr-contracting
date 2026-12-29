# موقع ولوحة تحكم شركة النمر البصري للمقاولات والعقار (THE TIGER)

نظام متكامل يعمل بخادم Node.js وقاعدة بيانات SQLite محلية بدون أي حزم خارجية أو خدمات مدفوعة أو مفاتيح API.

## النشر السحابي بضغطة زر

### الخيار 1: Render (مباشر وسريع)
1. افتح رابط النشر التلقائي:
   https://dashboard.render.com/blueprint/new?repo=https://github.com/alnimrads/alnimr-contracting
2. سجّل الدخول بحساب GitHub واضغط **Apply**.
3. بعد اكتمال البناء، افتح رابط موقعك على `/admin` وحدد كلمة سر الإدارة فوراً.

### الخيار 2: Railway (مع قرص تخزين دائم `/data`)
1. أنشئ مشروعاً جديداً في Railway من مستودع `alnimrads/alnimr-contracting`.
2. أضف **Volume** مربوطاً بالمسار `/data` لحفظ قاعدة البيانات والصور المرفوعة بشكل دائم.
3. بعد النشر افتح `/admin` لتحديد كلمة سر الإدارة وإضافة رقم الواتساب والعنوان.

## التشغيل المحلي
```powershell
cd C:\Users\tko\.gemini\antigravity\scratch\alnimr-contracting
node server.js
```
- الموقع العام: `http://localhost:3000`
- لوحة التحكم: `http://localhost:3000/admin`
