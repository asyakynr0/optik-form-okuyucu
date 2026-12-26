/* =========================================================
   ANA SCRIPT
   - Masaüstü kontrolü
   - Sekme geçişleri
   - Kamera + fener + yön uyarısı
   - Üç aşamalı doğrulama
   - Cevap anahtarı okuma/kaydetme/silme
   - Öğrenci tarama + değerlendirme
   - Sonuçlar + CSV + silme
   - Pop-up'lar
   ========================================================= */

/* ---------- Service Worker kaydı ---------- */
if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js")
            .then(function () { console.log("Service Worker kayıtlı"); })
            .catch(function (hata) { console.log("SW hatası:", hata); });
    });
}

/* ---------- Öğrenci kayıtları ---------- */
const OGRENCILER = [
    { no: "234442001", ad: "Halil Arslan" },
    { no: "234442003", ad: "Elif Karaca" },
    { no: "234442006", ad: "Mert Yıldırım" },
    { no: "234442007", ad: "Zeynep Aydın" },
    { no: "234442011", ad: "Kerem Demir" },
    { no: "254442014", ad: "Asya Şevval Kaynar" }
];

function ogrenciBul(no) {
    return OGRENCILER.find(o => o.no === no) || null;
}

/* ---------- Masaüstü kontrolü ---------- */
function masaustuMu() {
    const ua = navigator.userAgent;
    return !/Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

if (masaustuMu()) {
    document.getElementById("masaustuEkrani").style.display = "block";
    document.getElementById("mobilUygulama").style.display = "none";
}

/* ---------- Pop-up ---------- */
function popupGoster(mesaj, tur, zorunlu) {
    const katman = document.getElementById("popupKatman");
    const kutu = document.getElementById("popupKutu");
    const mesajEl = document.getElementById("popupMesaj");
    const btn = document.getElementById("popupTamamBtn");

    mesajEl.textContent = mesaj;
    kutu.className = "popup-kutu " + (tur === "basari" ? "basari" : "uyari");
    katman.style.display = "flex";

    if (zorunlu) {
        btn.style.display = "inline-block";
        btn.onclick = function () { katman.style.display = "none"; };
    } else {
        btn.style.display = "none";
        setTimeout(function () { katman.style.display = "none"; }, 1800);
    }
}

/* ---------- Sekme geçişleri ---------- */
document.querySelectorAll(".sekme-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
        document.querySelectorAll(".sekme-btn").forEach(b => b.classList.remove("aktif"));
        document.querySelectorAll(".sekme").forEach(s => s.classList.remove("icerik-aktif"));
        btn.classList.add("aktif");
        document.getElementById(btn.dataset.sekme).classList.add("icerik-aktif");
    });
});

/* ---------- Kamera yönetimi ---------- */
let anahtarAkis = null;
let taramaAkis = null;
let anahtarFenerTrack = null;
let taramaFenerTrack = null;
let anahtarFenerAcik = false;
let taramaFenerAcik = false;

async function kameraBaslat(videoId, durumId, hangi) {
    try {
        const akis = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
            audio: false
        });
        document.getElementById(videoId).srcObject = akis;
        if (hangi === "anahtar") {
            anahtarAkis = akis;
            anahtarFenerTrack = akis.getVideoTracks()[0];
        } else {
            taramaAkis = akis;
            taramaFenerTrack = akis.getVideoTracks()[0];
        }
        document.getElementById(durumId).textContent = "Kamera açıldı. Formu kadraja tutun.";
    } catch (hata) {
        document.getElementById(durumId).textContent = "Kamera açılamadı. İzin verin.";
    }
}

function kameraDurdur(videoId, durumId, hangi) {
    const akis = hangi === "anahtar" ? anahtarAkis : taramaAkis;
    if (akis) {
        akis.getTracks().forEach(t => t.stop());
        if (hangi === "anahtar") { anahtarAkis = null; anahtarFenerTrack = null; anahtarFenerAcik = false; }
        else { taramaAkis = null; taramaFenerTrack = null; taramaFenerAcik = false; }
    }
    document.getElementById(videoId).srcObject = null;
    document.getElementById(durumId).textContent = "Kamera kapatıldı.";
}

