/**
 * Changelog data — update this file every release.
 *
 * Each entry has:
 * - version: semver string (e.g., "1.5.0")
 * - date: ISO date string (e.g., "2026-04-25")
 * - title: short release title
 * - changes: array of { type, description }
 *     type: 'feature' | 'improvement' | 'fix' | 'security'
 *
 * Entries should be ordered newest-first.
 */

export const CHANGELOG = [
  {
    version: '1.33.1',
    date: '2026-12-16',
    title: 'Pending Verification Split by Who Has to Act',
    changes: [
      { type: 'fix', description: 'The dashboard no longer shows plans that are still in a draft month as "pending verify". Plans marked Achieved but not yet scored are now split into "to grade" (the month is submitted, so they are in the admin grading queue) and "not submitted" (the department still has to submit the month before they can be graded). The Division Breakdown table gets a "Not submitted" column for the same reason' },
    ],
  },
  {
    version: '1.32.0',
    date: '2026-12-15',
    title: 'Tampilan Lebih Tenang dan Logo Werkudara',
    changes: [
      { type: 'feature', description: 'Logo resmi Werkudara Group kini tampil di tab browser, ikon aplikasi saat di-install, dan halaman login. Sebelumnya ikon ini kosong karena filenya belum ada' },
      { type: 'improvement', description: 'Kartu KPI di dashboard kini berlatar putih. Warna hanya dipakai untuk status (hijau, kuning, merah), dan Verified Completion Rate ditonjolkan dengan biru Werkudara. Nama kartu tidak lagi terpotong' },
      { type: 'improvement', description: 'Tombol utama memakai biru Werkudara, sedangkan tombol Export Excel dan Export PDF kini abu-abu netral. Merah hanya untuk aksi yang menghapus' },
      { type: 'improvement', description: 'Emoji di judul notifikasi, peringatan, dan filter dihapus atau diganti ikon. Bayangan dan gradasi dekoratif dikurangi' },
      { type: 'fix', description: 'Teks di label berwarna, tab yang tidak aktif, dan nama departemen di sidebar dibuat lebih kontras agar mudah dibaca' },
    ],
  },
  {
    version: '1.31.2',
    date: '2026-12-15',
    title: 'Lebih Mudah Dipakai dengan Keyboard dan Lebih Terbaca',
    changes: [
      { type: 'improvement', description: 'Semua jendela pop-up kini bisa ditutup dengan tombol Esc, fokus keyboard tetap di dalam jendela selama terbuka, dan kembali ke tombol pembukanya setelah ditutup. Bila ada konfirmasi di atas form, Esc menutup konfirmasinya dulu' },
      { type: 'improvement', description: 'Teks abu-abu dibuat lebih gelap dan teks terkecil naik ke 12px agar terbaca, termasuk angka di kartu KPI' },
      { type: 'improvement', description: 'Tombol ikon, dropdown filter, dan kolom tanggal kini punya nama yang dibacakan screen reader, dan semua tombol menampilkan kursor tangan' },
      { type: 'fix', description: 'Warna bar browser saat aplikasi dibuka di ponsel kini biru Werkudara, bukan hijau' },
    ],
  },
  {
    version: '1.31.1',
    date: '2026-12-14',
    title: 'Label Completion Rate Lebih Jelas',
    changes: [
      { type: 'improvement', description: 'Kartu hijau di dashboard berganti nama menjadi Verified Completion Rate, agar jelas bahwa angkanya hanya menghitung Achieved yang sudah diverifikasi admin. Rumusnya tidak berubah' },
      { type: 'improvement', description: 'Footer kartu yang sama sekarang menampilkan angka termasuk pending, misalnya "47.2% incl. 134 pending", sehingga selisih dengan kartu Achieved langsung terlihat' },
    ],
  },
  {
    version: '1.31.0',
    date: '2026-12-14',
    title: 'Bukti Not Achieved Bisa Dibuat Opsional',
    changes: [
      { type: 'feature', description: 'Toggle baru Require Evidence for Not Achieved di Settings → Scoring & Policies. Admin bisa mematikan kewajiban melampirkan bukti saat menandai rencana Not Achieved. Bawaannya tetap wajib' },
      { type: 'improvement', description: 'Form action plan dan petunjuk status menyesuaikan pengaturan ini: tanda wajib dan tombol simpan hanya menuntut bukti untuk Not Achieved bila toggle menyala. Achieved tetap selalu wajib bukti' },
    ],
  },
  {
    version: '1.30.0',
    date: '2026-11-18',
    title: 'AI Membaca Link OneDrive',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment kini membuka link OneDrive (1drv.ms) lewat akun Microsoft pembaca yang dihubungkan admin. Word, Excel, PowerPoint, PDF dan gambar dibaca isinya seperti file yang di-upload' },
      { type: 'feature', description: 'Untuk link folder OneDrive, AI membaca daftar file di dalamnya beserta isi hingga 3 file pertama yang bisa dibaca' },
      { type: 'feature', description: 'Kartu baru OneDrive Links di Settings → System: hubungkan akun pembaca dengan kode masuk Microsoft, lihat akun yang terhubung, putuskan, dan uji satu link sebelum dipakai' },
      { type: 'improvement', description: 'Alamat onedrive.live.com yang disalin dari address bar browser setelah membuka link 1drv kini juga terbaca. Alamat halaman yang bukan link share diberi catatan agar PIC memakai Share → Copy link' },
    ],
  },
  {
    version: '1.29.0',
    date: '2026-11-18',
    title: 'AI Membaca Link Google Drive dan SharePoint',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment kini membuka link Google Sheets, Google Slides, Google Docs dan file Google Drive yang dibagikan "Anyone with the link", lalu menilai isinya seperti file yang di-upload' },
      { type: 'feature', description: 'Link file SharePoint "Anyone with the link" (Word, Excel, PowerPoint, PDF, gambar) kini diunduh dan dibaca oleh AI' },
      { type: 'feature', description: 'Untuk link folder Google Drive, AI membaca daftar nama, jenis dan tanggal file di dalamnya, sehingga bisa menilai apakah evidence yang diminta ada di folder tersebut' },
      { type: 'improvement', description: 'Bila link tidak bisa dibuka, catatan Limitations menyebut alasannya: perlu login, link OneDrive pribadi, folder SharePoint, download diblokir, file lebih dari 10 MB, atau file sudah dihapus. Dengan begitu PIC tahu cara membagikan ulang evidence-nya' },
      { type: 'improvement', description: 'Link evidence lama yang hanya tersimpan di kolom Proof of Evidence kini ikut dibaca' },
    ],
  },
  {
    version: '1.28.0',
    date: '2026-11-18',
    title: 'AI Membaca Isi File Evidence',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment kini membaca isi file yang di-upload, tidak hanya namanya. PDF dan gambar (JPG, PNG, GIF, WebP) dibaca langsung oleh Claude bila provider Anthropic dipilih, termasuk scan dan foto dokumen' },
      { type: 'feature', description: 'Isi file Word (.docx), PowerPoint (.pptx) dan Excel (.xlsx) kini diambil sebagai teks dan dinilai oleh AI, baik lewat Anthropic maupun proxy. File Excel lama (.xls) masih dinilai dari namanya saja; simpan ulang sebagai .xlsx agar isinya terbaca' },
      { type: 'improvement', description: 'Bila AI tidak bisa membuka sebuah PDF atau gambar (rusak, terkunci password, terlalu besar), penilaian tetap berjalan dan catatan Limitations menyebut file mana yang hanya dinilai dari namanya' },
      { type: 'fix', description: 'Plan dengan file PDF atau gambar kini memakai hasil penilaian tersimpan bila evidence-nya tidak berubah. Sebelumnya setiap penilaian ulang selalu memanggil AI lagi dan memakan token' },
    ],
  },
  {
    version: '1.27.0',
    date: '2026-11-18',
    title: 'Pengaturan AI: API Key, Pilihan Model, dan Tes Koneksi',
    changes: [
      { type: 'feature', description: 'Admin kini bisa memilih provider AI (Anthropic langsung atau proxy seperti 9router) dan menyimpan API key-nya langsung dari Settings → System, tanpa membuka Supabase. Key disimpan terenkripsi di server dan setelah disimpan hanya tampil sebagai potongan awal dan akhirnya' },
      { type: 'feature', description: 'Fast Model dan Reasoning Model kini dipilih dari daftar model yang benar-benar bisa dipakai oleh key tersebut, tidak perlu mengetik nama model' },
      { type: 'feature', description: 'Tombol Test Connection mengirim satu permintaan singkat ke setiap model yang dipilih dan menunjukkan apakah berhasil, berapa lama, atau apa yang salah (key ditolak, model tidak tersedia, waktu habis)' },
      { type: 'fix', description: 'AI Evidence Assessment dan narasi Executive Report kini memakai Claude API secara langsung bila provider Anthropic dipilih. Sebelumnya permintaan dikirim dalam format proxy dengan key 9router, sehingga ditolak sebagai "Invalid Anthropic API Key"' },
      { type: 'security', description: 'API key tidak pernah disimpan di pengaturan sistem yang bisa dibaca semua pengguna, dan tidak pernah dikirim kembali ke browser' },
    ],
  },
  {
    version: '1.26.1',
    date: '2026-10-26',
    title: 'Alasan Gagal yang Lebih Jujur',
    changes: [
      { type: 'fix', description: 'Plan yang dilaporkan Achieved oleh departemen tetapi skornya di bawah target prioritas saat dinilai reviewer kini tercatat sebagai "Below Verification Target", bukan "Unspecified". Untuk Jan–Apr 2026, ini menjelaskan semua 110 plan yang sebelumnya tidak beralasan' },
      { type: 'feature', description: 'Saat reviewer memilih Carry Over atau Drop untuk plan yang skornya di bawah target, modal penilaian kini meminta alasan gagal dari daftar yang sama dengan yang dipakai departemen, sehingga Risk & Bottleneck menampilkan penyebab sebenarnya' },
      { type: 'improvement', description: 'Riwayat plan langsung mencatat alasan tersebut pada perubahan status menjadi Not Achieved, tidak lagi "Root Cause: Not specified"' },
      { type: 'improvement', description: 'Department Dashboard dan Monthly Executive Report kini mengelompokkan alasan gagal dengan cara yang sama seperti Company Dashboard dan filter All Action Plans' },
    ],
  },
  {
    version: '1.26.0',
    date: '2026-10-26',
    title: 'Ekspor Dashboard yang Langsung Dipahami AI',
    changes: [
      { type: 'feature', description: 'Export as JSON di Company Dashboard kini memuat semua yang tampil di dashboard untuk periode dan filter yang dipilih: kartu KPI, tren per bulan dan tahun pembanding, kinerja per departemen, divisi, prioritas, focus area, strategi, dan PIC, serta alasan gagal per departemen' },
      { type: 'feature', description: 'File JSON juga memuat detail tiap plan (evidence, catatan reviewer, gap analysis, rantai carry-over), dikelompokkan per inisiatif, dan diawali penjelasan arti setiap angka serta hubungan antar datanya. AI yang menerima file ini bisa langsung membaca dan menghitung ulang tanpa penjelasan tambahan' },
      { type: 'improvement', description: 'Copy for AI Analysis kini menyalin ringkasan semua widget beserta definisinya, tidak hanya angka KPI' },
      { type: 'fix', description: 'Verification Score di file ekspor kini sama dengan yang tampil di kartu. Sebelumnya dihitung dengan rumus berbeda, sehingga selisih beberapa persepuluh' },
      { type: 'fix', description: 'Request Revision, Carry Over, dan Drop di Action Center kini memunculkan notifikasi yang sesuai, tidak lagi selalu "Grading Complete"' },
      { type: 'fix', description: 'Monthly Executive Report tidak lagi menjadi layar putih saat periode yang dipilih memiliki action plan berdivisi yang belum selesai' },
    ],
  },
  {
    version: '1.25.3',
    date: '2026-10-22',
    title: 'Request Revision Kembali Berfungsi',
    changes: [
      { type: 'fix', description: 'Tombol Request Revision di Action Center tidak lagi gagal dengan pesan ACTION_PLAN_FINALIZATION_RPC_REQUIRED. Pengaman penutupan bulan ternyata ikut menolak setiap aksi yang mengembalikan plan ke draft, padahal yang perlu dijaga hanya arah sebaliknya: plan menjadi terkirim' },
      { type: 'fix', description: 'Perbaikan yang sama memulihkan aksi lain yang terhalang pengaman tersebut: putusan revisi untuk plan Not Achieved, membuka kunci satu plan, menarik kembali laporan bulan, dan reset nilai, baik satu per satu maupun massal' },
      { type: 'security', description: 'Plan tetap hanya bisa berstatus terkirim lewat penutupan bulan resmi. Mengubah waktu atau pengirim pada plan yang sudah terkirim juga tetap ditolak' },
    ],
  },
  {
    version: '1.25.2',
    date: '2026-10-16',
    title: 'Perbaikan Sidebar Sempit',
    changes: [
      { type: 'fix', description: 'Menu Action Center tidak lagi memunculkan tulisannya saat sidebar dipersempit — tulisan itu meluber keluar kotak dan menutupi ikonnya. Kini tampil sebagai ikon seperti menu lain, dengan nama yang muncul saat kursor diarahkan' },
      { type: 'improvement', description: 'Jumlah item yang menunggu di Action Center tetap terlihat dalam mode sempit, sebagai angka kecil di pojok ikon' },
    ],
  },
  {
    version: '1.25.1',
    date: '2026-09-14',
    title: 'Link Reset Password Meminta Password Baru',
    changes: [
      { type: 'security', description: 'Membuka link reset password dari email kini selalu diarahkan ke form password baru, tidak lagi langsung masuk ke dashboard. Selama password baru belum disimpan, halaman lain tidak bisa dibuka dengan sesi dari link tersebut' },
      { type: 'fix', description: 'Semua tombol reset password (halaman login, halaman reset, dan Team Management) kini mengirim link ke halaman yang sama, sehingga perilakunya tidak lagi berbeda tergantung dari mana link diminta' },
      { type: 'improvement', description: 'Di form password baru tersedia tombol batal yang langsung keluar dari akun, karena sesi dari link reset tidak bisa dipakai untuk membuka halaman lain' },
    ],
  },
  {
    version: '1.25.0',
    date: '2026-09-07',
    title: 'Ganti Nama Departemen Berlaku Sejak Bulan Tertentu',
    changes: [
      { type: 'feature', description: 'Mengganti nama departemen kini disertai bulan mulai berlakunya. Laporan bulan-bulan sebelumnya tetap memakai nama lama, sehingga laporan Januari tidak berubah bunyinya hanya karena unitnya berganti nama di Oktober' },
      { type: 'improvement', description: 'Nama sesuai periode dipakai di tabel action plan, laporan bulanan, dan grafik dashboard — di mana pun angka yang ditampilkan terikat pada satu periode' },
      { type: 'improvement', description: 'Kode departemen tidak ikut berubah, jadi seluruh action plan, riwayat, dan penugasan yang menunjuk kode itu tetap utuh' },
    ],
  },
  {
    version: '1.24.1',
    date: '2026-09-04',
    title: 'Perbaikan Bentuk Label pada Tabel',
    changes: [
      { type: 'fix', description: 'Label pada kolom Area to be Focus tidak lagi tertabrak lengkungnya sendiri. Bentuk kapsul membuat radius ikut membesar mengikuti tinggi, sehingga teks yang membungkus tiga baris terpotong di sudut atas dan bawah; kini bentuknya persegi bersudut lembut yang tidak berubah berapa pun panjang teksnya' },
      { type: 'improvement', description: 'Label prioritas seperti "UH (Ultra High)" dijaga tetap satu baris, dan lebar kolomnya disesuaikan agar tidak berubah-ubah mengikuti isi' },
    ],
  },
  {
    version: '1.24.0',
    date: '2026-09-04',
    title: 'Sidebar Bisa Dipersempit',
    changes: [
      { type: 'feature', description: 'Sidebar bisa dipersempit menjadi kolom ikon lewat tombol di pojok atasnya. Semua menu tetap ada dan tetap bisa diklik — hanya tulisannya yang disembunyikan, dan namanya muncul saat kursor diarahkan ke ikonnya' },
      { type: 'improvement', description: 'Pilihannya diingat per perangkat, jadi sidebar yang dipersempit di laptop kecil tidak ikut menyempit di komputer lain' },
      { type: 'improvement', description: 'Dalam mode sempit, kode departemen tetap terlihat sementara pemilih workspace dan departemen disembunyikan — keduanya terlalu lebar untuk kolom ikon, dan kembali muncul begitu sidebar dilebarkan' },
    ],
  },
  {
    version: '1.23.0',
    date: '2026-09-04',
    title: 'Panduan Penggunaan untuk Pengguna Baru',
    changes: [
      { type: 'feature', description: 'Pengguna yang pertama kali masuk kini disambut panduan singkat yang menyorot langsung bagian penting di layar — bukan gambar, melainkan tombol dan menu yang sebenarnya. Bisa dilewati kapan saja' },
      { type: 'feature', description: 'Isi panduan menyesuaikan peran: staff diperkenalkan pada rencana miliknya dan cara melampirkan bukti, leader pada penutupan bulan, admin pada antrean penilaian dan pengaturan' },
      { type: 'improvement', description: 'Panduan bisa dibuka ulang kapan saja dari menu profil di pojok kiri bawah, dan catatan "sudah pernah dilihat" menempel pada akun — bukan pada browser, sehingga tidak muncul lagi saat berganti perangkat' },
      { type: 'feature', description: 'Saat memilih Achieved atau Not Achieved, muncul keterangan apa saja yang wajib diisi untuk status itu — tepat di atas kolom yang menanyakannya, bukan hanya tanda bintang merah' },
      { type: 'improvement', description: 'Keterangan itu juga menyebut akibatnya: rencana Achieved masuk antrean penilaian, sedangkan Not Achieved otomatis dinilai 0 dan tidak dinilai siapa pun. Kalau pekerjaannya masih berjalan, pilih On Progress — sebelumnya hal ini tidak tertulis di mana pun' },
      { type: 'improvement', description: 'Area bukti menjelaskan kapan memakai berkas dan kapan memakai tautan, serta mengingatkan bahwa tautan yang aksesnya terkunci tidak bisa dibaca penilai' },
      { type: 'feature', description: 'Halaman Panduan baru berisi langkah-langkah untuk hal yang sering ditanyakan: mengubah status, melampirkan bukti, menyaring tabel, menutup bulan, membaca dan mengatur dashboard. Bisa dicari, dan isinya menyesuaikan peran sehingga tidak ada instruksi untuk layar yang tidak bisa Anda buka' },
      { type: 'improvement', description: 'Menu profil kini membuka halaman Panduan, dan perkenalan singkat bisa diputar ulang dari sana' },
    ],
  },
  {
    version: '1.22.0',
    date: '2026-09-03',
    title: 'Dashboard per Divisi & Perbaikan Penutupan Bulan',
    changes: [
      { type: 'fix', description: 'Tombol penutupan bulan tidak pernah berhasil sejak fitur divisi dirilis — server gagal membaca sesi login dan selalu menolak dengan AUTHENTICATION_REQUIRED, untuk semua role tanpa kecuali. Sekarang berfungsi' },
      { type: 'fix', description: 'Bulan yang sudah ditutup tidak lagi menawarkan tombol "Tutup bulan" — panel kini tahu berapa plan yang tersisa untuk dikirim, sehingga bulan yang seluruh plannya sudah dinilai ditampilkan sebagai sudah selesai, bukan mengajak menekan tombol yang pasti gagal' },
      { type: 'feature', description: 'Dashboard departemen bisa difilter per divisi — seluruh KPI dan grafik di halaman ikut menyempit, bukan hanya satu widget' },
      { type: 'feature', description: 'Panel Division Breakdown baru: tingkat penyelesaian tiap divisi beserta rincian plan, yang menunggu penilaian, dan skornya. Divisi yang tidak mengisi apa pun tetap ditampilkan, karena justru itu yang perlu terlihat' },
      { type: 'feature', description: 'Admin Dashboard punya dimensi "Division" pada grafik Performance, di samping Department dan PIC' },
      { type: 'feature', description: 'Sidebar menampilkan divisi di bawah departemen yang sedang dibuka; mengkliknya langsung membuka dashboard yang sudah terfilter' },
      { type: 'improvement', description: 'Panel penutupan bulan ditulis ulang: judul dan penjelasan memakai bahasa sehari-hari, tombol yang tidak bisa ditekan menerangkan alasannya, dan 19 kode error diterjemahkan menjadi kalimat yang bisa ditindaklanjuti — sebelumnya hanya 3, sisanya tampil sebagai kode mentah' },
      { type: 'improvement', description: 'Pilihan divisi tersimpan di alamat halaman, sehingga tampilan yang sudah difilter bisa di-bookmark, dibagikan, dan bertahan setelah refresh' },
      { type: 'improvement', description: 'Semua tampilan divisi hanya muncul untuk perusahaan yang mengaktifkan hierarki divisi; yang tidak mengaktifkannya tidak melihat perubahan apa pun' },
      { type: 'fix', description: 'Pilihan pada dropdown Department dan Workspace di sidebar tidak terbaca — teksnya mewarisi warna pucat dari tema gelap sidebar, sementara daftarnya digambar di atas latar putih, sehingga hanya baris yang sedang disorot yang terlihat' },
      { type: 'fix', description: 'Perubahan departemen yang dilakukan admin bisa kembali sendiri saat halaman dimuat ulang. Sinkronisasi struktur organisasi memakai catatan per 22 Juli yang tidak pernah ikut diperbarui oleh Team Management, sehingga perpindahan sesudah tanggal itu dibatalkan diam-diam. Dua belas profil terdampak dan sudah dikembalikan sesuai struktur sekarang' },
      { type: 'fix', description: 'Departemen sekunder tidak lagi bisa menggeser departemen utama seseorang saat sinkronisasi struktur organisasi berjalan' },
      { type: 'feature', description: 'Opsi baru di form user: "Batasi ke divisinya saja". Leader yang dicentang hanya melihat dan mengubah action plan di divisinya, bukan seluruh departemen — sebelumnya kepala satu divisi ikut membaca pekerjaan divisi lain. Berlaku untuk lihat, tambah, ubah, dan hapus, dan yang bersangkutan tidak bisa melepas batasannya sendiri' },
      { type: 'improvement', description: 'Batasan divisi hanya berlaku di departemen yang memang punya divisi. Leader yang juga bertugas di departemen tanpa divisi tetap memegang departemen itu sepenuhnya — tidak ada divisi di sana untuk membatasinya' },
      { type: 'fix', description: 'Panel penutupan bulan ikut mematuhi batasan divisi. Sebelumnya leader yang sudah dibatasi masih melihat nama divisi lain beserta jumlah plannya, dan tombol Tutup Bulan menawarkan mengirim seluruh plan departemen — termasuk milik divisi tetangga' },
      { type: 'security', description: 'Leader yang dibatasi ke divisinya tidak bisa menutup bulan untuk seluruh departemen, ditolak di server bukan sekadar disembunyikan tombolnya. Ia menandai divisinya siap, keputusan menutup departemen tetap di tangan kepala departemen' },
      { type: 'feature', description: 'Status Ketua Divisi bisa ditetapkan langsung dari form user di Team Management — sebelumnya hanya lewat Admin Settings, jauh dari halaman tempat orang dikelola. Ketua divisi inilah yang berwenang menandai divisinya siap saat penutupan bulan' },
      { type: 'improvement', description: 'Batasan divisi terpisah dari status Division Leader: yang satu membatasi pandangan, yang lain memberi wewenang menandai bulan siap. Menunjuk seseorang jadi Division Leader tidak akan diam-diam mencabut aksesnya' },
    ],
  },
  {
    version: '1.21.0',
    date: '2026-08-28',
    title: 'Divisi di Bulk Operations & Laporan Sesuai Periode',
    changes: [
      { type: 'feature', description: 'Filter dan kolom Divisi di Bulk Operations — hanya muncul untuk company yang punya divisi aktif, tenant lain tidak berubah' },
      { type: 'feature', description: 'Plan yang sudah punya hasil, evidence, nilai, atau sudah disubmit kini dipisahkan dari sapuan bulk; konfirmasi hapus menghitungnya secara eksplisit agar bukti di balik angka yang sudah dilaporkan tidak ikut terhapus' },
      { type: 'feature', description: 'Laporan mengelompokkan unit menurut periode unit itu bekerja, bukan struktur organisasi hari ini — unit yang berjalan Jan–Mei tampil dengan bulan-bulan itu lalu berhenti sendiri, lengkap dengan keterangan periode aktifnya' },
      { type: 'fix', description: 'Baris breakdown kini kembali menjumlah sama dengan angka di header — departemen yang pensiun tengah tahun sebelumnya tetap dihitung di total tapi hilang dari semua breakdown, selisihnya 97 plan (78 di antaranya sudah dinilai)' },
      { type: 'fix', description: 'Badge "carry over dari bulan sebelumnya" tidak lagi muncul di plan biasa — 96 plan di sebelas departemen sempat menyandang badge untuk rantai yang tidak pernah mereka ikuti, karena pencocokan lama memakai teks action plan yang bisa berulang dalam satu bulan' },
      { type: 'fix', description: 'Pilihan divisi mengikuti departemen yang sedang dipilih dan mati sendiri kalau departemen itu tidak punya divisi — sebelumnya pasangan mustahil seperti CFC dengan divisi milik SM bisa dipilih dan selalu mengembalikan nol baris' },
      { type: 'fix', description: 'All Action Plans kembali terisi saat melihat gabungan seluruh subsidiary (group context)' },
      { type: 'fix', description: 'Plan milik departemen yang sudah dilipat menjadi divisi kini muncul di Bulk Operations, dipetakan ke divisi penggantinya' },
      { type: 'fix', description: 'Pencarian PIC saat import dibatasi ke company yang aktif — nama yang sama di dua tenant sebelumnya bisa tertaut ke profil milik tenant lain dan membuat import gagal' },
    ],
  },
  {
    version: '1.20.0',
    date: '2026-08-26',
    title: 'Bulk Delete, Divisi di Team Management & Perbaikan Export',
    changes: [
      { type: 'feature', description: 'Hapus massal plan dalam rentang bulan — sebelumnya harus satu per satu. Memakai soft delete yang sama: pelaku, waktu, dan alasan wajib tercatat, sehingga sapuan yang keliru tetap bisa dipulihkan' },
      { type: 'feature', description: 'Penanda rantai carry-over saat menyapu rentang bulan: amber berarti rantai dimulai sebelum rentang dan sebaiknya diselamatkan, abu berarti dimulai di dalam rentang dan aman ikut terhapus' },
      { type: 'feature', description: 'Team Management menampilkan divisi tiap user, menandai division leader, bisa difilter per divisi, dan menetapkan membership langsung dari form user — sebelumnya hanya bisa lewat Admin Settings' },
      { type: 'fix', description: 'Kolom Status pada import akhirnya dibaca. Template sudah menyediakannya, tapi semua plan hasil import dipaksa menjadi Open — backlog dari spreadsheet datang tanpa hasil dan harus diketik ulang. Nilai yang tidak dikenali kini menggagalkan barisnya, bukan diam-diam diturunkan jadi Open' },
      { type: 'fix', description: 'Kolom Score pada semua export akhirnya terisi — sebelumnya selalu kosong karena membaca kolom yang tidak ada, sehingga setiap backup yang pernah diambil kehilangan seluruh penilaian' },
      { type: 'fix', description: 'Export kini memuat PIC untuk plan baru, status carry-over, Late Level, Max Score, divisi, status submission, dan referensi plan asal' },
      { type: 'fix', description: 'Export Data Management tidak lagi terpotong diam-diam di 1000 baris' },
      { type: 'fix', description: 'Hapus dan pulihkan plan sekarang tercatat di activity log — sebelumnya tidak ada satu pun jejak penghapusan di seluruh riwayat audit' },
      { type: 'fix', description: 'Kode divisi saat import dicocokkan ke departemen baris tersebut, bukan ke kode saja — kode yang sama di dua departemen sebelumnya bisa tertaut ke divisi yang salah' },
      { type: 'fix', description: 'User dari departemen yang sudah diarsip tampil dengan benar dan diberi penanda Archived; departemen arsip bisa dipilih lagi di Additional Access agar akses ke plan lama tidak putus' },
      { type: 'improvement', description: 'Semua kolom tabel bisa diurutkan, dengan bulan mengikuti urutan kalender — bukan alfabet, yang membuat Aug tampil sebelum Jun saat memilih rentang untuk dihapus' },
    ],
  },
  {
    version: '1.19.0',
    date: '2026-08-20',
    title: 'Hierarki Divisi & Perpindahan Scope',
    changes: [
      { type: 'feature', description: 'Departemen kini bisa memiliki divisi, diaktifkan per company. Company yang tidak mengaktifkannya tidak melihat perubahan apa pun' },
      { type: 'feature', description: 'Pindahkan departemen menjadi divisi di bawah departemen lain, atau naikkan divisi menjadi departemen berdiri sendiri — satu aksi dari tab Departments' },
      { type: 'feature', description: 'Divisi bisa menandai bulannya "siap", dan departemen baru dapat difinalisasi setelah divisinya melapor' },
      { type: 'improvement', description: 'Perpindahan berlaku sejak bulan yang dipilih ke depan. Plan, catatan audit, dan laporan bulan sebelumnya tetap memakai scope lamanya, sehingga restrukturisasi tengah tahun tidak menulis ulang sejarah' },
      { type: 'improvement', description: 'Backdate ke bulan yang sudah ditutup tetap memungkinkan, tetapi harus diminta secara eksplisit dan disertai alasan tertulis; hanya dengan itu plan yang sudah disubmit ikut berpindah' },
      { type: 'improvement', description: 'Unit yang diarsipkan tidak pernah dihapus — hilang dari sidebar dan dari input plan baru, tetapi tetap menyimpan sejarahnya dan dapat dibuka dari tampilan Archived' },
      { type: 'improvement', description: 'Halaman departemen menampilkan riwayat pra-perpindahan unit yang dilipat menjadi divisinya, sehingga tidak ada data yang menjadi tidak terjangkau setelah unit lama dipensiunkan' },
      { type: 'security', description: 'Setiap perpindahan berjalan sebagai satu transaksi utuh dengan preview hash yang menolak niat basi, sehingga tab lama tidak bisa menerapkan rencana yang sudah berubah' },
    ],
  },
  {
    version: '1.18.1',
    date: '2026-07-08',
    title: 'Perbaikan Nama PIC pada Export Excel',
    changes: [
      { type: 'fix', description: 'Nama PIC pada export Excel kini sama dengan yang tampil di tabel dan PDF; jika nama lengkap kosong, email dipakai sebagai gantinya' },
      { type: 'fix', description: 'Export Excel per-department memakai penerjemah nama yang sama, sehingga tidak lagi berbeda dengan export lainnya' },
    ],
  },
  {
    version: '1.18.0',
    date: '2026-07-03',
    title: 'Usage Analytics',
    changes: [
      { type: 'feature', description: 'Halaman Usage Analytics baru — lihat kapan dan seberapa sering user benar-benar membuka platform, bukan hanya saat submit' },
      { type: 'feature', description: 'Heatmap jam × hari menampilkan pola waktu user mengakses platform sepanjang minggu' },
      { type: 'feature', description: 'Kurva harian (opens & user unik) dan grafik Active Users (DAU/WAU) dengan stickiness untuk melihat tren keterlibatan' },
      { type: 'feature', description: 'Rasio engagement per department (views vs writes) — rasio tinggi berarti tim aktif tracking, bukan sekadar mencatat saat deadline' },
      { type: 'improvement', description: 'Event tracking ringan (page view, login, write) berjalan fire-and-forget sehingga tidak pernah memperlambat atau mengganggu UI' },
    ],
  },
  {
    version: '1.17.0',
    date: '2026-07-02',
    title: 'Clickable Failure Reason Drill-Down',
    changes: [
      { type: 'feature', description: 'Baris di widget Risk & Bottleneck tab "By Reason" sekarang bisa diklik — langsung menuju All Action Plans dengan filter status Not Achieved + alasan yang dipilih' },
      { type: 'improvement', description: 'Filter alasan tampil sebagai chip di All Action Plans dan bisa dihapus; scope department & bulan dari dashboard ikut terbawa' },
    ],
  },
  {
    version: '1.16.0',
    date: '2026-07-02',
    title: 'Consolidated Unique Plan Count',
    changes: [
      { type: 'feature', description: 'Card Total Plans sekarang menampilkan jumlah inisiatif unik di footer — pengulangan bulanan (recurring) dan rantai carry-over dihitung sekali, bukan per baris bulan' },
      { type: 'improvement', description: 'Angka unik hanya muncul saat memang ada pengulangan (unique < total), plus penjelasan di tooltip agar tidak membingungkan' },
    ],
  },
  {
    version: '1.15.0',
    date: '2026-06-22',
    title: 'Verified Completion Rate',
    changes: [
      { type: 'improvement', description: 'Completion rate dan semua grafik completion sekarang hanya menghitung plan yang sudah diverifikasi admin (Achieved + sudah diberi score)' },
      { type: 'improvement', description: 'Plan yang di-mark Achieved oleh user tapi belum diverifikasi tidak lagi menggelembungkan completion rate — tampil sebagai "+N pending verify" di card' },
      { type: 'improvement', description: 'Tooltip completion rate menampilkan estimasi rate jika semua plan pending diverifikasi, agar dept tetap punya gambaran pencapaian' },
      { type: 'improvement', description: 'Card Achieved tetap menghitung semua plan yang di-mark user, dengan sub-line "X verified · Y pending" agar gap verifikasi terlihat tanpa menyembunyikan angka status' },
    ],
  },
  {
    version: '1.14.0',
    date: '2026-06-22',
    title: 'AI Executive Report — Per-Topic Analysis',
    changes: [
      { type: 'feature', description: 'Generate AI Report sekarang menganalisa per topik per slide secara sekuensial — satu slide gagal/timeout tidak menghapus slide lain' },
      { type: 'feature', description: 'Tiap slide AI menampilkan headline, highlight angka (dipilih AI), dan poin analisa spesifik dengan retry per slide' },
      { type: 'improvement', description: 'AI memakai reasoning model dan diberi data spesifik per topik (judul plan at-risk, PIC, blocker, carry-over) agar analisa tajam, bukan generik' },
      { type: 'improvement', description: 'Render progresif: status AI per slide (pending/loading/done/error) terlihat saat generate berjalan' },
      { type: 'improvement', description: 'Hasil AI per slide sekarang tersimpan ke database — slide yang sudah jadi tidak hilang saat pindah halaman dan otomatis dimuat ulang saat dibuka kembali' },
    ],
  },
  {
    version: '1.13.0',
    date: '2026-06-22',
    title: 'Open Card & Status Distribution',
    changes: [
      { type: 'feature', description: 'Card "Open" baru di halaman All Action Plans untuk plan yang masih Open (belum ada update) — memudahkan capture untuk report' },
      { type: 'feature', description: 'Panel Status Distribution dengan stacked-bar (Open, In Progress, Achieved, Not Achieved) plus persentase, bisa diklik untuk filter tabel' },
      { type: 'improvement', description: 'Header All Action Plans memakai layout 2+5: 2 card scoring + panel distribusi di atas, 5 card count status di bawah' },
    ],
  },
  {
    version: '1.12.0',
    date: '2026-06-22',
    title: 'Monthly Submission Matrix',
    changes: [
      { type: 'feature', description: 'Submission Matrix — grid department × bulan untuk quick check dept mana yang sudah submit action plan bulanan dan yang belum' },
      { type: 'feature', description: 'Status per sel: Finalized (semua submitted), Partial (sebagian, tampil x/y), Not submitted, dan N/A (tidak ada plan)' },
      { type: 'feature', description: 'Footer persentase dept finalized per bulan, dan kolom persentase per department sepanjang tahun' },
      { type: 'improvement', description: 'Filter tahun dan navigasi sidebar baru "Submission Matrix" di area Overview' },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-06-08',
    title: 'Visual Executive Report',
    changes: [
      { type: 'improvement', description: 'Monthly Executive Report dirombak jadi visual deck: chart completion trend, department ranking, priority calibration, dan failure analysis (Recharts)' },
      { type: 'improvement', description: 'Insight per slide dipadatkan jadi satu Verdict Line ringkas — report tidak lagi text-heavy' },
      { type: 'improvement', description: 'Priority calibration otomatis flag merah saat Ultra High completion lebih rendah dari High' },
      { type: 'improvement', description: 'Failure slide flag data blind spot saat alasan Unspecified melebihi 30%' },
      { type: 'improvement', description: 'AI insight difokuskan ke headline + board memo di slide Decision Agenda; report tetap lengkap walau AI tidak digenerate' },
      { type: 'feature', description: 'Needs Grading di Action Center sekarang tabel dengan filter: search (plan/goal/PIC), department, month, dan priority' },
      { type: 'fix', description: 'Confirm Resolution pada escalation tidak lagi gagal — update memakai kolom attention_level yang benar dan auto-clear blocker' },
    ],
  },
  {
    version: '1.10.0',
    date: '2026-05-15',
    title: 'Monthly Executive Report Generator',
    changes: [
      { type: 'feature', description: 'Monthly Executive Report Generator — report HTML berukuran slide 16:9 untuk review executive dan konversi ke PPT/PDF' },
      { type: 'feature', description: 'Report berisi KPI snapshot, department performance, risk/bottleneck analysis, evidence quality, carry-over watchlist, dan action agenda' },
      { type: 'feature', description: 'AI Narrative untuk executive summary, risks, recommendations, dan next actions menggunakan Edge Function server-side' },
      { type: 'improvement', description: 'AI Narrative sekarang tampil per slide sebagai Management Insight: diagnosis, implication, decision needed, dan recommended action' },
      { type: 'improvement', description: 'Final slide report menjadi Executive Decision Agenda berisi board memo, top decisions, dan board questions' },
      { type: 'improvement', description: 'Generate AI Insights sekarang memakai prompt analisa management yang lebih tajam dengan headline insight, anomalies, department spotlight, hidden risks, dan action recommendations' },
      { type: 'improvement', description: 'Print mode khusus report: sidebar/filter disembunyikan dan tiap slide dicetak sebagai halaman 16:9 terpisah' },
    ],
  },
  {
    version: '1.9.0',
    date: '2026-05-13',
    title: 'AI Evidence Assessment',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment di Grade Modal — admin bisa meminta AI membandingkan target evidence dengan bukti submit user' },
      { type: 'feature', description: 'Token usage tampil per analisa: estimasi sebelum call, input tokens, output tokens, total tokens, dan cached result' },
      { type: 'feature', description: 'Admin Settings sekarang memiliki konfigurasi AI Evidence Assessment untuk tunnel URL, model, timeout, enable/disable, dan vision mode' },
      { type: 'security', description: 'API key AI tetap server-side di Supabase secrets; halaman Settings hanya menyimpan konfigurasi non-secret' },
      { type: 'improvement', description: 'Edge Function analyze-evidence menyimpan hasil AI, snapshot evidence, token usage, cache hash, dan limitation untuk file/link yang tidak bisa dibaca' },
    ],
  },
  {
    version: '1.8.0',
    date: '2026-05-07',
    title: 'Bulk Operations',
    changes: [
      { type: 'feature', description: 'Halaman Bulk Operations — PIC Transfer untuk memindahkan semua plan dari satu PIC ke PIC lain (kasus resign/pindah)' },
      { type: 'feature', description: 'Bulk Update — pilih multiple plans dan ubah PIC, Status, Category, atau Focus Area sekaligus' },
      { type: 'feature', description: 'Preview affected plans sebelum transfer — lihat daftar plan yang akan dipindahkan' },
      { type: 'improvement', description: 'Searchable PIC dropdown di Bulk Operations — ketik nama atau email untuk filter cepat' },
      { type: 'improvement', description: 'Custom confirmation modal menggantikan dialog browser bawaan' },
      { type: 'fix', description: 'Search di tabel action plan sekarang bisa menemukan PIC berdasarkan nama (sebelumnya hanya cari di field text lama)' },
      { type: 'improvement', description: 'PIC Transfer sekarang tercatat di Activity Log (audit trail) untuk setiap plan yang dipindahkan' },
      { type: 'improvement', description: 'Bulk Update juga tercatat di Activity Log dengan detail perubahan sebelum dan sesudah' },
      { type: 'improvement', description: 'PIC Transfer bisa dipilih: transfer semua bulan atau hanya bulan ini & ke depan (plan lama tetap di PIC sebelumnya)' },
    ],
  },
  {
    version: '1.7.2',
    date: '2026-05-07',
    title: 'Announcement & Fixes',
    changes: [
      { type: 'feature', description: 'System Announcement sekarang tampil sebagai banner global di semua halaman — bukan hanya saat maintenance mode' },
      { type: 'improvement', description: 'Announcement bisa di-dismiss oleh user (klik X), dan muncul kembali jika admin mengubah pesan' },
      { type: 'improvement', description: 'Announcement berwarna sesuai tipe: biru (Info), kuning (Warning), merah (Critical)' },
      { type: 'feature', description: 'Quick Period Presets — klik "This Month", "Last Month", "This Quarter", atau "Year to Date" di filter bulan untuk set range cepat tanpa pilih manual' },
      { type: 'fix', description: 'Announcement sekarang tampil sesuai company user yang login (sebelumnya hardcoded ke satu company)' },
      { type: 'security', description: 'Perbaikan kebocoran data saat refresh halaman — data subsidiary lain tidak lagi muncul sesaat sebelum halaman selesai dimuat' },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-05-07',
    title: 'Dashboard Export & Analisa AI',
    changes: [
      { type: 'feature', description: 'Dashboard Export — export dashboard dalam 4 format: PDF (visual screenshot), Excel (data terstruktur), JSON (data mentah), dan Copy for AI (markdown untuk paste ke ChatGPT/Claude)' },
      { type: 'feature', description: 'Copy for AI — satu klik copy ringkasan dashboard dalam format markdown table, langsung paste ke platform AI untuk analisa' },
      { type: 'improvement', description: 'PDF Dashboard — smart page-breaking per widget, tidak ada lagi widget yang terpotong di antara halaman' },
      { type: 'improvement', description: 'PDF Dashboard — widget yang scrollable sekarang tampil lengkap di PDF (konten di-expand otomatis saat export)' },
      { type: 'fix', description: 'Risk & Bottleneck chart sekarang menampilkan alasan kegagalan yang benar dari gap_category (sebelumnya selalu "Unspecified")' },
    ],
  },
  {
    version: '1.6.1',
    date: '2026-05-07',
    title: 'PDF Export, Sorting & Security Fixes',
    changes: [
      { type: 'improvement', description: 'PDF Export — tabel sekarang memenuhi seluruh lebar halaman secara proporsional, tidak ada lagi ruang kosong di sisi kanan' },
      { type: 'improvement', description: 'PDF Export — kolom PIC sekarang menampilkan nama lengkap (sebelumnya hanya "-")' },
      { type: 'improvement', description: 'PDF Export — kolom Proof of Evidence sekarang berupa link biru yang bisa diklik langsung di PDF viewer' },
      { type: 'fix', description: 'Sorting kolom PIC di tabel action plan sekarang berfungsi dengan benar' },
      { type: 'fix', description: 'Maintenance banner sekarang muncul langsung di halaman login sebelum user mencoba login' },
      { type: 'fix', description: 'Banner maintenance dan sandbox tidak lagi menyebabkan celah atau memotong konten sidebar' },
      { type: 'security', description: 'Clone company attributes sekarang hanya bisa diakses oleh Holding Admin' },
      { type: 'security', description: 'Login saat maintenance mode sekarang diverifikasi server-side — hanya admin yang bisa masuk' },
      { type: 'security', description: 'Perbaikan isolasi data cross-company pada fitur carry-over duplicate check dan history chain' },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-04-25',
    title: 'Corporate Branding & Personalisasi',
    changes: [
      { type: 'feature', description: 'Sidebar Theme Switcher — pilih antara 3 tema sidebar: Corporate (biru perusahaan), Dark (gelap), dan Light (terang)' },
      { type: 'feature', description: 'Halaman Changelog — riwayat pembaruan platform yang bisa diakses semua user, dengan badge "New" di sidebar saat ada update baru' },
      { type: 'improvement', description: 'Seluruh warna aksen platform diganti dari teal ke corporate blue (#02378D) — button, focus ring, loading, toast, badge, dan link' },
      { type: 'improvement', description: 'Login page didesain ulang dengan layout split-panel modern, branding perusahaan, dan responsive design' },
      { type: 'fix', description: 'Perbaikan kontras teks di light theme — company switcher, holding admin section, dan dropdown sekarang terbaca dengan jelas' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-04-25',
    title: 'Carry-Over Improvements & Sandbox Mode',
    changes: [
      { type: 'feature', description: 'Carry-over duplicate warning — sistem mendeteksi dan memperingatkan saat carry over akan membuat duplikat plan di bulan tujuan' },
      { type: 'feature', description: 'Confirmation modal saat save carry-over dengan duplikat terdeteksi di semua entry point (Edit Plan, Resolution Wizard, Grading)' },
      { type: 'feature', description: 'Recurring Group ID — plan yang dibuat via import range bulan atau repeat otomatis terhubung untuk deteksi duplikat yang lebih akurat' },
      { type: 'feature', description: 'Carry-over history di Grade Modal & View Detail — tampilkan chain visual dan riwayat lengkap (skor, feedback, tanggal) dari bulan asal' },
      { type: 'feature', description: 'Carry-over filter di tabel action plan — filter berdasarkan level carry-over (Late Month 1, 2, 3+, atau Non Carry Over)' },
      { type: 'feature', description: 'Sandbox Mode — buat company sandbox untuk testing tanpa mempengaruhi data production, dengan visual indicator (banner + sidebar amber)' },
      { type: 'feature', description: 'Clone Company Attributes — copy departments, settings, dropdown options, dan sample plans dari subsidiary existing saat membuat company baru' },
      { type: 'fix', description: 'Grade Modal sekarang menampilkan semua attachment yang diunggah user (sebelumnya hanya 1)' },
      { type: 'fix', description: 'View Detail Modal sekarang menampilkan "Evidence (Target Output)" — deskripsi evidence yang harus disubmit user' },
      { type: 'fix', description: 'Fix isFinal carry-over detection — warning "final carry-over" sekarang muncul dengan benar di Grade Modal dan View Detail' },
      { type: 'improvement', description: 'Sidebar department list sekarang truncate text panjang agar tetap 1 baris' },
      { type: 'improvement', description: 'Modal create subsidiary sekarang scrollable — tidak keluar dari viewport' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-04-24',
    title: 'Dynamic Carry-Over Levels',
    changes: [
      { type: 'feature', description: 'Carry-over penalty sekarang bisa dikonfigurasi tanpa batas level (sebelumnya maksimal 2 level)' },
      { type: 'feature', description: 'Admin bisa mengatur penalty array secara dinamis di Settings (misal: [80, 60, 40, 20])' },
      { type: 'improvement', description: 'Visual severity tier untuk carry-over: amber (level 1), orange (level 2), rose (level 3+), red/skull (final)' },
    ],
  },
];

/**
 * Get the latest version string from changelog.
 */
export function getLatestVersion() {
  return CHANGELOG.length > 0 ? CHANGELOG[0].version : '0.0.0';
}
