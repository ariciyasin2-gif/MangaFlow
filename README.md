# MangaFlow

İngilizce manga ve webtoon görsellerindeki metni PP-OCR (PaddleOCR, varsayılan) veya Tesseract OCR ile okuyup Türkçeye çeviren Chrome/Edge Manifest V3 eklentisi. Çeviri Chrome'un cihaz üzerindeki yerleşik çevirisi (Chrome 138+), yerel OPUS-MT, isteğe bağlı yerel Ollama/Qwen veya deneysel WebGPU/Qwen üzerinden yapılır.

**Sürüm: 0.3.1-rc1 — geliştirmeye açık sürüm adayı.** Genel çeviri kalitesi ve tüm manga sitelerinde kararlılık garanti edilmez.

| Bileşen | Doğrulanan durum |
|---|---|
| PP-OCR (PaddleOCR) İngilizce OCR — varsayılan | PP-OCRv6 tiny algılama + en_PP-OCRv5 tanıma, onnxruntime-web WASM. Gerçek telefon ekran görüntüsü örneğinde (6 sayfa, 9 balon) 9/9 tam doğru; programatik manhwa sayfalarında Tesseract'tan belirgin şekilde doğru |
| Tesseract İngilizce OCR | Gerçek metin, 24.000 piksel programatik görsel ve sınırlı gerçek manga testi yapıldı |
| OPUS-MT İngilizce → Türkçe | Gerçek çıkarım, önbellek ve katman bağlantısı test edildi |
| Ollama / Qwen | Gerçek Chrome bağlantısı ve kısa çeviri isteği test edildi; 1.5B modelde anlam hataları gözlendi |
| Tarayıcıda Qwen / WebGPU | Deneysel; gerçek denemede çıktı doğrulaması başarısız oldu. Tamamlanmış mod değildir |

### Çeviri ve hız iyileştirmeleri (sürüm numarası değişmedi)

- BÜYÜK HARFLİ manga yazısı çeviriden önce normal cümle düzenine çevrilir; satır sonunda tireyle bölünen kelimeler birleştirilir, yaygın OCR hataları (`|` → `I`, `0` → `O`) düzeltilir. Sözlükteki adların yazımı korunur.
- OPUS-MT balonu cümle cümle çevirir; önceden balondaki cümlelerden biri sık sık kayboluyordu. Tarayıcı testindeki sentetik `OF COURSE I DID. / WE PROMIS- / ED, REMEMBER?` balonu uçtan uca “Tabii ki yaptım. Söz vermiştik, hatırladın mı?” olarak çevrildi.
- Çizim çizgilerinden doğan tek satırlık, düşük güvenli sahte balonlar elenir. Geliştirme sırasında 4 sentetik test sayfasında sahte balon sayısı 9'dan 0'a indi, 16 gerçek balonun 15'i korundu; gerçek manga veri kümesinde ölçülmedi.
- Görsel kaydırılıp geçildiğinde iptal edilen iş artık çeviri modelini kapatmaz; model yeniden yüklenmez. OCR ile çeviri ayrı sıralarda çalışır ve aynı anda iki (hızlı profilde üç) görsel işlenir.
- **Aşamalı gösterim:** Bir görselin tüm balonlarının çevrilmesi beklenmez; önce ilk 2 balon, sonra 4'erli parçalar sırayla çevrilip geldikçe gösterilir (önceki balonlar sonraki parçaya bağlam olarak verilir). Tam yanıt yalnızca tüm parçalar bitince önbelleğe alınır; iptal edilen işte biten parçalar önbellekte kalır. Webtoon önden yükleme alanı aşağıda 3 yerine 5 ekran boyuna çıkarıldı. Sentetik 4 sayfalık kaydırma testinde (OPUS-MT, PP-OCR, 4'er çalıştırma, gürültülü ortak makine) sayfa görünür olduktan sonra ilk Türkçe balona kadar geçen ortalama süre ~5,9 sn'den ~4,2 sn'ye indi; tüm balonların bitmesi ise parçalı çeviri yükü nedeniyle ~5,9 sn'den ~6,0 sn'ye çıktı.
- **Uyumlu kaplama rengi:** Türkçe kutunun rengi, balonun altındaki görüntü bölgesinden (küçültülmüş kopyada, parlaklık ortancasıyla) örneklenir: koyu sistem kutularında koyu zemin + beyaz yazı, beyaz balonlarda beyaz zemin + siyah yazı.
- **İlk yükleme maliyeti:** OPUS modeli tarayıcı oturumu başına bir kez yüklenir ve geliştirme makinesinde yaklaşık 7 sn sürdü (eskiden ~37 sn; model dosyalarının parça parça kopyalanması kaldırıldı). Yükleme ilk manga görseli görüldüğünde OCR ile paralel başlar. Model hazırken aynı makinede sayfa başına yaklaşık 7 sn (OCR ~3,8 sn + çeviri ~3,5 sn) ölçüldü; süre donanıma ve sayfadaki metin miktarına göre değişir.