async function fenerAcKapat(track, hangi) {
    if (!track) { popupGoster("Fener için önce kamerayı açın.", "uyari", true); return; }
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (!caps.torch) {
        popupGoster("Bu cihaz fener kontrolünü desteklemiyor.", "uyari", true);
        return;
    }
    const yeni = hangi === "anahtar" ? !anahtarFenerAcik : !taramaFenerAcik;
    try {
        await track.applyConstraints({ advanced: [{ torch: yeni }] });
        if (hangi === "anahtar") anahtarFenerAcik = yeni; else taramaFenerAcik = yeni;
    } catch (e) {
        popupGoster("Fener açılamadı.", "uyari", true);
    }
}

/* ---------- Butonlar ---------- */
document.getElementById("anahtarKameraAcBtn").onclick = () =>
    kameraBaslat("anahtarKamera", "anahtarDurum", "anahtar");
document.getElementById("anahtarKameraKapatBtn").onclick = () =>
    kameraDurdur("anahtarKamera", "anahtarDurum", "anahtar");
document.getElementById("anahtarFenerBtn").onclick = () =>
    fenerAcKapat(anahtarFenerTrack, "anahtar");
document.getElementById("anahtarFormYazdirBtn").onclick = () =>
    window.open("form.html", "_blank");

document.getElementById("taramaKameraAcBtn").onclick = () => {
    if (!localStorage.getItem("cevapAnahtari")) {
        popupGoster("Cevap anahtarı olmadan öğrenci taraması yapılamaz. Önce anahtarı okutun.", "uyari", true);
        return;
    }
    kameraBaslat("taramaKamera", "taramaDurum", "tarama");
};
document.getElementById("taramaKameraKapatBtn").onclick = () =>
    kameraDurdur("taramaKamera", "taramaDurum", "tarama");
document.getElementById("taramaFenerBtn").onclick = () =>
    fenerAcKapat(taramaFenerTrack, "tarama");
document.getElementById("taramaFormYazdirBtn").onclick = () =>
    window.open("form.html", "_blank");

/* ---------- Cevap anahtarı gösterimi ---------- */
function anahtariGoster() {
    const kayit = localStorage.getItem("cevapAnahtari");
    const kutu = document.getElementById("anahtarSonuc");
    const grid = document.getElementById("anahtarBaloncuklar");
    const durum = document.getElementById("anahtarDurum");

    if (!kayit) {
        kutu.style.display = "none";
        durum.textContent = "Henüz cevap anahtarı kaydedilmedi.";
        return;
    }
    const anahtar = JSON.parse(kayit);
    kutu.style.display = "block";
    durum.textContent = "Cevap anahtarı kayıtlı. Öğrenci formları okutulabilir.";

    grid.innerHTML = "";
    Object.keys(anahtar).forEach(function (soru) {
        const kart = document.createElement("div");
        kart.className = "baloncuk-kart dogru";
        kart.innerHTML = `<div class="soru-no">${soru}. soru</div>
                          <span class="cevap">${anahtar[soru]}</span>`;
        grid.appendChild(kart);
    });
}

document.getElementById("anahtarSilBtn").onclick = function () {
    if (!confirm("Cevap anahtarı silinsin mi? Öğrenci taraması yapılamaz hale gelir.")) return;
    localStorage.removeItem("cevapAnahtari");
    anahtariGoster();
    popupGoster("Cevap anahtarı silindi.", "basari", false);
};

/* ---------- Otomatik okuma döngüsü ---------- */
let anahtarOkumaAktif = false;
let taramaOkumaAktif = false;

function ucAsamaliMi() {
    return document.getElementById("ucAsamaliDogrulama").checked;
}

function dogrulamaGoster(gostergeId, sayi) {
    const el = document.getElementById(gostergeId);
    el.textContent = "✓ " + sayi + "/3";
    el.style.display = "block";
    setTimeout(function () { el.style.display = "none"; }, 1000);
}

function yonUyarisiGoster(uyariId) {
    const el = document.getElementById(uyariId);
    el.style.display = "block";
    clearTimeout(el._zaman);
    el._zaman = setTimeout(function () { el.style.display = "none"; }, 2000);
}

