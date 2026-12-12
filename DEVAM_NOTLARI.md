# MangaFlow 0.4.6

**Görsel işleme ve kuyruk.** Çakışan metinleri ayıklama ve yakın satırları birleştirme hızlandırıldı. Aynı görselin birden çok kopyası tek işi paylaşır. Sayaçlar sayfadaki güncel görselleri sayar. Kaynağı değişen veya kaldırılan görsellerin eski kutuları temizlenir.

**Ön çeviri ve bellek.** Chrome ön çevirisi ve TranslateGemma, aynı görsel için OCR sonuçlarını bellekte paylaşır. İki önbelleğin temizlik sayaçları bağımsızdır. Tekrarlanan OCR hazırlığı ve gereksiz font ölçümleri azaltıldı. İptal edilen işlerin arka plandaki görsel isteği de durdurulur.

**Doğrulama.** Kaynak klasöründe `npm test`, `npm run check`, `npm run test:ui`, `npm run test:toggle` ve `npm run test:browser` çalıştırılabilir. Tarayıcı testi yerel PaddleOCR ve OPUS-MT modellerini kullanır. Ollama ve Claude için varsayılan kontroller örnek yanıtlarla çalışır.

## 0.4.5

**Manga fontları.** **Okuma → Yazı tipi** menüsünde Bangers, Bungee, Comic Relief, Kalam ve Patrick Hand yer alır. Beşi de çevrimdışı çalışır ve Türkçe karakterleri içerir. Menüden sistem yazı tipi veya cihazda kurulu bir font da seçilebilir.

**Otomatik eşleştirme.** Yazı stilini eşleştirme açıkken eklenti, OCR ile okunan satırlardaki harfleri paketli fontlarla karşılaştırıp balon başına bir font seçer. Kısa, düşük çözünürlüklü veya belirsiz örneklerde sistem fontuyla devam eder. Birebir sonuç, orijinal font mevcutsa ve Türkçe karakterleri içeriyorsa mümkündür. Bu hesaplama görsel ve metni cihazda tutar.

Font değiştirmek mevcut balonları yeniden biçimlendirir. Yeni görüntü bilgisi için OCR önbelleği bir kez yenilenir. Çeviri önbelleği kendi sürümünü kullanır.

Font eşleştirme testleri `npm test`, menü testi `npm run test:ui`, gerçek PaddleOCR ve yerel OPUS-MT ile tarayıcı testi `npm run test:browser` ile çalıştırılır.

## 0.4.4

**Yazı rengini eşleştir.** Okuma menüsündeki bu seçenek varsayılan olarak açıktır. Eklenti OCR satırlarının piksellerinden yazının baskın dolgu rengini ve yeterince belirgin bir kenar çizgisini örnekler. Düşük kontrast veya benzer olmayan renklerde okunabilir standart rengi kullanır. Çok renkli, desenli ve geçişli yazılarda sonuç yaklaşık olabilir.

**Yazı tipi.** Cihazınızda kurulu yazı tipinin aile adını girip Enter'a basın. Boş alan sistem varsayılanını kullanır. Tam eşleşme için görselde kullanılan fontu bilmeniz ve cihazınıza kurmanız gerekir. Seçilen fontta olmayan Türkçe harfleri tarayıcı sonraki sistem fontundan çizer. Ayar tüm manga sitelerinde geçerlidir.

İki ayar da mevcut çeviri kutularını yeniden OCR veya çeviri çalıştırmadan biçimlendirir. Yeni görünüm bilgisi için eski OCR kayıtları, görseller yeniden işlendiğinde bir kez yenilenir. Renk, kontur ve font sıralaması cihazda hesaplanır.

## 0.4.3

**Yazı stilini eşleştir.** MangaFlow, PaddleOCR'ın bulduğu satırlardan küçük piksel örnekleri alır. İnce, kalın ve çok kalın yazı ile sağa eğik yazıyı yaklaşık olarak ayırır. Türkçe çeviri aynı balonun üzerine uygun ağırlık ve eğimle çizilir. Türkçe harfler için mevcut sistem yazı tipi kullanılır. Küçük, düşük kontrastlı veya karmaşık örnekler standart görünüme döner.

Ayar menüde **Okuma → Yazı stilini eşleştir** altında ve varsayılan olarak açıktır. Ayar değiştiğinde mevcut kutular yeniden OCR veya çeviri çalıştırmadan biçimlenir. Görünüm hesaplaması cihazda yapılır ve OCR önbelleğinde saklanır. Yeni görünüm bilgisi için eski OCR kayıtları ilgili görsel bir sonraki kez işlendiğinde yenilenir.

Yazı stilinin doğrulanması için `npm test`, `npm run test:ui` ve `npm run test:browser` çalıştırılabilir. Yapay ince/kalın/eğik örnekler ve gerçek PaddleOCR ile çizilmiş örnek satır kullanılır. Özel manga fontunun adı ve harf şekillerinin birebir eşleşmesi bu sürümün kapsamı dışındadır.

## 0.4.2

- **Genel aç/kapat.** Menüdeki Genel çeviri düğmesi tüm sekmeleri yönetir. Kapalıyken kutular kaldırılır, çeviri işleri iptal edilir ve yeni sekmeler çeviriye başlamaz. Ayar tarayıcıda saklanır. Yeniden açınca etkin sayfalar mevcut motor ayarlarıyla devam eder.
- **TranslateGemma.** Eklenti içinden açılıp kapatılabilir. Tekrar eden replikler için sınırlı bellek önbelleği ve üç tam deyim eşleşmesi bulunur. Ollama ayrı çalışır.
- **Claude API.** Anahtar sınamasında API hataları gösterilir. Boş çeviri başarısız sayılır. OPUS-MT'ye dönüş kullanıcı seçimine bağlıdır.

Kurulum için README'ye bakın. Daha önce paketlenmemiş olarak kurduysanız, ZIP'i eklentinin mevcut klasörüne çıkarın ve eklentiler sayfasından **Yenile**'ye tıklayın. Manga sekmesini yeniden yükleyin.

`npm test` ve `npm run check` kaynak denetimlerini çalıştırır. `npm run test:ui` menüyü, `npm run test:toggle` birden fazla sekmede açma ve kapatmayı sınar. `npm run test:browser` için doğrulanmış model dosyalarını hazırlayın. Bu sürümde Claude bağlantısı örnek API yanıtlarıyla sınandı. Canlı kullanım bir Claude API anahtarı gerektirir.