## Kolay kurulum (Node.js gerekmez)

1. [Releases](https://github.com/ariciyasin2-gif/MangaFlow/releases/latest) sayfasından **`MangaFlow-0.3.1.zip`** dosyasını indirin (~400 MB; OCR ve çeviri modelleri içindedir, eklenti çalışırken internetten model indirmez).
2. ZIP'e sağ tıklayıp **Tümünü ayıkla** ile bir klasöre çıkartın (ör. `C:\MangaFlow`). Bu klasörü silmeyin; Chrome eklentiyi oradan çalıştırır.
3. Chrome'da `chrome://extensions` (Edge'de `edge://extensions`) sayfasını açın, sağ üstten **Geliştirici modu**nu açın.
4. **Paketlenmemiş öğe yükle**'ye tıklayıp çıkarttığınız, içinde `manifest.json` bulunan klasörü seçin.
5. Yapboz simgesinden MangaFlow'u sabitleyin. Varsayılan çeviri motoru **OPUS-MT**'dir (konuşma diline daha uygun). Belleği az olan bilgisayarlarda menüden **Chrome çevirisini hazırla** ile daha hafif Chrome çevirisine geçebilirsiniz (Chrome 138+).
6. Bir manga/webtoon bölümünde MangaFlow → **Bu sayfada etkinleştir** deyin, izin isterse **İzin ver**. Aşağı kaydırdıkça balonlar Türkçeye çevrilir.

### İsteğe bağlı: Claude ile daha anlamlı çeviri

Menüde **Çeviri motoru → Claude (kendi API anahtarınla)** seçilebilir. Claude balonları kırpılmış görüntüleriyle birlikte görür: süslü yazıdaki OCR hatalarını düzeltir, deyimleri anlamına göre çevirir, konuşmanın tonunu ve sen/siz kullanımını korur.

