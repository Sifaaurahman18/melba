import { Component, useEffect, useMemo, useRef, useState } from "react";
import type { ErrorInfo, FormEvent, ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Code2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Github,
  Home,
  Info,
  Layers3,
  LoaderCircle,
  Menu,
  Microscope,
  Play,
  ShieldCheck,
  Target,
  TrendingUp,
  Upload,
  X,
  Zap,
  Calculator,
} from "lucide-react";
import Papa from "papaparse";
import melbaLogo from "./assets/melba-logo.png";
import abdulMuhisPhoto from "./assets/abdul-muhis.png";
import abdulMuhyiPhoto from "./assets/abdul-muhyi.jpg";
import muhammadRifanPhoto from "./assets/muhammad-rifan.png";
import sifaAurahmanPhoto from "./assets/sifa-aurahman.png";
import { BlockMath, InlineMath } from "react-katex";
import "katex/dist/katex.min.css";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Button, Card, Metric, Notice, PageTitle } from "./components/ui";
import {
  analyzeCsv,
  ApiError,
  getFormulas,
  getSampleDataset,
  getHealth,
  postEconomics,
  predict,
  type BusinessPricingResult,
  type Formula,
  type MelbaSolver,
  type RegressionResult,
} from "./services/api";

/** MELBA library version this web app is built for (vendor/MELBA). */
const MELBA_VERSION = "0.3.0";

const navItems = [
  { to: "/app", label: "Ringkasan", icon: Home, end: true },
  { to: "/app/regression", label: "Regression Studio", icon: BrainCircuit },
  { to: "/app/economics", label: "Kalkulator Ekonomi", icon: Calculator },
  { to: "/app/pricing", label: "BEP & Harga Jual", icon: BriefcaseBusiness },
  { to: "/app/formulas", label: "Rumus & Pembelajaran", icon: BookOpen },
  { to: "/app/testing", label: "Lab Pengujian", icon: FlaskConical },
  { to: "/app/about", label: "Tentang MELBA", icon: Info },
];

const teamMembers = [
  { name: "Sifa Aurahman", photo: sifaAurahmanPhoto, role: "Pengembang Web (Web Developer)", contribution: "Merancang dan membangun sistem aplikasi berbasis web." },
  { name: "Abdul Muhis", photo: abdulMuhisPhoto, role: "Pengembang Model (ML Engineer)", contribution: "Mengolah data, melatih, dan menguji model machine learning." },
  { name: "Muhammad Rif'an", photo: muhammadRifanPhoto, role: "Arsitek Model (Model Architect)", contribution: "Merancang susunan rumus dan lapisan perhitungan pada model." },
  { name: "Abdul Muhyi", photo: abdulMuhyiPhoto, role: "Penyusun Laporan", contribution: "Menyusun tinjauan pustaka, merapikan tata bahasa, dan finalisasi laporan." },
];

function useBackendStatus() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");
  const [version, setVersion] = useState("");
  useEffect(() => {
    let active = true;
    const check = () => {
      getHealth()
        .then((health) => {
          if (!active) return;
          setStatus("online");
          setVersion(health.melba_version);
        })
        .catch(() => {
          if (active) setStatus("offline");
        });
    };
    check();
    const interval = window.setInterval(check, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);
  return { status, version };
}

type BackendStatus = ReturnType<typeof useBackendStatus>;

class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Halaman MELBA gagal ditampilkan", error, info);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page-stack">
        <Notice tone="error">Terjadi kesalahan saat menampilkan halaman ini. Data yang sudah dihitung tidak hilang dari server; muat ulang halaman untuk mencoba lagi.</Notice>
        <div><Button onClick={() => window.location.reload()}>Muat ulang halaman</Button></div>
      </div>
    );
  }
}

function AppShell() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { status, version } = useBackendStatus();
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link to="/" className="brand brand-sidebar" aria-label="MELBA — beranda">
          <img className="brand-logo" src={melbaLogo} alt="Logo MELBA" />
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Navigasi dashboard">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `side-link ${isActive ? "side-link-active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-engine"><span className="engine-icon"><Zap size={15} /></span><div><b>Mesin MELBA</b><small>Versi {version ?? MELBA_VERSION}{status === "offline" ? " · API mati" : ""}</small></div><i className={`engine-dot engine-${status}`} title={status === "online" ? "API aktif" : status === "offline" ? "API tidak aktif" : "Menghubungkan API"} /></div>
          <a className="sidebar-github" href="https://github.com/NezzyGremory/MELBA" target="_blank" rel="noreferrer"><Github size={15} /> Repositori <ExternalLink size={12} /></a>
        </div>
      </aside>
      {menuOpen && <button className="mobile-backdrop" aria-label="Tutup menu" onClick={() => setMenuOpen(false)} />}
      <div className="app-main">
        <header className="app-topbar">
          <button className="mobile-menu-button" onClick={() => setMenuOpen(true)} aria-label="Buka menu"><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span>/</span><b>{navItems.find((item) => item.to === location.pathname)?.label ?? "Ringkasan"}</b></div>
          <div className="topbar-right"><Link className="topbar-home-link" to="/" aria-label="Kembali ke laman utama"><Home size={15} /><span>Laman utama</span></Link><a className="topbar-docs" href="https://github.com/NezzyGremory/MELBA/tree/main/docs" target="_blank" rel="noreferrer"><BookOpen size={15} /> Dokumentasi</a></div>
        </header>
        <main className="app-content"><PageErrorBoundary key={location.pathname}><Outlet context={{ status, version } satisfies BackendStatus} /></PageErrorBoundary></main>
      </div>
    </div>
  );
}

function Landing() {
  const navigate = useNavigate();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="brand" aria-label="MELBA — beranda"><img className="brand-logo" src={melbaLogo} alt="Logo MELBA" /></Link>
        <nav aria-label="Navigasi informasi MELBA"><a href="#about">Tentang</a><a href="#features">Fitur</a><a href="#documentation">Dokumentasi</a><a href="#contact">Kontak</a></nav>
        <Button onClick={() => navigate("/app")}>Buka Aplikasi <ArrowUpRight size={15} /></Button>
      </header>
      <section className="landing-hero">
        <div className="hero-glow hero-glow-a" /><div className="hero-glow hero-glow-b" />
        <div className="hero-inner">
          <div className="hero-copy">
            <h1>Memahami bisnis<br />melalui <span>matematika.</span></h1>
            <p>Platform pembelajaran interaktif yang menggabungkan analisis regresi dengan perhitungan ekonomi, sehingga data bisnis lebih mudah dianalisis, dipahami, dan dijelaskan.</p>
            <div className="hero-buttons"><a className="hero-button hero-button-primary" href="#features">Jelajahi fitur <ArrowRight size={16} /></a><button className="hero-button hero-button-secondary" onClick={() => navigate("/app")}>Mulai analisis <ArrowUpRight size={16} /></button></div>
            <div className="hero-assurance"><span><ShieldCheck size={14} /> Mesin sumber terbuka</span><span><span className="live-dot" /> MELBA v{MELBA_VERSION}</span></div>
          </div>
          <div className="hero-product" aria-label="Pratinjau aplikasi MELBA">
            <div className="mock-window">
              <div className="mock-header"><div className="mock-brand"><img className="mock-logo" src={melbaLogo} alt="Logo MELBA" /><small>/ workspace</small></div><span className="mock-state"><i /> Demo lokal</span></div>
              <div className="mock-body">
                <aside className="mock-side"><span className="mock-side-active"><Layers3 size={13} /> Ringkasan</span><span><BrainCircuit size={13} /> Regresi</span><span><Calculator size={13} /> Ekonomi</span><span><BookOpen size={13} /> Pembelajaran</span></aside>
                <div className="mock-dashboard">
                  <div className="mock-welcome"><div><small>IKHTISAR WORKSPACE</small><h3>Memahami bisnis melalui matematika.</h3></div><span><Activity size={13} /> Terhubung ke MELBA</span></div>
                  <div className="mock-stat-grid"><div><small>MESIN MODEL</small><b>Regresi</b><span>Huber · L2</span></div><div><small>PERANGKAT EKONOMI</small><b>Library API</b><span>Didukung MELBA</span></div></div>
                  <div className="mock-chart-card"><div className="mock-chart-head"><span>Contoh alur kerja</span><small>PRATINJAU KONSEP</small></div><div className="mock-chart"><div className="mock-y-labels"><span>KELUARAN</span><span>MASUKAN</span></div><svg viewBox="0 0 400 112" preserveAspectRatio="none" role="img" aria-label="Ilustrasi hubungan masukan dan keluaran"><defs><linearGradient id="heroBlue" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3b82f6" stopOpacity=".25" /><stop offset="1" stopColor="#3b82f6" stopOpacity="0" /></linearGradient></defs><path d="M0 94 C45 82 54 88 90 72 S135 81 167 57 S220 70 254 43 S307 49 340 30 S372 39 400 12 V112 H0Z" fill="url(#heroBlue)" /><path d="M0 94 C45 82 54 88 90 72 S135 81 167 57 S220 70 254 43 S307 49 340 30 S372 39 400 12" fill="none" stroke="#55a1ff" strokeWidth="2" /><circle cx="340" cy="30" r="3" fill="#22d3ee" /></svg></div><div className="mock-legend"><span><i className="blue-key" />Eksplorasi data</span><span><i className="cyan-key" />Keluaran mesin</span></div></div>
                  <div className="mock-note"><Info size={13} /> Pratinjau konseptual — hasil nyata dihitung setelah data dianalisis.</div>
                </div>
              </div>
            </div>
            <div className="hero-float float-left"><span className="float-icon"><BrainCircuit size={16} /></span><div><b>Mesin Regresi</b><small>Huber Regression</small></div></div>
            <div className="hero-float float-right"><span className="float-icon float-cyan"><Calculator size={16} /></span><div><b>Matematika Bisnis</b><small>Rumus yang dihitung</small></div></div>
          </div>
        </div>
        <div className="hero-bottom"><span>ALGORITMA BERBASIS PEMBELAJARAN MATEMATIKA BISNIS</span><span>GULIR UNTUK MENJELAJAHI <ArrowDown size={13} /></span></div>
      </section>
      <section className="landing-overview section-wrap" id="about">
        <div className="landing-kicker">01 / TENTANG MELBA</div>
        <div className="overview-grid"><h2>Belajar bisnis<br /><span>dengan dasar hitungan.</span></h2><p>MELBA adalah platform pembelajaran interaktif yang menghubungkan analisis data bisnis dan matematika bisnis. Pengguna dapat mencoba perhitungan, mengubah asumsi, lalu melihat bagaimana hasilnya berubah.</p></div>
        <div className="about-story-grid">
          <article className="about-story-card">
            <span className="about-story-label"><Info size={14} /> LATAR BELAKANG</span>
            <h3>Harga tidak cukup ditentukan dengan menebak.</h3>
            <p>Pelaku usaha kecil sering menentukan harga dengan mengikuti pesaing atau perkiraan. Padahal, bahan baku, biaya produksi, biaya tetap, kapasitas, dan target keuntungan perlu dipertimbangkan bersama. Tanpa perhitungan yang jelas, harga bisa terlalu rendah dan usaha berisiko merugi.</p>
            <p>MELBA dibuat sebagai sarana belajar yang membantu konsep tersebut terasa lebih nyata: masukkan angka, lihat rumusnya, dan pahami dampaknya.</p>
          </article>
          <article className="about-story-card about-story-card-blue">
            <span className="about-story-label"><Target size={14} /> TUJUAN PENGEMBANGAN</span>
            <h3>Membuat matematika bisnis lebih mudah dicoba.</h3>
            <ul>
              <li>Mempraktikkan konsep biaya, HPP, BEP, harga, dan keuntungan.</li>
              <li>Memahami hubungan harga, penjualan, biaya, dan laba.</li>
              <li>Mempelajari regresi dan evaluasi model menggunakan data bisnis.</li>
              <li>Menguji skenario sebagai bahan pertimbangan, bukan kepastian.</li>
            </ul>
          </article>
        </div>
        <div className="engine-grid"><article className="engine-card"><div className="engine-card-icon"><BrainCircuit size={21} /></div><div className="engine-card-no">MESIN 01</div><h3>Mesin Regresi</h3><p>Latih model Huber Regression dengan solver GD, SGD, atau Adam, lalu evaluasi dengan MAE, MSE, RMSE, R², dan validasi silang pada data terpisah.</p><div className="tag-row"><span>Huber loss</span><span>GD · SGD · Adam</span><span>Early stopping</span></div></article><article className="engine-card engine-card-blue"><div className="engine-card-icon"><Calculator size={21} /></div><div className="engine-card-no">MESIN 02</div><h3>Matematika Bisnis</h3><p>Jalankan fungsi linear, turunan polinomial, analisis marginal, elastisitas, dan optimasi profit berbatas melalui library MELBA.</p><div className="tag-row"><span>Permintaan & penawaran</span><span>Profit</span><span>Elastisitas</span></div></article></div>
        <div className="about-audience">
          <div><span className="landing-kicker">UNTUK SIAPA MELBA?</span><h3>Belajar, mengajar, dan mengeksplorasi usaha.</h3></div>
          <div className="audience-tags"><span>Mahasiswa</span><span>Pengajar</span><span>Pelaku UMKM</span><span>Penjual produk</span><span>Pemula analisis data</span></div>
        </div>
      </section>
      <section className="landing-features" id="features"><div className="section-wrap"><div className="landing-kicker">02 / FITUR PLATFORM</div><div className="landing-section-head"><h2>Perangkat untuk mencoba konsep.</h2><p>Setiap kalkulasi dikirim ke backend. Hasilnya mengikuti data yang dimasukkan, bukan angka contoh yang ditampilkan sebagai hasil nyata.</p></div><div className="feature-grid"><Feature icon={<Database />} title="Studio data CSV" text="Unggah dataset, periksa kolom dan nilai kosong, lalu pilih fitur dan target yang akan dianalisis." /><Feature icon={<TrendingUp />} title="Regression Studio" text="Latih model Huber Regression, bandingkan prediksi dengan data uji, lihat fitur paling berpengaruh, dan unduh model sebagai JSON." /><Feature icon={<Calculator />} title="Kalkulator matematika bisnis" text="Eksplorasi permintaan, penawaran, keseimbangan pasar, biaya, pendapatan, profit, dan elastisitas." /><Feature icon={<BriefcaseBusiness />} title="BEP, HPP & harga jual" text="Rinci biaya tetap dan biaya per unit untuk menghitung titik impas, harga target, proyeksi, dan skenario." /><Feature icon={<Microscope />} title="Analisis marginal & optimasi" text="Pelajari turunan fungsi dan bandingkan kandidat keuntungan pada rentang produksi yang dipilih." /><Feature icon={<BookOpen />} title="Rumus dan pembelajaran" text="Baca definisi, simbol, contoh substitusi, dan penerapan rumus pada konteks bisnis." /><Feature icon={<FlaskConical />} title="Lab pengujian" text="Jalankan contoh uji untuk membandingkan hasil API dengan nilai harapan yang dihitung terpisah." /></div>
        <div className="feature-note"><ShieldCheck size={17} /><p><b>Alat bantu belajar, bukan jaminan usaha.</b> Proyeksi dan simulasi bergantung pada data serta asumsi. Harga pasar tidak dicari atau dipastikan otomatis; gunakan informasi yang Anda ketahui.</p></div>
      </div></section>
      <section className="landing-how section-wrap" id="documentation">
        <div className="landing-kicker">03 / DOKUMENTASI & PANDUAN</div>
        <div className="landing-section-head"><h2>Mulai menggunakan MELBA.</h2><p>Pilih alur sesuai kebutuhan. Anda dapat membaca penjelasan ini saat presentasi, lalu membuka Workspace untuk mencoba langsung.</p></div>
        <div className="how-steps">{[{n:"01",title:"Pilih tujuan",copy:"Tentukan apakah ingin belajar regresi, rumus, atau menghitung usaha."},{n:"02",title:"Masukkan data",copy:"Unggah CSV untuk regresi atau masukkan biaya dan asumsi usaha."},{n:"03",title:"Periksa hasil",copy:"Baca angka, rumus, grafik, dan parameter yang digunakan."},{n:"04",title:"Uji skenario",copy:"Ubah input untuk memahami bagaimana hasil ikut berubah."},{n:"05",title:"Tafsirkan batasan",copy:"Gunakan hasil sebagai bahan belajar dan pertimbangan."}].map((step) => <div className="how-step" key={step.n}><span>{step.n}</span><b>{step.title}</b><small>{step.copy}</small></div>)}</div>
        <div className="guide-grid">
          <article className="guide-card"><span className="guide-icon"><BriefcaseBusiness size={18} /></span><div><h3>Panduan BEP dan harga jual</h3><p>Isi nama produk, target pasar, biaya tetap per periode, biaya variabel per unit, serta rencana produksi. Kolom biaya yang tidak berlaku boleh dibiarkan kosong atau diisi nol.</p><ol><li>Masukkan harga jual saat ini jika sudah ada.</li><li>Pilih markup, margin, laba per unit, atau target laba total.</li><li>Tambahkan kisaran harga yang Anda ketahui bila ingin membandingkan skenario.</li><li>Tekan Hitung untuk melihat HPP, BEP, proyeksi laba, dan perubahan asumsi.</li></ol><Link to="/app/pricing" className="guide-link">Buka kalkulator BEP <ArrowRight size={14} /></Link></div></article>
          <article className="guide-card"><span className="guide-icon guide-icon-cyan"><BrainCircuit size={18} /></span><div><h3>Panduan analisis regresi</h3><p>Siapkan file CSV dengan kolom numerik dan baris data yang cukup. Pilih fitur masukan dan kolom target; aplikasi membagi data latih dan data uji untuk evaluasi.</p><ol><li>Unggah file dan periksa pratinjau serta nilai kosong.</li><li>Pilih fitur, target, dan pengaturan pelatihan.</li><li>Latih model, lalu telaah metrik dan plot residu.</li><li>Coba prediksi baru dengan model yang aktif pada sesi tersebut.</li></ol><Link to="/app/regression" className="guide-link">Buka Regression Studio <ArrowRight size={14} /></Link></div></article>
        </div>
        <div className="docs-links"><span>Rujukan proyek</span><a href="https://github.com/NezzyGremory/MELBA/tree/main/docs" target="_blank" rel="noreferrer"><BookOpen size={15} /> Dokumentasi library MELBA <ExternalLink size={13} /></a><a href="https://colab.research.google.com/github/NezzyGremory/MELBA/blob/main/notebooks/MELBA_demo.ipynb" target="_blank" rel="noreferrer"><Boxes size={15} /> Notebook demo <ExternalLink size={13} /></a></div>
      </section>
      <section className="landing-contact" id="contact"><div className="section-wrap contact-wrap"><div><div className="landing-kicker">04 / KONTAK & SUMBER</div><h2>Lanjutkan diskusi melalui kanal proyek.</h2><p>Website ini merupakan proyek pembelajaran kelompok. Untuk meninjau kode, dokumentasi teknis, atau demo library, gunakan kanal resmi proyek yang tersedia di bawah ini.</p></div><div className="contact-links"><a href="https://github.com/NezzyGremory/MELBA" target="_blank" rel="noreferrer"><Github size={18} /><span><b>Repositori MELBA</b><small>Kode sumber dan ruang diskusi proyek</small></span><ExternalLink size={14} /></a><a href="https://github.com/NezzyGremory/MELBA/tree/main/docs" target="_blank" rel="noreferrer"><BookOpen size={18} /><span><b>Dokumentasi</b><small>Penjelasan teknis library</small></span><ExternalLink size={14} /></a></div></div><div className="landing-team section-wrap"><div className="landing-team-heading"><span className="landing-kicker">KELOMPOK PENGEMBANG</span><h3>Tim di balik MELBA</h3></div><div className="landing-team-grid">{teamMembers.map((member) => <article className="landing-team-card" key={member.name}><img className="landing-team-photo" src={member.photo} alt={`Foto ${member.name}`} /><div><b>{member.name}</b><strong>{member.role}</strong><p>{member.contribution}</p></div></article>)}</div></div></section>
      <section className="landing-cta" id="workspace"><div><div className="landing-kicker">05 / COBA LANGSUNG</div><h2>Pelajari konsepnya.<br />Lalu eksplorasi datanya.</h2><p>Mulai dari contoh simulasi, atau gunakan dataset dan asumsi milik Anda sendiri.</p></div><Button onClick={() => navigate("/app")}>Buka Aplikasi MELBA <ArrowUpRight size={16} /></Button></section>
      <footer className="landing-footer"><Link to="/" className="brand" aria-label="MELBA — beranda"><img className="brand-logo" src={melbaLogo} alt="Logo MELBA" /></Link><span>Algoritma Berbasis Pembelajaran Matematika Bisnis</span><a href="https://github.com/NezzyGremory/MELBA" target="_blank" rel="noreferrer"><Github size={15} /> Repositori sumber <ExternalLink size={13} /></a></footer>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <article className="feature-card"><span>{icon}</span><h3>{title}</h3><p>{text}</p></article>;
}

