# MELBA Web

Platform pembelajaran berbasis web untuk mencoba MELBA (Mathematical Economics Learning-Based Algorithm): regresi data bisnis dan matematika ekonomi.

## Arsitektur

- `frontend/`: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React, Papa Parse, serta komponen UI lokal bergaya shadcn/ui.
- `backend/`: FastAPI, Pydantic, Pandas, dan NumPy.
- `vendor/MELBA/`: source repository MELBA v0.3.0 ([NezzyGremory/MELBA](https://github.com/NezzyGremory/MELBA) commit `6e20cf2`, sama dengan rilis PyPI `melba==0.3.0`) yang dipanggil langsung oleh backend; implementasi upstream tidak dimodifikasi.

Regression Studio melatih dan mengevaluasi `MELBA` pada pembagian `melba.model_selection.train_test_split` yang reproducible. Fitur MELBA 0.3.0 yang dipakai:

- Solver `gd` (bawaan, hasil sama dengan 0.2.0), `sgd` (mini-batch + momentum), dan `adam`.
- Early stopping dengan data validasi, kurva loss validasi, dan epoch terbaik.
- Validasi silang 5-fold (`cross_validate`) pada data latih.
- Interpretasi: `feature_importances_` dan `summary()` koefisien suku model.
- Model disimpan dalam format JSON `MELBA.save`/`MELBA.load`, dikirim ke browser, dan dapat diunduh. Endpoint prediksi memuat model dari JSON tersebut, sehingga tidak bergantung pada memori server.
- Data contoh `melba.datasets.load_business_sales()` (1.000 baris sintetis).

 Fungsi demand, supply, cost, revenue, profit, turunan polinomial, optimasi bounded, dan elastisitas menggunakan public API `melba.economics`. Endpoint equilibrium serta kurva visual adalah adapter aplikasi yang menyajikan kalkulasi fungsi MELBA.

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

Buka [http://localhost:5173](http://localhost:5173). Tanpa `VITE_API_URL`, frontend memanggil API di port 8000 pada host yang sama dengan halaman. Contohnya, membuka `http://192.168.1.5:5173` dari HP akan memanggil `http://192.168.1.5:8000`, jadi jalankan backend dengan `--host 0.0.0.0` jika ingin demo dari perangkat lain. Untuk mengubah alamat API, buat `frontend/.env.local`:

```dotenv
VITE_API_URL=http://127.0.0.1:8000
```

## Deployment Vercel + Render

Frontend dan backend harus di-deploy sebagai dua layanan terpisah. Setelah keduanya online, pengunjung tidak perlu menjalankan VS Code atau API di komputernya.

### Backend FastAPI di Render

1. Hubungkan repository MELBA ke Render dan buat Blueprint dari `render.yaml` di root repository.
2. Pada pengaturan environment service `melba-api`, isi `MELBA_CORS_ORIGINS` dengan origin frontend Vercel, misalnya `https://melba-kelompok.vercel.app`. Jangan tambahkan path seperti `/app`; jika ada beberapa domain frontend, pisahkan dengan koma. Untuk mengizinkan URL preview Vercel, isi juga `MELBA_CORS_ORIGIN_REGEX`, misalnya `https://melba-kelompok(-[a-z0-9-]+)?\.vercel\.app`. Alamat `localhost` dan jaringan lokal (`192.168.x.x`, `10.x.x.x`) selalu diizinkan untuk pengembangan.
3. Deploy dan pastikan health check `https://<domain-api-render>/api/health` menampilkan status `ok`.

Blueprint menjalankan API pada port yang disediakan Render dan memasang library MELBA dari folder `vendor/MELBA`. Layanan backend perlu tetap aktif agar fitur kalkulasi dan analisis dapat dipakai; paket hosting tertentu dapat membuat layanan tidak aktif sementara saat sepi, sehingga permintaan pertama setelah jeda mungkin lebih lambat.

Alternatif: backend juga dapat di-deploy ke Vercel sebagai proyek terpisah dengan **Root Directory** di root repository. Vercel memakai `main.py` dan `requirements.txt` di root, yang memasang MELBA dari `vendor/MELBA`. Endpoint regresi tidak menyimpan state, jadi cocok untuk serverless.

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
| `/app/pricing` | Kalkulator HPP, BEP, harga jual, proyeksi laba, dan skenario |
| `/app/formulas` | Materi konsep yang dimuat dari backend |
| `/app/testing` | Demo/custom mode dengan perbandingan hasil aktual dan expected |
| `/app/about` | Informasi proyek dan tautan repository |

## REST API

- `GET /api/health`
- `GET /api/info`
- `GET /api/formulas`
- `GET /api/regression/sample-dataset` (CSV data contoh MELBA)
- `POST /api/regression/analyze` (CSV multipart; konfigurasi dan nama kolom sebagai form fields, termasuk `solver`, `batch_size`, `momentum`, `early_stopping`, `validation_fraction`, `n_iter_no_change`, `shuffle`, dan `cross_validation`; respons memuat `model` dalam format JSON MELBA)
- `POST /api/regression/predict` (`{"model": <JSON model dari analyze>, "rows": [[...]]}`)
- `POST /api/economics/business-pricing`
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

## Data CSV untuk Regression Studio

Halaman Regression Studio menampilkan panduan dan tombol **Unduh template CSV**. Ringkasnya:

- Data historis usaha (penjualan, harga, biaya promosi, biaya operasional, jumlah pelanggan, stok), satu observasi per baris, baris pertama berisi nama kolom unik.
- Satu kolom target dan 1–20 kolom fitur, semuanya angka tanpa simbol (`10000`, bukan `Rp 10.000`). Kolom teks boleh ada di file, tetapi tidak dapat dipilih.
- Pemisah koma, atau titik koma dengan desimal koma (ekspor Excel berbahasa Indonesia).
- Kolom terpilih tidak boleh kosong. Kolom yang tidak dipilih boleh berisi sel kosong.
- Minimal 2 baris data latih dan 2 baris data uji: 6 baris untuk data uji 20%, 5 baris untuk 25%, dan 4 baris untuk 30%. Disarankan 10 baris atau lebih.
- Jangan unggah data pribadi (nama pelanggan, NIK, nomor HP, alamat, email).
- Maksimal 5 MB, 10.000 baris, dan 30 kolom.

Backend tidak menyimpan model. Model terlatih dikembalikan dalam format JSON MELBA dan dikirim ulang saat prediksi, sehingga prediksi tetap berjalan walau backend restart atau dilayani instance lain. Validasi silang membutuhkan minimal 10 baris data latih.

## Pengembangan kelompok

Tim pengembang: Sifa Aurahman (pengembang web), Abdul Muhis (pengembang model), Muhammad Rif'an dan Abdul Muhyi (penyusun laporan). Data tim ditampilkan di landing page dan halaman Tentang MELBA.
