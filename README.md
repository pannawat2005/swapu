# SwapU

เว็บแลกเปลี่ยน / เช่า / ขายของสำหรับนักศึกษา

- `swapu-api/` — Backend (Laravel, PHP + MySQL)
- `swapu-web/` — Frontend (React + Vite)

## วิธีเปิดโปรเจกต์ครั้งแรก

ต้องมี: PHP 8.2+ และ MySQL (เช่น XAMPP), Composer, Node.js

### 1. Backend

```bash
cd swapu-api
composer install
cp .env.example .env
php artisan key:generate
```

สร้างฐานข้อมูลชื่อ `laravel` ใน MySQL (phpMyAdmin) แล้วแก้ค่า `DB_*` ใน `.env` ให้ตรงเครื่องตัวเอง จากนั้น:

```bash
php artisan migrate
php artisan db:seed      # ใส่หมวดหมู่สินค้า
php artisan storage:link
php artisan swapu:create-admin admin --password=admin   # บัญชีแอดมินสำหรับทดสอบ (ใช้ได้เฉพาะ local)
php artisan serve        # http://localhost:8000
```

### 2. Frontend

```bash
cd swapu-web
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

## หมายเหตุ

- ไฟล์ `.env` และไฟล์ฐานข้อมูล `.sql` ไม่ถูกอัปขึ้น GitHub (มีรหัสผ่านและข้อมูลผู้ใช้) ต้องขอค่าที่จำเป็นจากเจ้าของโปรเจกต์โดยตรง
- รายละเอียดเพิ่มเติมดูที่ `CLAUDE.md` และ `NEXT_STEPS.md`
