"""Training questions for the Fine-tuning module, written by hand so none overlaps the golden set.

Each question is labelled with the guide section that answers it, or TIDAK ADA when the guide does not
cover it. Writes data/finetune/train.jsonl.

    python scripts/precompute/finetune_data.py
"""

import json
S = {
 "KP": "Kata pengantar",
 "A": "BAB I | A. Registrasi Mahasiswa", "B": "BAB I | B. KARTU TANDA MAHASISWA", "C": "BAB I | C. Nomor Induk Mahasiswa (NIM)",
 "D": "BAB I | D. Beban dan Masa Studi", "E": "BAB I | E. Kalender Akademik", "F": "BAB I | F. Status Aktif",
 "G": "BAB I | G. Status Non-aktif (N)", "H": "BAB I | H. Status Cuti Akademik", "I": "BAB I | I. Status Undur Diri",
 "J": "BAB I | J. Mutasi", "K": "BAB I | K. Status Drop Out (DO) / Putus Studi", "L": "BAB I | L. Defer / Tunda kuliah",
 "2A": "BAB II | A. Penetapan Kelulusan", "2B": "BAB II | B. Yudisium", "2C": "BAB II | C. Wisuda",
 "2D": "BAB II | D. Ijazah, Transkrip Akademik, dan Surat Keterangan Pendamping Ijazah", "2E": "BAB II | E. Pelaporan Status Kelulusan",
 "2F": "BAB II | F. Gelar", "2G": "BAB II | G. Penghargaan", "2H": "BAB II | H. Etika Akademik", "X": "TIDAK ADA",
}
Q = {
 "KP": ["Apa saja isi buku pedoman administrasi akademik ini secara garis besar?", "Pedoman akademik ini diterbitkan untuk siapa saja?", "Direktorat mana yang menerbitkan buku pedoman ini?", "buku pedoman ini ngebahas apa aja sih?"],
 "A": ["Apa yang dimaksud dengan registrasi mahasiswa?", "Dokumen kesehatan apa yang harus diunggah calon mahasiswa baru saat daftar ulang?", "Apa yang dibayar mahasiswa baru saat registrasi administrasi?", "Dokumen apa saja yang bisa dicetak setelah registrasi mahasiswa baru selesai?", "daftar ulang mahasiswa lama itu ngapain aja?", "Kapan registrasi mahasiswa wajib dilakukan setiap semester?"],
 "B": ["Kapan KTM diberikan kepada mahasiswa baru?", "Berapa lama masa berlaku Kartu Tanda Mahasiswa?", "Siapa yang mencetak KTM?", "ambil KTM cetak di mana ya?", "Bagaimana jika data di KTM salah cetak?"],
 "C": ["Apa fungsi Nomor Induk Mahasiswa?", "Dua digit pertama NIM menunjukkan apa?", "Digit ke-9 sampai ke-11 pada NIM berarti apa?", "kode fakultas di NIM ada di digit berapa?", "Bagaimana susunan angka NIM di Unesa?"],
 "D": ["Berapa lama masa tempuh kurikulum program sarjana?", "Berapa beban belajar minimal program profesi?", "Berapa rentang sks untuk program magister?", "Berapa masa studi maksimal program magister?", "s1 di unesa paling lama boleh berapa tahun?", "Kapan mahasiswa berprestasi boleh mengambil 24 sks?"],
 "E": ["Kapan semester gasal dimulai?", "Kapan semester gasal berakhir?", "Apa fungsi kalender akademik?", "Satu tahun akademik terdiri dari semester apa saja?", "semester ganjil mulai bulan apa?"],
 "F": ["Apa syarat mahasiswa disebut berstatus aktif?", "Apa hak mahasiswa yang berstatus aktif?", "kalo udah registrasi administrasi sama akademik, statusnya jadi apa?", "Mahasiswa aktif berhak mendapatkan apa dari universitas?"],
 "G": ["Siapa saja yang dianggap berstatus non-aktif?", "Apakah semester non-aktif dihitung dalam masa studi?", "Bisakah mahasiswa non-aktif ikut kuliah?", "lupa bayar UKT dan ga ngajuin cuti, statusku jadi apa?", "Siapa yang memonitor mahasiswa berstatus non-aktif?"],
 "H": ["Apakah cuti akademik dihitung dalam masa studi?", "Berapa minimal sks yang sudah ditempuh untuk bisa cuti?", "Siapa yang menyetujui permohonan cuti di SIAKADU?", "Bolehkah cuti di semester terakhir masa studi?", "mau cuti karena sakit, perlu surat apa?", "Apa konsekuensi pembayaran UKT saat cuti akademik?"],
 "I": ["Apa alasan yang diterima untuk mengundurkan diri?", "Melalui sistem apa pengajuan undur diri dilakukan?", "Apa yang terjadi pada mata kuliah yang sudah diprogram saat undur diri?", "Undur diri ditetapkan dengan keputusan siapa?", "mau berhenti kuliah karena pindah kampus, prosedurnya gimana?"],
 "J": ["Apa yang dimaksud mutasi mahasiswa?", "Berapa semester minimal di kampus asal sebelum mutasi ke program sarjana?", "Berapa sks dan IPK minimal mutasi untuk program magister?", "Siapa yang melakukan tes bagi pemohon mutasi?", "pindah prodi dalam satu fakultas bisa ga?", "Apakah mahasiswa mutasi mendapat NIM baru?"],
 "K": ["Berapa IPK minimal di semester 2 agar tidak di-DO?", "Apa syarat DO di semester 4?", "Apakah mahasiswa yang dipenjara bisa di-DO?", "Kapan identifikasi mahasiswa yang akan di-DO dilakukan?", "ipk gw di bawah 2 pas semester 4, bahaya ga?", "Kepada siapa peringatan tertulis dikirimkan?"],
 "L": ["Apa yang dimaksud defer?", "Jenjang apa saja yang bisa mengajukan tunda kuliah?", "Siapa yang menandatangani surat balasan izin defer?", "Apakah defer bisa dipakai di semester kedua?", "keterima S2 jalur beasiswa tapi mau nunda masuk, bisa?"],
 "2A": ["Apa saja syarat untuk mendapatkan Surat Penetapan Kelulusan?", "Berapa nilai minimal untuk mata kuliah wajib umum agar lulus?", "Apakah boleh lulus dengan nilai E?", "Dokumen biodata apa yang diunggah untuk SPK?", "apakah penerbitan SPK dibatasi kuota yudisium?", "Di aplikasi apa persyaratan SPK dilengkapi?"],
 "2B": ["Apa yang dimaksud yudisium?", "Siapa yang menentukan kuota yudisium?", "Berapa skor TOEFL minimal untuk mahasiswa Jurusan Bahasa Inggris?", "Siapa yang menandatangani SK Yudisium?", "kuota yudisium belum penuh tapi tanggal tutup lewat, gimana?", "Apa isi Berita Acara Yudisium?"],
 "2C": ["Apa yang dimaksud wisuda?", "Apa warna jubah toga wisudawan?", "Seperti apa bentuk topi wisuda?", "Apa itu gordon wisudawan?", "setelah wisuda otomatis jadi anggota alumni ga?", "Bagaimana bentuk samir untuk lulusan S-2?"],
 "2D": ["Dalam bahasa apa ijazah Unesa ditulis?", "Apakah tanggal ijazah sama dengan tanggal lulus?", "Apa saja isi transkrip akademik?", "Siapa yang menandatangani SKPI?", "ijazah elektronik bisa diunduh di mana?", "Kapan mahasiswa boleh mengambil ijazah?"],
 "2E": ["Ke mana status kelulusan mahasiswa dilaporkan?", "Kapan status kelulusan dilaporkan ke PDDikti?", "Apa itu NINA dalam pelaporan kelulusan?", "status lulusku dilaporkan ke pddikti kapan?"],
 "2F": ["Apa gelar lulusan S-1 Pendidikan Matematika?", "Apa gelar lulusan S-1 Teknik Sipil?", "Apa gelar lulusan S-1 Desain Komunikasi Visual?", "Di mana gelar akademik ditempatkan pada nama?", "lulusan seni musik gelarnya apa?", "Apa gelar lulusan S-2 Pendidikan Bahasa Inggris?"],
 "2G": ["Siapa yang ditetapkan sebagai lulusan terbaik saat wisuda?", "Bagaimana cara menjadi Mahasiswa Berprestasi?", "Penghargaan untuk mahasiswa berprestasi internasional diatur di mana?", "sudah dua semester dan IPK bagus, bisa dapat beasiswa?"],
 "2H": ["Apa tujuan etika akademik?", "Apa sanksi bagi mahasiswa yang membagikan jawaban ujian ke teman?", "Apa akibat memalsukan dokumen administrasi akademik?", "ketahuan plagiat skripsi dapet nilai apa?", "Di mana pelanggaran etika akademik diatur lebih lanjut?"],
 "X": ["Berapa biaya kos di sekitar kampus Lidah Wetan?", "Bagaimana cara mendaftar UKM futsal?", "Kapan jadwal libur nasional tahun ini?", "Siapa dekan Fakultas Teknik sekarang?", "Bagaimana cara membuat email kampus?", "Berapa harga makanan di kantin?", "Apa syarat magang di BUMN?", "wifi kampus passwordnya apa?", "Bagaimana cara mengajukan beasiswa LPDP?", "Di mana lokasi poliklinik kampus?", "Berapa UKT prodi Pendidikan Matematika?", "Bagaimana prosedur peminjaman ruang seminar?", "Apa syarat lomba PKM tingkat nasional?", "jam operasional layanan akademik fakultas kapan?", "Bagaimana cara mengurus surat aktif kuliah untuk tunjangan orang tua?", "Apa saja ekstrakurikuler yang tersedia?", "Berapa kuota mahasiswa baru jalur mandiri?", "Berapa harga sewa jas di dekat kampus?", "Apa syarat menjadi asisten dosen?", "parkir motor mahasiswa di gedung mana?"],
}
rows = [{"question": q, "section": S[k]} for k, qs in Q.items() for q in qs]
with open("data/finetune/train.jsonl", "w", encoding="utf-8") as f:
    for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
import collections; print(len(rows), collections.Counter(r["section"] for r in rows).most_common(3))
