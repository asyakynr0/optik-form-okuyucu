/* =========================================================
   GÖRÜNTÜ İŞLEME MODÜLÜ
   - Gri tonlama
   - Eşikleme (Otsu)
   - Bağlantılı bileşen analizi (köşe işaretleri)
   - Daire ile yön belirleme
   - Homografi (perspektif düzeltme)
   - Baloncuk doluluk oranı
   - 9 haneli öğrenci numarası + 25 soru okuma
   ========================================================= */

const IP = (function () {

    /* ---------- Yardımcı: gri tonlama ---------- */
    function griTonlama(imageData) {
        const d = imageData.data;
        const gri = new Uint8ClampedArray(imageData.width * imageData.height);
        for (let i = 0, j = 0; i < d.length; i += 4, j++) {
            gri[j] = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        }
        return gri;
    }

    /* ---------- Otsu eşikleme ---------- */
    function otsuEsik(gri) {
        const hist = new Array(256).fill(0);
        for (let i = 0; i < gri.length; i++) hist[gri[i]]++;
        const toplam = gri.length;
        let sum = 0;
        for (let i = 0; i < 256; i++) sum += i * hist[i];
        let sumB = 0, wB = 0, maxVar = 0, esik = 128;
        for (let t = 0; t < 256; t++) {
            wB += hist[t];
            if (wB === 0) continue;
            const wF = toplam - wB;
            if (wF === 0) break;
            sumB += t * hist[t];
            const mB = sumB / wB;
            const mF = (sum - sumB) / wF;
            const varAra = wB * wF * (mB - mF) * (mB - mF);
            if (varAra > maxVar) { maxVar = varAra; esik = t; }
        }
        return esik;
    }

    /* ---------- İkili görüntü (0/1) ---------- */
    function ikiliYap(gri, esik) {
        const ikili = new Uint8Array(gri.length);
        for (let i = 0; i < gri.length; i++) ikili[i] = gri[i] < esik ? 1 : 0; // 1 = siyah
        return ikili;
    }

    /* ---------- Bağlantılı bileşen analizi ---------- */
    function bilesenler(ikili, w, h) {
        const etiket = new Int32Array(w * h).fill(0);
        const bilesenlerArr = [];
        let etiketNo = 0;
        const yigin = [];

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const idx = y * w + x;
                if (ikili[idx] === 1 && etiket[idx] === 0) {
                    etiketNo++;
                    let minX = x, maxX = x, minY = y, maxY = y, alan = 0;
                    yigin.length = 0;
                    yigin.push(idx);
                    etiket[idx] = etiketNo;
                    while (yigin.length) {
                        const p = yigin.pop();
                        const px = p % w, py = (p / w) | 0;
                        alan++;
                        if (px < minX) minX = px;
                        if (px > maxX) maxX = px;
                        if (py < minY) minY = py;
                        if (py > maxY) maxY = py;
                        const komsular = [
                            p - 1, p + 1, p - w, p + w
                        ];
                        for (const k of komsular) {
                            if (k < 0 || k >= w * h) continue;
                            const kx = k % w;
                            if (Math.abs(kx - px) > 1) continue;
                            if (ikili[k] === 1 && etiket[k] === 0) {
                                etiket[k] = etiketNo;
                                yigin.push(k);
                            }
                        }
                    }
                    bilesenlerArr.push({
                        etiket: etiketNo,
                        minX, maxX, minY, maxY,
                        alan,
                        genislik: maxX - minX + 1,
                        yukseklik: maxY - minY + 1,
                        merkezX: (minX + maxX) / 2,
                        merkezY: (minY + maxY) / 2
                    });
                }
            }
        }
        return { etiket, bilesenler: bilesenlerArr };
    }

    /* ---------- Dört köşe işaretini bul ---------- */
    function koseleriBul(bilesenler, w, h) {
        // Karenin içi boş: alanı genişliğin ~%30-60'ı kadar olan, kareye yakın bileşenler
        const adaylar = bilesenler.filter(b => {
            const oran = b.genislik / b.yukseklik;
            const doluluk = b.alan / (b.genislik * b.yukseklik);
            return oran > 0.6 && oran < 1.6 &&
                b.genislik > w * 0.02 && b.genislik < w * 0.25 &&
                doluluk > 0.15 && doluluk < 0.75;
        });

        // 4 köşeye en yakın adayları seç
        const hedefler = [
            { x: 0, y: 0 },           // sol üst
            { x: w, y: 0 },           // sağ üst
            { x: 0, y: h },           // sol alt
            { x: w, y: h }            // sağ alt
        ];

        const secilen = [];
        for (const hedef of hedefler) {
            let enIyi = null, enKisa = Infinity;
            for (const b of adaylar) {
                if (secilen.includes(b)) continue;
                const dx = b.merkezX - hedef.x;
                const dy = b.merkezY - hedef.y;
                const d = dx * dx + dy * dy;
                if (d < enKisa) { enKisa = d; enIyi = b; }
            }
            if (enIyi) secilen.push(enIyi);
        }
        return secilen.length === 4 ? secilen : null;
    }

    /* ---------- Daire (yön) işaretini bul ---------- */
    function daireyiBul(bilesenler, koseler, w, h) {
        // Daire: sağ alt köşeye en yakın, kareye göre daha yuvarlak (doluluk düşük, oran ~1)
        const sagAlt = koseler[3];
        let enIyi = null, enKisa = Infinity;
        for (const b of bilesenler) {
            if (koseler.includes(b)) continue;
            const oran = b.genislik / b.yukseklik;
            const doluluk = b.alan / (b.genislik * b.yukseklik);
            if (oran < 0.75 || oran > 1.33) continue;
            if (doluluk < 0.15 || doluluk > 0.7) continue;
            const dx = b.merkezX - sagAlt.merkezX;
            const dy = b.merkezY - sagAlt.merkezY;
            const d = dx * dx + dy * dy;
            if (d < enKisa) { enKisa = d; enIyi = b; }
        }
        return enIyi;
    }

    /* ---------- Homografi (4 nokta -> 4 nokta) ---------- */
    function homografiHesapla(kaynak, hedef) {
        // 8 bilinmeyenli lineer sistem: h11..h32, h33 = 1
        const A = [], b = [];
        for (let i = 0; i < 4; i++) {
            const { x, y } = kaynak[i];
            const { x: X, y: Y } = hedef[i];
            A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]);
            b.push(X);
            A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]);
            b.push(Y);
        }
        return lineerCoz(A, b);
    }

    function lineerCoz(A, b) {
        // Gauss eliminasyonu
        const n = b.length;
        const M = A.map((satir, i) => [...satir, b[i]]);
        for (let i = 0; i < n; i++) {
            let pivot = i;
            for (let r = i + 1; r < n; r++) {
                if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
            }
            [M[i], M[pivot]] = [M[pivot], M[i]];
            const div = M[i][i] || 1e-12;
            for (let c = i; c <= n; c++) M[i][c] /= div;
            for (let r = 0; r < n; r++) {
                if (r === i) continue;
                const f = M[r][i];
                for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
            }
        }
        return M.map(satir => satir[n]);
    }

    function homografiUygula(H, x, y) {
        const [h11, h12, h13, h21, h22, h23, h31, h32] = H;
        const w = h31 * x + h32 * y + 1;
        return {
            x: (h11 * x + h12 * y + h13) / w,
            y: (h21 * x + h22 * y + h23) / w
        };
    }

    /* ---------- Perspektif düzeltme (warpa) ---------- */
    function perspektifDuzelt(gri, w, h, koseler, hedefW, hedefH) {
        // Kaynak: bulunan 4 köşe; hedef: dikdörtgen (0,0)-(hedefW,hedefH)
        const kaynak = koseler.map(k => ({ x: k.merkezX, y: k.merkezY }));
        const hedef = [
            { x: 0, y: 0 },
            { x: hedefW, y: 0 },
            { x: 0, y: hedefH },
            { x: hedefW, y: hedefH }
        ];
        const H = homografiHesapla(hedef, kaynak); // hedef piksel -> kaynak piksel
        const cikti = new Uint8ClampedArray(hedefW * hedefH);
        for (let y = 0; y < hedefH; y++) {
            for (let x = 0; x < hedefW; x++) {
                const k = homografiUygula(H, x, y);
                const kx = Math.round(k.x), ky = Math.round(k.y);
                if (kx < 0 || kx >= w || ky < 0 || ky >= h) {
                    cikti[y * hedefW + x] = 255;
                } else {
                    cikti[y * hedefW + x] = gri[ky * w + kx];
                }
            }
        }
        return cikti;
    }

    /* ---------- Baloncuk doluluk oranı ---------- */
    function baloncukDoluluk(gri, hedefW, hedefH, cx, cy, r) {
        let toplam = 0, koyu = 0;
        const x0 = Math.max(0, Math.round(cx - r));
        const x1 = Math.min(hedefW - 1, Math.round(cx + r));
        const y0 = Math.max(0, Math.round(cy - r));
        const y1 = Math.min(hedefH - 1, Math.round(cy + r));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = x - cx, dy = y - cy;
                if (dx * dx + dy * dy > r * r) continue;
                toplam++;
                if (gri[y * hedefW + x] < 128) koyu++;
            }
        }
        return toplam ? koyu / toplam : 0;
    }

    /* ---------- Form geometrisi (form.html'e göre mm -> normalize) ---------- */
    // form.html: A4 210x297mm, köşe merkezleri (17.5,17.5), (192.5,17.5), (17.5,279.5), (192.5,279.5)
    const FORM_W_MM = 175;   // 192.5 - 17.5
    const FORM_H_MM = 262;   // 279.5 - 17.5
    const MM_TO_NORM_X = 1000 / FORM_W_MM;
    const MM_TO_NORM_Y = 1300 / FORM_H_MM;

    function mmToNormX(mm) { return (mm - 17.5) * MM_TO_NORM_X; }
    function mmToNormY(mm) { return (mm - 17.5) * MM_TO_NORM_Y; }

    /* ---------- Ana okuma fonksiyonu ---------- */
    function formuOku(canvas) {
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const w = canvas.width, h = canvas.height;
        const imageData = ctx.getImageData(0, 0, w, h);

        // 1) Gri tonlama
        const gri = griTonlama(imageData);

        // 2) Eşikleme
        const esik = otsuEsik(gri);
        const ikili = ikiliYap(gri, esik);

        // 3) Bağlantılı bileşenler
        const { bilesenler: bl } = bilesenler(ikili, w, h);

        // 4) Köşeler
        const koseler = koseleriBul(bl, w, h);
        if (!koseler) return { basarili: false, hata: "Köşe işaretleri bulunamadı. Formu kadraja sığdırın." };

        // 5) Daire (yön)
        const daire = daireyiBul(bl, koseler, w, h);
        if (!daire) return { basarili: false, hata: "Yön dairesi bulunamadı." };

        // 6) Perspektif düzeltme
        const HEDEF_W = 1000, HEDEF_H = 1300;
        const duz = perspektifDuzelt(gri, w, h, koseler, HEDEF_W, HEDEF_H);

        // 7) Öğrenci numarası (9 hane, 10 sütun)
        // form.html: baloncuk merkezleri x = 60 + val*10 mm, y = 62 + row*8 mm
        const numara = [];
        for (let row = 0; row < 9; row++) {
            const doluluklar = [];
            for (let val = 0; val < 10; val++) {
                const cx = mmToNormX(60 + val * 10);
                const cy = mmToNormY(62 + row * 8);
                const r = 14; // normalize piksel yarıçapı
                doluluklar.push(baloncukDoluluk(duz, HEDEF_W, HEDEF_H, cx, cy, r));
            }
            const maxD = Math.max(...doluluklar);
            const secili = doluluklar.findIndex(d => d === maxD);
            numara.push(maxD > 0.35 ? String(secili) : "?");
        }
        const ogrenciNo = numara.join("");

        // 8) Cevaplar (25 soru, 5 seçenek)
        // form.html: colStarts = [25, 82.5, 140], startY = 145 + row*13
        // baloncuk x = startX + 6 + o*9, y = startY
        const secenekler = ["A", "B", "C", "D", "E"];
        const colStarts = [25, 82.5, 140];
        const cevaplar = [];
        const detaylar = [];
        for (let q = 0; q < 25; q++) {
            const col = Math.floor(q / 10);
            const row = q % 10;
            const startX = colStarts[col];
            const startY = 145 + row * 13;
            const doluluklar = [];
            for (let o = 0; o < 5; o++) {
                const cx = mmToNormX(startX + 6 + o * 9);
                const cy = mmToNormY(startY);
                const r = 14;
                doluluklar.push(baloncukDoluluk(duz, HEDEF_W, HEDEF_H, cx, cy, r));
            }
            const isaretli = [];
            for (let o = 0; o < 5; o++) {
                if (doluluklar[o] > 0.35) isaretli.push(secenekler[o]);
            }
            let cevap;
            if (isaretli.length === 0) cevap = "";
            else if (isaretli.length === 1) cevap = isaretli[0];
            else cevap = "MUKERRER";
            cevaplar.push(cevap);
            detaylar.push({
                soru: q + 1,
                cevap,
                doluluklar: doluluklar.map(d => Math.round(d * 100))
            });
        }

        return {
            basarili: true,
            ogrenciNo,
            cevaplar,
            detaylar,
            koseler: koseler.map(k => ({ x: k.merkezX, y: k.merkezY })),
            daire: { x: daire.merkezX, y: daire.merkezY }
        };
    }

    return {
        griTonlama,
        otsuEsik,
        ikiliYap,
        bilesenler,
        koseleriBul,
        daireyiBul,
        homografiHesapla,
        perspektifDuzelt,
        baloncukDoluluk,
        formuOku
    };
})();