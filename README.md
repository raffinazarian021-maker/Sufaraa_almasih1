# مسابقة سفراء المسيح - نسخة Firebase Live

هذه النسخة تعمل على GitHub Pages وتستخدم Firebase Firestore لكي تظهر بيانات المتسابقين مباشرة في لوحة الميسر من أجهزة مختلفة.

## الروابط بعد النشر
- واجهة المتسابقين: `https://USERNAME.github.io/REPO/`
- دخول الميسر: `https://USERNAME.github.io/REPO/login.html`
- لوحة الميسر: `https://USERNAME.github.io/REPO/admin.html`

## كلمة مرور الميسر
`1234`

## مهم جدًا قبل التشغيل
افتح Firebase Console ثم:
1. Build → Firestore Database
2. Create database
3. اختر Start in test mode
4. Enable

بدون تفعيل Firestore لن يتم حفظ النتائج أو ظهورها بين الأجهزة.

## الملفات المهمة
- `firebase-init.js`: إعدادات Firebase
- `index.html` + `script.js`: واجهة المتسابقين
- `login.html` + `auth.js` + `admin.html` + `admin-script.js`: لوحة الميسر
- `data.js`: الأسئلة والمراحل
- `style.css`: التصميم

## ملاحظة أمان
هذه نسخة عملية للمسابقة على GitHub Pages. كلمة مرور الميسر في الواجهة فقط وليست حماية سيرفر حقيقية. بعد انتهاء التجربة يمكن تشديد قواعد Firestore عند الحاجة.