/* ---------- Anahtar okuma ---------- */
async function anahtarOkumaDongusu() {
    if (!anahtarOkumaAktif) return;
    const video = document.getElementById("anahtarKamera");
    const canvas = document.getElementById("anahtarCanvas");

    if (video.readyState === 4) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0);

        const sonuc = IP.formuOku(canvas);
        if (sonuc.basarili) {
            if (sonuc.ogrenciNo !== "000000000") {
                yonUyarisiGoster("anahtarYonUyari");
                document.getElementById("anahtarDurum").textContent =
                    "Bu form cevap anahtarı değil (öğrenci no: " + sonuc.ogrenciNo + ").";
            } else {
                // Üç aşamalı doğrulama
                if (ucAsamaliMi()) {
                    if (!anahtarOkumaDongusu._gecmis) anahtarOkumaDongusu._gecmis = [];
                    anahtarOkumaDongusu._gecmis.push(JSON.stringify(sonuc.cevaplar));
                    const n = anahtarOkumaDongusu._gecmis.length;
                    if (n < 3) {
                        dogrulamaGoster("anahtarDogrulamaGosterge", n);
                    } else {
                        const a = anahtarOkumaDongusu._gecmis;
                        if (a[0] === a[1] && a[1] === a[2]) {
                            anahtarKaydet(sonuc.cevaplar);
                            anahtarOkumaDongusu._gecmis = [];
                        } else {
                            anahtarOkumaDongusu._gecmis = [];
                            document.getElementById("anahtarDurum").textContent =
                                "Üç okuma farklı. Tekrar deneniyor...";
                        }
                    }
                } else {
                    anahtarKaydet(sonuc.cevaplar);
                }
            }
        }
    }
    setTimeout(anahtarOkumaDongusu, 700);
}

function anahtarKaydet(cevaplar) {
    const obj = {};
    cevaplar.forEach((c, i) => { if (c && c !== "MUKERRER") obj[i + 1] = c; });
    localStorage.setItem("cevapAnahtari", JSON.stringify(obj));
    anahtariGoster();
    popupGoster("Cevap anahtarı kaydedildi.", "basari", false);
    anahtarOkumaAktif = false;
}

/* ---------- Öğrenci tarama döngüsü ---------- */
async function taramaOkumaDongusu() {
    if (!taramaOkumaAktif) return;
    const video = document.getElementById("taramaKamera");
    const canvas = document.getElementById("taramaCanvas");

    if (video.readyState === 4) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0);

        const sonuc = IP.formuOku(canvas);
        if (sonuc.basarili) {
            if (sonuc.ogrenciNo === "000000000") {
                yonUyarisiGoster("taramaYonUyari");
            } else {
                if (ucAsamaliMi()) {
                    if (!taramaOkumaDongusu._gecmis) taramaOkumaDongusu._gecmis = [];
                    taramaOkumaDongusu._gecmis.push(
                        JSON.stringify({ no: sonuc.ogrenciNo, c: sonuc.cevaplar })
                    );
                    const n = taramaOkumaDongusu._gecmis.length;
                    if (n < 3) {
                        dogrulamaGoster("taramaDogrulamaGosterge", n);
                    } else {
                        const a = taramaOkumaDongusu._gecmis;
                        if (a[0] === a[1] && a[1] === a[2]) {
                            taramaKaydet(sonuc);
                            taramaOkumaDongusu._gecmis = [];
                        } else {
                            taramaOkumaDongusu._gecmis = [];
                            document.getElementById("taramaDurum").textContent =
                                "Üç okuma farklı. Tekrar deneniyor...";
                        }
                    }
                } else {
                    taramaKaydet(sonuc);
                }
            }
        }
    }
    setTimeout(taramaOkumaDongusu, 700);
}

/* ---------- Değerlendirme ---------- */
function degerlendir(cevaplar, anahtar) {
    let dogru = 0, yanlis = 0, bos = 0, mukerrer = 0;
    const kartlar = [];
    const toplam = Object.keys(anahtar).length;

    for (let i = 1; i <= 25; i++) {
        const ogr = cevaplar[i - 1];
        const ana = anahtar[i];
        if (!ana) continue; // anahtarda bu soru yoksa atla
        let tur;
        if (ogr === "") { tur = "bos"; bos++; }
        else if (ogr === "MUKERRER") { tur = "mukerrer"; mukerrer++; yanlis++; }
        else if (ogr === ana) { tur = "dogru"; dogru++; }
        else { tur = "yanlis"; yanlis++; }
        kartlar.push({ soru: i, cevap: ogr || "BOŞ", tur });
    }
    const puan = toplam ? Math.round((dogru / toplam) * 100) : 0;
    return { dogru, yanlis, bos, mukerrer, puan, kartlar };
}

