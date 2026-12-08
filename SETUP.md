# คู่มือเปิดโปรเจกต์ SwapU ในเครื่องตัวเอง

คู่มือนี้พาตั้งแต่เครื่องเปล่าจนเปิดเว็บได้ ใช้เวลาประมาณ 20–30 นาที (ส่วนใหญ่คือรอโหลด)

โปรเจกต์มี 2 ส่วน ต้องเปิดพร้อมกันทั้งคู่:

| โฟลเดอร์ | คืออะไร | เปิดแล้วอยู่ที่ |
|---|---|---|
| `swapu-api/` | หลังบ้าน (Laravel / PHP) + ฐานข้อมูล MySQL | http://localhost:8000 |
| `swapu-web/` | หน้าเว็บ (React + Vite) | http://localhost:5173 |

---

## ขั้นที่ 0 — ติดตั้งโปรแกรม (ทำครั้งเดียว)

| โปรแกรม | ใช้ทำอะไร | ดาวน์โหลด |
|---|---|---|
| **XAMPP** (เวอร์ชันที่มี PHP 8.2 ขึ้นไป) | PHP + MySQL | https://www.apachefriends.org |
| **Composer** | ติดตั้งไลบรารี PHP | https://getcomposer.org/download/ |
| **Node.js** (เวอร์ชัน LTS, 20.19 ขึ้นไป) | รันหน้าเว็บ | https://nodejs.org |
| **Git** | ดึงโค้ดจาก GitHub | https://git-scm.com |

> ตอนติดตั้ง Composer มันจะถามหา `php.exe` ให้เลือก `C:\xampp\php\php.exe`

เช็กว่าติดตั้งครบ: เปิด Terminal / PowerShell ใหม่ แล้วพิมพ์ทีละบรรทัด ทุกบรรทัดต้องขึ้นเลขเวอร์ชัน

```bash
php -v        # ต้องเป็น 8.2 ขึ้นไป
composer -V
node -v       # ต้องเป็น v20.19 ขึ้นไป
git --version
```

ถ้า `php -v` บอกว่าไม่รู้จักคำสั่ง ให้เพิ่ม `C:\xampp\php` ลงใน PATH ของ Windows แล้วเปิด Terminal ใหม่

---

## ขั้นที่ 1 — โหลดโค้ด

```bash
git clone https://github.com/pannawat2005/swapu.git
cd swapu
```

---

## ขั้นที่ 2 — เปิด MySQL และสร้างฐานข้อมูล

1. เปิด **XAMPP Control Panel** แล้วกด **Start** ที่ **Apache** และ **MySQL**
2. เข้า http://localhost/phpmyadmin
3. กด **New** (ซ้ายบน) → ช่องชื่อใส่ `laravel` → ช่อง Collation เลือก `utf8mb4_unicode_ci` → กด **Create**

---

## ขั้นที่ 3 — ตั้งค่าหลังบ้าน (`swapu-api`)

```bash
cd swapu-api
composer install
copy .env.example .env          # Mac/Linux ใช้: cp .env.example .env
php artisan key:generate
```

### แก้ไฟล์ `swapu-api/.env` (สำคัญ)

เปิดไฟล์ `.env` ด้วย VS Code หาบรรทัดเรื่องฐานข้อมูล แล้วแก้จาก

```
DB_CONNECTION=sqlite
# DB_HOST=127.0.0.1
# DB_PORT=3306
# DB_DATABASE=laravel
# DB_USERNAME=root
# DB_PASSWORD=
```

เป็น (ลบ `#` ออกด้วย)

```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=laravel
DB_USERNAME=root
DB_PASSWORD=
```

> XAMPP ปกติผู้ใช้ `root` ไม่มีรหัสผ่าน ถ้าตั้งรหัสไว้ให้ใส่ที่ `DB_PASSWORD=`

ถ้าจะลองล็อกอินด้วย Google ให้ใส่ `GOOGLE_CLIENT_ID=` (ขอค่าจากเจ้าของโปรเจกต์ทางแชท) ถ้าไม่ใส่ก็ยังล็อกอินด้วย OTP ได้

### สร้างตารางและข้อมูลเริ่มต้น

```bash
php artisan migrate                 # สร้างตาราง (ถ้าถามว่าจะสร้าง database ไหม ตอบ yes)
php artisan db:seed                 # ใส่หมวดหมู่สินค้า
php artisan storage:link            # ให้รูปที่อัปโหลดแสดงได้
php artisan swapu:create-admin admin --password=admin    # บัญชีแอดมินไว้ทดสอบ
php artisan swapu:demo-products     # (ไม่บังคับ) ใส่สินค้าตัวอย่าง 40 ชิ้น
```

### เปิดหลังบ้าน

```bash
php artisan serve
```

ขึ้น `Server running on [http://127.0.0.1:8000]` = สำเร็จ **ปล่อยหน้าต่างนี้เปิดไว้** ห้ามปิด

---

## ขั้นที่ 4 — ตั้งค่าหน้าเว็บ (`swapu-web`)

**เปิด Terminal หน้าต่างใหม่** (อันเดิมต้องเปิดไว้) แล้วเข้าโฟลเดอร์หน้าเว็บ

```bash
cd swapu/swapu-web
npm install
copy .env.example .env          # Mac/Linux ใช้: cp .env.example .env
npm run dev
```