function Overview() {
  const quick = navItems.slice(1);
  const quickDescriptions: Record<string, string> = {
    "/app/pricing": "Hitung modal per produk, target jual agar tidak rugi, dan harga jual.",
    "/app/formulas": "Penjelasan rumus yang dipakai di kalkulator, lengkap dengan contoh.",
    "/app/testing": "Cek apakah hasil hitungan aplikasi sudah benar.",
    "/app/about": "Tujuan aplikasi, batasan, dan tim pengembang.",
  };
  return (
    <div className="page-stack">
      <PageTitle eyebrow="MELBA WORKSPACE" title="Memahami bisnis melalui matematika." description="Ruang belajar dan eksperimen untuk Machine Learning dan matematika bisnis." />
      <div className="welcome-panel"><div className="welcome-copy"><h2>Dari pola data<br />ke pemahaman bisnis.</h2><p>Mulai dengan data historis atau coba fungsi ekonomi secara terpisah. Hasil dihitung oleh backend menggunakan library MELBA.</p><Link className="welcome-action" to="/app/regression">Buka Regression Studio <ArrowRight size={15} /></Link></div><div className="welcome-art" aria-hidden="true"><div className="welcome-orbit orbit-a" /><div className="welcome-orbit orbit-b" /><div className="welcome-core"><img className="welcome-logo" src={melbaLogo} alt="" /></div><div className="art-node node-top"><BrainCircuit size={18} /></div><div className="art-node node-bottom"><Calculator size={18} /></div></div></div>
      <div className="section-title-row"><div><h2>Alat analisis utama</h2><p>Pakai Regression Studio jika punya data penjualan atau data historis lain. Pakai Kalkulator Ekonomi jika ingin menghitung langsung dengan rumus bisnis.</p></div></div>
      <div className="overview-engines"><Link to="/app/regression" className="overview-engine"><span className="overview-engine-icon"><BrainCircuit /></span><div><small>MESIN REGRESI</small><h3>Regression Studio</h3><p>Unggah CSV, tentukan fitur, latih model, dan lihat metrik dari data pengujian.</p><span className="engine-link">Buka studio <ArrowRight size={14} /></span></div><ArrowUpRight className="engine-corner" size={18} /></Link><Link to="/app/economics" className="overview-engine"><span className="overview-engine-icon icon-electric"><Calculator /></span><div><small>MATEMATIKA BISNIS</small><h3>Kalkulator Ekonomi</h3><p>Hitung fungsi pasar, biaya, pendapatan, turunan, profit, dan elastisitas.</p><span className="engine-link">Buka kalkulator <ArrowRight size={14} /></span></div><ArrowUpRight className="engine-corner" size={18} /></Link></div>
      <div className="section-title-row"><div><h2>Fitur lainnya</h2><p>Pintasan ke halaman lain di aplikasi ini.</p></div></div>
      <div className="quick-grid">{quick.slice(2).map((item) => <Link to={item.to} className="quick-link" key={item.to}><span><item.icon size={17} /></span><div><b>{item.label}</b><small>{quickDescriptions[item.to]}</small></div><ArrowUpRight size={14} /></Link>)}</div>
      <Card className="empty-activity"><span className="activity-empty-icon"><Activity size={18} /></span><div><b>Belum ada aktivitas tersimpan</b><p>Analisis yang kamu jalankan tidak disimpan sebagai riwayat. Hasil tetap terlihat selama sesi halaman.</p></div></Card>
    </div>
  );
}

type PreviewDataset = {
  headers: string[];
  rows: string[][];
  rowCount: number;
  delimiter: string;
  numericColumns: string[];
  missingColumns: string[];
};

type TrainingConfig = {
  learning_rate: number; epochs: number; random_state: number; quadratic_terms: boolean; l2_penalty: number; huber_delta: number; tolerance: number; train_ratio: number;
  solver: MelbaSolver; batch_size: number; momentum: number; early_stopping: boolean; validation_fraction: number; n_iter_no_change: number; shuffle: boolean; cross_validation: boolean;
};

const defaultTrainingConfig: TrainingConfig = { learning_rate: 0.5, epochs: 1000, random_state: 42, quadratic_terms: true, l2_penalty: 0.01, huber_delta: 1.345, tolerance: 1e-8, train_ratio: 0.8, solver: "gd", batch_size: 32, momentum: 0.9, early_stopping: false, validation_fraction: 0.1, n_iter_no_change: 10, shuffle: true, cross_validation: false };

const solverOptions: { value: MelbaSolver; label: string; short: string; help: string }[] = [
  { value: "gd", label: "Gradient descent penuh (GD) · bawaan", short: "GD", help: "GD memakai seluruh data latih di setiap langkah: stabil dan hasilnya sama persis dengan MELBA 0.2.0." },
  { value: "sgd", label: "Mini-batch SGD + momentum", short: "SGD", help: "SGD memperbarui bobot per mini-batch dengan momentum. Cocok untuk data besar; hasil sedikit bervariasi sesuai urutan batch." },
  { value: "adam", label: "Adam (mini-batch adaptif)", short: "Adam", help: "Adam menyesuaikan langkah tiap bobot secara otomatis. Sering konvergen cepat; kombinasikan dengan early stopping." },
];

const demoCsv = "promotion_budget,price,operating_cost,sales\n0,48,700,45\n10,45,710,62\n20,43,680,80\n30,40,720,94\n40,38,690,112\n50,35,730,128\n60,33,710,149\n70,31,750,162\n80,29,730,185\n90,27,780,198\n100,25,760,218\n110,23,800,235";

const csvTemplate = "bulan,biaya_promosi,harga_jual,jumlah_pelanggan,penjualan\n2025-01,500000,25000,120,310\n2025-02,750000,25000,135,352\n2025-03,600000,24000,128,341\n2025-04,900000,24000,150,398\n2025-05,1000000,23500,162,431\n2025-06,850000,23500,149,402\n2025-07,1200000,23000,175,467\n2025-08,1100000,23000,170,455\n2025-09,1300000,22500,188,498\n2025-10,1250000,22500,181,486\n2025-11,1500000,22000,203,541\n2025-12,1700000,22000,221,590\n";

/** Smallest row count giving at least 2 training and 2 testing rows (mirrors the backend). */
function minimumRowsForSplit(trainRatio: number) {
  for (let rows = 4; ; rows += 1) {
    const testing = Math.ceil((1 - trainRatio) * rows); // same rule as melba.model_selection.train_test_split
    if (rows - testing >= 2 && testing >= 2) return rows;
  }
}

function isNumericCell(raw: string | undefined, delimiter: string) {
  const value = raw?.trim() ?? "";
  if (!value) return false;
  return Number.isFinite(Number(delimiter === ";" ? value.replace(",", ".") : value));
}

