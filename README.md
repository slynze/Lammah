# لَمّة — مسابقة العائلة

تطبيق عربي خفيف، بلا مكتبات تشغيل خارجية. يحتاج Node.js 18 أو أحدث.

## تشغيل محلي

1. غيّر كلمة المرور الافتراضية `change-me-now` بتعيين متغير البيئة `ADMIN_PASSWORD`.
2. شغّل `node server.js` من هذا المجلد.
3. افتح `http://localhost:3000`، ثم اختر «للمشرف» وانشر أول سؤال.

على PowerShell:

```powershell
$env:ADMIN_PASSWORD="كلمة-مرور-قوية"
node server.js
```

يحفظ التطبيق بياناته في `data.json` بجوار الخادم؛ احتفظ بنسخة احتياطية منه.

## النشر على Render

1. ارفع هذا المجلد إلى مستودع GitHub خاص بك.
2. في Render اختر **New → Blueprint**، ثم اربط مستودع GitHub الذي يحتوي `render.yaml`.
3. أثناء الإعداد سيطلب Render قيمة `ADMIN_PASSWORD`؛ أدخل كلمة المرور التي اخترتها في خانة السر هناك، ولا تضعها في ملفات GitHub.
4. أنشئ الخدمة. إعداد Blueprint يستخدم خطة Starter وقرصاً دائماً بحجم 1 GB كي تبقى بيانات المسابقة محفوظة بعد إعادة التشغيل.

الخطة Starter والقرص الدائم مدفوعان لدى Render. الخطة المجانية لا تدعم الأقراص الدائمة، وقد تفقد ملف البيانات بعد إعادة تشغيل الخدمة أو إعادة نشرها؛ لذلك لا تناسب حفظ نقاط المسابقة على المدى الطويل.

## النشر على خادم آخر

يمكن نشر المجلد على أي خدمة تدعم Node.js أو Docker. في الخدمة عيّن `ADMIN_PASSWORD`، واجعل مجلد التطبيق أو وحدة تخزين دائمة قابلة للكتابة كي يبقى `data.json` محفوظاً بعد إعادة التشغيل. أمر التشغيل هو `node server.js`، والمنفذ يُقرأ من `PORT`.

لبناء حاوية Docker وتشغيلها:

```sh
docker build -t lamma-family-quiz .
docker run -d --name lamma -p 3000:3000 \
  -e ADMIN_PASSWORD='ضع-كلمة-مرور-قوية' \
  -v lamma-data:/app/data lamma-family-quiz
```

اربط نطاقاً بالخدمة وفعّل HTTPS من إعدادات مزود الاستضافة. يمكن للعائلة فتح الرابط نفسه من الهاتف أو الكمبيوتر؛ تحديثات اللوحة تصل عبر اتصال مباشر.

## النشر مجاناً على Cloudflare

تستخدم نسخة Cloudflare في `cloudflare/worker.js` قاعدة D1، وتُنشئ الجداول تلقائياً. ارفع مجلد `family-quiz` إلى GitHub، ثم:

1. في Cloudflare افتح **Workers & Pages → Create application → Connect to Git**، واختر حساب GitHub ثم مستودع الموقع.
2. في **Root directory** اكتب مسار المجلد الذي يحتوي `wrangler.jsonc`. إذا كان محتوى الموقع في جذر المستودع، اتركه فارغاً؛ وإذا كان داخل `family-quiz` فاكتب `family-quiz`.
3. اترك أمر النشر الافتراضي `npx wrangler deploy`، ثم اختر **Save and Deploy**. ينشر هذا إعداد `wrangler.jsonc` واجهة الموقع ويجهز قاعدة D1.
4. بعد اكتمال النشر، افتح الـ Worker في **Workers & Pages → lamma-family-quiz → Settings → Variables and Secrets**. أضف `ADMIN_PASSWORD` كـ **Secret** واكتب كلمة مرور المشرف.
5. افتح رابط `workers.dev` الذي يظهر في صفحة الـ Worker.

إعداد GitHub والنشر موضّح في [دليل Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)، وإنشاء D1 وربطها في [دليل D1](https://developers.cloudflare.com/d1/get-started/). لا يلزم نسخ إعداد Render أو تشغيل أوامر في جهازك.

## ملاحظات

- اللاعب يرى السؤال والتلميح بعد موعد البدء فقط، ولا ترسل الإجابات المقبولة أو إجابات العائلة إلى واجهة اللاعب.
- توحيد الإجابة يتجاهل التشكيل والهمزات والتاء المربوطة، ويعامل الأرقام العربية والإنجليزية بالتساوي.
- محاولات الإرسال قبل موعد البدء تُرفض وتظهر للمشرف كتنبيه.
- الخط الافتراضي Tajawal من Google Fonts، مع بدائل نظامية عند انقطاع الاتصال. يمكن وضع ملف خط محلي في `public` وتعديل `@font-face` في `public/style.css`.