ขึ้น `Local: http://localhost:5173/` = สำเร็จ เปิดลิงก์นั้นในเบราว์เซอร์ได้เลย 🎉

> ถ้าใส่ `GOOGLE_CLIENT_ID` ฝั่งหลังบ้าน ให้ใส่ค่าเดียวกันที่ `VITE_GOOGLE_CLIENT_ID=` ในไฟล์ `swapu-web/.env` ด้วย

---

## ขั้นที่ 5 — ลองใช้งาน

### ล็อกอินแบบนักศึกษา (OTP)
1. ใส่อีเมลนักศึกษา รูปแบบ `s` + ตัวเลข 13 หลัก + `@kmutnb.ac.th` (เช่น `s6801234567890@kmutnb.ac.th`)
2. ตอนพัฒนา **รหัส OTP ไม่ได้ส่งเข้าอีเมลจริง** ให้เปิดไฟล์ `swapu-api/storage/logs/laravel.log` เลื่อนไปล่างสุดจะเห็นรหัส 6 หลัก

> อยากใช้อีเมลส่วนตัวทดสอบ 2 บัญชี (เช่น หน้าต่างปกติ + incognito): ใส่อีเมลใน `TEST_EMAILS=` ของ `swapu-api/.env` และ `VITE_TEST_EMAILS=` ของ `swapu-web/.env` (คั่นหลายอีเมลด้วย `,`) แล้วเปิดทั้งสองส่วนใหม่

### ล็อกอินแอดมิน
เข้า http://localhost:5173/admin/login → ชื่อผู้ใช้ `admin` รหัส `admin`

---

## ครั้งต่อไปที่จะเปิดโปรเจกต์

ไม่ต้องทำขั้นที่ 0–4 ซ้ำ แค่:

1. XAMPP → Start **MySQL**
2. Terminal ที่ 1: `cd swapu/swapu-api` แล้ว `php artisan serve`
3. Terminal ที่ 2: `cd swapu/swapu-web` แล้ว `npm run dev`
4. เปิด http://localhost:5173

---

## ทำงานร่วมกันผ่าน GitHub

ก่อนเริ่มงานทุกครั้ง ดึงงานล่าสุดก่อน:

```bash
git pull
```

ถ้าดึงแล้วมีของใหม่ อาจต้องรันเพิ่ม:

```bash
cd swapu-api && composer install && php artisan migrate
cd ../swapu-web && npm install
```

ทำเสร็จแล้วส่งงานขึ้น:

```bash
git add -A
git commit -m "อธิบายสั้นๆ ว่าแก้อะไร"
git push
```

> จะ `push` ได้ต้องได้รับเชิญเป็น Collaborator ของ repo ก่อน (ให้เจ้าของเพิ่มที่ Settings → Collaborators)
> ครั้งแรกที่ commit ถ้า Git ถามชื่อ ให้ตั้งด้วย
> `git config --global user.name "ชื่อเรา"` และ `git config --global user.email "อีเมลเรา"`

**ห้าม commit ไฟล์ `.env` หรือไฟล์ `.sql`** (มีรหัสผ่าน/ข้อมูลผู้ใช้) ปกติ `.gitignore` กันไว้แล้ว

---

## เจอปัญหา? ดูตรงนี้

| อาการ | วิธีแก้ |
|---|---|
| `vendor/autoload.php ... No such file` | ยังไม่ได้รัน `composer install` ในโฟลเดอร์ `swapu-api` |
| `SQLSTATE[HY000] [2002]` / ทุกหน้าขึ้น error 500 | MySQL ใน XAMPP ยังไม่ได้ Start หรือ `.env` ยังเป็น `sqlite` (ดูขั้นที่ 3) |
| `Unknown database 'laravel'` | ยังไม่ได้สร้างฐานข้อมูลใน phpMyAdmin (ขั้นที่ 2) |
| `No application encryption key` | รัน `php artisan key:generate` |
| `composer install` ช้ามาก / error เรื่อง zip | เปิด `C:\xampp\php\php.ini` หาบรรทัด `;extension=zip` ลบ `;` ออก แล้วลองใหม่ |
| รูปสินค้าไม่ขึ้น | รัน `php artisan storage:link` และเช็กว่า `APP_URL=http://localhost:8000` (ต้องมี `:8000`) |
| หน้าเว็บขึ้นแต่โหลดข้อมูลไม่ได้ / ล็อกอินไม่ได้ | หลังบ้าน (`php artisan serve`) ไม่ได้เปิดอยู่ |
| `npm run dev` error เรื่องเวอร์ชัน Node | อัปเดต Node.js เป็น LTS ล่าสุด |
| Port 8000 หรือ 5173 ถูกใช้อยู่ | ปิด Terminal เก่าที่ยังรันอยู่ หรือรีสตาร์ตเครื่อง |
| หลัง `git pull` แล้วมี error เรื่องตาราง/คอลัมน์ | รัน `php artisan migrate` |

ข้อมูลเชิงเทคนิคเพิ่มเติม (โครงสร้างโค้ด, API, ข้อควรระวัง) อยู่ใน `CLAUDE.md` และงานที่ยังค้างอยู่ใน `NEXT_STEPS.md`
