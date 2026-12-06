# Test kapsamı

## Kaynak deposu / CI

```sh
npm ci
npm test
npm run check
```

Model gerekmez. Gerçek çıkarım taklidi yapılmaz. Kuyruk, iptal, IndexedDB, gruplama, satır sonu tiresi birleştirme, çizim gürültüsü ve tek satırlık sahte balon eleme, BÜYÜK HARF metnin cümle düzenine çevrilmesi ve cümle bölme, Pipeline'ın çeviriye düzeltilmiş metni (sözlükteki ad yazımıyla) vermesi, çeviri sözleşmesi, önbellek kimliği, yerel istemci izinleri ve asset araçları test edilir. HTTP yanıtı taklit eden testler **protokol testi** olarak adlandırılır.

## Varlık / paket

```sh
npm run assets:install
npm run test:assets
npm run verify
npm run build
```

Varlıklar boyut ve SHA-256 ile doğrulanır. Tokenizer'ın OPUS sözlüğüyle kimlik eşleşmesi ayrıca sınanır. Model dosyaları Git'e eklenmez. Derleme yalnızca açık çalışma dosyası listesi, lisanslar ve doğrulanmış varlıkları paketler; kişisel raporları veya geliştirme araçlarını almaz.

## Gerçek tarayıcı

```sh
npx playwright install chromium
npm run test:browser
```

Ayrı geçici profilde gerçek Manifest V3, Tesseract WASM, OPUS, IndexedDB ve metin katmanı çalışır. Yerel HTTP test görselleri üretilir; 24.000 piksel OCR, kaydırma, iptal ve gezinme sınanır. Ek denetimler:

- **İptalden sonra model yeniden yüklenmez:** model hazırken 24 cümlelik bir çeviri 800 ms sonra `{type:'engine',op:'cancel',requestId}` ile iptal edilir; ardından gelen kısa istek doğru çevrilmeli, motor durumunda “Model yükleniyor” görülmemeli ve soğuk yükleme süresinin yarısından kısa sürmelidir. Worker'ı iptalde sonlandıran eski davranışla bu denetim başarısız olur.
- **İptal edilen çeviri kalan cümleleri bırakır:** aynı kısa istek, tek cümlelik sıcak çağrının 4 katından (en az 2 sn) kısa sürmelidir. Şu an **başarısızdır**: OPUS çalışırken iptal mesajı worker'a iş bitene kadar ulaşmıyor (bkz. [bilinen sınırlar](docs/LIMITATIONS.md)).
- **Ön yükleme:** model hazırken `warmup` ve `warmupOcr` işlemleri hızlı ve hatasız döner.
- **BÜYÜK HARF, tireli, iki cümleli balon:** testte çizilen `OF COURSE I DID. / WE PROMIS- / ED, REMEMBER?` balonu içerik betiği üzerinden OCR, satır birleştirme, metin düzeltme ve cümle cümle OPUS çevirisinden geçer; iki cümlenin de çevrildiği (“Tabii”, “Söz”) denetlenir. Görsel test sırasında üretilir; telifli görsel kullanılmaz.

Tam koşu geliştirme makinesinde yaklaşık 70 sn sürdü; bunun ~37 sn'si ilk OPUS model yüklemesidir. Linux'ta Playwright sistem bağımlılıkları gerekebilir (`npx playwright install --with-deps chromium`).

Ollama testi varsayılan kapalıdır. İsteğe bağlı örnek PowerShell:

```powershell
$env:MANGAFLOW_TEST_OLLAMA = "1"
npm run test:browser
```

Geçici eklenti kimliği gerçek eklentiden farklıdır. Başarılı CORS testi için o geçici kimliğe dar izin gerekebilir; joker yıldız kullanmayın. Bağlantı reddi testini başarılı model çıkarımı diye raporlamayın.

İzinli bir gerçek görsel için `MANGAFLOW_REFERENCE` tam yolunu verin. Bu değişken verilmezse gerçek manga/WebGPU kalite testi çalıştırılmış sayılmaz. Deneysel çıkarım başarısız olursa komut başarısız çıkış kodu verir.

## Ölçüm ve geçmiş sonuçlar

`npm run test:engine`: gerçek OCR ve yerel OPUS Node testidir; npm kurulum script'lerini kapattıysanız yerel ONNX bağımlılığı ayrıca eksik olabilir. `npm run test:performance`: gerçek tarayıcı modelinde soğuk/sıcak çağrıları ölçer. Windows süreç belleği ölçümü isteğe bağlı ve tarayıcı toplamıdır; model VRAM'i değildir.

0.3.0–0.3.1 geliştirme sırasında gerçek OCR/OPUS, kısa Chrome/Ollama bağlantısı ve başarısız WebGPU çıkarımı görüldü. Bu geçmiş gözlemler yeni klonda bütün testlerin otomatik geçtiği anlamına gelmez. Makineye özel ham raporlar ve tarayıcı kimlikleri bu depoya taşınmadı. Testleri kendi ortamınızda yeniden çalıştırın; **geçti / başarısız / çalıştırılamadı** ayrımını koruyun.

CI temel iş akışı model indirmez. Ağır varlık ve tarayıcı testi yalnızca Actions'taki elle başlatılan iş akışındadır. GitHub üzerinde bu iş akışının uzaktan çalıştığı henüz doğrulanmış sayılmaz.
