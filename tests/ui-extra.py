"""Skenario tambahan (di luar ui-e2e.py): rebutan stok, batas bayar, batas stok, foto, sesi, responsif, rate limit.
Butuh server di :3100 (SERVE_FRONTEND=true), data demo terisi, dan psql untuk memanipulasi waktu bayar."""
import subprocess, sys, zlib, struct, json, urllib.request, urllib.error
from datetime import date, timedelta
from playwright.sync_api import sync_playwright, expect
BASE="http://127.0.0.1:3100"; PW="Rahasia123"; DEMO="DemoKapasitas123"
PSQL=sys.argv[1] if len(sys.argv)>1 else "psql"; DB=sys.argv[2] if len(sys.argv)>2 else "postgresql://postgres@127.0.0.1:5433/kapasitas_dev"
tgl=lambda n:(date.today()+timedelta(days=n)).isoformat()
def sql(q): subprocess.run([PSQL,DB,"-q","-c",q],check=True,capture_output=True)
def png(path,seed):
    w,h=240,160; raw=b"".join(b"\x00"+bytes([(36+seed*40)%255,86,199])*w for _ in range(h))
    def ch(t,d): c=struct.pack(">I",len(d))+t+d; return c+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
    open(path,"wb").write(b"\x89PNG\r\n\x1a\n"+ch(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))+ch(b"IDAT",zlib.compress(raw))+ch(b"IEND",b""))
FOTO=[f"/tmp/f{i}.png" for i in range(6)]
for i,f in enumerate(FOTO): png(f,i)

hasil=[]; errs=[]
def step(nama,fn,pg=None):
    try: fn(); hasil.append(("OK",nama))
    except Exception as e:
        hasil.append(("GAGAL",nama+" -> "+str(e).split("\n")[0][:220]))
        if pg:
            try: pg.screenshot(path=f"/tmp/shots/x-gagal-{len(hasil)}.png")
            except: pass
def masuk(pg,email,pw=DEMO):
    pg.goto(BASE+"/#/masuk"); pg.fill("#email",email); pg.fill("#pw",pw); pg.click("form button:has-text('Masuk')")
def dialog(pg,teks,tombol):
    pg.wait_for_selector(".modal"); pg.fill("#alasan",teks); pg.click(f".modal button:has-text('{tombol}')"); pg.wait_for_selector(".modal",state="detached")
def buka_aset(pg,nama):
    pg.goto(BASE+"/#/aset?q="+nama.replace(" ","%20")); pg.reload(); pg.wait_for_selector(".asset-card"); pg.locator(".asset-card").first.click(); pg.wait_for_selector(".total-box")
def pesan(pg,nama,d1,d2,qty=1):
    buka_aset(pg,nama); pg.fill("#d1",tgl(d1)); pg.fill("#d2",tgl(d2)); pg.fill("#qty",str(qty)); pg.wait_for_timeout(900); pg.click("button:has-text('Ajukan Booking')"); pg.wait_for_selector(".flow"); return pg.url
def isi_daftar(pg,nama,email):
    pg.goto(BASE+"/#/daftar"); pg.fill("#n",nama); pg.fill("#e",email); pg.fill("#t","081300000099"); pg.fill("#p",PW); pg.fill("#u",PW); pg.click("form button:has-text('Daftar')"); pg.wait_for_selector(".kpis")

