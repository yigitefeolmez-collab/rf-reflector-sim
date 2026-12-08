# RF Surface Lab

**RF Surface Lab**, mobil şebeke sinyallerini pasif metal yüzeylerle güçlendirmek ve enkaz altında kalan kişileri radyo dalgalarıyla tespit etmek amacıyla geliştirilmiş interaktif bir **3B Elektromanyetik Yansıtıcı, Metasurface (RIS) ve Arama-Kurtarma (SAR) Simülatörüdür**.

## Özellikler

- **3 Çalışma Modu**
  - **Masaüstü / Telefon:** Telefon arkası veya masaüstü kompakt reflektörler (cm ölçeği).
  - **Oda / Panel & RIS:** Pencere kenarı yönlendirici paneller ve beton duvar arkası ölü bölge çözümleri.
  - **Enkaz / SAR:** Çok katmanlı beton/nem, inşaat demiri (donatı) ve hava boşluğu altında **Telefon Sinyali Arama** ile **Telefonsuz Biyoradar (Nefes & Kalp Atışı Mikro-Doppler)** analizi.
- **6 Parametrik Yüzey Formu**
  - Parabolik Çanak, Silindirik Parabol, Köşe Yansıtıcı (Corner), Düz Plaka, Faz Kodlamalı **Pasif Metasurface (RIS)** (`1/2/3-bit` veya sürekli faz) ve **Fabry-Pérot (Ayna + Cam/Dielektrik + Ön Metal Izgara)** rezonatör.
- **Fizik Motoru (Huygens–Fresnel Physical Optics)**
  - Bakır, Alüminyum, Galvanizli Sac, Paslanmaz Çelik ve İletken Boya için deri etkisi (*skin-depth*) ve Ruze pürüzlülük kayıpları.
  - Anlık 3B ışın izleme, RSRP ısı haritası (dBm), yatay/dikey polar ışıma deseni, geniş bant frekans taraması (`400 MHz – 6 GHz`) ve hedef odaklı **otomatik optimizasyon**.
- **Üretim & Raporlama**
  - Tasarlanan metal geometrileri 3D yazıcı / CNC kesim için doğrudan **`.STL`** olarak indirme.
  - Simülasyon parametrelerini ve metrikleri **`.JSON`** raporu olarak dışa aktarma, tarayıcı içi A/B test kaydı karşılaştırma.

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Üretim derlemesi için:

```bash
npm run build
```
