# X-Hub — Where Student Brands Grow

منصة ويب (Arabic RTL) لبيع براندات الطلبة: منتجات، كورسات، بازارات، اشتراكات أصحاب براند، ولوحة إدمن.

---

## المتطلبات

- **Python** 3.11+
- **Node.js** 20+ (مع npm)
- (اختياري) **Docker** لو هتستخدم PostgreSQL

---

## التشغيل المحلي (للفريق)

### 1) استنساخ المشروع

```bash
git clone https://github.com/YOUR_USERNAME/HUB-X.git
cd HUB-X
```

### 2) Backend (API)

```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\activate

# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env
# على mac/linux: cp .env.example .env

python init_db.py
python seed.py
uvicorn app.main:app --reload --port 8000
```

الـ API يشتغل على: http://127.0.0.1:8000  
التوثيق (تطوير فقط): http://127.0.0.1:8000/docs

### 3) Frontend (واجهة)

افتح ترمينال تاني:

```bash
cd frontend
npm install
npm run dev
```

الواجهة: **http://localhost:5173**

> الـ Vite بيعمل proxy تلقائي لـ `/api` و `/uploads` على البورت 8000 — لازم الـ Backend يكون شغال.

---

## حسابات تجريبية (بعد `seed.py`)

كلمة المرور لكل الحسابات: `password123`

| الدور | البريد |
|------|--------|
| **إدمن** | `admin@students.cu.edu.eg` |
| طالب | `ahmed@students.cu.edu.eg` |
| مستخدم | `sara@student.asu.edu.eg` |
| صاحب براند | `nour@students.cu.edu.eg` |

---

## هيكل المشروع

```
HUB-X/
├── backend/          # FastAPI + SQLAlchemy + SQLite/Postgres
├── frontend/         # React + Vite + TypeScript + Tailwind
├── docker-compose.yml
└── README.md
```

---

## مميزات مهمة للتشغيل

- **الدفع:** تحويل فودافون كاش / InstaPay + رفع سكرين → تأكيد من صاحب البراند → إشعار للمشتري
- **الشحن:** كل براند يحدد لو عنده شحن وسعره من الداشبورد
- **الإدمن:** تفعيل اشتراكات (فري / شهر)، إدارة مستخدمين، أرقام استلام الرسوم
- **الثيم:** Dark / Light
- التسجيل ببريد جامعي `.edu.eg`

---

## PostgreSQL (اختياري)

```bash
docker compose up -d db
```

عدّل في `backend/.env`:

```
DATABASE_URL=postgresql+psycopg2://xhub:xhub_secret@localhost:5432/xhub
```

ثم:

```bash
cd backend
alembic upgrade head
python seed.py
uvicorn app.main:app --reload --port 8000
```

---

## ملاحظات للفريق

1. **مترفعش** ملف `.env` أو `*.db` أو `uploads/` على GitHub (متجاهلة في `.gitignore`).
2. بعد أي سحب تحديثات (`git pull`) لو في جداول جديدة:
   - SQLite: شغّل `python init_db.py` أو أعد الـ seed لو مناسب
   - Postgres: `alembic upgrade head`
3. غيّر `SECRET_KEY` قبل أي نشر حقيقي.

---

## النشر (إنتاج)

1. انسخ `backend/.env.example` → `backend/.env` واملأ قيم قوية.
2. شغّل API + Postgres:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

3. ابنِ الواجهة:

```bash
cd frontend && npm ci && npm run build
```

وارفع `dist/` خلف Nginx مع proxy لـ `/api` و `/uploads`.

---

## الرخصة

مشروع تعليمي / تجاري حسب اتفاق الفريق.
