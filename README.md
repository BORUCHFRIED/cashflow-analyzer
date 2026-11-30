# 📊 מנתח תזרים מזומנים רב-מטבעי

אפליקציית ווב לניהול וניתוח תזרים מזומנים עסקי במטבעות GBP, ILS ו-USD, עם ניתוח AI מבוסס Claude.

---

## ✅ דרישות מקדימות

- **Node.js 18+** — [הורד כאן](https://nodejs.org)
- **מפתח API של Anthropic** — [קבל כאן](https://console.anthropic.com)

---

## 🚀 התקנה והפעלה

### 1. שכפל/פתח את הפרויקט

```bash
cd cashflow-analyzer
```

### 2. התקן תלויות

```bash
npm install
```

### 3. הגדר משתני סביבה

צור קובץ `.env.local` בתיקיית הפרויקט:

```bash
cp .env.local.example .env.local
```

ערוך את הקובץ והכנס את מפתח ה-API שלך:

```
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

### 4. הגדר את מסד הנתונים

```bash
npm run setup
```

פקודה זו:
- יוצרת את מסד הנתונים SQLite (`prisma/dev.db`)
- מכניסה נתוני דוגמה לשלושת החשבונות

### 5. הפעל את האפליקציה

```bash
npm run dev
```

פתח דפדפן בכתובת: **http://localhost:3000**

---

## 📋 פקודות נוספות

| פקודה | תיאור |
|-------|-------|
| `npm run dev` | הפעל בסביבת פיתוח |
| `npm run build` | בנה לפרודקשן |
| `npm run setup` | צור DB וזרע נתוני דוגמה |
| `npm run db:push` | עדכן סכמת DB |
| `npm run db:seed` | זרע נתוני דוגמה מחדש |
| `npm run db:studio` | פתח Prisma Studio לניהול DB |

---

## 🗂️ מבנה הפרויקט

```
cashflow-analyzer/
├── prisma/
│   ├── schema.prisma     # הגדרת מסד הנתונים
│   ├── seed.ts           # נתוני דוגמה
│   └── dev.db            # SQLite (נוצר אוטומטית)
├── src/
│   ├── app/
│   │   ├── api/          # API Routes
│   │   │   ├── accounts/
│   │   │   ├── transactions/
│   │   │   ├── classify/     # סיווג AI
│   │   │   ├── analyze/      # ניתוח AI (streaming)
│   │   │   └── exchange-rates/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/       # קומפוננטות React
│   ├── lib/              # כלי עזר + Prisma
│   └── types/            # TypeScript types
├── .env.local            # משתני סביבה (צור בעצמך)
└── .env.local.example    # דוגמה למשתני סביבה
```

---

## 💡 תכונות עיקריות

### חשבונות מטבע
- **GBP** — חשבון פאונד בריטי
- **ILS** — חשבון שקל ישראלי
- **USD** — חשבון דולר אמריקאי

### ניהול עסקאות
- **העלאת CSV** — העלה קובץ בנק בפורמט: `תאריך, תיאור, סכום`
- **הדבק נתונים** — הדבק ישירות מהבנק
- **עריכה שורה-שורה** — ערוך תאריך, תיאור, סכום וקטגוריה
- **מחיקה** — מחק עסקאות בודדות

### סיווג קטגוריות
11 קטגוריות: שכר ועובדים, שכירות ומשרד, שיווק ופרסום, ספקים וחומרים, תשתיות ותוכנה, הכנסות ממכירות, הכנסות משירותים, הלוואות ומימון, מסים ורגולציה, הוצאות כלליות, אחר.

- **סיווג אוטומטי** — לחץ ✨ לסיווג אוטומטי עם Claude AI

### ניתוח AI (Streaming)
- **ניתוח מלא** — מגמות, תובנות, ביצועים
- **המלצות חיסכון** — הזדמנויות להפחתת עלויות
- **זיהוי סיכונים** — סיכוני נזילות, תלות, אזהרות

### תצוגה מאוחדת
- המרת כל המטבעות ל-ILS עם שערי חליפין ניתנים לעריכה
- גרף השוואה בין מטבעות
- ניתוח AI כולל עם דגש על חשיפת FX

### ייצוא
- **CSV** — ייצא עסקאות לאקסל
- **PDF** — ייצא דוח מלא עם גרפים

---

## 📁 פורמט קובץ CSV

```
01/01/2026,Client payment,8500
05/01/2026,Office rent,-2100
10/01/2026,"Staff salaries, monthly",-6500
```

**פורמטי תאריך נתמכים:**
- `DD/MM/YYYY` (מומלץ)
- `MM/DD/YYYY`
- `YYYY-MM-DD`

**סכומים:**
- חיובי = הכנסה
- שלילי = הוצאה

---

## 🔧 פתרון בעיות

**שגיאה: "Cannot find module @prisma/client"**
```bash
npm run db:push
```

**שגיאה: "ANTHROPIC_API_KEY is not set"**
בדוק שיצרת קובץ `.env.local` עם המפתח הנכון.

**מסד הנתונים ריק**
```bash
npm run db:seed
```

---

## 🛠️ טכנולוגיות

- **Next.js 14** — App Router + API Routes
- **TypeScript** — טיפוסים סטטיים
- **Tailwind CSS** — עיצוב
- **Prisma + SQLite** — מסד נתונים מקומי
- **Anthropic SDK** — Claude AI
- **Recharts** — גרפים
- **jsPDF + html2canvas** — ייצוא PDF


---

## Sources, entities and business profit (added November 2026)

- **Upload** now reads a pasted statement table or a CSV from any bank: it finds the date, description and amount (or in / out) columns by their headers, in English or Hebrew. Choose the **source** (TSB, Mizrahi, Wise, Stripe, Cash ...) when uploading. Lines already stored are skipped, so overlapping statements are safe to upload again.
- Every line has a **Belongs to** tag: Minki's, AMF Estates, Personal or Transfer. Only Minki's lines count in income, expenses and profit.
- **Rules** can set the tag as well as the category, and many rules can be pasted at once (`keyword, category, belongs to`).
- **Applies to month** moves a line into the month it belongs to when it was paid late.
- The **Business Profit** tab shows profit for the month, where the month's cash went by entity and by source, and suggests transfers between your own accounts for you to confirm.

### How the money model works

- **Account** = one per currency (GBP, ILS, USD). **Source** = the real place a line came from. It is a field on each transaction.
- **Entity** (`business`, `amf`, `personal`, `transfer`) says who a line belongs to. Lines that are not `business` are shown separately, never silently dropped.
- **Rules** never overwrite a category that is already set, and never change a line already tagged away from `business`.
- **Transfers** are only suggested. Nothing is changed until you confirm.
- The pure logic lives in `src/lib/importer.ts`, `report.ts`, `transfers.ts` and `rules.ts`, and is checked by `npm run test:logic`.

### Updating an existing installation

The database needs three new columns on transactions and one on rules. They are added with defaults, so existing data is untouched. The build step (`npm run build`) first runs `prisma/add-source-entity-columns.sql`, which only adds the new columns and can run any number of times. It does not use `prisma db push`, because the live database holds tables that are not in this schema and a push would try to drop them.

This repository is public: never commit real payee names, customer names, amounts or statements, including in tests and examples.
