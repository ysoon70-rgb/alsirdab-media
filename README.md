# أداة تسعير المنتجات

نسخة الموقع tas3eer-alpha.vercel.app. كل الحساب والقراءة داخل متصفح المستخدم، بدون سيرفر.

- `index.html` و`app.js`: الواجهة
- `calc.js`: التسعير وحارس الربح
- `engine.js`: قراءة PDF وExcel
- `prep.js` و`ocr.js` و`indic.js`: قراءة الورق المصوّر
- `export.js` و`catalog.js`: ملفات التنزيل

المكتبات (pdf.js وSheetJS وfflate وtesseract.js) تنزل وقت البناء من npm وتنحط في `lib/`.