function taramaKaydet(sonuc) {
    const anahtar = JSON.parse(localStorage.getItem("cevapAnahtari"));
    const deger = degerlendir(sonuc.cevaplar, anahtar);

    let ad = null;
    const kayitli = ogrenciBul(sonuc.ogrenciNo);
    if (kayitli) ad = kayitli.ad;
    else {
        const elle = document.getElementById("elleAdSoyad").value.trim();
        if (elle) ad = elle;
    }

    const kayit = {
        no: sonuc.ogrenciNo,
        ad: ad || "Sistemde bulunamadı",
        puan: deger.puan,
        dogru: deger.dogru,
        yanlis: deger.yanlis,
        bos: deger.bos,
        mukerrer: deger.mukerrer,
        kartlar: deger.kartlar,
        tarih: new Date().toISOString()
    };

    const liste = JSON.parse(localStorage.getItem("sonuclar") || "[]");
    liste.push(kayit);
    localStorage.setItem("sonuclar", JSON.stringify(liste));

    // Ekranda göster
    document.getElementById("taramaSonuc").style.display = "block";
    document.getElementById("taramaOzet").innerHTML =
        `<b>Öğrenci:</b> ${kayit.no} - ${kayit.ad}<br>
         <b>Puan:</b> ${kayit.puan} · <b>Doğru:</b> ${kayit.dogru} ·
         <b>Yanlış:</b> ${kayit.yanlis} · <b>Boş:</b> ${kayit.bos} ·
         <b>Mükerrer:</b> ${kayit.mukerrer}`;
    const grid = document.getElementById("taramaBaloncuklar");
    grid.innerHTML = "";
    kayit.kartlar.forEach(function (k) {
        const el = document.createElement("div");
        el.className = "baloncuk-kart " + k.tur;
        el.innerHTML = `<div class="soru-no">${k.soru}. soru</div>
                        <span class="cevap">${k.cevap}</span>`;
        grid.appendChild(el);
    });

    popupGoster("Okuma tamamlandı. Puan: " + kayit.puan, "basari", false);
    taramaOkumaAktif = false;
    sonuclariGoster();
}

/* ---------- Sonuç listesi ---------- */
function sonuclariGoster() {
    const liste = JSON.parse(localStorage.getItem("sonuclar") || "[]");
    const alan = document.getElementById("sonucListesi");
    if (!liste.length) {
        alan.innerHTML = "<p class='bilgi-metni'>Henüz sonuç yok.</p>";
        return;
    }
    alan.innerHTML = "";
    liste.forEach(function (k) {
        const el = document.createElement("div");
        el.className = "sonuc-satir";
        el.innerHTML = `
            <div class="ogrenci-no">${k.no}</div>
            <div class="ogrenci-ad">${k.ad}</div>
            <div class="ozet">
                <span class="puan">Puan: ${k.puan}</span>
                <span>Doğru: ${k.dogru}</span>
                <span>Yanlış: ${k.yanlis}</span>
                <span>Boş: ${k.bos}</span>
                <span>Mükerrer: ${k.mukerrer}</span>
            </div>`;
        alan.appendChild(el);
    });
}

/* ---------- CSV indir ---------- */
document.getElementById("csvIndirBtn").onclick = function () {
    const liste = JSON.parse(localStorage.getItem("sonuclar") || "[]");
    if (!liste.length) { popupGoster("İndirilecek sonuç yok.", "uyari", true); return; }
    let csv = "Öğrenci No;Ad Soyad;Puan;Doğru;Yanlış;Boş;Mükerrer\n";
    liste.forEach(function (k) {
        csv += `${k.no};${k.ad};${k.puan};${k.dogru};${k.yanlis};${k.bos};${k.mukerrer}\n`;
    });
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sonuclar.csv";
    a.click();
};

/* ---------- Sonuçları sil ---------- */
document.getElementById("sonuclariSilBtn").onclick = function () {
    if (!confirm("Tüm sonuçlar silinsin mi? Cevap anahtarı korunur.")) return;
    localStorage.removeItem("sonuclar");
    sonuclariGoster();
    popupGoster("Sonuçlar silindi. Cevap anahtarı korundu.", "basari", false);
};

/* ---------- Başlangıç ---------- */
anahtariGoster();
sonuclariGoster();

// Kamera açılınca otomatik okuma başlat
document.getElementById("anahtarKameraAcBtn").addEventListener("click", function () {
    anahtarOkumaAktif = true;
    anahtarOkumaDongusu();
});
document.getElementById("taramaKameraAcBtn").addEventListener("click", function () {
    taramaOkumaAktif = true;
    taramaOkumaDongusu();
});