function downloadCsvTemplate() {
  const url = URL.createObjectURL(new Blob([csvTemplate], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "template-data-melba.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function CsvGuide() {
  return (
    <Card className="csv-guide">
      <div className="card-heading"><div><span className="card-step">PANDUAN DATA</span><h2>Data apa yang bisa diunggah?</h2></div></div>
      <p className="csv-guide-intro">Regression Studio mempelajari hubungan angka-angka dalam <b>data historis usaha</b>, lalu memperkirakan satu nilai target. Pastikan data selaras dengan tujuan tersebut.</p>
      <div className="csv-guide-block csv-guide-ok">
        <b><Check size={14} /> Yang cocok</b>
        <ul>
          <li>Data usaha per periode atau transaksi: penjualan, harga jual, biaya promosi, biaya operasional, jumlah pelanggan, stok.</li>
          <li>Satu kolom <b>target</b> (angka yang ingin diprediksi, mis. penjualan) dan 1–20 kolom <b>fitur</b> numerik.</li>
          <li>Baris pertama berisi nama kolom; tiap baris berikutnya satu observasi.</li>
          <li>Disarankan 10 baris atau lebih agar hasil evaluasi lebih bermakna.</li>
        </ul>
      </div>
      <div className="csv-guide-block csv-guide-no">
        <b><X size={14} /> Hindari</b>
        <ul>
          <li>Angka dengan simbol atau satuan, mis. <code>Rp 10.000</code>, <code>15%</code>, <code>2 pcs</code> — tulis <code>10000</code>, <code>15</code>, <code>2</code>.</li>
          <li>Sel kosong pada kolom yang dipilih.</li>
          <li>Data pribadi: nama pelanggan, NIK, nomor HP, alamat, atau email.</li>
          <li>Data non-usaha atau acak yang tidak punya hubungan logis dengan target.</li>
        </ul>
      </div>
      <p className="csv-guide-note">Kolom teks seperti nama produk atau bulan boleh tetap ada di file; kolom tersebut otomatis tidak dapat dipilih sebagai fitur atau target. Format .csv (pemisah koma atau titik koma dari Excel), maksimal 5 MB, 10.000 baris, dan 30 kolom.</p>
      <Button variant="outline" className="wide-button" onClick={downloadCsvTemplate}><FileSpreadsheet size={14} /> Unduh template CSV</Button>
    </Card>
  );
}

function RegressionStudio() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewDataset | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [config, setConfig] = useState<TrainingConfig>(defaultTrainingConfig);
  const [result, setResult] = useState<RegressionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [error, setError] = useState("");
  const [predictionValues, setPredictionValues] = useState<number[]>([]);
  const [newPrediction, setNewPrediction] = useState<number[] | null>(null);
  const [predictBusy, setPredictBusy] = useState(false);

  const minimumRows = minimumRowsForSplit(config.train_ratio);
  const tooFewRows = preview !== null && preview.rowCount < minimumRows;
  const trainingRows = preview ? preview.rowCount - Math.ceil((1 - config.train_ratio) * preview.rowCount) : 0;
  const crossValidationTooSmall = config.cross_validation && preview !== null && trainingRows < 10;
  const selectedMissing = preview ? preview.missingColumns.filter((column) => column === target || features.includes(column)) : [];
  const ignoredMissing = preview ? preview.missingColumns.filter((column) => !selectedMissing.includes(column)) : [];
  const textColumns = preview ? preview.headers.filter((column) => !preview.numericColumns.includes(column) && !preview.missingColumns.includes(column)) : [];
  const update = <K extends keyof TrainingConfig>(key: K, value: TrainingConfig[K]) => setConfig((current) => ({ ...current, [key]: value }));

  function loadCsv(selected: File | null) {
    setError("");
    setResult(null);
    setNewPrediction(null);
    setFile(selected);
    setPreview(null);
    setFeatures([]);
    setTarget("");
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setError("Gunakan file dengan format .csv. Dari Excel: File › Save As › CSV.");
      setFile(null);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("Ukuran file maksimal 5 MB.");
      setFile(null);
      return;
    }
    Papa.parse<string[]>(selected, {
      skipEmptyLines: "greedy",
      complete: (parsed) => {
        const [rawHeaders = [], ...rows] = parsed.data;
        const headers = rawHeaders.map((header) => header.replace(/^﻿/, "").trim());
        const nonEmptyRows = rows.filter((row) => row.some((value) => value.trim() !== ""));
        const delimiter = parsed.meta.delimiter;
        if (parsed.errors.length || headers.length < 2 || !nonEmptyRows.length) {
          setError("CSV tidak dapat dibaca. Pastikan baris pertama berisi nama kolom, ada minimal 2 kolom, dan ada baris data di bawahnya.");
          setFile(null);
          return;
        }
        if (new Set(headers).size !== headers.length) {
          setError("Nama kolom CSV harus unik. Ganti nama kolom yang sama, lalu unggah ulang.");
          setFile(null);
          return;
        }
        const missingColumns = headers.filter((_, column) => nonEmptyRows.some((row) => !row[column]?.trim()));
        const numericColumns = headers.filter((_, column) => nonEmptyRows.every((row) => !row[column]?.trim() || isNumericCell(row[column], delimiter)) && nonEmptyRows.some((row) => isNumericCell(row[column], delimiter)));
        setPreview({ headers, rows: nonEmptyRows.slice(0, 6), rowCount: nonEmptyRows.length, delimiter, numericColumns, missingColumns });
        if (numericColumns.length < 2) {
          setError("CSV perlu minimal 2 kolom berisi angka: satu sebagai target dan minimal satu sebagai fitur. Periksa simbol seperti \"Rp\" atau \"%\" di dalam sel.");
          return;
        }
        const defaultTarget = numericColumns[numericColumns.length - 1];
        setTarget(defaultTarget);
        setFeatures(numericColumns.filter((column) => column !== defaultTarget && !missingColumns.includes(column)).slice(0, 20));
      },
      error: () => setError("CSV gagal dibaca."),
    });
  }

  async function selectSample() {
    setSampleBusy(true);
    try {
      const csv = await getSampleDataset();
      loadCsv(new File([csv], "melba-business-sales.csv", { type: "text/csv" }));
    } catch {
      // Backend unreachable: fall back to the small embedded demo so the page stays usable.
      loadCsv(new File([demoCsv], "melba-demo-simulasi.csv", { type: "text/csv" }));
    } finally {
      setSampleBusy(false);
    }
  }

  async function train() {
    if (!file || !features.length || !target) {
      setError("Unggah CSV, pilih setidaknya satu fitur, dan tentukan target terlebih dahulu.");
      return;
    }
    if (tooFewRows) {
      setError(`Dataset hanya ${preview?.rowCount} baris; diperlukan minimal ${minimumRows} baris untuk proporsi data uji ini.`);
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    setNewPrediction(null);
    try {
      const trained = await analyzeCsv(file, {
        x_columns: JSON.stringify(features),
        y_column: target,
        ...Object.fromEntries(Object.entries(config).map(([key, value]) => [key, String(value)])),
      });
      setResult(trained);
      setPredictionValues(trained.dataset.feature_columns.map(() => 0));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Analisis gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  async function runPrediction() {
    if (!result) return;
    setPredictBusy(true);
    setError("");
    try {
      // Stateless: the fitted model travels as MELBA's JSON format, so prediction
      // works even after the server restarts or on another serverless instance.
      const response = await predict(result.model, [predictionValues]);
      setNewPrediction(response.predictions);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Prediksi gagal diproses.");
    } finally {
      setPredictBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageTitle eyebrow="MESIN REGRESI" title="Regression Studio" description="Unggah data historis, pilih fitur dan target, lalu evaluasi model MELBA pada data pengujian yang dipisahkan." action={<span className="version-chip"><BrainCircuit size={14} /> MELBA · {MELBA_VERSION}</span>} />
      <div className="studio-grid">
        <div className="studio-left">
          <Card className="upload-card">
            <div className="card-heading"><div><span className="card-step">01 / DATASET</span><h2>Unggah dataset</h2></div><button className="text-button" onClick={selectSample} disabled={sampleBusy}>{sampleBusy ? <LoaderCircle className="spin" size={14} /> : <FileSpreadsheet size={14} />} Gunakan data contoh MELBA</button></div>
            <label className="upload-zone">
              <input type="file" accept=".csv,text/csv" onChange={(event) => { loadCsv(event.target.files?.[0] ?? null); event.target.value = ""; }} />
              <span className="upload-symbol"><Upload size={19} /></span>
              <b>{file?.name ?? "Letakkan file CSV di sini, atau telusuri"}</b>
              <small>{file ? `${preview?.rowCount ?? 0} baris · file CSV · ${(file.size / 1024).toFixed(1)} KB` : "Data usaha numerik · Format CSV · Maksimal 5 MB · 10.000 baris"}</small>
            </label>
            {file?.name === "melba-business-sales.csv" && <Notice tone="info">Data contoh bawaan MELBA {MELBA_VERSION}: 1.000 minggu-toko sintetis (harga, harga pesaing, promosi, ukuran toko, rating, musim liburan) dengan target <b>units_sold</b>. Bukan data perusahaan nyata.</Notice>}
            {preview && <div className="dataset-summary"><span><FileSpreadsheet size={14} /> {preview.rowCount} baris terdeteksi</span><span>{preview.headers.length} kolom · {preview.numericColumns.length} numerik</span><span className={selectedMissing.length ? "summary-warn" : "summary-ok"}>{selectedMissing.length ? "Ada sel kosong di kolom terpilih" : "Kolom terpilih lengkap"}</span></div>}
            {preview && <div className="table-scroll"><table className="data-table"><thead><tr>{preview.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{preview.rows.map((row, index) => <tr key={index}>{preview.headers.map((header, column) => <td key={header}>{row[column] || <span className="missing-cell">kosong</span>}</td>)}</tr>)}</tbody></table></div>}
          </Card>
          {preview && <Card>
            <div className="card-heading"><div><span className="card-step">02 / VARIABEL</span><h2>Pemilihan fitur</h2></div></div>
            <label className="field-label">Variabel independen (X)<small>Pilih satu atau beberapa fitur numerik yang diduga memengaruhi target.</small></label>
            <div className="checkbox-grid">{preview.headers.filter((column) => column !== target).map((column) => {
              const numeric = preview.numericColumns.includes(column);
              return <label className={`checkbox-option ${numeric ? "" : "checkbox-disabled"}`} key={column} title={numeric ? undefined : "Kolom ini berisi teks, jadi tidak dapat dipakai sebagai fitur."}><input type="checkbox" disabled={!numeric} checked={features.includes(column)} onChange={(event) => setFeatures((current) => event.target.checked ? [...current, column] : current.filter((value) => value !== column))} /><span>{column}</span>{!numeric && <small className="column-tag">teks</small>}</label>;
            })}</div>
            <label className="field-label" htmlFor="target-select">Variabel dependen (Y)<small>Angka yang ingin diprediksi, misalnya penjualan.</small></label>
            <div className="select-wrap"><select id="target-select" value={target} onChange={(event) => { setTarget(event.target.value); setFeatures((current) => current.filter((feature) => feature !== event.target.value)); }}><option value="">Pilih target</option>{preview.numericColumns.filter((column) => !features.includes(column)).map((column) => <option value={column} key={column}>{column}</option>)}</select><ChevronDown size={15} /></div>
            {features.length > 20 && <Notice tone="error">Maksimal 20 fitur. Kurangi pilihan fitur.</Notice>}
            {textColumns.length > 0 && <Notice tone="info">Kolom teks ({textColumns.join(", ")}) tidak dipakai dalam pelatihan. Jika kolom tersebut seharusnya angka, hapus simbol seperti "Rp", "%", atau satuan di dalam sel.</Notice>}
            {selectedMissing.length > 0 && <Notice tone="error">Kolom terpilih memiliki sel kosong: {selectedMissing.join(", ")}. MELBA tidak mengisi nilai yang hilang secara otomatis; lengkapi data atau pilih kolom lain.</Notice>}
            {ignoredMissing.length > 0 && selectedMissing.length === 0 && <Notice tone="info">Sel kosong pada kolom yang tidak dipilih ({ignoredMissing.join(", ")}) diabaikan.</Notice>}
            {tooFewRows && <Notice tone="error">Dataset berisi {preview.rowCount} baris. Dengan proporsi data uji {Math.round((1 - config.train_ratio) * 100)}%, diperlukan minimal {minimumRows} baris (disarankan 10 atau lebih).</Notice>}
          </Card>}
          {preview && <Card>
            <div className="card-heading"><div><span className="card-step">03 / KONFIGURASI</span><h2>Parameter model</h2></div><span className="subtle-label">MELBA {MELBA_VERSION}</span></div>
            <div className="form-grid">
              <label className="field-label">Algoritma pelatihan (solver)<select className="field-control" value={config.solver} onChange={(event) => update("solver", event.target.value as MelbaSolver)}>{solverOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              <label className="field-label">Proporsi data pengujian<select className="field-control" value={config.train_ratio} onChange={(event) => update("train_ratio", Number(event.target.value))}><option value={0.8}>20% · data uji</option><option value={0.75}>25% · data uji</option><option value={0.7}>30% · data uji</option></select></label>
            </div>
            <div className="field-help">{solverOptions.find((option) => option.value === config.solver)?.help}</div>
            <div className="form-grid">
              <NumberField label={config.solver === "adam" ? "Learning rate (langkah = nilai × 0,02)" : "Kecepatan belajar (learning rate)"} value={config.learning_rate} min={0.0001} max={1} step={0.05} onChange={(value) => update("learning_rate", value)} />
              <NumberField label="Epoch maksimum" value={config.epochs} min={1} max={10000} step={100} onChange={(value) => update("epochs", value)} />
              {config.solver !== "gd" && <NumberField label="Ukuran batch" value={config.batch_size} min={1} max={10000} step={8} onChange={(value) => update("batch_size", value)} />}
              {config.solver === "sgd" && <NumberField label="Momentum (0 – 0,99)" value={config.momentum} min={0} max={0.99} step={0.05} onChange={(value) => update("momentum", value)} />}
              <NumberField label="Penalti L2" value={config.l2_penalty} min={0} step={0.01} onChange={(value) => update("l2_penalty", value)} />
              <NumberField label="Delta Huber" value={config.huber_delta} min={0.0001} step={0.1} onChange={(value) => update("huber_delta", value)} />
              <NumberField label="Nilai acak (random state)" value={config.random_state} min={0} step={1} onChange={(value) => update("random_state", value)} />
            </div>
            <label className="toggle-setting"><input type="checkbox" checked={config.quadratic_terms} onChange={(event) => update("quadratic_terms", event.target.checked)} /><span><b>Ekspansi fitur kuadrat</b><small>Menambah suku kuadrat dan interaksi pasangan agar model menangkap kelengkungan.</small></span></label>
            <label className="toggle-setting"><input type="checkbox" checked={config.early_stopping} onChange={(event) => update("early_stopping", event.target.checked)} /><span><b>Early stopping</b><small>Sisihkan sebagian data latih untuk validasi, hentikan pelatihan saat tidak membaik, dan simpan bobot terbaik.</small></span></label>
            {config.early_stopping && <div className="form-grid nested-settings">
              <label className="field-label">Porsi validasi<select className="field-control" value={config.validation_fraction} onChange={(event) => update("validation_fraction", Number(event.target.value))}><option value={0.1}>10% data latih</option><option value={0.15}>15% data latih</option><option value={0.2}>20% data latih</option></select></label>
              <NumberField label="Kesabaran (epoch tanpa perbaikan)" value={config.n_iter_no_change} min={1} max={1000} step={1} onChange={(value) => update("n_iter_no_change", value)} />
            </div>}
            {config.solver !== "gd" && <label className="toggle-setting"><input type="checkbox" checked={config.shuffle} onChange={(event) => update("shuffle", event.target.checked)} /><span><b>Acak urutan batch setiap epoch</b><small>Disarankan agar mini-batch tidak bias terhadap urutan baris di file.</small></span></label>}
            <label className="toggle-setting"><input type="checkbox" checked={config.cross_validation} onChange={(event) => update("cross_validation", event.target.checked)} /><span><b>Validasi silang 5-fold</b><small>Ukur kestabilan model dengan melatih 5 kali pada potongan data latih yang berbeda. Butuh minimal 10 baris data latih.</small></span></label>
            {crossValidationTooSmall && <Notice tone="error">Validasi silang butuh minimal 10 baris data latih; saat ini {trainingRows}. Matikan opsi ini atau tambah data.</Notice>}
            <Button className="wide-button" onClick={train} disabled={busy || !file || !features.length || features.length > 20 || !target || tooFewRows || crossValidationTooSmall || selectedMissing.length > 0}>{busy ? <><LoaderCircle className="spin" size={16} /> Melatih MELBA…</> : <><Play size={15} /> Latih model dan uji pada data terpisah</>}</Button>
          </Card>}
          {!preview && <Card className="empty-state"><span><Database size={22} /></span><h3>Mulai dari dataset</h3><p>Unggah CSV data usaha Anda, unduh template di panel panduan, atau pakai data contoh bawaan MELBA.</p><small>Data contoh bersifat sintetis, bukan observasi bisnis nyata.</small></Card>}
        </div>
        <div className="studio-right">
          <CsvGuide />
          <Card className="engine-info-card"><span className="engine-info-icon"><BrainCircuit size={20} /></span><h3>MELBA Mesin Regresi</h3><p>Fitur yang ditawarkan mengikuti kode sumber model MELBA v{MELBA_VERSION}.</p><div className="engine-config-list"><span><Check size={14} /> Huber Regression + L2</span><span><Check size={14} /> Solver GD · SGD · Adam</span><span><Check size={14} /> Early stopping</span><span><Check size={14} /> Validasi silang k-fold</span><span><Check size={14} /> Bobot pentingnya fitur</span><span><Check size={14} /> Model tersimpan sebagai JSON</span></div><a href="https://github.com/NezzyGremory/MELBA/blob/main/docs/training.md" target="_blank" rel="noreferrer">Panduan pelatihan MELBA <ArrowUpRight size={14} /></a></Card>
          <Card className="split-card"><div><span className="split-icon"><ShieldCheck size={16} /></span><b>Evaluasi data uji terpisah</b></div><p>Data dibagi dengan <code>train_test_split</code> MELBA secara konsisten agar hasilnya dapat diulang. Model hanya dilatih pada data latih; semua metrik diukur di data uji.</p><small>Minimal 2 baris pada setiap pembagian data ({minimumRows} baris untuk proporsi saat ini).</small></Card>
        </div>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {result && <RegressionOutput result={result} predictionValues={predictionValues} setPredictionValues={setPredictionValues} newPrediction={newPrediction} predictBusy={predictBusy} runPrediction={runPrediction} />}
    </div>
  );
}

function NumberField({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min?: number; max?: number; step?: number | "any"; clearZeroOnFocus?: boolean; onChange: (value: number) => void }) {
  // Teks draf memungkinkan kolom dikosongkan dan mencegah angka nol di depan ("09" -> "9").
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="field-label">{label}<input className="field-control" type="number" value={draft ?? String(value)} min={min} max={max} step={step}
    onFocus={() => setDraft(value === 0 ? "" : String(value))}
    onBlur={() => setDraft(null)}
    onKeyDown={(event) => { if (event.currentTarget.value === "0" && /^[1-9]$/.test(event.key)) { event.preventDefault(); setDraft(event.key); onChange(Number(event.key)); } }}
    onChange={(event) => {
      const raw = event.target.value.replace(/^(-?)0+(?=\d)/, "$1");
      setDraft(raw);
      const parsed = Number(raw);
      onChange(raw === "" || !Number.isFinite(parsed) ? 0 : parsed);
    }} /></label>;
}

function downloadModel(result: RegressionResult) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(result.model, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `melba-model-${result.dataset.target_column}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

const formatNumber = (value: number, digits = 4) => value.toLocaleString("id-ID", { maximumFractionDigits: digits });

function RegressionOutput({ result, predictionValues, setPredictionValues, newPrediction, predictBusy, runPrediction }: { result: RegressionResult; predictionValues: number[]; setPredictionValues: (values: number[]) => void; newPrediction: number[] | null; predictBusy: boolean; runPrediction: () => void }) {
  const progress = result.training_progress;
  const step = Math.max(1, Math.floor(progress.epochs_recorded / 100));
  const lossData = progress.loss.map((loss, index) => ({ epoch: Math.min(index * step, progress.epochs_recorded - 1), loss, validation: progress.validation_loss[index] }));
  const solverLabel = solverOptions.find((option) => option.value === result.parameters.solver)?.short ?? String(result.parameters.solver);
  const cv = result.cross_validation;
  // Sorted by actual value so the fit reads as a rising line with predictions around it.
  const fitData = [...result.predictions].sort((a, b) => a.actual - b.actual).map((row, rank) => ({ ...row, rank: rank + 1 }));
  const maxImportance = Math.max(...result.interpretation.feature_importances.map((item) => item.importance), 0.0001);
  const trainingCaption = progress.stopped_early
    ? `Early stopping berhenti di epoch ${progress.iterations}; bobot terbaik dari epoch ${progress.best_iteration} dipakai.`
    : progress.best_iteration !== null
      ? `Batas epoch tercapai; bobot terbaik dari epoch ${progress.best_iteration} (berdasarkan data validasi) dipakai.`
      : progress.converged ? "Model memenuhi kondisi konvergensi." : "Batas jumlah epoch tercapai sebelum toleransi terpenuhi.";
  return (
    <div className="results-stack">
      <div className="section-title-row"><div><h2>Hasil model</h2><p>MELBA {result.melba_version} · solver {solverLabel} · {result.dataset.training_rows} baris data latih · {result.dataset.testing_rows} baris data uji</p></div><div className="result-actions"><span className="result-split"><ShieldCheck size={14} /> DATA UJI TERPISAH</span><Button variant="outline" onClick={() => downloadModel(result)}><Download size={14} /> Unduh model (.json)</Button></div></div>
      <div className="metric-grid four">{[["MAE", result.metrics.mae], ["MSE", result.metrics.mse], ["RMSE", result.metrics.rmse], ["R²", result.metrics.r2]].map(([label, value]) => <Metric key={String(label)} label={String(label)} value={formatNumber(Number(value))} note={label === "R²" ? "Koefisien determinasi" : "Semakin kecil semakin baik"} icon={<Activity size={15} />} />)}</div>
      {cv && <Card className="cv-card"><div className="card-heading"><div><span className="card-step">VALIDASI SILANG · {cv.folds}-FOLD PADA DATA LATIH</span><h2>Kestabilan model</h2></div></div>
        <div className="econ-number-grid"><ResultStat label="R² rata-rata" value={`${formatNumber(cv.mean.r2, 3)} ± ${formatNumber(cv.std.r2, 3)}`} /><ResultStat label="RMSE rata-rata" value={`${formatNumber(cv.mean.rmse, 3)} ± ${formatNumber(cv.std.rmse, 3)}`} /><ResultStat label="R² data latih (rata-rata)" value={formatNumber(cv.train_r2_mean, 3)} /></div>
        <div className="fold-row">{cv.fold_r2.map((value, index) => <span key={index}><small>Fold {index + 1}</small><b>{formatNumber(value, 3)}</b></span>)}</div>
        <p className="chart-caption">{cv.train_r2_mean - cv.mean.r2 > 0.1 ? "R² data latih jauh lebih tinggi daripada R² validasi: model cenderung overfitting. Coba naikkan penalti L2 atau aktifkan early stopping." : "Selisih R² data latih dan validasi kecil: performa model relatif stabil di potongan data yang berbeda."}</p>
      </Card>}
      <div className="result-chart-grid"><Card><div className="card-heading"><div><span className="card-step">HANYA DATA PENGUJIAN</span><h2>Aktual vs prediksi</h2></div></div><div className="chart-container"><ResponsiveContainer width="100%" height="100%"><LineChart data={fitData}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="rank" type="number" domain={[1, "dataMax"]} tick={{ fontSize: 11 }} label={{ value: "Data uji, diurutkan menurut nilai aktual", position: "insideBottom", offset: -3, fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip labelFormatter={(_, payload) => payload?.[0] ? `Baris dataset ${payload[0].payload.row}` : ""} /><Legend /><Line type="monotone" dataKey="actual" stroke="#172033" strokeWidth={2} dot={false} name="Aktual" /><Line type="linear" dataKey="predicted" stroke="#2563eb" strokeWidth={0} dot={{ r: 2.5, fill: "#2563eb" }} activeDot={{ r: 4 }} name="Prediksi" /></LineChart></ResponsiveContainer></div><ChartGuide points={[
          "Garis hitam adalah nilai sebenarnya pada data uji, diurutkan dari yang terkecil.",
          "Titik biru adalah tebakan model untuk baris data yang sama.",
          "Semakin dekat titik biru ke garis hitam, semakin akurat modelnya.",
          `Rata-rata tebakan model meleset sekitar ${formatNumber(result.metrics.mae, 2)} dari nilai sebenarnya (MAE).${result.metrics.r2 > 0 ? ` Model menjelaskan sekitar ${formatNumber(result.metrics.r2 * 100, 1)}% naik-turunnya data (R²).` : ""}`,
        ]} /></Card>
        <Card><div className="card-heading"><div><span className="card-step">JEJAK PELATIHAN</span><h2>Nilai loss per epoch</h2></div><span className="subtle-label">{progress.iterations} epoch</span></div><div className="chart-container"><ResponsiveContainer width="100%" height="100%"><LineChart data={lossData}><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis dataKey="epoch" type="number" domain={[0, "dataMax"]} tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend />{progress.best_iteration !== null && <ReferenceLine x={progress.best_iteration} stroke="#06b6d4" strokeDasharray="4 4" label={{ value: "terbaik", fontSize: 11, fill: "#0891b2" }} />}<Line type="monotone" dataKey="loss" stroke="#6366f1" dot={false} strokeWidth={2} name="Loss latih" />{progress.validation_loss.length > 0 && <Line type="monotone" dataKey="validation" stroke="#f59e0b" dot={false} strokeWidth={2} name="Loss validasi" />}</LineChart></ResponsiveContainer></div><ChartGuide points={[
          "Loss adalah ukuran kesalahan model selama belajar. Garis yang turun berarti model makin baik.",
          progress.validation_loss.length > 0 ? "Garis oranye adalah kesalahan pada data validasi. Jika ikut turun, model benar-benar belajar pola. Jika naik sementara garis ungu terus turun, model mulai menghafal data (overfitting)." : null,
          progress.best_iteration !== null ? "Garis putus-putus \"terbaik\" menandai epoch yang hasilnya dipakai sebagai model akhir." : null,
          trainingCaption,
        ]} /></Card></div>
      <Card className="interpretation-card"><div className="card-heading"><div><span className="card-step">INTERPRETASI MODEL</span><h2>Fitur yang paling berpengaruh</h2></div><span className="subtle-label">{result.interpretation.term_count} suku model</span></div>
        <div className="interpretation-grid">
          <div className="importance-list">{result.interpretation.feature_importances.map((item) => <div className="importance-row" key={item.feature}><span>{item.feature}</span><div className="importance-track"><i style={{ width: `${(item.importance / maxImportance) * 100}%` }} /></div><b>{formatNumber(item.importance * 100, 1)}%</b></div>)}</div>
          <div className="table-scroll"><table className="data-table terms-table"><thead><tr><th>Suku model</th><th>Koefisien</th></tr></thead><tbody>{result.interpretation.terms.map((term) => <tr key={term.term}><td><code>{term.term}</code></td><td className={term.coefficient < 0 ? "negative-value" : "positive-value"}>{term.coefficient > 0 ? "+" : ""}{formatNumber(term.coefficient, 4)}</td></tr>)}</tbody></table></div>
        </div>
        <ChartGuide points={[
          "Batang yang lebih panjang berarti fitur tersebut lebih besar pengaruhnya terhadap hasil prediksi.",
          result.interpretation.feature_importances[0] ? `Fitur paling berpengaruh adalah ${result.interpretation.feature_importances[0].feature} (${formatNumber(result.interpretation.feature_importances[0].importance * 100, 1)}%).` : null,
          "Pada tabel, koefisien hijau (+) berarti target ikut naik saat fitur naik. Koefisien merah (−) berarti target turun saat fitur naik.",
          "Ini menggambarkan cara model menghitung, bukan bukti sebab-akibat.",
        ]} />
      </Card>
      <div className="result-chart-grid"><Card><div className="card-heading"><div><span className="card-step">ANALISIS GALAT</span><h2>Plot residu</h2></div></div><div className="chart-container"><ResponsiveContainer width="100%" height="100%"><ScatterChart><CartesianGrid strokeDasharray="3 3" stroke="#e8edf5" /><XAxis type="number" dataKey="predicted" name="Prediksi" tick={{ fontSize: 11 }} label={{ value: "Prediksi", position: "insideBottom", offset: -3, fontSize: 11 }} /><YAxis type="number" dataKey="residual" name="Residu" tick={{ fontSize: 11 }} /><Tooltip cursor={{ strokeDasharray: "3 3" }} /><ReferenceLine y={0} stroke="#8da0bc" strokeDasharray="4 4" /><Scatter data={result.predictions} fill="#3b82f6" name="Residu" /></ScatterChart></ResponsiveContainer></div><ChartGuide points={[
          "Residu adalah selisih nilai sebenarnya dikurangi tebakan model.",
          "Titik di atas garis nol berarti model menebak terlalu rendah. Titik di bawahnya berarti model menebak terlalu tinggi.",
          "Model yang baik punya titik yang tersebar acak dan dekat garis nol. Jika titik membentuk pola (misalnya melengkung), ada pola data yang belum ditangkap model.",
        ]} /></Card>
        <Card className="prediction-card"><div className="card-heading"><div><span className="card-step">INFERENSI MODEL</span><h2>Coba prediksi</h2></div></div><p>Masukkan nilai fitur dalam urutan yang ditampilkan. Model dikirim dalam format JSON MELBA, jadi prediksi tetap berjalan walau server sempat dimulai ulang.</p>{result.dataset.feature_columns.map((feature, index) => <NumberField key={feature} label={feature} value={predictionValues[index] ?? 0} step="any" onChange={(value) => { const next = [...predictionValues]; next[index] = value; setPredictionValues(next); }} />)}<Button onClick={runPrediction} disabled={predictBusy}>{predictBusy ? <LoaderCircle className="spin" size={15} /> : <Play size={14} />} Prediksi dengan MELBA</Button>{newPrediction && <div className="prediction-value"><small>ESTIMASI {result.dataset.target_column.toUpperCase()}</small><b>{newPrediction[0].toLocaleString("id-ID", { maximumFractionDigits: 3 })}</b></div>}</Card></div>
      <Notice tone="info">{result.note} Prediksi adalah estimasi berdasarkan data, bukan jaminan penjualan atau hubungan sebab-akibat.</Notice>
    </div>
  );
}

type EconMode = "demand" | "cost" | "marginal" | "optimization" | "elasticity";
type ResultMap = Record<string, unknown>;

const elasticityCategoryLabels: Record<string, string> = {
  elastic: "Elastis",
  "unitary elastic": "Elastisitas uniter",
  inelastic: "Inelastis",
};

const elasticityInterpretationLabels: Record<string, string> = {
  "Quantity demanded changes proportionally more than price.":
    "Kuantitas yang diminta berubah secara proporsional lebih besar daripada harga.",
  "Quantity demanded changes in the same proportion as price.":
    "Kuantitas yang diminta berubah dalam proporsi yang sama dengan harga.",
  "Quantity demanded changes proportionally less than price.":
    "Kuantitas yang diminta berubah secara proporsional lebih kecil daripada harga.",
};

const marginalNameLabels: Record<string, string> = {
  "Marginal Cost": "Biaya Marginal",
  "Marginal Revenue": "Pendapatan Marginal",
  "Marginal Profit": "Profit Marginal",
};

const equilibriumStatusLabels: Record<string, string> = {
  no_nonnegative_equilibrium: "Tidak ada keseimbangan non-negatif",
  available: "Tersedia",
  coincident_curves: "Kurva berimpit",
};

const pointClassificationLabels: Record<string, string> = {
  local_maximum: "maksimum lokal",
  local_minimum: "minimum lokal",
  inconclusive: "belum dapat disimpulkan",
};

function EconomicCalculator() {
  const [mode, setMode] = useState<EconMode>("demand");
  const [values, setValues] = useState({ a: "100", b: "2", c: "20", d: "3", price: "10", fixed_cost: "2000000", variable_cost: "20000", quantity: "100", function: "cost", coefficients: "100, 10, 2", optimization_coefficients: "-100, 40, -3", minimum_quantity: "0", maximum_quantity: "20" });
  const [result, setResult] = useState<{ mode: EconMode; data: ResultMap } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const modes: { key: EconMode; label: string; icon: typeof Calculator; purpose: string; formulas: string[] }[] = [
    { key: "demand", label: "Permintaan & penawaran", icon: TrendingUp, purpose: "Melihat berapa banyak barang yang ingin dibeli konsumen dan yang ingin dijual produsen pada harga tertentu, serta harga saat keduanya seimbang.", formulas: ["Q_d = a - bP", "Q_s = c + dP"] },
    { key: "cost", label: "Biaya, pendapatan & profit", icon: BriefcaseBusiness, purpose: "Menghitung total biaya, total pendapatan, dan untung atau rugi dari jumlah barang yang diproduksi dan dijual.", formulas: ["TC = FC + vQ", "TR = P \\times Q", "\\pi = TR - TC"] },
    { key: "marginal", label: "Analisis marginal", icon: Activity, purpose: "Melihat tambahan biaya, pendapatan, atau profit jika produksi dinaikkan satu unit.", formulas: ["MC = \\frac{dTC}{dQ}", "MR = \\frac{dTR}{dQ}", "MP = \\frac{d\\pi}{dQ}"] },
    { key: "optimization", label: "Optimasi profit", icon: Zap, purpose: "Mencari jumlah produksi yang memberi profit paling besar dalam batas produksi yang Anda tentukan.", formulas: ["\\max \\; \\pi(Q)", "Q_{min} \\le Q \\le Q_{max}"] },
    { key: "elasticity", label: "Elastisitas harga", icon: Layers3, purpose: "Mengukur seberapa besar jumlah pembelian berubah ketika harga naik atau turun.", formulas: ["E_d = \\frac{dQ}{dP} \\times \\frac{P}{Q}"] },
  ];
  const activeMode = modes.find((item) => item.key === mode) ?? modes[0];

  const update = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  function number(key: keyof typeof values) {
    const value = Number(values[key]);
    return Number.isFinite(value) ? value : 0;
  }
  async function calculate(event: FormEvent) {
    event.preventDefault();
    const currentRequest = ++requestId.current;
    const requestMode = mode;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      let endpoint = "";
      let payload: Record<string, unknown>;
      if (mode === "demand") {
        endpoint = "demand-supply";
        payload = { a: number("a"), b: number("b"), c: number("c"), d: number("d"), price: number("price") };
      } else if (mode === "cost") {
        endpoint = "cost-revenue-profit";
        payload = { fixed_cost: number("fixed_cost"), variable_cost: number("variable_cost"), price: number("price"), quantity: number("quantity") };
      } else if (mode === "marginal") {
        endpoint = "marginal";
        payload = { function: values.function, coefficients: parseCoefficients(values.coefficients), quantity: number("quantity"), price: number("price") };
      } else if (mode === "optimization") {
        endpoint = "optimization";
        payload = { coefficients: parseCoefficients(values.optimization_coefficients), minimum_quantity: number("minimum_quantity"), maximum_quantity: number("maximum_quantity") };
      } else {
        endpoint = "elasticity";
        payload = { a: number("a"), b: number("b"), price: number("price") };
      }
      const response = await postEconomics<ResultMap>(endpoint, payload);
      if (currentRequest !== requestId.current) return;
      setResult({ mode: requestMode, data: response });
    } catch (caught) {
      if (currentRequest !== requestId.current) return;
      setError(caught instanceof ApiError ? caught.message : caught instanceof Error ? caught.message : "Perhitungan gagal diproses.");
    } finally {
      if (currentRequest === requestId.current) setBusy(false);
    }
  }

  return (
    <div className="page-stack">
      <PageTitle eyebrow="MESIN MATEMATIKA BISNIS" title="Kalkulator Ekonomi" description="Hitung harga pasar, biaya, keuntungan, dan pengaruh perubahan harga dari angka yang Anda masukkan." />
      <div className="economics-layout">
        <div className="econ-tabs">{modes.map(({ key, label, icon: Icon }) => <button key={key} className={`econ-tab ${mode === key ? "econ-tab-active" : ""}`} onClick={() => { requestId.current += 1; setBusy(false); setMode(key); setResult(null); setError(""); if (key === "cost" && values.price === "10") update("price", "50000"); if (key !== "cost" && values.price === "50000") update("price", "10"); }}><Icon size={16} /><span>{label}</span><ArrowUpRight size={13} /></button>)}</div>
        <div className="econ-workspace">
          <Card className="econ-form-card"><form onSubmit={calculate}>
            <div className="card-heading"><div><span className="card-step">MODUL EKONOMI MELBA</span><h2>{activeMode.label}</h2></div></div><div className="econ-intro"><p>{activeMode.purpose}</p><div className="formula-list">{activeMode.formulas.map((formula) => <span key={formula}><InlineMath math={formula} /></span>)}</div></div>
            <div className="econ-fields">
              {mode === "demand" && <><NumberField label="Intersep permintaan · a" value={number("a")} min={0} clearZeroOnFocus onChange={(value) => update("a", String(value))} /><NumberField label="Koefisien permintaan · b" value={number("b")} min={0} clearZeroOnFocus onChange={(value) => update("b", String(value))} /><NumberField label="Intersep penawaran · c" value={number("c")} min={0} clearZeroOnFocus onChange={(value) => update("c", String(value))} /><NumberField label="Koefisien penawaran · d" value={number("d")} min={0} clearZeroOnFocus onChange={(value) => update("d", String(value))} /><NumberField label="Harga pasar · P" value={number("price")} min={0} clearZeroOnFocus onChange={(value) => update("price", String(value))} /></>}
              {mode === "cost" && <><NumberField label="Biaya tetap · FC (Rp)" value={number("fixed_cost")} min={0} step={100000} clearZeroOnFocus onChange={(value) => update("fixed_cost", String(value))} /><NumberField label="Biaya variabel per unit · v (Rp)" value={number("variable_cost")} min={0} step={1000} clearZeroOnFocus onChange={(value) => update("variable_cost", String(value))} /><NumberField label="Harga jual per unit · P (Rp)" value={number("price")} min={0} step={1000} clearZeroOnFocus onChange={(value) => update("price", String(value))} /><NumberField label="Kuantitas produksi · Q" value={number("quantity")} min={0} clearZeroOnFocus onChange={(value) => update("quantity", String(value))} /></>}
              {mode === "marginal" && <><label className="field-label">Jenis fungsi<select className="field-control" value={values.function} onChange={(event) => update("function", event.target.value)}><option value="cost">Biaya total · MC</option><option value="revenue">Pendapatan total · MR</option><option value="profit">Profit · MP</option></select></label><label className="field-label span-two">Koefisien polinomial<small>Masukkan dari konstanta naik: [a₀, a₁, a₂…] untuk a₀ + a₁Q + a₂Q²</small><input className="field-control" value={values.coefficients} onChange={(event) => update("coefficients", event.target.value)} /></label><NumberField label="Kuantitas evaluasi · Q" value={number("quantity")} min={0} clearZeroOnFocus onChange={(value) => update("quantity", String(value))} /><div className="field-help span-two">Rumus fungsi disusun sebagai polinomial. Contoh: 100,10,2 berarti 100 + 10Q + 2Q².</div></>}
              {mode === "optimization" && <><label className="field-label span-two">Koefisien polinomial profit<small>Urut dari konstanta naik · π(Q) = a₀ + a₁Q + a₂Q² …</small><input className="field-control" value={values.optimization_coefficients} onChange={(event) => update("optimization_coefficients", event.target.value)} /></label><NumberField label="Produksi minimum · Qmin" value={number("minimum_quantity")} min={0} clearZeroOnFocus onChange={(value) => update("minimum_quantity", String(value))} /><NumberField label="Produksi maksimum · Qmax" value={number("maximum_quantity")} min={0} clearZeroOnFocus onChange={(value) => update("maximum_quantity", String(value))} /><div className="field-help span-two">MELBA membandingkan akar turunan yang valid dan kedua titik batas interval.</div></>}
              {mode === "elasticity" && <><NumberField label="Intersep permintaan · a" value={number("a")} min={0} clearZeroOnFocus onChange={(value) => update("a", String(value))} /><NumberField label="Koefisien permintaan · b" value={number("b")} min={0} clearZeroOnFocus onChange={(value) => update("b", String(value))} /><NumberField label="Harga · P" value={number("price")} min={0} clearZeroOnFocus onChange={(value) => update("price", String(value))} /><div className="field-help span-two">Kuantitas permintaan harus positif. Untuk Q ≤ 0, library MELBA menolak kalkulasi elastisitas.</div></>}
            </div>
            <Button type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={15} /> Menghitung…</> : <><Activity size={15} /> Hitung dengan MELBA</>}</Button>
          </form></Card>
          <Card className="econ-result-card"><div className="card-heading"><div><span className="card-step">PERHITUNGAN LANGSUNG</span><h2>Hasil & interpretasi</h2></div><span className="source-badge"><span /> API MELBA</span></div>
            {error && <Notice tone="error">{error}</Notice>}
            {!result && !error && <div className="empty-state econ-empty"><span><Calculator size={21} /></span><h3>Menunggu parameter</h3><p>Isi asumsi lalu hitung. Formula dan hasil aktual akan muncul di sini.</p></div>}
            {result && result.mode === mode && <EconomicsResult mode={result.mode} result={result.data} />}
          </Card>
        </div>
      </div>
      <Notice tone="info">Model permintaan/penawaran dan biaya adalah persamaan dengan parameter input pengguna. Hasil bersifat ilustratif, bukan estimasi kausal atau rekomendasi bisnis.</Notice>
    </div>
  );
}

function parseCoefficients(value: string) {
  const coefficients = value.split(",").map((part) => Number(part.trim()));
  if (!coefficients.length || coefficients.some((part) => !Number.isFinite(part))) {
    throw new Error("Koefisien harus berupa angka yang dipisahkan koma.");
  }
  return coefficients;
}

function texNumber(value: number) {
  return `\\text{${value.toLocaleString("id-ID", { maximumFractionDigits: 4 })}}`;
}

function texPolynomial(coefficients: number[]) {
  const terms = coefficients.map((value, power) => ({ value, power })).filter((term) => term.value !== 0);
  if (!terms.length) return "0";
  return terms.map(({ value, power }, index) => {
    const size = Math.abs(value);
    const variable = power === 0 ? "" : power === 1 ? "Q" : `Q^{${power}}`;
    const body = power > 0 && size === 1 ? variable : `${texNumber(size)}${variable}`;
    if (index === 0) return value < 0 ? `-${body}` : body;
    return value < 0 ? ` - ${body}` : ` + ${body}`;
  }).join("");
}

function ChartGuide({ points }: { points: ReactNode[] }) {
  return <div className="chart-guide"><b>Cara membaca grafik</b><ul>{points.filter(Boolean).map((point, index) => <li key={index}>{point}</li>)}</ul></div>;
}

function texRupiah(value: number | null | undefined) {
  return `\\text{${formatRupiah(value).replace(/\u00a0/g, " ")}}`;
}

function FormulaLine({ math }: { math: string }) {
  return <div className="formula-line"><InlineMath math={math} /></div>;
}

function EconomicsResult({ mode, result }: { mode: EconMode; result: ResultMap }) {
  const curve = result.curve as Record<string, number[]> | undefined;
  const chartData = useMemo(() => {
    const series = (key: string): number[] => (curve && Array.isArray(curve[key]) ? curve[key] : []);
    if (!curve) return [];
    if (mode === "demand") return series("prices").map((value, index) => ({ x: value, demand: series("demand")[index], supply: series("supply")[index] }));
    if (mode === "cost") return series("quantities").map((value, index) => ({ x: value, cost: series("cost")[index], revenue: series("revenue")[index] }));
    if (mode === "optimization") return series("quantities").map((value, index) => ({ x: value, profit: series("profit")[index] }));
    if (mode === "marginal") return series("quantities").map((value, index) => ({ x: value, function: series("function")[index], marginal: series("marginal")[index] }));
    return [];
  }, [curve, mode]);
  const amount = (key: string) => typeof result[key] === "number" ? Number(result[key]).toLocaleString("id-ID", { maximumFractionDigits: 3 }) : "—";
  const tex = (key: string) => `\\text{${amount(key)}}`;
  const rp = (key: string) => `\\text{Rp ${amount(key)}}`;
  if (mode === "demand") {
    const equilibrium = result.equilibrium as { price: number; quantity: number } | null;
    const equilibriumStatus = String(result.equilibrium_status);
    return <><div className="econ-number-grid"><ResultStat label="Kuantitas permintaan" value={amount("quantity_demanded")} /><ResultStat label="Kuantitas penawaran" value={amount("quantity_supplied")} /><ResultStat label="Keseimbangan pasar" value={equilibrium ? `P ${equilibrium.price.toFixed(2)} · Q ${equilibrium.quantity.toFixed(2)}` : equilibriumStatusLabels[equilibriumStatus] ?? equilibriumStatus} /></div><div className="result-formula-block"><small>PADA HARGA PASAR</small><FormulaLine math={`Q_d = ${tex("quantity_demanded")}`} /><FormulaLine math={`Q_s = ${tex("quantity_supplied")}`} />{equilibrium && <><small>TITIK KESEIMBANGAN</small><FormulaLine math={`P^{*} = ${texNumber(equilibrium.price)}`} /><FormulaLine math={`Q^{*} = ${texNumber(equilibrium.quantity)}`} /></>}</div><div className="chart-container econ-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" type="number" domain={["auto", "auto"]} tick={{ fontSize: 10 }} label={{ value: "Harga (P)", position: "insideBottom", offset: -3, fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} label={{ value: "Kuantitas", angle: -90, position: "insideLeft", fontSize: 10 }} /><Tooltip /><Legend /><Line dataKey="demand" name="Permintaan · Qd" stroke="#2563eb" dot={false} strokeWidth={2} /><Line dataKey="supply" name="Penawaran · Qs" stroke="#06b6d4" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div><ChartGuide points={[
      "Garis biru (permintaan): semakin mahal harganya, semakin sedikit barang yang ingin dibeli konsumen.",
      "Garis toska (penawaran): semakin mahal harganya, semakin banyak barang yang ingin dijual produsen.",
      equilibrium ? `Kedua garis bertemu di harga ${formatNumber(equilibrium.price, 2)} dengan jumlah ${formatNumber(equilibrium.quantity, 2)}. Pada titik ini jumlah yang dibeli sama dengan yang dijual (keseimbangan pasar).` : "Kedua garis tidak bertemu pada harga positif, jadi tidak ada keseimbangan pasar yang wajar.",
      Number(result.quantity_demanded) > Number(result.quantity_supplied) ? "Pada harga yang Anda masukkan, permintaan lebih besar dari penawaran (barang kurang), sehingga harga cenderung naik." : Number(result.quantity_demanded) < Number(result.quantity_supplied) ? "Pada harga yang Anda masukkan, penawaran lebih besar dari permintaan (barang berlebih), sehingga harga cenderung turun." : "Pada harga yang Anda masukkan, pasar sudah seimbang.",
    ]} /></>;
  }
  if (mode === "cost") {
    const statusLabels: Record<string, string> = { profit: "UNTUNG", break_even: "IMPAS", loss: "RUGI" };
    return <><div className="econ-hero-result"><small>{statusLabels[String(result.status)] ?? "HASIL"} · SKENARIO</small><b className={Number(result.profit) < 0 ? "loss-value" : ""}>Rp {amount("profit")}</b><span>Profit / (kerugian)</span></div><div className="econ-number-grid"><ResultStat label="Biaya tetap" value={`Rp ${amount("fixed_cost")}`} /><ResultStat label="Total biaya variabel" value={`Rp ${amount("variable_cost_total")}`} /><ResultStat label="Biaya total · TC" value={`Rp ${amount("total_cost")}`} /><ResultStat label="Pendapatan total · TR" value={`Rp ${amount("total_revenue")}`} /></div><div className="chart-container econ-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" type="number" tick={{ fontSize: 10 }} label={{ value: "Kuantitas (Q)", position: "insideBottom", offset: -3, fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip formatter={(value) => `Rp ${Number(value).toLocaleString("id-ID")}`} /><Legend /><Line dataKey="cost" name="Biaya total · TC" stroke="#6366f1" dot={false} strokeWidth={2} /><Line dataKey="revenue" name="Pendapatan · TR" stroke="#06b6d4" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div><ChartGuide points={[
      "Garis ungu adalah biaya total (TC). Garis ini tidak mulai dari nol karena ada biaya tetap yang tetap dibayar walau belum ada produksi.",
      "Garis toska adalah pendapatan total (TR), yang naik setiap kali satu unit terjual.",
      "Selama garis toska berada di bawah garis ungu, usaha masih rugi. Setelah garis toska melewati garis ungu, usaha mulai untung.",
      "Titik pertemuan kedua garis adalah titik impas (BEP): pendapatan sama dengan biaya.",
    ]} /><div className="result-formula-block"><small>SUBSTITUSI</small><FormulaLine math={`TC = FC + vQ = ${rp("fixed_cost")} + ${rp("variable_cost_total")} = ${rp("total_cost")}`} /><FormulaLine math={`TR = P \\times Q = ${rp("total_revenue")}`} /><FormulaLine math={`\\pi = TR - TC = ${rp("total_revenue")} - ${rp("total_cost")} = ${rp("profit")}`} /></div></>;
  }
  if (mode === "marginal") {
    const marginalName = String(result.marginal_name);
    const localizedMarginalName = marginalNameLabels[marginalName] ?? marginalName;
    return <><div className="econ-hero-result"><small>{localizedMarginalName.toUpperCase()}</small><b>{amount("derivative_at_quantity")}</b><span>pada Q = {amount("quantity")}</span></div><div className="result-formula-block"><small>FUNGSI</small><FormulaLine math={`f(Q) = ${texPolynomial(result.coefficients as number[])}`} /><small>TURUNAN PERTAMA</small><FormulaLine math={`f'(Q) = ${texPolynomial(result.derivative_coefficients as number[])}`} /><small>NILAI PADA Q = {amount("quantity")}</small><FormulaLine math={`f(${tex("quantity")}) = ${tex("function_value")}`} /><FormulaLine math={`f'(${tex("quantity")}) = ${tex("derivative_at_quantity")}`} /><FormulaLine math={`f''(${tex("quantity")}) = ${tex("second_derivative_at_quantity")}`} /><div className="interpretation-box">{localizedMarginalName} pada Q={amount("quantity")} bernilai {amount("derivative_at_quantity")} per unit tambahan.{result.price_note ? ` ${String(result.price_note)}` : ""}</div></div><div className="chart-container econ-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" type="number" tick={{ fontSize: 10 }} label={{ value: "Kuantitas (Q)", position: "insideBottom", offset: -3, fontSize: 10 }} /><YAxis yAxisId="function" tick={{ fontSize: 9 }} /><YAxis yAxisId="marginal" orientation="right" tick={{ fontSize: 9 }} /><Tooltip /><Legend /><Line yAxisId="function" dataKey="function" name="f(Q)" stroke="#2563eb" dot={false} strokeWidth={2} /><Line yAxisId="marginal" dataKey="marginal" name="Marginal · f′(Q)" stroke="#06b6d4" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div><ChartGuide points={[
      `Garis biru adalah nilai total ${localizedMarginalName.toLowerCase().includes("biaya") ? "biaya" : localizedMarginalName.toLowerCase().includes("pendapatan") ? "pendapatan" : "profit"} pada setiap jumlah produksi (skala sumbu kiri).`,
      "Garis toska adalah nilai marginal (skala sumbu kanan): tambahan yang terjadi jika produksi dinaikkan satu unit.",
      "Jika garis toska di atas nol, menambah produksi akan menambah nilai total. Jika di bawah nol, menambah produksi justru menguranginya.",
      `Pada Q = ${amount("quantity")}, setiap tambahan satu unit mengubah nilai total sekitar ${amount("derivative_at_quantity")}.`,
    ]} /></>;
  }
  if (mode === "optimization") {
    const points = result.optimal_quantities as number[];
    const optimum = points[0] ?? 0;
    return <><div className="econ-hero-result"><small>NILAI TERBAIK DALAM BATAS</small><b>Q* = {optimum.toFixed(3)}</b><span>Profit maksimum · Rp {amount("maximum_profit")}</span></div><div className="result-formula-block"><small>BATAS PRODUKSI</small><FormulaLine math={`${texNumber((result.bounds as number[])[0])} \\le Q \\le ${texNumber((result.bounds as number[])[1])}`} /><small>TITIK STASIONER</small>{(result.critical_points as { quantity: number; profit: number; classification: string }[]).length ? (result.critical_points as { quantity: number; profit: number; classification: string }[]).map((point) => <div className="formula-row" key={point.quantity}><FormulaLine math={`Q = ${texNumber(point.quantity)}, \\; \\pi = ${texNumber(point.profit)}`} /><span>{pointClassificationLabels[point.classification] ?? point.classification.replaceAll("_", " ")}</span></div>) : <p>Tidak ada titik stasioner pada interval; hasil dibandingkan dengan batasnya.</p>}<div className="interpretation-box">Kedua titik batas interval dan setiap titik stasioner pada domain dibandingkan oleh optimize_profit.</div></div><div className="chart-container econ-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" type="number" tick={{ fontSize: 10 }} label={{ value: "Kuantitas (Q)", position: "insideBottom", offset: -3, fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><ReferenceLine x={optimum} stroke="#06b6d4" strokeDasharray="4 4" label="Q*" /><Line dataKey="profit" name="Profit π(Q)" stroke="#2563eb" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div><ChartGuide points={[
      "Garis biru menunjukkan profit pada setiap jumlah produksi di dalam batas yang Anda tentukan.",
      `Garis putus-putus Q* menandai jumlah produksi terbaik, yaitu ${formatNumber(optimum, 2)} unit, dengan profit Rp ${amount("maximum_profit")}.`,
      "Produksi lebih sedikit atau lebih banyak dari Q* menghasilkan profit yang lebih kecil.",
    ]} /></>;
  }
  const elasticityCategory = String(result.category);
  const elasticityInterpretation = String(result.interpretation);
  return <><div className="econ-hero-result"><small>{(elasticityCategoryLabels[elasticityCategory] ?? elasticityCategory).toUpperCase()}</small><b>{amount("elasticity")}</b><span>Elastisitas harga titik · Ed</span></div><div className="econ-number-grid"><ResultStat label="Kuantitas permintaan" value={amount("quantity")} /><ResultStat label="Turunan dQ/dP" value={amount("derivative")} /><ResultStat label="Magnitudo |Ed|" value={amount("magnitude")} /></div><div className="result-formula-block"><small>SUBSTITUSI RUMUS</small><FormulaLine math={`E_d = \\frac{dQ}{dP} \\times \\frac{P}{Q} = (${tex("derivative")}) \\times \\frac{${tex("price")}}{${tex("quantity")}} = ${tex("elasticity")}`} /><div className="interpretation-box">{elasticityInterpretationLabels[elasticityInterpretation] ?? elasticityInterpretation} Klasifikasi menggunakan magnitudo elastisitas; tanda negatif menunjukkan arah hubungan.</div></div></>;
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return <div className="result-stat"><small>{label}</small><b>{value}</b></div>;
}

const formulaIdLabels: Record<string, string> = {
  "linear-regression": "regresi-linear",
  demand: "permintaan",
  supply: "penawaran",
  equilibrium: "keseimbangan",
  cost: "biaya",
  revenue: "pendapatan",
  profit: "keuntungan",
  derivatives: "turunan",
  optimization: "optimasi",
  elasticity: "elastisitas",
};

function Formulas() {
  const [formulas, setFormulas] = useState<Formula[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("Semua topik");
  useEffect(() => {
    getFormulas().then(setFormulas).catch((caught: Error) => setError(caught.message)).finally(() => setLoading(false));
  }, []);
  const categories = useMemo(() => ["Semua topik", ...new Set(formulas.map((formula) => formula.category))], [formulas]);
  const visible = category === "Semua topik" ? formulas : formulas.filter((formula) => formula.category === category);
  return <div className="page-stack"><PageTitle eyebrow="PUSAT RUMUS & PEMBELAJARAN" title="Pelajari matematikanya." description="Definisi, notasi, contoh angka, dan cara menghubungkan setiap konsep ke kalkulator MELBA." action={<span className="version-chip"><BookOpen size={14} /> 10 konsep</span>} /><div className="filter-tabs">{categories.map((item) => <button key={item} className={category === item ? "filter-active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>{loading && <Notice>Memuat materi dari API MELBA…</Notice>}{error && <Notice tone="error">{error}</Notice>}<div className="formula-learning-grid">{visible.map((formula, index) => <Card className="learning-card" key={formula.id}><div className="learning-card-top"><span className="card-step">{String(index + 1).padStart(2, "0")} / {formula.category.toUpperCase()}</span><span className="formula-id">{formulaIdLabels[formula.id] ?? formula.id}</span></div><h2>{formula.name}</h2><p>{formula.definition}</p><div className="math-display"><BlockMath math={formula.formula} /></div><div className="symbol-list">{formula.symbols.map((symbol) => <span key={symbol}>{symbol}</span>)}</div><div className="example-block"><small>CONTOH</small><p>{formula.example}</p></div><div className="application-block"><small>DI MELBA</small><p>{formula.application}</p></div></Card>)}</div><Notice tone="info">Konsep dan rumus bersumber dari dokumentasi MELBA. Contoh angka bersifat ilustratif; perhatikan asumsi dan batas domain tiap fungsi.</Notice></div>;
}

type TestResult = { name: string; input: string; expected: string; actual: string; pass: boolean; error?: string };

function TestingLab() {
  const [mode, setMode] = useState<"demo" | "custom">("demo");
  const [fixedCost, setFixedCost] = useState(2000000);
  const [price, setPrice] = useState(50000);
  const [quantity, setQuantity] = useState(100);
  const [variableCost, setVariableCost] = useState(20000);
  const [tests, setTests] = useState<TestResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  async function runTests() {
    setBusy(true);
    setError("");
    setTests([]);
    setCompleted(false);
    const costPayload = { fixed_cost: fixedCost, variable_cost: variableCost, price, quantity };
    const expectedCost = fixedCost + variableCost * quantity;
    const expectedRevenue = price * quantity;
    const expectedProfit = expectedRevenue - expectedCost;
    const cases: { name: string; input: string; expected: string; run: () => Promise<TestResult> }[] = [
      { name: "Biaya · Pendapatan · Profit", input: `FC=${fixedCost}; v=${variableCost}; P=${price}; Q=${quantity}`, expected: `TC ${expectedCost}, TR ${expectedRevenue}, π ${expectedProfit}`, run: async () => { const actual = await postEconomics<Record<string, number>>("cost-revenue-profit", costPayload); const pass = actual.total_cost === expectedCost && actual.total_revenue === expectedRevenue && actual.profit === expectedProfit; return { name: "Biaya · Pendapatan · Profit", input: `FC=${fixedCost}; v=${variableCost}; P=${price}; Q=${quantity}`, expected: `TC ${expectedCost}; TR ${expectedRevenue}; π ${expectedProfit}`, actual: `TC ${actual.total_cost}; TR ${actual.total_revenue}; π ${actual.profit}`, pass }; } },
      { name: "Keseimbangan pasar", input: "Qd=100−2P; Qs=20+3P", expected: "P*=16; Q*=68", run: async () => { const actual = await postEconomics<{ equilibrium: { price: number; quantity: number } }>("demand-supply", { a: 100, b: 2, c: 20, d: 3, price: 10 }); const pass = Math.abs(actual.equilibrium.price - 16) < 1e-8 && Math.abs(actual.equilibrium.quantity - 68) < 1e-8; return { name: "Keseimbangan pasar", input: "Qd=100−2P; Qs=20+3P", expected: "P*=16; Q*=68", actual: `P*=${actual.equilibrium.price}; Q*=${actual.equilibrium.quantity}`, pass }; } },
      { name: "Elastisitas harga", input: "Qd=100−5P; P=10", expected: "Ed=−1; elastisitas uniter", run: async () => { const actual = await postEconomics<{ elasticity: number; category: string }>("elasticity", { a: 100, b: 5, price: 10 }); const pass = Math.abs(actual.elasticity + 1) < 1e-8 && actual.category === "unitary elastic"; return { name: "Elastisitas harga", input: "Qd=100−5P; P=10", expected: "Ed=−1; elastisitas uniter", actual: `Ed=${actual.elasticity}; ${elasticityCategoryLabels[actual.category] ?? actual.category}`, pass }; } },
      { name: "Biaya marginal", input: "TC=100+10Q+2Q²; Q=5", expected: "MC=30", run: async () => { const actual = await postEconomics<{ derivative_at_quantity: number }>("marginal", { function: "cost", coefficients: [100, 10, 2], quantity: 5 }); const pass = Math.abs(actual.derivative_at_quantity - 30) < 1e-8; return { name: "Biaya marginal", input: "TC=100+10Q+2Q²; Q=5", expected: "MC=30", actual: `MC=${actual.derivative_at_quantity}`, pass }; } },
      { name: "Optimasi profit berbatas", input: "π(Q)=−100+40Q−3Q²; Q∈[0,20]", expected: "Q*=6.6667; π*=33.3333", run: async () => { const actual = await postEconomics<{ optimal_quantities: number[]; maximum_profit: number }>("optimization", { coefficients: [-100, 40, -3], minimum_quantity: 0, maximum_quantity: 20 }); const pass = Math.abs(actual.optimal_quantities[0] - 40 / 6) < 1e-5 && Math.abs(actual.maximum_profit - 100 / 3) < 1e-5; return { name: "Optimasi profit berbatas", input: "π(Q)=−100+40Q−3Q²; Q∈[0,20]", expected: "Q*=6.6667; π*=33.3333", actual: `Q*=${actual.optimal_quantities[0].toFixed(4)}; π*=${actual.maximum_profit.toFixed(4)}`, pass }; } },
      { name: "Domain elastisitas tidak valid", input: "Qd=100−5P; P=20 → Q=0", expected: "HTTP 422; ditolak", run: async () => { try { await postEconomics("elasticity", { a: 100, b: 5, price: 20 }); return { name: "Domain elastisitas tidak valid", input: "Qd=100−5P; P=20 → Q=0", expected: "HTTP 422; ditolak", actual: "Permintaan seharusnya ditolak, tetapi berhasil", pass: false }; } catch (caught) { const status = caught instanceof ApiError ? caught.status : 0; return { name: "Domain elastisitas tidak valid", input: "Qd=100−5P; P=20 → Q=0", expected: "HTTP 422; ditolak", actual: caught instanceof Error ? `HTTP ${status}; ${caught.message}` : "Permintaan gagal", pass: status === 422 }; } } },
      { name: "Demo regresi dengan hold-out", input: "10 observasi sintetis; satu fitur; pembagian 80/20", expected: "2 baris pengujian; MAE/MSE/RMSE/R² tersedia", run: async () => { const csv = "budget,sales\n0,10\n10,20\n20,30\n30,40\n40,50\n50,60\n60,70\n70,80\n80,90\n90,100\n"; const file = new File([csv], "testing-demo-synthetic.csv", { type: "text/csv" }); const actual = await analyzeCsv(file, { x_columns: '["budget"]', y_column: "sales", train_ratio: "0.8", epochs: "300", quadratic_terms: "false" }); const pass = actual.dataset.testing_rows === 2 && ["mae", "mse", "rmse", "r2"].every((key) => Number.isFinite(actual.metrics[key as keyof typeof actual.metrics])); return { name: "Demo regresi dengan hold-out", input: "10 observasi sintetis; satu fitur; pembagian 80/20", expected: "2 baris pengujian; MAE/MSE/RMSE/R² tersedia", actual: `${actual.dataset.training_rows} data latih / ${actual.dataset.testing_rows} data uji; MAE=${actual.metrics.mae.toFixed(4)}; R²=${actual.metrics.r2.toFixed(4)}`, pass }; } },
      { name: "Model JSON MELBA dapat dimuat ulang", input: "Latih model, simpan sebagai JSON, lalu prediksi ulang baris data uji", expected: "Prediksi identik (selisih < 1e-9)", run: async () => { const csv = "budget,sales\n0,10\n10,20\n20,30\n30,40\n40,50\n50,60\n60,70\n70,80\n80,90\n90,100\n"; const trained = await analyzeCsv(new File([csv], "testing-model-json.csv", { type: "text/csv" }), { x_columns: '["budget"]', y_column: "sales", epochs: "300", solver: "adam" }); const reloaded = await predict(trained.model, trained.predictions.map((row) => [row.row * 10])); const gap = Math.max(...reloaded.predictions.map((value, index) => Math.abs(value - trained.predictions[index].predicted))); const pass = trained.model.format === "melba-model" && gap < 1e-9; return { name: "Model JSON MELBA dapat dimuat ulang", input: "Latih model, simpan sebagai JSON, lalu prediksi ulang baris data uji", expected: "Prediksi identik (selisih < 1e-9)", actual: `MELBA ${trained.model.melba_version}; selisih maksimum ${gap.toExponential(2)}`, pass }; } },
    ];
    const run = async (testCase: (typeof cases)[number]) => {
      try { return await testCase.run(); }
      catch (caught) { return { name: testCase.name, input: testCase.input, expected: testCase.expected, actual: "Permintaan pengujian gagal", pass: false, error: caught instanceof Error ? caught.message : "Kesalahan API tidak diketahui" }; }
    };
    try {
      const results = await Promise.all(cases.map(run));
      setTests(results);
      setCompleted(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pengujian gagal dijalankan.");
    } finally {
      setBusy(false);
    }
  }
  const passed = tests.filter((test) => test.pass).length;
  const failed = tests.length - passed;
  return <div className="page-stack"><PageTitle eyebrow="PENGUJIAN INTERAKTIF" title="Lab Pengujian" description="Memastikan hasil hitungan aplikasi benar dengan membandingkannya dengan jawaban yang sudah dihitung terpisah." /><div className="testing-layout"><Card className="testing-controls"><div className="card-heading"><div><span className="card-step">KONFIGURASI PENGUJIAN</span><h2>Pilih mode pengujian</h2></div></div><div className="mode-toggle"><button className={mode === "demo" ? "mode-active" : ""} onClick={() => setMode("demo")}>Mode demo</button><button className={mode === "custom" ? "mode-active" : ""} onClick={() => setMode("custom")}>Mode khusus</button></div><div className="mode-explain"><div className={mode === "demo" ? "mode-explain-active" : ""}><b>Mode demo</b><p>Memakai angka contoh yang sudah disiapkan. Tinggal klik jalankan untuk melihat semua pengujian.</p></div><div className={mode === "custom" ? "mode-explain-active" : ""}><b>Mode khusus</b><p>Anda mengisi sendiri biaya, harga jual, dan jumlah produksi untuk diuji. Pengujian lain tetap memakai angka contoh.</p></div></div>{mode === "custom" && <div className="form-grid custom-test-fields"><NumberField label="Biaya tetap · FC (Rp)" value={fixedCost} min={0} step={100000} onChange={setFixedCost} /><NumberField label="Biaya variabel · v (Rp)" value={variableCost} min={0} step={1000} onChange={setVariableCost} /><NumberField label="Harga jual · P (Rp)" value={price} min={0} step={1000} onChange={setPrice} /><NumberField label="Kuantitas · Q" value={quantity} min={0} onChange={setQuantity} /></div>}<div className="test-list">{["Biaya · Pendapatan · Profit", "Keseimbangan pasar", "Elastisitas harga", "Biaya marginal", "Optimasi profit berbatas", "Domain elastisitas tidak valid", "Demo regresi dengan hold-out", "Model JSON MELBA dapat dimuat ulang"].map((item) => <div key={item}><span><Check size={13} /></span>{item}</div>)}</div><Button className="wide-button" onClick={runTests} disabled={busy}>{busy ? <><LoaderCircle className="spin" size={15} /> Menjalankan rangkaian pengujian…</> : <><Play size={15} /> Jalankan {mode === "demo" ? "demo" : "khusus"} pengujian</>}</Button>{error && <Notice tone="error">{error}</Notice>}</Card><Card className="test-results-card"><div className="card-heading"><div><span className="card-step">HASIL API LANGSUNG</span><h2>Hasil pengujian</h2></div>{completed && <span className={`test-summary ${failed ? "has-failures" : ""}`}>{passed}/{tests.length} lulus</span>}</div>{!completed && <div className="empty-state"><span><FlaskConical size={22} /></span><h3>Belum ada pengujian</h3><p>Kasus uji memanggil backend aktif, bukan menggunakan angka hasil tetap.</p></div>}{completed && <><div className="test-summary-strip"><span><i className="pass-dot" /> {passed} lulus</span><span><i className="fail-dot" /> {failed} gagal</span></div><div className="test-case-list">{tests.map((test) => <div className="test-case" key={test.name}><span className={`test-status ${test.pass ? "pass" : "fail"}`}>{test.pass ? <Check size={12} /> : <X size={12} />}</span><div className="test-case-body"><b>{test.name}</b><small>INPUT · {test.input}</small><small>NILAI HARAPAN · {test.expected}</small><small>HASIL AKTUAL · {test.actual}</small>{test.error && <small className="test-error">{test.error}</small>}</div><span className={`test-word ${test.pass ? "pass" : "fail"}`}>{test.pass ? "LULUS" : "GAGAL"}</span></div>)}</div><p className="test-footnote">Nilai harapan matematika dihitung secara independen dari endpoint API. Pemeriksaan regresi memastikan pemisahan data uji dan respons metrik; skor bukan ambang akurasi.</p></>}</Card></div></div>;
}

type PricingMethod = BusinessPricingResult["pricing_goal"]["method"];

type PricingForm = {
  product_name: string;
  fixed_rent: string;
  fixed_labor: string;
  fixed_utilities: string;
  fixed_equipment: string;
  fixed_other: string;
  variable_materials: string;
  variable_production: string;
  variable_labor: string;
  variable_packaging: string;
  variable_shipping: string;
  variable_other: string;
  planned_production_units: string;
  target_sales_units: string;
  selling_price: string;
  pricing_method: PricingMethod;
  pricing_target: string;
  similar_price_low: string;
  similar_price_high: string;
  acceptable_price_low: string;
  acceptable_price_high: string;
  competitor_price: string;
  scenario_variable_cost_increase_percent: string;
  scenario_selling_price_change_percent: string;
};

type PricingTextKey = Exclude<keyof PricingForm, "pricing_method">;

const initialPricingForm: PricingForm = {
  product_name: "Produk Contoh",
  fixed_rent: "1000000",
  fixed_labor: "0",
  fixed_utilities: "0",
  fixed_equipment: "0",
  fixed_other: "0",
  variable_materials: "5000",
  variable_production: "0",
  variable_labor: "0",
  variable_packaging: "500",
  variable_shipping: "0",
  variable_other: "0",
  planned_production_units: "100",
  target_sales_units: "100",
  selling_price: "25000",
  pricing_method: "margin",
  pricing_target: "25",
  similar_price_low: "",
  similar_price_high: "",
  acceptable_price_low: "",
  acceptable_price_high: "",
  competitor_price: "",
  scenario_variable_cost_increase_percent: "10",
  scenario_selling_price_change_percent: "0",
};

const pricingMethods: { value: PricingMethod; label: string }[] = [
  { value: "markup", label: "Markup atas HPP (%)" },
  { value: "margin", label: "Margin dari harga jual (%)" },
  { value: "profit_per_unit", label: "Target laba per unit (Rp)" },
  { value: "total_profit", label: "Target laba total (Rp)" },
];

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function formatRupiah(value: number | null | undefined) {
  return value == null ? "—" : rupiahFormatter.format(value);
}

function isPricingMethod(value: string): value is PricingMethod {
  return pricingMethods.some((method) => method.value === value);
}

function BusinessPricing() {
  const [values, setValues] = useState(initialPricingForm);
  const [targetMarket, setTargetMarket] = useState("Masyarakat umum");
  const [result, setResult] = useState<BusinessPricingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const updateText = (key: PricingTextKey, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  const requiredNumber = (raw: string, label: string) => {
    if (!raw.trim()) throw new Error(`${label} wajib diisi.`);
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error(`${label} harus berupa angka yang valid.`);
    return value;
  };

  const optionalNumber = (raw: string, label: string) => {
    if (!raw.trim()) return null;
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error(`${label} harus berupa angka yang valid.`);
    return value;
  };

  const costNumber = (raw: string, label: string) =>
    raw.trim() ? optionalNumber(raw, label) : 0;

  const optionalInteger = (raw: string, label: string) => {
    const value = optionalNumber(raw, label);
    if (value !== null && (!Number.isInteger(value) || value < 0)) {
      throw new Error(`${label} harus berupa bilangan bulat nol atau lebih.`);
    }
    return value;
  };

  async function calculate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (!values.product_name.trim()) throw new Error("Nama produk wajib diisi.");
      const payload = {
        product_name: values.product_name.trim(),
        target_market: targetMarket.trim() || null,
        fixed_rent: costNumber(values.fixed_rent, "Biaya sewa"),
        fixed_labor: costNumber(values.fixed_labor, "Gaji tetap"),
        fixed_utilities: costNumber(values.fixed_utilities, "Biaya utilitas"),
        fixed_equipment: costNumber(values.fixed_equipment, "Biaya peralatan dan penyusutan"),
        fixed_other: costNumber(values.fixed_other, "Biaya tetap lainnya"),
        variable_materials: costNumber(values.variable_materials, "Biaya bahan"),
        variable_production: costNumber(values.variable_production, "Biaya produksi per unit"),
        variable_labor: costNumber(values.variable_labor, "Upah borongan per unit"),
        variable_packaging: costNumber(values.variable_packaging, "Biaya kemasan"),
        variable_shipping: costNumber(values.variable_shipping, "Biaya pengiriman"),
        variable_other: costNumber(values.variable_other, "Biaya variabel lainnya"),
        planned_production_units: requiredNumber(values.planned_production_units, "Rencana produksi"),
        target_sales_units: optionalInteger(values.target_sales_units, "Target penjualan"),
        selling_price: optionalNumber(values.selling_price, "Harga jual"),
        pricing_method: values.pricing_method,
        pricing_target: optionalNumber(values.pricing_target, "Target harga"),
        similar_price_low: optionalNumber(values.similar_price_low, "Batas bawah harga produk sejenis"),
        similar_price_high: optionalNumber(values.similar_price_high, "Batas atas harga produk sejenis"),
        acceptable_price_low: optionalNumber(values.acceptable_price_low, "Batas bawah harga terjangkau"),
        acceptable_price_high: optionalNumber(values.acceptable_price_high, "Batas atas harga terjangkau"),
        competitor_price: optionalNumber(values.competitor_price, "Harga pesaing"),
        scenario_variable_cost_increase_percent: optionalNumber(
          values.scenario_variable_cost_increase_percent,
          "Perubahan biaya variabel",
        ),
        scenario_selling_price_change_percent: optionalNumber(
          values.scenario_selling_price_change_percent,
          "Perubahan harga jual",
        ),
      };
      if (
        !Number.isInteger(payload.planned_production_units)
        || payload.planned_production_units < 1
        || payload.planned_production_units > 1_000_000
      ) {
        throw new Error("Rencana produksi harus berupa bilangan bulat antara 1 dan 1.000.000 unit.");
      }
      const response = await postEconomics<BusinessPricingResult>("business-pricing", payload);
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : caught instanceof Error ? caught.message : "Perhitungan gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  const numberField = (
    label: string,
    key: PricingTextKey,
    options: { optional?: boolean; step?: number; hint?: string; max?: number } = {},
  ) => (
    <label className="field-label" key={key}>
      {label}{options.optional && <small>Opsional</small>}
      {options.hint && <small>{options.hint}</small>}
      <input
        className="field-control"
        type="number"
        min={key === "scenario_selling_price_change_percent" ? -99 : 0}
        max={options.max}
        step={options.step ?? 1}
        required={!options.optional}
        value={values[key]}
        onChange={(event) => updateText(key, event.target.value)}
      />
    </label>
  );

  const targetProfit = result?.target_profit;
  const breakEven = result?.break_even;
  const projection = result?.projection;
  const chartData = useMemo(() => result?.curve ?? [], [result]);
  const breakEvenSummary = !breakEven
    ? ""
    : breakEven.status === "price_missing"
      ? "Masukkan harga jual saat ini untuk menghitung BEP."
      : breakEven.status === "no_positive_contribution"
        ? "Harga jual harus lebih tinggi daripada biaya variabel per unit agar setiap penjualan membantu menutup biaya tetap."
        : `BEP tepat berada di ${Number(breakEven.units_exact).toLocaleString("id-ID", { maximumFractionDigits: 2 })} unit. Untuk mencapai atau melewati titik impas, rencanakan penjualan minimal ${Number(breakEven.units_to_sell).toLocaleString("id-ID")} unit.`;
  const targetProfitSummary = !targetProfit || targetProfit.status === "not_requested"
    ? null
    : targetProfit.status === "available"
      ? `Untuk mencapai target laba ${formatRupiah(result?.pricing_goal.target)} pada harga jual saat ini, diperlukan ${Number(targetProfit.units_to_sell).toLocaleString("id-ID")} unit terjual.`
      : targetProfit.status === "selling_price_required"
        ? "Masukkan harga jual saat ini untuk menghitung jumlah unit yang diperlukan bagi target laba."
        : "Harga jual saat ini tidak lebih tinggi daripada biaya variabel per unit, sehingga target laba tidak dapat dicapai.";

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="ALAT BANTU USAHA KECIL"
        title="BEP & Harga Jual"
        description="Hitung modal per produk (HPP), jumlah yang harus terjual agar tidak rugi, dan harga jual yang sesuai target untung."
      />
      <div className="pricing-layout">
        <Card className="pricing-form-card">
          <form onSubmit={calculate}>
            <div className="card-heading">
              <div><span className="card-step">ASUMSI USAHA</span><h2>Data produk dan biaya</h2></div>
            </div>
            <label className="field-label pricing-product-field">
              Nama produk
              <input className="field-control" type="text" maxLength={120} required value={values.product_name} onChange={(event) => updateText("product_name", event.target.value)} />
            </label>
            <label className="field-label pricing-product-field">
              Target pasar
              <small>Contoh: mahasiswa, masyarakat umum, atau konsumen menengah ke atas.</small>
              <input className="field-control" type="text" maxLength={120} value={targetMarket} placeholder="Contoh: mahasiswa" onChange={(event) => setTargetMarket(event.target.value)} />
            </label>
            <div className="pricing-section-title"><b>Biaya tetap per periode</b><small>Biaya yang relatif tidak berubah mengikuti jumlah produk. Kolom boleh dikosongkan jika tidak ada.</small></div>
            <div className="form-grid">
              {numberField("Sewa / tempat (Rp)", "fixed_rent", { optional: true, hint: "Biaya sewa tempat usaha per periode, misalnya per bulan." })}
              {numberField("Gaji tetap (Rp)", "fixed_labor", { optional: true, hint: "Gaji bulanan karyawan yang dibayar berapa pun jumlah produksinya." })}
              {numberField("Listrik dan utilitas (Rp)", "fixed_utilities", { optional: true, hint: "Tagihan rutin seperti listrik, air, dan internet." })}
              {numberField("Penyusutan peralatan (Rp)", "fixed_equipment", { optional: true, hint: "Harga alat dibagi lama pemakaiannya. Contoh: mesin Rp 12.000.000 dipakai 12 bulan = Rp 1.000.000 per bulan." })}
              {numberField("Biaya tetap lainnya (Rp)", "fixed_other", { optional: true, hint: "Contoh: cicilan, iuran, atau langganan aplikasi." })}
            </div>
            <div className="pricing-section-title"><b>Biaya variabel per unit</b><small>Biaya yang dikeluarkan untuk setiap unit yang dibuat atau dijual. Kolom boleh dikosongkan jika tidak ada.</small></div>
            <div className="form-grid">
              {numberField("Bahan baku per unit (Rp)", "variable_materials", { optional: true, hint: "Bahan utama untuk membuat satu produk." })}
              {numberField("Biaya produksi per unit (Rp)", "variable_production", { optional: true, hint: "Biaya proses membuat satu produk, misalnya gas atau listrik mesin." })}
              {numberField("Upah borongan per unit (Rp)", "variable_labor", { optional: true, hint: "Upah yang dibayar per produk jadi, misalnya Rp 2.000 per potong. Gaji bulanan masuk ke Gaji tetap." })}
              {numberField("Kemasan per unit (Rp)", "variable_packaging", { optional: true, hint: "Plastik, kotak, atau label untuk satu produk." })}
              {numberField("Pengiriman per unit (Rp)", "variable_shipping", { optional: true, hint: "Ongkos kirim per produk jika ditanggung penjual." })}
              {numberField("Biaya variabel lainnya (Rp)", "variable_other", { optional: true, hint: "Contoh: potongan admin marketplace per penjualan." })}
            </div>
            <div className="pricing-section-title"><b>Produksi, penjualan, dan target harga</b><small>HPP membagi biaya tetap sesuai rencana kapasitas produksi.</small></div>
            <div className="form-grid">
              {numberField("Rencana produksi (unit)", "planned_production_units", { step: 1 })}
              {numberField("Target penjualan (unit)", "target_sales_units", { optional: true, step: 1 })}
              {numberField("Harga jual saat ini per unit (Rp)", "selling_price", { optional: true })}
              <label className="field-label">
                Metode target harga
                <select
                  className="field-control"
                  value={values.pricing_method}
                  onChange={(event) => {
                    const selectedMethod = event.target.value;
                    if (isPricingMethod(selectedMethod)) {
                      setValues((current) => ({ ...current, pricing_method: selectedMethod }));
                    }
                  }}
                >
                  {pricingMethods.map((method) => <option value={method.value} key={method.value}>{method.label}</option>)}
                </select>
              </label>
              {numberField(
                pricingMethods.find((method) => method.value === values.pricing_method)?.label ?? "Target harga",
                "pricing_target",
                { step: values.pricing_method === "markup" || values.pricing_method === "margin" ? 0.1 : 1000, max: values.pricing_method === "margin" ? 99.99 : undefined },
              )}
            </div>
            <div className="pricing-section-title"><b>Acuan harga yang Anda ketahui</b><small>Opsional; bukan pencarian data pasar otomatis.</small></div>
            <div className="form-grid">
              {numberField("Harga produk sejenis terendah (Rp)", "similar_price_low", { optional: true })}
              {numberField("Harga produk sejenis tertinggi (Rp)", "similar_price_high", { optional: true })}
              {numberField("Harga terjangkau terendah (Rp)", "acceptable_price_low", { optional: true })}
              {numberField("Harga terjangkau tertinggi (Rp)", "acceptable_price_high", { optional: true })}
              {numberField("Harga pesaing (Rp)", "competitor_price", { optional: true })}
            </div>
            <div className="pricing-section-title"><b>Uji perubahan asumsi</b><small>Bandingkan laba jika biaya atau harga berubah.</small></div>
            <div className="form-grid">
              {numberField("Kenaikan biaya variabel (%)", "scenario_variable_cost_increase_percent", { optional: true, step: 0.1 })}
              {numberField("Perubahan harga jual (%)", "scenario_selling_price_change_percent", { optional: true, step: 0.1 })}
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? <><LoaderCircle className="spin" size={15} /> Menghitung…</> : <><Activity size={15} /> Hitung BEP dan harga</>}
            </Button>
          </form>
        </Card>
        <div className="pricing-results">
          <Card className="pricing-result-card">
            <div className="card-heading">
              <div><span className="card-step">HASIL KALKULASI</span><h2>{result ? result.product_name : "Ringkasan usaha"}</h2></div>
              <span className="source-badge"><span /> API MELBA</span>
            </div>
            {error && <Notice tone="error">{error}</Notice>}
            {!result && !error && <div className="empty-state"><span><BriefcaseBusiness size={21} /></span><h3>Siap menghitung</h3><p>Isi biaya dan rencana usaha. Semua hasil akan dihitung oleh backend dari input tersebut.</p></div>}
            {result && <>
              <div className="econ-hero-result">
                <small>{projection?.profit == null ? "PROYEKSI LABA · MASUKKAN HARGA JUAL" : projection.profit >= 0 ? "PROYEKSI LABA" : "PROYEKSI RUGI"}</small>
                <b className={projection?.profit != null && projection.profit < 0 ? "loss-value" : ""}>{formatRupiah(projection?.profit)}</b>
                <span>Untuk {Number(projection?.sales_units).toLocaleString("id-ID")} unit terjual pada harga {formatRupiah(projection?.selling_price)} per unit.</span>
              </div>
              <div className="econ-number-grid">
                <ResultStat label="HPP per unit" value={formatRupiah(result.cost_per_unit)} />
                <ResultStat label="BEP · unit" value={breakEven?.units_to_sell == null ? "Belum tersedia" : `${Number(breakEven.units_to_sell).toLocaleString("id-ID")} unit`} />
                <ResultStat label="Harga impas · target penjualan" value={formatRupiah(result.minimum_price)} />
              </div>
              <div className="econ-number-grid">
                <ResultStat label="Total biaya tetap" value={formatRupiah(result.fixed_cost_total)} />
                <ResultStat label="Total biaya variabel · rencana produksi" value={formatRupiah(result.variable_cost_total_at_planned_production)} />
                <ResultStat label="Biaya variabel per unit" value={formatRupiah(result.variable_cost_per_unit)} />
              </div>
              {result.target_market && <p className="chart-caption">Segmen pasar yang Anda masukkan: {result.target_market}. Acuan ini hanya memberi konteks; perhitungan harga pasar tetap memakai angka yang Anda berikan.</p>}
              <div className="result-formula-block">
                <small>HARGA POKOK PRODUKSI · HPP</small>
                <FormulaLine math={`\\text{HPP} = \\frac{\\text{biaya tetap}}{\\text{rencana produksi}} + \\text{biaya variabel per unit}`} />
                <FormulaLine math={`\\text{HPP} = \\frac{${texRupiah(result.fixed_cost_total)}}{${texNumber(result.planned_production_units)}} + ${texRupiah(result.variable_cost_per_unit)} = ${texRupiah(result.cost_per_unit)}`} />
                <small>TITIK IMPAS · BEP</small>
                <FormulaLine math={`\\text{BEP unit} = \\frac{\\text{biaya tetap}}{\\text{harga jual} - \\text{biaya variabel per unit}}`} />
                {breakEven?.status === "available" && projection?.selling_price != null && <>
                  <FormulaLine math={`\\text{BEP unit} = \\frac{${texRupiah(result.fixed_cost_total)}}{${texRupiah(projection.selling_price)} - ${texRupiah(result.variable_cost_per_unit)}} = ${texNumber(Number(breakEven.units_exact))}\\ \\text{unit}`} />
                  <FormulaLine math={`\\text{BEP rupiah} = ${texNumber(Number(breakEven.units_exact))} \\times ${texRupiah(projection.selling_price)} = ${texRupiah(breakEven.revenue_exact)}`} />
                </>}
                <div className="interpretation-box">{breakEven?.status === "available"
                  ? <>Anda perlu menjual minimal <b>{Number(breakEven.units_to_sell).toLocaleString("id-ID")} unit</b> (sekitar {formatRupiah(breakEven.revenue_to_break_even)}) agar tidak rugi. Setiap unit yang terjual menyisakan {formatRupiah(breakEven.unit_contribution)} setelah dikurangi biaya variabel, dan sisa inilah yang dipakai untuk menutup biaya tetap. Penjualan setelah titik impas menjadi keuntungan.</>
                  : breakEvenSummary}</div>
                {targetProfitSummary && <div className="interpretation-box">{targetProfitSummary}</div>}
              </div>
              <div className="pricing-option-grid">
                {result.price_options.map((option) => (
                  <div className={`pricing-option ${option.below_minimum ? "pricing-option-warning" : ""}`} key={option.name}>
                    <small>{option.name}</small>
                    <b>{formatRupiah(option.price)}</b>
                    <span>{option.below_minimum ? "Di bawah harga impas pada target penjualan" : `Proyeksi laba: ${formatRupiah(option.projected_profit)}`}</span>
                  </div>
                ))}
              </div>
              {result.market_reference && <p className="chart-caption">Acuan Rp {Number(result.market_reference.price).toLocaleString("id-ID")} berasal dari {result.market_reference.source}, bukan data eksternal.</p>}
              {result.market_reference?.below_minimum && <Notice tone="error">Acuan harga yang dimasukkan berada di bawah harga impas untuk target penjualan. Dengan asumsi biaya ini, harga tersebut berisiko menghasilkan kerugian.</Notice>}
              {result.target_sales_units > result.planned_production_units && <Notice tone="info">Target penjualan melebihi rencana produksi. Proyeksi menghitung biaya variabel untuk jumlah penjualan yang dimasukkan, tetapi kapasitas tambahannya belum diverifikasi.</Notice>}
              {breakEven?.exceeds_planned_capacity && <Notice tone="info">BEP memerlukan {Number(breakEven.units_to_sell).toLocaleString("id-ID")} unit, melebihi rencana produksi {result.planned_production_units.toLocaleString("id-ID")} unit.</Notice>}
              {targetProfit?.status === "available" && targetProfit.exceeds_planned_capacity && <Notice tone="info">Untuk mencapai target laba pada harga jual saat ini diperlukan {Number(targetProfit.units_to_sell).toLocaleString("id-ID")} unit, melebihi kapasitas yang direncanakan.</Notice>}
              {result.scenario.active && <div className="pricing-scenario">
                <div className="card-heading"><div><span className="card-step">SIMULASI SKENARIO</span><h3>Proyeksi setelah perubahan</h3></div></div>
                <div className="econ-number-grid">
                  <ResultStat label="HPP skenario" value={formatRupiah(result.scenario.cost_per_unit)} />
                  <ResultStat label="Harga jual skenario" value={formatRupiah(result.scenario.selling_price)} />
                  <ResultStat label="Laba skenario" value={formatRupiah(result.scenario.projected_profit)} />
                </div>
                {result.scenario.break_even.status === "no_positive_contribution" && <div className="interpretation-box">Pada skenario ini, harga jual tidak menutup biaya variabel per unit sehingga BEP tidak dapat dicapai.</div>}
              </div>}
              <div className="econ-number-grid">
                <ResultStat label="Pendapatan proyeksi" value={formatRupiah(projection?.revenue)} />
                <ResultStat label="Total biaya proyeksi" value={formatRupiah(projection?.total_cost)} />
                <ResultStat label="Margin laba proyeksi" value={projection?.margin_percent == null ? "—" : `${projection.margin_percent.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`} />
              </div>
              <div className="chart-container econ-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quantity" type="number" tick={{ fontSize: 10 }} label={{ value: "Unit terjual", position: "insideBottom", offset: -3, fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(value) => `${Number(value).toLocaleString("id-ID")}`} />
                    <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                    <Legend />
                    <ReferenceLine y={0} stroke="#8796aa" strokeDasharray="4 4" />
                    <Line dataKey="profit" name="Laba berdasarkan input" stroke="#2563eb" dot={false} strokeWidth={2} />
                    {result.scenario.active && <Line dataKey="scenario_profit" name="Laba skenario" stroke="#06b6d4" dot={false} strokeWidth={2} />}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <ChartGuide points={[
                "Sumbu bawah adalah jumlah unit terjual, sumbu kiri adalah laba dalam rupiah.",
                "Garis biru menunjukkan laba Anda pada setiap jumlah penjualan. Bagian di bawah garis putus-putus (nol) berarti rugi, di atasnya berarti untung.",
                breakEven?.status === "available" ? `Garis biru memotong garis nol di sekitar ${Number(breakEven.units_exact).toLocaleString("id-ID", { maximumFractionDigits: 2 })} unit. Itulah titik impas (BEP).` : "Jika garis biru tidak pernah melewati nol, harga jual belum cukup untuk menutup biaya.",
                result.scenario.active ? "Garis toska adalah laba pada skenario perubahan biaya atau harga. Jika berada di bawah garis biru, skenario tersebut menurunkan laba." : null,
              ]} />
            </>}
          </Card>
        </div>
      </div>
      <Notice tone="info">HPP mengalokasikan seluruh biaya tetap ke rencana produksi. BEP hanya tersedia jika harga jual lebih tinggi daripada biaya variabel per unit. Markup dan margin berbeda; semua hasil bergantung pada asumsi biaya, kapasitas, serta harga yang dimasukkan.</Notice>
    </div>
  );
}

function About() {
  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="INFORMASI PROYEK"
        title="Tentang MELBA"
        description="Latar belakang, manfaat, sasaran pengguna, dan batasan aplikasi pembelajaran ini."
        action={<a className="version-chip" href="https://github.com/NezzyGremory/MELBA" target="_blank" rel="noreferrer"><Github size={14} /> Buka repositori <ExternalLink size={12} /></a>}
      />
      <Card className="about-hero">
        <img className="about-monogram" src={melbaLogo} alt="Logo MELBA" />
        <div>
          <span className="card-step">ALGORITMA BERBASIS PEMBELAJARAN MATEMATIKA BISNIS</span>
          <h2>Membawa matematika bisnis lebih dekat ke keputusan usaha.</h2>
          <p>Usaha kecil kerap menentukan harga dari perkiraan, padahal biaya, kapasitas, dan target penjualan perlu dihitung bersama. MELBA menjadi ruang belajar untuk melihat hubungan tersebut melalui rumus yang transparan, input yang dapat diubah, dan hasil yang bisa diperiksa.</p>
        </div>
      </Card>
      <div className="about-grid">
        <Card>
          <span className="about-card-icon"><BookOpen size={18} /></span>
          <h3>Tujuan dan manfaat</h3>
          <p>Membantu mahasiswa memahami penerapan matematika bisnis sekaligus memberi pemilik usaha kecil alat untuk menghitung HPP, BEP, harga jual, dan proyeksi laba berdasarkan biaya serta rencana produksi mereka.</p>
        </Card>
        <Card>
          <span className="about-card-icon"><BriefcaseBusiness size={18} /></span>
          <h3>Sasaran pengguna</h3>
          <ul className="about-list">
            <li>Mahasiswa yang mempelajari matematika bisnis.</li>
            <li>Pelaku UMKM yang ingin memahami biaya dan harga.</li>
            <li>Pengajar yang membutuhkan bahan demonstrasi interaktif.</li>
          </ul>
        </Card>
        <Card>
          <span className="about-card-icon"><Code2 size={18} /></span>
          <h3>Analisis dan batasan</h3>
          <p>Frontend React + TypeScript menggunakan REST API FastAPI dan library MELBA. Regression Studio tetap memakai data historis yang diunggah pengguna; hasil prediksi bukan kepastian, dan angka pasar hanya berasal dari asumsi yang dimasukkan.</p>
        </Card>
      </div>
      <Card>
        <div className="card-heading">
          <div><span className="card-step">MULAI MENJELAJAHI</span><h2>Perangkat pembelajaran MELBA</h2></div>
        </div>
        <div className="quick-grid">
          <Link to="/app/pricing" className="quick-link"><span><BriefcaseBusiness size={17} /></span><b>Hitung BEP & harga jual</b><ArrowUpRight size={14} /></Link>
          <Link to="/app/economics" className="quick-link"><span><Calculator size={17} /></span><b>Jelajahi fungsi bisnis</b><ArrowUpRight size={14} /></Link>
          <Link to="/app/regression" className="quick-link"><span><BrainCircuit size={17} /></span><b>Analisis data historis</b><ArrowUpRight size={14} /></Link>
        </div>
      </Card>
      <Card className="team-card">
        <div><span className="card-step">TIM PENGEMBANG</span><h2>Kelompok pengembang</h2><p>Anggota tim dan kontribusi dalam pengembangan MELBA.</p></div>
        <div className="team-members">{teamMembers.map((member) => <article className="team-member" key={member.name}><img className="team-member-photo" src={member.photo} alt={`Foto ${member.name}`} /><div className="team-member-info"><b>{member.name}</b><span>{member.role}</span><p>{member.contribution}</p></div></article>)}</div>
      </Card>
      <div className="about-bottom-links">
        <a href="https://github.com/NezzyGremory/MELBA" target="_blank" rel="noreferrer"><Github size={16} /> Repositori sumber <ArrowUpRight size={14} /></a>
        <a href="https://github.com/NezzyGremory/MELBA/tree/main/docs" target="_blank" rel="noreferrer"><BookOpen size={16} /> Dokumentasi library <ArrowUpRight size={14} /></a>
        <a href="https://colab.research.google.com/github/NezzyGremory/MELBA/blob/main/notebooks/MELBA_demo.ipynb" target="_blank" rel="noreferrer"><Boxes size={16} /> Demo Google Colab <ArrowUpRight size={14} /></a>
      </div>
      <Notice tone="info">Kalkulator BEP dan harga jual memakai biaya, kapasitas, serta asumsi harga yang Anda masukkan. Acuan pasar bukan data eksternal; hasilnya membantu belajar dan tidak menjamin penjualan atau keuntungan.</Notice>
    </div>
  );
}

function NotFound() {
  return <div className="not-found"><span>404 / HALAMAN TIDAK DITEMUKAN</span><h1>Halaman tidak ditemukan.</h1><Link to="/app">Kembali ke Workspace <ArrowRight size={15} /></Link></div>;
}

export default function App() {
  return <Routes><Route path="/" element={<Landing />} /><Route path="/app" element={<AppShell />}><Route index element={<Overview />} /><Route path="regression" element={<RegressionStudio />} /><Route path="economics" element={<EconomicCalculator />} /><Route path="pricing" element={<BusinessPricing />} /><Route path="formulas" element={<Formulas />} /><Route path="testing" element={<TestingLab />} /><Route path="about" element={<About />} /></Route><Route path="*" element={<NotFound />} /></Routes>;
}
