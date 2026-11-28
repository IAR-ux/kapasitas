import sys, zlib, struct, traceback, re
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:3100"; PW="Rahasia123"
def tgl(n):
    from datetime import date, timedelta
    return (date.today()+timedelta(days=n)).isoformat()

def png(path):
    w,h=240,160; raw=b"".join(b"\x00"+bytes([36,86,199])*w for _ in range(h))
    def ch(t,d): c=struct.pack(">I",len(d))+t+d; return c+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
    open(path,"wb").write(b"\x89PNG\r\n\x1a\n"+ch(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+ch(b"IDAT",zlib.compress(raw))+ch(b"IEND",b""))
png("/tmp/foto.png")

hasil=[]; errs=[]
def step(nama, fn, page=None):
    try: fn(); hasil.append(("OK",nama))
    except Exception as e:
        msg=str(e).split("\n")[0][:230]; hasil.append(("GAGAL",nama+" -> "+msg))
        if page:
            try: page.screenshot(path=f"/tmp/shots/gagal-{len(hasil)}.png")
            except: pass

def masuk(pg,email,pw=PW):
    pg.goto(BASE+"/#/masuk"); pg.fill("#email",email); pg.fill("#pw",pw); pg.click("form button:has-text('Masuk')")
def keluar(pg): pg.click("button:has-text('Keluar')"); pg.wait_for_timeout(500)
def dialog(pg, teks, tombol, pilih=None):
    pg.wait_for_selector(".modal")
    if pilih: pg.select_option("#rf", pilih)
    pg.fill("#alasan", teks); pg.click(f".modal button:has-text('{tombol}')"); pg.wait_for_selector(".modal", state="detached")
def tekan(pg, teks): pg.click(f"button:has-text('{teks}')"); pg.wait_for_timeout(500)
def teks_ada(pg, t, timeout=4000): pg.wait_for_selector(f"text={t}", timeout=timeout)
def status_badge(pg, t): expect(pg.locator(".page-head .badge")).to_contain_text(t, timeout=4000)

with sync_playwright() as p:
    b=p.chromium.launch()
    def ctx(w=1280,h=900):
        c=b.new_context(viewport={"width":w,"height":h}); pg=c.new_page()
        pg.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        pg.on("console", lambda m: errs.append("console: "+m.text) if m.type=="error" and "401" not in m.text and "409" not in m.text and "400" not in m.text and "403" not in m.text and "404" not in m.text else None)
        return pg
    G,R,P,A=ctx(),ctx(),ctx(),ctx()

    # ---------- TAMU ----------
    G.goto(BASE+"/"); G.wait_for_selector(".asset-card")
    step("Beranda menampilkan 8 aset di 4 rak kategori (+4 kartu ajakan sewakan)", lambda: (expect(G.locator(".grid-assets .asset-card:not(.cta-tile)")).to_have_count(8), expect(G.locator(".cta-tile")).to_have_count(4)), G)
    def cari_beranda():
        G.fill("#cari","kamera"); G.click(".searchbar button"); G.wait_for_selector(".asset-card"); G.wait_for_timeout(500)
        assert "q=kamera" in G.url and G.locator(".asset-card").count()==1
    step("Pencarian dari beranda ke marketplace", cari_beranda, G)
    G.goto(BASE+"/#/aset"); G.wait_for_selector(".asset-card")
    def chip():
        G.click(".chip:has-text('Ruang')"); G.wait_for_timeout(700); assert G.locator(".asset-card").count()==2
    step("Filter kategori (chip Ruang & Fasilitas = 2 aset)", chip, G)
    def hargaf():
        G.goto(BASE+"/#/aset"); G.wait_for_selector(".asset-card"); G.click(".adv summary"); G.fill("#fmin","100000"); G.fill("#fmax","200000"); G.click(".adv-body button:has-text('Terapkan')"); G.wait_for_timeout(700)
        n=G.locator(".asset-card").count(); assert n==4, f"dapat {n}"
    step("Filter harga 100rb-200rb (4 aset di data demo)", hargaf, G)
    def urut():
        G.goto(BASE+"/#/aset"); G.wait_for_selector(".asset-card"); G.select_option("#fs","price_desc"); G.wait_for_timeout(700)
        assert "Rp300.000" in G.locator(".asset-card").first.inner_text()
    step("Urutkan harga tertinggi", urut, G)
    def kosong():
        G.goto(BASE+"/#/aset?q=zzzxx"); G.wait_for_selector(".empty"); 
    step("Hasil kosong menampilkan pesan", kosong, G)
    def detail_tamu():
        G.goto(BASE+"/#/aset"); G.wait_for_selector(".asset-card"); G.locator(".asset-card:has-text('Oven Gas')").click(); G.wait_for_selector(".total-box")
        G.fill("#d1",tgl(30)); G.fill("#d2",tgl(32)); G.fill("#qty","2"); G.wait_for_timeout(900)
        t=G.locator(".total-box").inner_text(); assert "900.000" in t, t
    step("Detail aset: total Rp150.000 x 3 hari x 2 unit = Rp900.000", detail_tamu, G)
    def tamu_booking():
        G.click("button:has-text('Masuk untuk Booking')"); G.wait_for_selector("#email"); assert "lanjut=" in G.url
    step("Tamu menekan booking diarahkan ke login", tamu_booking, G)
    def guard():
        G.goto(BASE+"/#/penyewa"); G.wait_for_selector("#email"); assert "lanjut" in G.url
    step("Halaman dashboard tanpa login dialihkan ke Masuk", guard, G)

    # ---------- REGISTRASI ----------
    R.goto(BASE+"/#/daftar")
    def reg(pg,nama,email):
        pg.goto(BASE+"/#/daftar"); pg.fill("#n",nama); pg.fill("#e",email); pg.fill("#t","081355500011"); pg.fill("#p",PW); pg.fill("#u",PW); pg.click("form button:has-text('Daftar')")
    def reg_beda():
        R.fill("#n","Tes Penyewa"); R.fill("#e","tes.penyewa@example.com"); R.fill("#t","081355500011"); R.fill("#p",PW); R.fill("#u","Beda12345"); R.click("form button:has-text('Daftar')"); teks_ada(R,"Konfirmasi kata sandi tidak sama")
    step("Daftar: konfirmasi password beda ditolak", reg_beda, R)
    def reg_dup():
        R.fill("#u",PW); R.fill("#e","rina@demo.kapasitas.id"); R.click("form button:has-text('Daftar')"); teks_ada(R,"Email sudah terdaftar")
    step("Daftar: email yang sudah ada ditolak", reg_dup, R)
    def reg_lemah():
        R.fill("#e","tes.penyewa@example.com"); R.fill("#p","abcdefgh"); R.fill("#u","abcdefgh"); R.click("form button:has-text('Daftar')"); teks_ada(R,"huruf dan angka")
    step("Daftar: password tanpa angka ditolak", reg_lemah, R)
    def reg_ok():
        reg(R,"Tes Penyewa","tes.penyewa@example.com"); R.wait_for_selector(".kpis"); assert "#/penyewa" in R.url
    step("Daftar penyewa berhasil dan langsung masuk dashboard", reg_ok, R)
    def reg_p():
        reg(P,"Tes Pemilik","tes.pemilik@example.com"); P.wait_for_selector(".kpis")
    step("Daftar pemilik aset berhasil", reg_p, P)

    # ---------- LOGIN ----------
    def login_salah():
        masuk(G,"rina@demo.kapasitas.id","SalahBanget1"); teks_ada(G,"Email atau kata sandi tidak valid")
    step("Login password salah menampilkan pesan", login_salah, G)
    def login_lanjut():
        G.goto(BASE+"/#/penyewa/booking"); G.wait_for_selector("#email"); G.fill("#email","rina@demo.kapasitas.id"); G.fill("#pw","DemoKapasitas123"); G.click("form button:has-text('Masuk')"); G.wait_for_selector("table"); assert "penyewa/booking" in G.url
    step("Login mengembalikan ke halaman tujuan semula", login_lanjut, G)
    def role_guard():
        G.goto(BASE+"/#/admin"); G.wait_for_timeout(600); assert "#/penyewa" in G.url, G.url
    step("Penyewa tidak bisa membuka /admin", role_guard, G)
    keluar(G)

    # ---------- PROVIDER: ASET ----------
    P.goto(BASE+"/#/pemilik/aset/baru"); P.wait_for_selector("#ti")
    def jam_terkunci():
        P.select_option("#ka","2"); assert P.locator("#hu option[value=hour]").is_disabled()
    step("Harga per jam terkunci untuk kategori dapur", jam_terkunci, P)
    def buat_aset():
        P.fill("#ti","Blender Industri 5 Liter"); P.fill("#lo","Padang"); P.fill("#hg","80000"); P.fill("#st","2"); P.fill("#de","Blender kapasitas besar untuk usaha jus dan minuman."); P.fill("#sp","5 liter, 2 HP")
        P.click("button:has-text('Simpan & lanjut')"); P.wait_for_selector("text=Foto aset"); assert "/ubah" in P.url
    step("Provider membuat aset lalu masuk halaman unggah foto", buat_aset, P)
    def foto_up():
        P.set_input_files("input[type=file]","/tmp/foto.png"); P.wait_for_selector(".photo-grid .ph", timeout=6000); assert P.locator(".photo-grid .ph").count()==1
    step("Unggah foto aset", foto_up, P)
    def foto_del():
        P.click(".photo-grid .ph button"); P.wait_for_timeout(700); assert P.locator(".photo-grid .ph").count()==0
    step("Hapus foto aset", foto_del, P)
    def foto_lagi():
        P.set_input_files("input[type=file]",["/tmp/foto.png","/tmp/foto.png"]); P.wait_for_timeout(1500); assert P.locator(".photo-grid .ph").count()==2
    step("Unggah dua foto sekaligus", foto_lagi, P)
    def ubah_aset():
        P.fill("#hg","90000"); P.fill("#st","3"); P.click("button:has-text('Simpan perubahan')"); P.wait_for_selector("table"); teks_ada(P,"Blender Industri"); teks_ada(P,"Rp90.000")
    step("Ubah harga dan stok aset", ubah_aset, P)
    def studio():
        P.goto(BASE+"/#/pemilik/aset/baru"); P.wait_for_selector("#ti"); P.fill("#ti","Studio Podcast Mini"); P.select_option("#ka","4"); P.select_option("#hu","hour"); P.fill("#lo","Bukittinggi"); P.fill("#hg","60000"); P.fill("#st","1"); P.fill("#de","Studio kedap suara untuk rekaman podcast dan video.")
        P.click("button:has-text('Simpan & lanjut')"); P.wait_for_selector("text=Foto aset")
    step("Provider membuat aset per jam (Ruang & Fasilitas)", studio, P)
    P.goto(BASE+"/#/pemilik/aset"); P.wait_for_selector("table")
    def nonaktif():
        P.locator("tr:has-text('Blender')").locator("button:has-text('Nonaktifkan')").click(); P.wait_for_timeout(700)
        assert "Nonaktif" in P.locator("tr:has-text('Blender')").inner_text()
        G.goto(BASE+"/#/aset?q=Blender"); G.reload(); G.wait_for_selector(".empty")
    step("Nonaktifkan aset menyembunyikannya dari marketplace", nonaktif, P)
    def aktif():
        P.locator("tr:has-text('Blender')").locator("button:has-text('Aktifkan')").click(); P.wait_for_timeout(700); G.goto(BASE+"/#/aset?q=Blender"); G.reload(); G.wait_for_selector(".asset-card")
    step("Aktifkan kembali aset", aktif, P)
    def hapus_kosong():
        P.goto(BASE+"/#/pemilik/aset/baru"); P.wait_for_selector("#ti"); P.fill("#ti","Aset Sementara"); P.select_option("#ka","1"); P.fill("#lo","Padang"); P.fill("#hg","5000"); P.fill("#st","1"); P.fill("#de","Aset untuk menguji penghapusan data.")
        P.click("button:has-text('Simpan & lanjut')"); P.wait_for_selector("text=Foto aset"); P.goto(BASE+"/#/pemilik/aset"); P.wait_for_selector("table")
        P.once("dialog", lambda d: d.accept()); P.locator("tr:has-text('Aset Sementara')").locator("button:has-text('Hapus')").click(); P.wait_for_timeout(800); assert P.locator("tr:has-text('Aset Sementara')").count()==0
    step("Hapus aset tanpa riwayat booking", hapus_kosong, P)

    # ---------- RENTER: BOOKING ----------
    def booking_harian():
        R.goto(BASE+"/#/aset?q=Blender"); R.wait_for_selector(".asset-card"); R.locator(".asset-card").first.click(); R.wait_for_selector(".total-box")
        R.fill("#d1",tgl(10)); R.fill("#d2",tgl(11)); R.fill("#qty","2"); R.wait_for_timeout(900); assert "360.000" in R.locator(".total-box").inner_text()
        R.click("button:has-text('Ajukan Booking')"); R.wait_for_selector(".flow"); status_badge(R,"Menunggu Provider")
    step("Renter mengajukan booking harian (Rp90.000 x 2 hari x 2 = Rp360.000)", booking_harian, R)
    def batal_dialog():
        tekan(R,"Batalkan"); R.wait_for_selector(".modal"); assert R.locator(".modal button:has-text('Batalkan booking')").is_disabled()
        dialog(R,"Jadwal berubah mendadak","Batalkan booking"); R.wait_for_selector(".stopped"); status_badge(R,"Dibatalkan"); teks_ada(R,"Jadwal berubah mendadak")
    step("Renter membatalkan Pending (alasan wajib, tombol terkunci tanpa alasan)", batal_dialog, R)
    def booking2():
        R.goto(BASE+"/#/aset?q=Blender"); R.wait_for_selector(".asset-card"); R.locator(".asset-card").first.click(); R.wait_for_selector(".total-box")
        R.fill("#d1",tgl(10)); R.fill("#d2",tgl(11)); R.fill("#qty","2"); R.wait_for_timeout(900); R.click("button:has-text('Ajukan Booking')"); R.wait_for_selector(".flow")
        S["b1"]=R.url
    S={}
    step("Renter membuat booking kedua", booking2, R)
    def p_terima():
        P.goto(BASE+"/#/pemilik/booking"); P.wait_for_selector("table"); P.locator("tr").nth(1).locator("a:has-text('Detail')").click(); P.wait_for_selector(".flow")
        teks_ada(P,"Tes Penyewa"); tekan(P,"Terima booking"); status_badge(P,"Menunggu Pembayaran")
    step("Provider menerima booking", p_terima, P)
    def r_bayar():
        R.reload(); R.wait_for_selector(".flow"); teks_ada(R,"Bayar sebelum"); tekan(R,"Bayar sekarang"); status_badge(R,"Dibayar"); teks_ada(R,"Pembayaran simulasi diterima")
    step("Renter membayar (simulasi) dan status jadi Dibayar", r_bayar, R)
    def r_paid_nocancel():
        assert R.locator("button:has-text('Batalkan')").count()==0 or not R.locator("button:text-is('Batalkan')").count(), "tombol Batalkan langsung masih ada"
        teks_ada(R,"Ajukan pembatalan")
    step("Booking Paid: hanya tersedia 'Ajukan pembatalan'", r_paid_nocancel, R)
    def r_minta_batal():
        tekan(R,"Ajukan pembatalan"); dialog(R,"Usaha tutup sementara","Kirim permintaan"); teks_ada(R,"Menunggu keputusan Admin")
    step("Renter mengajukan pembatalan booking yang sudah dibayar", r_minta_batal, R)

    # ---------- ADMIN ----------
    masuk(A,"admin@kapasitas.local","AdminDemo12345") if False else None
    A.goto(BASE+"/#/masuk"); A.fill("#email","admin@kapasitas.local"); A.fill("#pw",sys.argv[1] if len(sys.argv)>1 else "AdminDemo12345"); A.click("form button:has-text('Masuk')")
    step("Admin masuk ke panel", lambda: A.wait_for_selector(".kpis", timeout=5000), A)
    def a_dash():
        A.goto(BASE+"/#/admin"); A.wait_for_selector(".kpis"); t=A.locator(".kpis").inner_text(); assert "Pengguna" in t and "Transaksi" in t
    step("Dashboard Admin menampilkan statistik", a_dash, A)
    def a_tolak_minta():
        A.goto(BASE+"/#/admin/booking?status=Paid"); A.wait_for_selector("table"); teks_ada(A,"Ada permintaan batal"); A.locator("tr:has-text('Blender')").locator("a:has-text('Detail')").click(); A.wait_for_selector(".flow")
        tekan(A,"Tolak permintaan batal"); dialog(A,"Jadwal tetap berjalan","Tolak permintaan"); A.wait_for_timeout(500); assert A.locator("text=Menunggu keputusan Admin").count()==0
    step("Admin menolak permintaan pembatalan", a_tolak_minta, A)
    def p_return():
        P.reload(); P.wait_for_selector(".flow"); tekan(P,"Konfirmasi aset dikembalikan"); teks_ada(P,"Pemilik mengonfirmasi aset kembali")
    step("Provider mengonfirmasi aset dikembalikan", p_return, P)
    def r_selesai():
        R.reload(); R.wait_for_selector(".flow"); tekan(R,"Konfirmasi sewa selesai"); status_badge(R,"Selesai")
    step("Renter mengonfirmasi selesai (status Selesai)", r_selesai, R)
    def r_review():
        R.click("a:has-text('Beri ulasan')"); R.wait_for_selector(".rating"); assert R.locator("button:has-text('Kirim ulasan')").is_disabled()
        R.click(".rating button[aria-label='4 bintang']"); R.fill("#k","Blender kuat dan bersih."); R.click("button:has-text('Kirim ulasan')"); R.wait_for_selector(".flow"); assert R.locator("a:has-text('Beri ulasan')").count()==0
    step("Renter memberi ulasan 4 bintang (satu kali)", r_review, R)
    def lihat_rating():
        G.goto(BASE+"/#/aset?q=Blender"); G.reload(); G.wait_for_selector(".asset-card"); G.locator(".asset-card").first.click(); G.wait_for_selector(".stars"); teks_ada(G,"Blender kuat dan bersih"); assert "4" in G.locator(".stars").first.inner_text()
    step("Ulasan dan rating tampil di halaman aset", lihat_rating, G)

    # ---------- BOOKING PER JAM + REFUND ADMIN ----------
    def jam_booking():
        R.goto(BASE+"/#/aset?q=Studio Podcast"); R.wait_for_selector(".asset-card"); R.locator(".asset-card").first.click(); R.wait_for_selector(".total-box")
        R.fill("#dj",tgl(5)); R.select_option("#j1","9"); R.select_option("#j2","13"); R.wait_for_timeout(900); t=R.locator(".total-box").inner_text(); assert "240.000" in t and "4 jam" in t, t
        R.click("button:has-text('Ajukan Booking')"); R.wait_for_selector(".flow")
    step("Booking per jam: Rp60.000 x 4 jam = Rp240.000", jam_booking, R)
    def jam_invalid():
        R.goto(BASE+"/#/aset?q=Studio Podcast"); R.wait_for_selector(".asset-card"); R.locator(".asset-card").first.click(); R.wait_for_selector(".total-box"); R.select_option("#j1","15"); R.select_option("#j2","10"); R.wait_for_timeout(900); teks_ada(R,"Jam selesai harus setelah jam mulai")
    step("Jam selesai sebelum jam mulai ditolak", jam_invalid, R)
    def jam_flow():
        P.goto(BASE+"/#/pemilik/booking?status=Pending"); P.wait_for_selector("table"); P.locator("a:has-text('Detail')").first.click(); P.wait_for_selector(".flow"); tekan(P,"Tolak"); dialog(P,"Studio sedang direnovasi","Tolak booking"); status_badge(P,"Ditolak"); teks_ada(P,"Studio sedang direnovasi")
    step("Provider menolak booking dengan alasan", jam_flow, P)
    def jam2():
        R.goto(BASE+"/#/aset?q=Studio Podcast"); R.wait_for_selector(".asset-card"); R.locator(".asset-card").first.click(); R.wait_for_selector(".total-box")
        R.fill("#dj",tgl(6)); R.select_option("#j1","10"); R.select_option("#j2","12"); R.wait_for_timeout(900); R.click("button:has-text('Ajukan Booking')"); R.wait_for_selector(".flow")
        P.goto(BASE+"/#/pemilik/booking?status=Pending"); P.wait_for_selector("table"); P.locator("a:has-text('Detail')").first.click(); P.wait_for_selector(".flow"); tekan(P,"Terima booking")
        R.reload(); R.wait_for_selector(".flow"); tekan(R,"Bayar sekarang"); status_badge(R,"Dibayar"); S["jam"]=R.url
    step("Booking per jam: ajukan, diterima, dibayar", jam2, R)
    def admin_cancel():
        A.goto(BASE+"/#/admin/booking?status=Paid"); A.wait_for_selector("table"); A.locator("tr:has-text('Studio Podcast')").locator("a:has-text('Detail')").click(); A.wait_for_selector(".flow")
        tekan(A,"Batalkan (Admin)"); dialog(A,"Disetujui, usaha tutup","Batalkan booking","refunded"); status_badge(A,"Dibatalkan"); teks_ada(A,"Dikembalikan (simulasi)")
    step("Admin membatalkan booking Paid dengan refund simulasi", admin_cancel, A)
    def trx():
        A.goto(BASE+"/#/admin/transaksi"); A.wait_for_selector("table"); teks_ada(A,"Dana dikembalikan"); R.goto(BASE+"/#/penyewa/transaksi"); R.wait_for_selector("table"); assert R.locator("tbody tr").count()>=2
    step("Riwayat transaksi Admin dan Renter tampil (ada refund)", trx, A)
    def p_trx():
        P.goto(BASE+"/#/pemilik/transaksi"); P.wait_for_selector("table"); assert P.locator("tbody tr").count()>=2
    step("Riwayat transaksi Provider tampil", p_trx, P)

    # ---------- ADMIN: PENGGUNA, ASET, KATEGORI, LOG ----------
    def deaktif():
        A.goto(BASE+"/#/admin/pengguna"); A.wait_for_selector("table"); A.fill("input[placeholder*='Cari']","Tes Penyewa"); A.click("button:has-text('Cari')"); A.wait_for_timeout(800)
        A.locator("tr:has-text('Tes Penyewa')").locator("button:has-text('Nonaktifkan')").click(); dialog(A,"Melanggar ketentuan platform","Nonaktifkan akun"); A.wait_for_timeout(600); teks_ada(A,"Melanggar ketentuan platform")
    step("Admin menonaktifkan pengguna dengan alasan", deaktif, A)
    def login_blok():
        R.reload(); R.wait_for_timeout(1200); 
        assert "#/masuk" in R.url or R.locator("#email").count(), R.url
    step("Sesi pengguna nonaktif langsung dikeluarkan", login_blok, R)
    def login_nonaktif():
        masuk(R,"tes.penyewa@example.com"); teks_ada(R,"dinonaktifkan")
    step("Login pengguna nonaktif ditolak dengan alasan", login_nonaktif, R)
    def aktifkan():
        A.locator("tr:has-text('Tes Penyewa')").locator("button:has-text('Aktifkan')").click(); A.wait_for_timeout(700); masuk(R,"tes.penyewa@example.com"); R.wait_for_selector(".kpis")
    step("Admin mengaktifkan kembali; pengguna bisa login lagi", aktifkan, R)
    def moderasi():
        A.goto(BASE+"/#/admin/aset"); A.wait_for_selector("table"); A.fill("input[placeholder*='Cari']","Blender"); A.click("button:has-text('Cari')"); A.wait_for_timeout(800)
        A.locator("tr:has-text('Blender')").locator("button:has-text('Moderasi')").click(); dialog(A,"Foto tidak sesuai","Nonaktifkan aset"); A.wait_for_timeout(600); assert "Dimoderasi" in A.locator("tr:has-text('Blender') .badge").inner_text()
        G.goto(BASE+"/#/aset?q=Blender"); G.reload(); G.wait_for_selector(".empty")
    step("Admin memoderasi aset: hilang dari marketplace", moderasi, A)
    def prov_blok():
        P.goto(BASE+"/#/pemilik/aset"); P.wait_for_selector("table"); r=P.locator("tr:has-text('Blender')"); teks_ada(P,"Foto tidak sesuai"); assert r.locator("button:has-text('Aktifkan')").count()==0
    step("Provider melihat alasan moderasi dan tak bisa mengaktifkan", prov_blok, P)
    def pulihkan():
        A.locator("tr:has-text('Blender')").locator("button:has-text('Pulihkan')").click(); A.wait_for_timeout(700); assert "Nonaktif" in A.locator("tr:has-text('Blender')").inner_text()
    step("Admin memulihkan aset (kembali nonaktif)", pulihkan, A)
    def kategori():
        A.goto(BASE+"/#/admin/kategori"); A.wait_for_selector("table"); A.fill("#kn","Alat Pertanian"); assert A.input_value("#ks")=="alat-pertanian"; A.fill("#kd","Traktor mini dan alat tani."); A.click("button:has-text('Simpan')"); teks_ada(A,"Kategori disimpan"); teks_ada(A,"Alat Pertanian")
        A.locator("tr:has-text('Alat Pertanian')").locator("button:has-text('Ubah')").click(); A.fill("#kn","Alat Pertanian & Perkebunan"); A.click("button:has-text('Simpan')"); teks_ada(A,"Perkebunan")
        A.once("dialog", lambda d: d.accept()); A.locator("tr:has-text('Perkebunan')").locator("button:has-text('Hapus')").click(); A.wait_for_timeout(800); assert A.locator("tr:has-text('Perkebunan')").count()==0
    step("Admin: tambah, ubah, hapus kategori", kategori, A)
    def kat_dipakai():
        A.once("dialog", lambda d: d.accept()); A.locator("tr:has-text('Peralatan Dapur')").locator("button:has-text('Hapus')").click(); teks_ada(A,"sudah dipakai aset")
    step("Kategori yang dipakai aset tidak bisa dihapus", kat_dipakai, A)
    def log():
        A.goto(BASE+"/#/admin/log"); A.wait_for_selector("table"); t=A.locator("table").inner_text()
        for k in ["Menonaktifkan pengguna","Mengaktifkan pengguna","Memoderasi aset","Memulihkan aset","Membatalkan booking","Membuat kategori","Menolak permintaan pembatalan"]: assert k in t, k
    step("Log aktivitas Admin mencatat semua tindakan penting", log, A)

    # ---------- PROFIL & PASSWORD ----------
    def profil():
        R.goto(BASE+"/#/penyewa/profil"); R.wait_for_selector("#nm"); R.fill("#nm","Tes Penyewa Baru"); R.fill("#al","Jl. Contoh No. 1, Padang"); R.click("button:has-text('Simpan profil')"); teks_ada(R,"Profil disimpan"); R.reload(); R.wait_for_selector("#nm"); assert R.input_value("#al")=="Jl. Contoh No. 1, Padang"
    step("Ubah profil dan alamat tersimpan", profil, R)
    def ganti_pw():
        R.fill("#p1",PW); R.fill("#p2","PasswordBaru456"); R.click("button:has-text('Ganti kata sandi')"); teks_ada(R,"Kata sandi diganti"); keluar(R); masuk(R,"tes.penyewa@example.com","PasswordBaru456"); R.wait_for_selector(".kpis")
    step("Ganti password lalu login dengan password baru", ganti_pw, R)
    def pw_lama():
        keluar(R); masuk(R,"tes.penyewa@example.com",PW); teks_ada(R,"Email atau kata sandi tidak valid")
    step("Password lama tidak berlaku lagi", pw_lama, R)

    # ---------- DASHBOARD & MOBILE ----------
    def dash_p():
        P.goto(BASE+"/#/pemilik"); P.wait_for_selector(".kpis"); t=P.locator(".kpis").inner_text(); assert "Pendapatan" in t
    step("Dashboard Provider menampilkan pendapatan & ulasan", dash_p, P)
    def dash_r():
        R2=ctx(); masuk(R2,"rina@demo.kapasitas.id","DemoKapasitas123"); R2.wait_for_selector(".kpis"); assert "Total pembayaran" in R2.locator(".kpis").inner_text()
    step("Dashboard Renter menampilkan ringkasan", dash_r)
    def mobile():
        M=ctx(390,800); M.goto(BASE+"/"); M.wait_for_selector(".asset-card"); M.click(".menu-btn"); M.wait_for_selector(".nav.open"); teks_ada(M,"Jelajahi Aset"); M.click(".nav.open a:has-text('Jelajahi Aset')"); M.wait_for_selector(".asset-card"); assert "#/aset" in M.url
        sw=M.evaluate("document.documentElement.scrollWidth"); assert sw<=392, f"overflow horizontal {sw}"
    step("Mobile: menu hamburger bekerja & tidak ada scroll samping", mobile)
    def mobile_dash():
        M=ctx(390,800); masuk(M,"sari@demo.kapasitas.id","DemoKapasitas123"); M.wait_for_selector(".kpis"); M.goto(BASE+"/#/pemilik/booking"); M.wait_for_selector("table"); sw=M.evaluate("document.documentElement.scrollWidth"); assert sw<=392, f"overflow {sw}"
    step("Mobile: dashboard pemilik tidak melebar", mobile_dash)
    b.close()

ok=sum(1 for s,_ in hasil if s=="OK")
for s,n in hasil: print(("✔ " if s=="OK" else "✘ ")+n)
print(f"\nHASIL: {ok}/{len(hasil)} lulus")
print("ERROR KONSOL/HALAMAN:", errs[:8] if errs else "tidak ada")