1. [console.anthropic.com](https://console.anthropic.com) adresinde hesap açın (claude.ai aboneliğinden ayrıdır; abonelik bu iş için kullanılamaz) ve birkaç dolar bakiye yükleyin.
2. **API Keys** bölümünden anahtar oluşturun, MangaFlow menüsündeki alana yapıştırıp **Kaydet ve sına**'ya tıklayın.
3. Model: **Haiku 5.5** hızlı ve ucuzdur (bölüm başına yaklaşık 1–2 sent, tahmini); Sonnet 5.5 ve Opus 5.5 daha iyi ama daha pahalıdır.

Bu mod açıkken balon metinleri ve balonların kırpılmış görüntüleri Anthropic'e gönderilir. Anahtar yalnızca tarayıcınızda saklanır ve sayfaya hiç verilmez. Claude hata verirse (bakiye bitti, internet yok) o görsel otomatik olarak OPUS-MT ile çevrilir.

Görseller başka bir alan adından geliyorsa menüde **Görsel sunucusuna izin ver ve çevir** düğmesi çıkar. 8 GB RAM yeterlidir; okurken gereksiz sekmeleri kapatmak akıcılığı artırır.

## Geliştirici kurulumu

Node.js 24 ve npm gereklidir. Kaynağı klonlayıp proje klasöründe çalıştırın:

```sh
npm ci
npm test
npm run check
npm run assets:install
npm run test:assets
npm run verify
npm run build
```

`assets:install` paket içi worker, WASM, İngilizce OCR dili ve OPUS modelini hazırlar. Yaklaşık 600 MB veri indirir; kullanılan npm paketleri kilitlidir, indirmeler boyut/SHA-256 kontrolünden geçer. İndirmeler **geliştirme/paket hazırlama** sırasında yapılır. Çalışan eklenti uzaktan JavaScript veya model yüklemez. Node/npm yalnızca geliştirici kurulumunda gerekir.

`dist/MangaFlow-0.3.1.zip` dosyasını çıkartın. Chrome'da `chrome://extensions`, Edge'de `edge://extensions` sayfasında geliştirici modunu açıp çıkarttığınız, `manifest.json` içeren klasörü **Paketlenmemiş öğe yükle** ile seçin. ZIP doğrudan yüklenmez. Manga bölümünde araç çubuğundaki MangaFlow simgesinden etkinleştirin. `popup.html` dosyasını doğrudan açmayın.

Sayfa ve gerekiyorsa görsel CDN'i için izin verin. Ardından **Geçerli sayfayı çevir** veya otomatik çeviriyi kullanın. Orijinal/Türkçe geçişi, yazı boyutu ve RTL/LTR okuma yönü vardır. Katmana çift tıklayarak oturumluk Türkçe düzeltme yapılabilir.

### Deneysel tarayıcı Qwen dosyaları

```sh
npm run assets:install -- --with-qwen
npm run verify
npm run build
```

Ek yaklaşık 483 MB ağırlık indirilir. WebGPU, shader-f16, bildirilen sistem belleği ve GPU tampon sınırları kontrol edilir; uygun olmayan cihazda seçenek kapatılır. Bu ön kontrol başarılı/kaliteli çıkarım garantisi değildir. Varsayılan paket bu modeli indirmez. Yarım kalan isteğe bağlı indirmeyi aynı komutla tamamlayın.

### Yerel varlıklardan çevrimdışı hazırlama

Elinizde daha önce hazırlanmış tam bir eklenti klasörü varsa:

```sh
npm run assets:install -- --from "/yerel/tam-eklenti-klasoru" --offline
```

Bu klasörden yalnızca beklenen varlık yolları okunur; her dosyanın özeti doğrulanır. Qwen için ayrıca `--with-qwen` verin. İlk `npm ci` için npm önbelleği/ağ gereksinimi ayrıdır.

## Chrome yerleşik çeviri modu (varsayılan)

Chrome 138+ masaüstünde tarayıcının yerleşik **Translator API**'si kullanılır (`chrome-translator.js`). Çeviri bu bilgisayarda yapılır; konuşma metni bir çeviri sunucusuna gönderilmez. İngilizce→Türkçe dil paketini ilk kullanımda Chrome indirir ve Chrome indirmeyi yalnızca bir kullanıcı tıklamasıyla başlatır: MangaFlow penceresinde **“Chrome çevirisini hazırla”** düğmesine bir kez tıklayın. Paket hazır olana kadar, API yoksa veya bu cihazda kullanılamıyorsa OPUS-MT otomatik kullanılır ve durum alanında uyarı gösterilir. Chrome hazırken 500 MB'lık OPUS modeli önceden yüklenmez. Çeviri önce içerik betiğinde denenir; sitenin kökeninde paket görünmezse eklenti kökenindeki offscreen belgesinde yapılır. Önbellek kayıtları Chrome sürümüyle ayrılır, OPUS kayıtlarıyla karışmaz. Aynı sözlük/ad/sayı doğrulaması uygulanır; geçmeyen çıktı OPUS-MT ile uyarılı yeniden çevrilir. Gerçek Chrome çeviri kalitesi bu depoda otomatik test edilmedi (test Chromium'unda dil paketi indirilemiyor).

## Ollama modu

[Resmî Ollama](https://ollama.com/download) kurulumundan sonra modeli kendiniz indirin:

```sh
ollama pull qwen2.5:1.5b
```

Desteklenen seçenekler `qwen2.5:0.5b`, `qwen2.5:1.5b`, `qwen2.5:7b` ile sınırlıdır. Yalnızca gerçekten kurduğunuz modeli seçin. Daha büyük model daha fazla bellek gerektirir; modun “Kaliteli” adı ölçülmüş kalite garantisi değildir.

Eklentide **Ollama / Qwen ayarları** bölümünü açın; varsayılan adres `http://127.0.0.1:11434`. Yerel bağlantıyı açıkça etkinleştirip tarayıcının istediği ilgili erişim iznini değerlendirin. **Ollama bağlantısını sınayın** ile kontrol edin. Bağlantı kapalıyken Ollama'ya istek yapılmaz. Görsel değil, yalnızca konuşma metni/sözlük/bağlam yerel servise gönderilir.

Gerekirse Ollama'yı durdurup aynı terminal oturumunda yalnızca kendi eklenti kimliğinize izin vererek yeniden başlatın. PowerShell örneği:

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_ORIGINS = "chrome-extension://EKLENTI_KIMLIGINIZ"
ollama serve
```

Eklenti kimliği ayarlar ekranında ve tarayıcının eklenti ayrıntılarında gösterilir. Kaynak klasörünü değiştirerek yeniden yükleme kimliği değiştirebilir. CORS için joker yıldız kullanmayın; servisi tüm ağ arayüzlerine açmayın. Eklenti CORS'u devre dışı bırakmaz. Bağlantı ve model değişiminde yeniden sınayın. Yalnızca izin verirseniz OPUS geri dönüşü yapılır; gerçek kullanılan motor durum alanında gösterilir.

## Modüller

- `content.js`: gözlemciler, sınırlı görev kuyruğu, Pipeline ve IndexedDB.
- `ocr-engine.js`: tekrar kullanılan Tesseract, örtüşmeli parçalar ve iptal.
- `ocr-paddle.js`: PP-OCR motoru (DBNet algılama, CTC tanıma, satır birleştirme); açılır penceredeki "Metin okuma (OCR)" ayarıyla seçilir. Sayfada ilk görsel görüldüğünde yalnızca seçili OCR motoru ön yüklenir (PP-OCR seçiliyken Tesseract worker'ı oluşturulmaz). Boş (tek renkli) satır bantları algılamaya gönderilmez, tanıma benzer genişlikteki satırları birlikte çalıştırır; iptal her algılama/tanıma adımı arasında denetlenir, zaman aşımında oturumlar yenilenir.
- `overlay-renderer.js`: ölçeklenen metin katmanı.
- `translation-contract.js`, `translator.d.ts`: ortak çeviri arayüzü, sıralı balonlar, sözlük, bağlam ve doğrulama.
- `translator-providers.js`: OPUS, Ollama ve WebGPU sağlayıcıları.
- `ollama-client.js`: kullanıcı izinli loopback istemcisi, model digest'i ve hata yönetimi.
- `offscreen.js`, `translation-worker.js`, `service-worker.js`: motor yaşam döngüsü ve güvenli iletişim.
- `tools/`: doğrulanmış varlık hazırlama, test ve paketleme araçları.

OCR kayıtları motorlardan bağımsızdır. Çeviri önbelleği model kimliği/sürümü, istem sürümü, sözlük ve önceki konuşma bağlamıyla ayrılır. Qwen'e balonlar okuma sırasıyla ve tamamlanmış önceki konuşmalarla verilir. OPUS önceki konuşmaları modele katmaz. JSON/kimlik/sayı/isim kontrolleri eklenmiştir; **anlamsal halüsinasyonu kesin saptamazlar**.

## Testler ve katkı

`npm test` model indirmeden kuyruk, önbellek, OCR satır birleştirme ve gürültü eleme, çeviri öncesi metin düzeltme, çeviri sözleşmesi, global `fetch` alıcısı ve depo araçlarını sınar. `npm run test:assets` hazırlanmış tokenizer kimliklerini sınar.

Gerçek OCR/OPUS için varlıkları hazırladıktan sonra:

```sh
npx playwright install chromium
npm run test:browser
```

Tarayıcı testi ayrı geçici profil kullanır; gerçek Chrome profilini değiştirmez. Ollama testine açıkça katılmak için `MANGAFLOW_TEST_OLLAMA=1` verin ve geçici test eklentisinin kökeni/izinleri için CORS koşullarını ayrıca değerlendirin. Kullanma hakkınız olan manga görselini `MANGAFLOW_REFERENCE` ortam değişkeniyle tam dosya yolu olarak verebilirsiniz. Telifli manga görsellerini bu depoya eklemeyin. Başarısız test sıfır çıkış koduyla gizlenmez.

`npm run test:engine` ve `npm run test:performance` isteğe bağlı ağır ölçümlerdir. Tek örnek veya sentetik görsel sonuçlarını genel manga kalitesi diye raporlamayın. Ayrıntılar [TESTING.md](TESTING.md) içinde.

[Katkı rehberi](CONTRIBUTING.md) · [Yol haritası](ROADMAP.md) · [Bilinen sınırlar](docs/LIMITATIONS.md) · [Lisans bildirimleri](THIRD_PARTY_NOTICES.md) · [GitHub'da paylaşma](GITHUB-YAYINLAMA.md)

## Lisans

MangaFlow kaynakları [MIT](LICENSE) lisanslıdır. Tesseract/Transformers/Qwen ve OPUS modelinin kendi lisansları ayrıdır. OPUS modeli ve düzeltilmiş tokenizer CC BY 4.0 atıf koşullarıyla kullanılır; kaynak ve değişiklik bildirimi paketlerde korunur. Model ağırlıkları ve derlenmiş motorlar Git geçmişine dahil değildir.
