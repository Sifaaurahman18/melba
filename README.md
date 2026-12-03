# MELBA Web

Platform pembelajaran berbasis web untuk mencoba MELBA (Mathematical Economics Learning-Based Algorithm): regresi data bisnis dan matematika ekonomi.

## Arsitektur

- `frontend/`: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Papa Parse, serta komponen UI lokal bergaya shadcn/ui.
- `backend/`: FastAPI, Pydantic, Pandas, dan NumPy.
- `vendor/MELBA/`: source repository MELBA v0.2.0 yang dipanggil langsung oleh backend; implementasi upstream tidak dimodifikasi.

Regression Studio melatih dan mengevaluasi `MELBA` pada training/testing split yang reproducible. Fungsi demand, supply, cost, revenue, profit, turunan polinomial, optimasi bounded, dan elastisitas menggunakan public API `melba.economics`. Endpoint equilibrium serta kurva visual adalah adapter aplikasi yang menyajikan kalkulasi fungsi MELBA.

Hasil prediksi merupakan estimasi, bukan jaminan bisnis atau klaim hubungan sebab-akibat. Input kalkulator merupakan asumsi pengguna. Contoh dataset ditandai sebagai data sintetis.

## Prasyarat

- Python 3.10 atau lebih baru.
- Node.js 22.12+ atau 24+ dan npm (versi 22 direkomendasikan; tersedia di `frontend/.nvmrc`).
- Git.

## Menjalankan backend

Dari direktori root:

```bash
python3 -m venv .venv
python -m pip install --upgrade pip
cd backend
../.venv/bin/python -m pip install -r requirements.txt
cd ..
.venv/bin/python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

`backend/requirements.txt` memasang backend dan source lokal `vendor/MELBA`. Dokumentasi interaktif tersedia di [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Menjalankan frontend

Di terminal lain:

```bash
cd frontend
npm install
npm run dev
```

Buka [http://localhost:5173](http://localhost:5173). URL API default adalah `http://127.0.0.1:8000`; untuk mengubahnya, buat `frontend/.env.local`:

```dotenv
VITE_API_URL=http://127.0.0.1:8000
```

## Deployment Vercel + Render

Frontend dan backend harus di-deploy sebagai dua layanan terpisah. Setelah keduanya online, pengunjung tidak perlu menjalankan VS Code atau API di komputernya.

### Backend FastAPI di Render

1. Hubungkan repository MELBA ke Render dan buat Blueprint dari `render.yaml` di root repository.
2. Pada pengaturan environment service `melba-api`, isi `MELBA_CORS_ORIGINS` dengan origin frontend Vercel, misalnya `https://melba-kelompok.vercel.app`. Jangan tambahkan path seperti `/app`; jika ada beberapa domain frontend, pisahkan dengan koma.
3. Deploy dan pastikan health check `https://<domain-api-render>/api/health` menampilkan status `ok`.

Blueprint menjalankan API pada port yang disediakan Render dan memasang library MELBA dari folder `vendor/MELBA`. Layanan backend perlu tetap aktif agar fitur kalkulasi dan analisis dapat dipakai; paket hosting tertentu dapat membuat layanan tidak aktif sementara saat sepi, sehingga permintaan pertama setelah jeda mungkin lebih lambat.

### Frontend React di Vercel

1. Impor repository yang sama ke Vercel dan atur **Root Directory** ke `frontend`.
2. Atur environment variable `VITE_API_URL` ke alamat utama backend Render, misalnya `https://melba-api.onrender.com` (tanpa `/api` di akhir).
3. Deploy atau redeploy frontend setelah variable tersebut diisi.

`frontend/vercel.json` mengarahkan route aplikasi kembali ke `index.html`, sehingga halaman seperti `/app/economics` tetap dapat dibuka langsung. `frontend/.env.example` menunjukkan format URL API yang perlu diisi. Setelah mengubah domain frontend/backend, perbarui `MELBA_CORS_ORIGINS` dan/atau `VITE_API_URL`, lalu deploy ulang layanan terkait.

## Routes

| Route | Fungsi |
| --- | --- |
| `/` | Landing page dan ringkasan platform |
| `/app` | Overview dashboard |
| `/app/regression` | Upload CSV, konfigurasi, training, hold-out evaluation, prediksi |
| `/app/economics` | Kalkulator fungsi ekonomi dan grafik hasil API |
| `/app/formulas` | Materi konsep yang dimuat dari backend |
| `/app/testing` | Demo/custom mode dengan perbandingan hasil aktual dan expected |
| `/app/about` | Informasi proyek dan tautan repository |

## REST API

- `GET /api/health`
- `GET /api/info`
- `GET /api/formulas`
- `POST /api/regression/analyze` (CSV multipart; konfigurasi dan nama kolom sebagai form fields)
- `POST /api/regression/predict`
- `POST /api/economics/demand-supply`
- `POST /api/economics/cost-revenue-profit`
- `POST /api/economics/marginal`
- `POST /api/economics/optimization`
- `POST /api/economics/elasticity`

## Testing

Backend:

```bash
.venv/bin/python -m pytest backend/tests vendor/MELBA/tests
```

Frontend:

```bash
cd frontend
npm test
npm run build
```

Regression model sementara disimpan di memori backend per process. Jika backend restart, latih ulang model sebelum memanggil endpoint prediksinya. CSV dibatasi maksimal 5 MB, 10.000 baris, 30 kolom, dan hanya menerima nilai numerik lengkap untuk kolom terpilih.

## Pengembangan kelompok

Nama anggota kelompok belum diberikan. Komponen identitas kelompok di halaman About sengaja menggunakan placeholder agar dapat diganti saat nama anggota tersedia.
