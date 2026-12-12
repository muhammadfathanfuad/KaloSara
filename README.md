<div align="center">

# KaloSara

### Sistem Penerbitan & Verifikasi Sertifikat Digital Anti-Pemalsuan (Ed25519 + 2D-DCT)

![Ed25519](https://img.shields.io/badge/Signature-Ed25519-0D9488?style=flat-square)
![2D-DCT](https://img.shields.io/badge/Watermark-2D--DCT%208x8-0F172A?style=flat-square)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square)
![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-1E293B?style=flat-square)
![Docker](https://img.shields.io/badge/Deploy-Docker%20Compose-2496ED?style=flat-square)

Platform web untuk penerbitan, penandatanganan digital, dan verifikasi keaslian sertifikat maupun piagam berbasis **Tanda Tangan Digital Ed25519** (*Elliptic Curve Digital Signature*) dan **Watermarking Domain Frekuensi 2D-DCT** (*Discrete Cosine Transform* blok 8×8) secara *blind*.

</div>

---

## Filosofi Nama **KaloSara**

Nama **KaloSara** diambil dari tradisi luhur masyarakat suku **Tolaki** di **Sulawesi Tenggara**. Dalam budaya Tolaki, **Kalosara** adalah benda adat sakral berbentuk lingkaran rotan yang dililit dari tiga utas rotan dan diletakkan di atas kain putih serta anyaman bambu.

Secara filosofis, tiga lilitan rotan pada Kalosara melambangkan **persatuan, keadilan, hukum adat, kesucian janji, dan keabsahan otoritas**—menjadi simbol kepercayaan tertinggi dalam setiap musyawarah, perjanjian, maupun pengesahan keputusan adat.

Filosofi tersebut menjadi landasan utama sistem ini:
1. **Tiga Pilar Perlindungan (Tiga Lilitan)**: Menggabungkan **Hash Kriptografis (SHA-256)**, **Tanda Tangan Digital Asimetris (Ed25519)**, dan **Watermarking Domain Frekuensi (2D-DCT)** menjadi satu kesatuan pengamanan dokumen.
2. **Keabsahan & Kepercayaan**: Sebagaimana Kalosara menjadi penanda sahnya suatu kesepakatan di masyarakat Sulawesi Tenggara, setiap sertifikat yang diterbitkan melalui KaloSara memiliki bukti matematis yang tidak dapat dipalsukan (*non-repudiation* dan *tamper-detection*).

---

## Fitur Utama

1. **Penerbitan Sertifikat (`Issuer Studio`)**
   * **Mode Template Geometri Biru-Emas**: Kanvas beresolusi `1200 x 848` piksel dengan isian modular (*Nomor Registrasi*, *Nama Peserta*, *Judul Program/Seminar*, *Nama Penyelenggara*, *Nama Ketua Panitia*, *Tanggal Terbit*, serta *TTD Visual* opsional).
   * **Mode Dokumen Sendiri**: Pengguna dapat mengunggah file sertifikat atau piagam desain sendiri (`PNG` / `JPG`).
   * **Tanda Tangan Visual & Interactive Placer**: Mendukung unggah gambar TTD maupun menggambar langsung di kanvas web, lengkap dengan **Interactive Visual Signature Placer** (klik/geser posisi dan atur ukuran TTD langsung di pratinjau dokumen).
   * **Kunci Ed25519 Fleksibel**: Mendukung penandatanganan menggunakan kunci server, kunci pribadi pengguna sendiri (*Private Key Base64*), atau membuat pasangan kunci (*keypair*) baru langsung melalui web.
2. **Verifikasi Publik (`Blind Extraction & Ed25519 Audit`)**
   * Mengekstrak kembali paket biner watermark dari gambar sertifikat **tanpa memerlukan gambar asli pembanding (*blind watermarking*)**.
   * Mendukung verifikasi dengan *Public Key* server maupun *Public Key* penerbit kustom.
   * Menampilkan status keabsahan (**Valid** / **Ditolak**), metadata hasil dekode, dan waktu audit.
3. **Lab Pengujian & Simulasi Serangan (`Robustness Lab`)**
   * Menguji ketahanan watermark terhadap **7 skenario**: Baseline (*none*), Kompresi JPEG (`90%`, `75%`, `50%`), *Gaussian Noise* ($\sigma = 3.0$), *Resizing* (`75% → 100%`), dan *Pemalsuan Visual* (*tamper_visual*).
   * Menghitung metrik empiris **MSE**, **PSNR (dB)**, **SSIM**, **BER (%)**, dan status verifikasi Ed25519 pasca-serangan.
4. **Proteksi Administrasi & Akses Jarak Jauh**
   * Rotasi kunci server dilindungi sandi (`KEY_ROTATION_PASSWORD`, terverifikasi di backend dengan `hmac.compare_digest` dan popup otorisasi di frontend).
   * Konfigurasi *single-origin proxy* (`/api` melalui Vite) sehingga dapat diakses publik dari luar jaringan lewat **1 port/URL** (misalnya via Cloudflare Tunnel).

---

## Arsitektur & Tech Stack

| Komponen | Teknologi |
| :--- | :--- |
| **Backend API** | Python 3.11, FastAPI, Uvicorn |
| **Kriptografi** | PyNaCl (`Ed25519`), `hashlib` (`SHA-256`), `hmac` |
| **Image Processing & DCT** | OpenCV (`opencv-python-headless`), SciPy (`scipy.fftpack.dct/idct`), NumPy, Pillow |
| **Evaluasi Kualitas** | `scikit-image` (PSNR & SSIM) |
| **Database Log** | SQLite (`certificates.db`) |
| **Frontend UI** | React 18, Vite, Tailwind CSS, Axios, Lucide React |
| **Orkestrasi** | Docker & Docker Compose (`cert-network`) |

---

## Cara Kerja Algoritma Inti

### 1. Kriptografi & Struktur Paket Biner ([`crypto_ed25519.py`](backend/app/core/crypto_ed25519.py))
1. **Kanonisasi & Hashing**: Empat field utama (`cert_id`, `recipient`, `course`, `issued_date`) dinormalisasi (`.strip()`), diserialisasi sebagai JSON deterministik (`sort_keys=True`), lalu di-hash dengan **SHA-256** (32 byte).
2. **Digital Signature**: Digest SHA-256 ditandatangani menggunakan kunci privat **Ed25519**, menghasilkan *signature* sepanjang **64 byte**.
3. **Paket Biner (`binary_packet`)**:
   ```text
   [Magic Header: 2B b"CT"] + [Meta Length: 2B uint16 (>H)] + [Metadata JSON UTF-8] + [Ed25519 Signature: 64B]
   ```
   *(Hash SHA-256 tidak perlu ikut ditanam karena saat verifikasi, backend menghitung ulang SHA-256 dari metadata hasil ekstraksi lalu mencocokkannya dengan signature menggunakan Public Key).*

### 2. Watermarking Domain Frekuensi 2D-DCT ([`dct_watermark.py`](backend/app/core/dct_watermark.py))
1. **Framing & Redundansi**: Di depan `binary_packet` ditambahkan header panjang 2 byte (`>H`), lalu tiap bit diulang sebanyak `DCT_REPETITION` kali (default `3x`) untuk koreksi kesalahan berbasis **Majority Voting**.
2. **Kanal Luminansi (`Y`)**: Citra BGR dikonversi ke ruang warna **YCrCb** (`float64`), dan hanya kanal **Y** yang dimodifikasi agar perubahan tetap *imperceptible*.
3. **Blok $8\times8$ & Urutan Deterministik**: Kanal Y dibagi menjadi blok $8\times8$ dan diacak secara deterministik menggunakan PRNG seed tetap (`DEFAULT_SEED = 20260401`) agar bit tersebar merata dan tidak menumpuk di margin atas dokumen.
4. **Modulasi Diferensial Mid-Frequency**: Pada setiap blok $8\times8$ (digeser `-128.0` lalu ditransformasi dengan 2D-DCT ortonormal), pasangan koefisien frekuensi menengah `POS_1 = (4, 1)` dan `POS_2 = (3, 2)` dimodulasi dengan selisih minimal `DCT_STRENGTH` (default `28.0`), disertai **loop kompensasi *clipping*** (hingga 4 iterasi) agar bit bertahan pada area dokumen berkontras tinggi (teks hitam di atas latar putih).
5. **Blind Extraction**: Saat verifikasi, nilai bit dibaca dari perbandingan `coeff[4,1] >= coeff[3,2]` tanpa membutuhkan citra asli.

---

## Struktur Direktori Proyek

```text
KaloSara/
├── docker-compose.yml                    # Orkestrasi service backend (8000) & frontend (5173)
├── .env.example                          # Template environment variables
├── .gitignore                            # Mengabaikan .env, *.key, storage/, node_modules/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py                       # Entry point FastAPI, CORS, startup init_db()
│       ├── config.py                     # Pydantic BaseSettings & parameter DCT/rotasi
│       ├── database.py                   # SQLite helper (init_db, insert, fetch)
│       ├── assets/
│       │   └── template_geometri.png     # Kanvas polos template geometri biru-emas (1200x848)
│       ├── core/
│       │   ├── crypto_ed25519.py         # Key management, SHA-256 canonical, Ed25519 sign/verify
│       │   ├── dct_watermark.py          # 2D-DCT 8x8 embed & blind extract
│       │   ├── cert_renderer.py          # Render field modular & overlay TTD visual
│       │   └── metrics.py                # MSE, PSNR, SSIM, BER, & simulasi serangan
│       └── api/
│           └── routes.py                 # REST API endpoints (/api/*)
└── frontend/
    ├── Dockerfile
    ├── .dockerignore
    ├── package.json
    ├── vite.config.js                    # Proxy /api -> http://backend:8000 & allowedHosts
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── index.css
        ├── App.jsx                       # Layout utama, topbar responsif, panel Public Key & modal sandi
        ├── services/api.js               # Axios client & base64PngToFile()
        └── pages/
            ├── IssuePage.jsx             # Penerbitan (Template & Dokumen Sendiri + Visual Placer)
            ├── VerifyPage.jsx            # Verifikasi publik blind DCT + Ed25519
            └── BenchmarkPage.jsx         # Simulator 7 skenario serangan & tabel BER
```

---

## Kontrak REST API (`/api`)

| Method & Endpoint | Deskripsi |
| :--- | :--- |
| `GET /api/keys` | Mengambil *Public Key* server (Base64) serta parameter `dct_strength` dan `dct_repetition`. |
| `POST /api/keys/rotate` | Merotasi pasangan kunci Ed25519 server (wajib body JSON `{ "password": "..." }`). |
| `POST /api/keys/generate-user` | Menghasilkan pasangan kunci Ed25519 baru untuk pengguna tanpa mengubah kunci server. |
| `POST /api/issue` | Menerbitkan sertifikat dengan Template Geometri (JSON: `cert_id`, `recipient`, `course`, `issued_date`, `organizer`, `chairman_name`, `signature_base64`). |
| `POST /api/issue-custom` | Menerbitkan sertifikat dari dokumen unggahan sendiri (`multipart/form-data`: `certificate_file`, `signature_file` opsional, `sig_x`, `sig_y`, `sig_width`, `private_key_b64` opsional, serta metadata). |
| `POST /api/verify` | Memverifikasi file sertifikat (`multipart/form-data`: `file`, opsional `public_key_b64`). |
| `POST /api/simulate-attack` | Menjalankan simulasi serangan (`file`, `attack_type`, `param`) dan mengembalikan degradasi visual + BER. |
| `GET /api/history` | Mengambil 20 log penerbitan terakhir dari SQLite. |

---

## Cara Menjalankan

### 1. Persiapan Environment
Salin `.env.example` menjadi `.env` (sesuaikan bila perlu):
```bash
cp .env.example .env
```

Parameter penting di `.env`:
* `DCT_STRENGTH=28.0` — Kekuatan kuantisasi DCT (semakin besar semakin tahan kompresi, PSNR sedikit turun).
* `DCT_REPETITION=3` — Jumlah pengulangan bit untuk *Majority Voting*.
* `KEY_ROTATION_PASSWORD=1sampai4` — Sandi otorisasi untuk tombol **Rotasi** kunci server.
* `ED25519_PRIVATE_KEY_B64=` — Opsional; isi jika ingin memakai kunci tetap saat deployment *stateless*.

### Opsi A: Jalankan dengan Docker Compose (Direkomendasikan)
```bash
docker compose up -d --build
```
* **Frontend**: `http://localhost:5173`
* **Backend Swagger Docs**: `http://localhost:8000/docs`

### Opsi B: Jalankan Manual Tanpa Docker

**Prasyarat:**
* Python **3.11+** (`pip` & `venv`)
* Node.js **20+** & `npm`
* *(Linux)* Paket font DejaVu agar teks sertifikat ter-render rapi (mis. `sudo apt install fonts-dejavu-core` atau `sudo pacman -S ttf-dejavu`)

#### 1. Jalankan Backend (FastAPI)
Masuk ke folder `backend`, buat *virtual environment*, dan pasang dependensi:
```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Buat file `backend/.env` agar path penyimpanan mengarah ke folder lokal (bukan `/app/storage` milik Docker):
```env
KEYS_DIR=./storage/keys
TEMPLATES_DIR=./storage/templates
OUTPUT_DIR=./storage/output
DB_PATH=./storage/db/certificates.db
DCT_STRENGTH=28.0
DCT_REPETITION=3
KEY_ROTATION_PASSWORD=1sampai4
```

Jalankan server backend:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Backend aktif di `http://localhost:8000` (Swagger Docs: `http://localhost:8000/docs`).

#### 2. Jalankan Frontend (React + Vite)
Buka terminal baru, masuk ke folder `frontend`, lalu pasang dependensi dan jalankan Vite dengan `VITE_API_URL` mengarah ke backend lokal:
```bash
cd frontend
npm install
VITE_API_URL=http://localhost:8000/api npm run dev
```
*(Untuk Windows PowerShell: `$env:VITE_API_URL="http://localhost:8000/api"; npm run dev`)*

Frontend aktif di `http://localhost:5173`.

> **Catatan:** Jika Anda ingin memakai proxy `/api` saat mode manual (misalnya untuk di-tunnel lewat 1 port tanpa Docker), ubah `target: 'http://backend:8000'` di `frontend/vite.config.js` menjadi `target: 'http://localhost:8000'`, lalu jalankan `npm run dev` tanpa `VITE_API_URL`.

### 3. Akses Publik dari Luar Jaringan (Opsional)
Karena frontend sudah dikonfigurasi dengan *reverse proxy* `/api` di `vite.config.js`, cukup ekspos port **`5173`** menggunakan **Cloudflare Tunnel**:
```bash
cloudflared tunnel --url http://localhost:5173
```
Bagikan URL `https://*.trycloudflare.com` yang muncul di terminal agar pengguna dari jaringan mana pun dapat mengakses aplikasi secara penuh.