with sync_playwright() as p:
    b=p.chromium.launch()
    def ctx(w=1280,h=900):
        pg=b.new_context(viewport={"width":w,"height":h}).new_page()
        pg.on("pageerror",lambda e:errs.append("pageerror: "+str(e)))
        pg.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and not any(k in m.text for k in ["401","403","404","409","400","429"]) else None)
        return pg
    R1,R2,S,B=ctx(),ctx(),ctx(),ctx()
    masuk(R1,"rina@demo.kapasitas.id"); R1.wait_for_selector(".kpis")
    isi_daftar(R2,"Penyewa Dua","dua.penyewa@example.com")
    masuk(S,"sari@demo.kapasitas.id"); S.wait_for_selector(".kpis")
    masuk(B,"budi@demo.kapasitas.id"); B.wait_for_selector(".kpis")

    # ---- E1: rebutan stok (kamera hanya 1 unit) ----
    U={}
    step("Dua penyewa mengajukan booking untuk 1 unit kamera pada tanggal sama (keduanya Pending)", lambda: (U.update(a=pesan(R1,"Kamera",40,41)), U.update(b=pesan(R2,"Kamera",40,41))), R2)
    def terima_pertama():
        S.goto(BASE+"/#/pemilik/booking?status=Pending"); S.reload(); S.wait_for_selector("table"); S.locator("tr:has-text('Rina Putri'):has-text('Kamera')").first.locator("a:has-text('Detail')").click(); S.wait_for_selector(".flow"); S.click("button:has-text('Terima booking')"); expect(S.locator(".page-head .badge")).to_contain_text("Menunggu Pembayaran",timeout=4000)
    step("Pemilik menerima booking pertama (stok terkunci)", terima_pertama, S)
    def terima_kedua():
        S.goto(BASE+"/#/pemilik/booking?status=Pending"); S.reload(); S.wait_for_selector("table"); S.locator("tr:has-text('Penyewa Dua')").locator("a:has-text('Detail')").click(); S.wait_for_selector(".flow"); S.click("button:has-text('Terima booking')"); S.wait_for_selector(".alert-error",timeout=4000); t=S.locator(".alert-error").inner_text(); assert "Stok" in t and "tidak dapat diterima" in t, t
    step("Booking kedua DITOLAK sistem saat diterima: stok sudah habis (anti-overbooking)", terima_kedua, S)
    def renter3_langsung():
        buka_aset(R2,"Kamera"); R2.fill("#d1",tgl(40)); R2.fill("#d2",tgl(41)); R2.wait_for_timeout(900); t=R2.locator(".total-box").inner_text(); assert "Tidak cukup stok" in t, t; assert R2.locator("button:has-text('Ajukan Booking')").is_disabled()
    step("Halaman aset menampilkan 'Tidak cukup stok' dan mengunci tombol booking", renter3_langsung, R2)

    # ---- E2: batas bayar 12 jam ----
    def kedaluwarsa():
        R1.goto(U["a"]); R1.reload(); R1.wait_for_selector(".flow"); teks=R1.locator(".todo").inner_text(); assert "Bayar sebelum" in teks
        sql("UPDATE bookings SET payment_due_at = now() - interval '2 minutes' WHERE status='Accepted' AND renter_id=(SELECT id FROM users WHERE email='rina@demo.kapasitas.id') AND asset_id=(SELECT id FROM assets WHERE title LIKE 'Kamera%') AND start_at > now() + interval '30 days'")
        R1.reload(); R1.wait_for_selector(".stopped"); expect(R1.locator(".page-head .badge")).to_contain_text("Dibatalkan"); assert "Batas waktu pembayaran terlewati" in R1.locator(".stopped").inner_text()
    step("Lewat batas bayar: booking dibatalkan otomatis oleh sistem", kedaluwarsa, R1)
    def stok_bebas():
        S.goto(BASE+"/#/pemilik/booking?status=Pending"); S.reload(); S.wait_for_selector("table"); S.locator("tr:has-text('Penyewa Dua')").locator("a:has-text('Detail')").click(); S.wait_for_selector(".flow"); S.click("button:has-text('Terima booking')"); expect(S.locator(".page-head .badge")).to_contain_text("Menunggu Pembayaran",timeout=4000)
    step("Setelah kedaluwarsa stok bebas: booking kedua kini bisa diterima", stok_bebas, S)

    # ---- E3: stok tidak boleh di bawah jumlah terpesan ----
    def stok_konflik():
        B.goto(BASE+"/#/pemilik/aset"); B.reload(); B.wait_for_selector("table"); B.locator("tr:has-text('Mixer')").locator("a:has-text('Ubah')").click(); B.wait_for_selector("#st"); B.fill("#st","1"); B.click("button:has-text('Simpan perubahan')"); B.wait_for_selector(".alert-error"); t=B.locator(".alert-error").inner_text(); assert "Stok tidak boleh di bawah" in t, t
    step("Menurunkan stok di bawah jumlah yang sudah dibayar ditolak", stok_konflik, B)

    # ---- E4: batas 5 foto + galeri ----
    def lima_foto():
        B.goto(BASE+"/#/pemilik/aset"); B.reload(); B.wait_for_selector("table"); B.locator("tr:has-text('Oven')").locator("a:has-text('Ubah')").click(); B.wait_for_selector("text=Foto aset")
        for f in FOTO[:5]: B.set_input_files("input[type=file]",f); B.wait_for_timeout(700)
        B.wait_for_timeout(800); assert B.locator(".photo-grid .ph").count()==5, B.locator(".photo-grid .ph").count()
        assert B.locator("input[type=file]").is_disabled()
    step("Unggah 5 foto: input terkunci setelah batas lima", lima_foto, B)
    def galeri():
        G=ctx(); buka_aset(G,"Oven"); G.wait_for_selector(".thumbs button"); n=G.locator(".thumbs button").count(); assert n==5, n
        a=G.locator(".gallery-main img").get_attribute("src"); G.locator(".thumbs button").nth(3).click(); G.wait_for_timeout(300); c=G.locator(".gallery-main img").get_attribute("src"); assert a!=c
    step("Detail aset: galeri 5 foto dan pergantian foto utama", galeri)

    # ---- E5: validasi periode & sesi ----
    def maks90():
        buka_aset(R2,"Mixer"); R2.fill("#d1",tgl(5)); R2.fill("#d2",tgl(130)); R2.wait_for_timeout(1000); R2.wait_for_selector(".alert-error"); assert "90 hari" in R2.locator(".alert-error").inner_text()
    step("Durasi harian lebih dari 90 hari menampilkan pesan", maks90, R2)
    def token_rusak():
        R1.evaluate("()=>{const s=JSON.parse(localStorage.getItem('kapasitas.session'));s.token='abc.def.ghi';localStorage.setItem('kapasitas.session',JSON.stringify(s))}")
        R1.goto(BASE+"/#/penyewa"); R1.reload(); R1.wait_for_selector("#email",timeout=6000); assert "masuk" in R1.url
    step("Token rusak: sesi dibersihkan dan diarahkan ke halaman masuk", token_rusak, R1)
    def sesi_dicabut():
        X=ctx(); masuk(X,"dua.penyewa@example.com",PW); X.wait_for_selector(".kpis")
        R2.goto(BASE+"/#/penyewa/profil"); R2.reload(); R2.wait_for_selector("#p1"); R2.fill("#p1",PW); R2.fill("#p2","GantiBaru789"); R2.click("button:has-text('Ganti kata sandi')"); R2.wait_for_selector(".alert-ok")
        X.goto(BASE+"/#/penyewa/booking"); X.reload(); X.wait_for_selector("#email",timeout=6000)
    step("Ganti password di satu perangkat mengeluarkan sesi di perangkat lain", sesi_dicabut, R2)

    # ---- E6: navigasi beranda ----
    def beranda_nav():
        G=ctx(); G.goto(BASE+"/"); G.wait_for_selector(".cat-tile"); G.locator(".cat-tile").nth(3).click(); G.wait_for_url("**/kategori/ruang-fasilitas-usaha"); expect(G.locator("h1")).to_contain_text("Ruang",timeout=5000); expect(G.locator(".asset-card")).to_have_count(2,timeout=5000)
        G.goto(BASE+"/"); G.wait_for_selector(".asset-card"); G.locator(".grid-assets .asset-card").first.click(); G.wait_for_selector(".total-box")
        G.goto(BASE+"/"); G.wait_for_selector(".footer"); G.click(".footer a:has-text('Dapur')"); G.wait_for_url("**/kategori/peralatan-dapur-kuliner"); expect(G.locator("h1")).to_contain_text("Dapur",timeout=5000)
    step("Beranda: ubin kategori, kartu aset terbaru, dan tautan footer berfungsi", beranda_nav)

    # ---- E6b: kategori, footer, menu, hero, API mati, batas bayar 12 jam ----
    KATS=[("mesin-peralatan-produksi","Mesin & Peralatan Produksi",2),("peralatan-dapur-kuliner","Peralatan Dapur & Kuliner",2),("peralatan-kreatif-multimedia","Peralatan Kreatif & Multimedia",2),("ruang-fasilitas-usaha","Ruang & Fasilitas Usaha",2)]
    def rak_beranda():
        G=ctx(); G.goto(BASE+"/"); G.wait_for_selector(".shelf")
        assert G.locator(".shelf").count()==4, G.locator(".shelf").count()
        for slug,nama,n in KATS:
            rak=G.locator(f"section#{slug}"); expect(rak.locator("h2")).to_contain_text(nama.split(" ")[0]); assert rak.locator(".asset-card:not(.cta-tile)").count()==n, (slug, rak.locator(".asset-card").count())
    step("Beranda: 4 rak kategori, masing-masing menampilkan aset", rak_beranda)
    def footer_kategori():
        G=ctx(); G.goto(BASE+"/"); G.wait_for_selector(".footer")
        teks=G.locator(".footer .container > p").inner_text().strip(); assert teks=="KAPASITAS™", teks
        assert "MVP" not in G.locator(".footer").inner_text() and "simulasi" not in G.locator(".footer").inner_text()
        for kata,(slug,nama,n) in zip(["Mesin & Produksi","Dapur & Kuliner","Kreatif & Multimedia","Ruang & Fasilitas"],KATS):
            G.goto(BASE+"/"); G.wait_for_selector(".footer"); G.locator(".footer").get_by_text(kata,exact=True).click(); G.wait_for_url(f"**/kategori/{slug}")
            expect(G.locator(".cat-banner h1")).to_have_text(nama,timeout=5000); expect(G.locator(".grid-assets .asset-card")).to_have_count(n,timeout=5000)
            assert G.locator(".cat-banner .scene").count()==1 and "aset tersedia" in G.locator(".cat-banner").inner_text()
    step("Footer 'KAPASITAS™' saja; 4 tautan kategori membuka halaman berisi banner + aset", footer_kategori)
    def menu_kategori():
        G=ctx(); G.goto(BASE+"/"); G.wait_for_selector(".dd-btn"); G.click(".dd-btn"); G.wait_for_selector(".dd-menu a"); assert G.locator(".dd-menu a").count()==4
        G.keyboard.press("Escape"); G.wait_for_timeout(300); assert not G.locator(".dropdown.open").count()
        G.click(".dd-btn"); G.locator(".dd-menu a").nth(2).click(); G.wait_for_url("**/kategori/peralatan-kreatif-multimedia"); assert not G.locator(".dropdown.open").count()
        G.click(".dd-btn"); G.mouse.click(5,400); G.wait_for_timeout(300); assert not G.locator(".dropdown.open").count()
    step("Menu Kategori di navbar: buka, Escape/klik luar menutup, tautan berfungsi", menu_kategori)
    def menu_mobile():
        M=ctx(390,800); M.goto(BASE+"/"); M.click(".menu-btn"); M.wait_for_selector(".nav.open"); M.click(".nav.open .dd-btn"); M.locator(".nav.open .dd-menu a").first.click(); M.wait_for_url("**/kategori/**"); assert not M.locator(".nav.open").count()
    step("Menu mobile: kategori bisa dibuka & menu menutup setelah memilih", menu_mobile)
    def bayar12():
        G=ctx(); G.goto(BASE+"/"); G.wait_for_selector(".assure"); assert "Bayar dalam 12 jam" in G.locator(".assure").inner_text()
        buka_aset(G,"Mixer"); assert "12 jam" in G.locator("body").inner_text() and "1 jam" not in G.locator("body").inner_text().replace("12 jam","")
        assert json.loads(urllib.request.urlopen(BASE+"/api/config").read())["data"]["paymentWindowMinutes"]==720
    step("Batas bayar 12 jam tampil di UI dan sesuai /api/config (720 menit)", bayar12)
    def bayar_deadline():
        X=ctx(); masuk(X,"rina@demo.kapasitas.id"); X.wait_for_selector(".kpis"); X.goto(BASE+"/#/penyewa/booking"); X.reload(); X.wait_for_selector("table")
        row=X.locator("tr:has-text('Menunggu Pembayaran')").first; row.locator("a:has-text('Detail')").click(); X.wait_for_selector(".todo"); t=X.locator(".todo").inner_text(); import re as _re
        m=_re.search(r"Sisa (\d+) menit",t); assert m and 600<=int(m.group(1))<=720, t
    step("Booking yang baru disetujui memberi sisa waktu bayar sekitar 12 jam", bayar_deadline)
    def kategori_kosong():
        sql("UPDATE assets SET status='inactive' WHERE category_id=(SELECT id FROM categories WHERE slug='mesin-peralatan-produksi')")
        G=ctx(); G.goto(BASE+"/#/kategori/mesin-peralatan-produksi"); G.reload(); G.wait_for_selector(".empty h3"); assert "Belum ada aset di Mesin" in G.locator(".empty").first.inner_text()
        G.wait_for_selector("text=Aset lain yang mungkin kamu suka"); assert G.locator(".grid-assets .asset-card").count()==4
        G.goto(BASE+"/"); G.wait_for_selector("section#mesin-peralatan-produksi"); assert "Belum ada aset di kategori ini" in G.locator("section#mesin-peralatan-produksi").inner_text()
        sql("UPDATE assets SET status='active' WHERE category_id=(SELECT id FROM categories WHERE slug='mesin-peralatan-produksi')")
    step("Kategori tanpa aset: halaman & rak beranda menampilkan keadaan kosong + saran aset", kategori_kosong)
    def slug_asing():
        G=ctx(); G.goto(BASE+"/#/kategori/tidak-ada"); G.reload(); G.wait_for_selector("text=Kategori tidak ditemukan")
    step("Alamat kategori yang tidak ada menampilkan pesan, bukan halaman kosong", slug_asing)
    def prefill():
        S.goto(BASE+"/#/kategori/ruang-fasilitas-usaha"); S.reload(); S.wait_for_selector(".cat-banner"); S.click("a:has-text('Sewakan aset di kategori ini')"); S.wait_for_selector("#ka")
        kid=S.evaluate("document.querySelector('#ka').selectedOptions[0].textContent"); assert "Ruang" in kid, kid
    step("'Sewakan aset di kategori ini' mengisi kategori di formulir aset", prefill, S)
    def api_mati():
        G=b.new_context(viewport={"width":1280,"height":900}).new_page(); G.route("**/api/**", lambda r: r.fulfill(status=500, body=""))  # sengaja 500; konteks ini tidak ikut dihitung sebagai error
        G.goto(BASE+"/"); G.wait_for_selector(".error-state"); t=G.locator(".error-state").first.inner_text(); assert "tidak dapat dihubungi" in t and "Coba lagi" in t, t
        G.unroute("**/api/**"); G.click(".error-state button"); G.wait_for_selector(".shelf",timeout=6000); assert G.locator(".error-state").count()==0
    step("API mati: beranda menampilkan pesan jelas + tombol 'Coba lagi' yang memulihkan halaman", api_mati)
    def hero_semua_ukuran():
        gagal=[]
        for w,h in [(360,640),(390,844),(768,1024),(820,1180),(1024,768),(1280,720),(1366,768),(1440,900),(1920,1080),(2560,1440),(3200,1800),(3840,2160),(6000,1600)]:
            H=ctx(w,h); H.goto(BASE+"/"); H.wait_for_selector(".hero-img"); H.wait_for_timeout(500)
            r=H.evaluate("""()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const hero=q('.hero'),bg=q('.hero-bg'),img=q('.hero-img');const c=document.querySelector('#cari');c.scrollIntoView({block:'center'});const b=c.getBoundingClientRect();const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
              return {hero:[hero.width,hero.height],bg:[bg.width,bg.height],imgW:img.width,imgH:img.height,imgBottom:Math.round(img.bottom-hero.bottom+ (window.scrollY*0)),natural:document.querySelector('.hero-img').naturalWidth/document.querySelector('.hero-img').naturalHeight,onTop:!!(top&&top.closest('.hero-in')),over:document.documentElement.scrollWidth>innerWidth+1,fit:getComputedStyle(document.querySelector('.hero-img')).objectFit}}""")
            ok_bg=abs(r["bg"][0]-r["hero"][0])<1.5 and abs(r["bg"][1]-r["hero"][1])<1.5
            if w<=980: ok_img=abs(r["imgW"]-r["hero"][0])<1.5 and abs(r["imgW"]/r["imgH"]-2.0)<0.03 and r["imgH"]<=r["hero"][1]+1
            else: ok_img=abs(r["imgH"]-r["hero"][1])<1.5 and r["imgW"]<=r["hero"][0]+1 and r["fit"]=="cover"
            if not (ok_bg and ok_img and r["onTop"] and not r["over"]): gagal.append(f"{w}px: {r}")
            H.context.close()
        assert not gagal, " | ".join(gagal[:3])
    step("Hero: latar menutup seluruh hero, rasio gambar utuh, konten di atas latar, tanpa scroll samping (13 ukuran layar)", hero_semua_ukuran)

    # ---- E7: sapuan responsif (3 ukuran x semua halaman) ----
    RUTE={"tamu":["/","/#/aset","/#/aset/1","/#/masuk","/#/daftar","/#/zzz"],
          "rina":["/#/penyewa","/#/penyewa/booking","/#/penyewa/transaksi","/#/penyewa/profil"],
          "sari":["/#/pemilik","/#/pemilik/aset","/#/pemilik/aset/baru","/#/pemilik/booking","/#/pemilik/transaksi","/#/pemilik/profil"],
          "admin":["/#/admin","/#/admin/pengguna","/#/admin/aset","/#/admin/kategori","/#/admin/booking","/#/admin/transaksi","/#/admin/log"]}
    AKUN={"rina":("rina@demo.kapasitas.id",DEMO),"sari":("sari@demo.kapasitas.id",DEMO),"admin":("admin@kapasitas.local","AdminDemo12345")}
    lebar_buruk=[]
    for w,h in [(390,800),(768,900),(1280,800)]:
        for peran,daftar_rute in RUTE.items():
            pg=ctx(w,h)
            if peran!="tamu": masuk(pg,*AKUN[peran]); pg.wait_for_selector(".kpis")
            for r in daftar_rute:
                pg.goto(BASE+r); pg.reload(); pg.wait_for_timeout(600)
                sw=pg.evaluate("document.documentElement.scrollWidth"); 
                if sw>w+1: lebar_buruk.append(f"{w}px {r} (lebar isi {sw})")
                if r=="/" or r=="/#/penyewa" or r=="/#/admin/pengguna" or r=="/#/aset/1": 
                    if w==768: pg.screenshot(path=f"/tmp/shots/tab-{r.replace('/','_').replace('#','')}.png")
            pg.context.close()
    step(f"Sapuan responsif: 3 ukuran layar x 23 halaman, tidak ada scroll samping ({len(lebar_buruk)} pelanggaran)", lambda: (_ for _ in ()).throw(AssertionError("; ".join(lebar_buruk[:6]))) if lebar_buruk else None)

    # ---- E8: rate limit login ----
    def ratelimit():
        kode=[]
        for i in range(36):
            req=urllib.request.Request(BASE+"/api/auth/login",data=json.dumps({"email":"x@y.id","password":"Salah12345"}).encode(),headers={"Content-Type":"application/json"},method="POST")
            try: urllib.request.urlopen(req)
            except urllib.error.HTTPError as e: kode.append(e.code)
        assert 429 in kode, set(kode)
    step("Percobaan login beruntun dibatasi (HTTP 429)", ratelimit)
    def kesehatan():
        for u,k in [("/healthz","ok"),("/api/health","connected")]:
            assert k in urllib.request.urlopen(BASE+u).read().decode()
    step("Endpoint health check (server dan database)", kesehatan)
    b.close()
ok=sum(1 for s,_ in hasil if s=="OK")
for s,n in hasil: print(("✔ " if s=="OK" else "✘ ")+n)
print(f"\nHASIL EXTRA: {ok}/{len(hasil)} lulus"); print("ERROR KONSOL/HALAMAN:", errs[:8] if errs else "tidak ada")
