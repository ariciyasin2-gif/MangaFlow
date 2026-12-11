# MangaFlow 0.4.2

- **Genel aç/kapat.** Menüdeki Genel çeviri düğmesi tüm sekmeleri yönetir. Kapalıyken kutular kaldırılır, çeviri işleri iptal edilir ve yeni sekmeler çeviriye başlamaz. Ayar tarayıcıda saklanır. Yeniden açınca etkin sayfalar mevcut motor ayarlarıyla devam eder.
- **TranslateGemma.** Eklenti içinden açılıp kapatılabilir. Tekrar eden replikler için sınırlı bellek önbelleği ve üç tam deyim eşleşmesi bulunur. Ollama ayrı çalışır.
- **Claude API.** Anahtar sınamasında API hataları gösterilir. Boş çeviri başarısız sayılır. OPUS-MT'ye dönüş kullanıcı seçimine bağlıdır.

Kurulum için README'ye bakın. Daha önce paketlenmemiş olarak kurduysanız, ZIP'i eklentinin mevcut klasörüne çıkarın ve eklentiler sayfasından **Yenile**'ye tıklayın. Manga sekmesini yeniden yükleyin.

`npm test` ve `npm run check` kaynak denetimlerini çalıştırır. `npm run test:ui` menüyü, `npm run test:toggle` birden fazla sekmede açma ve kapatmayı sınar. `npm run test:browser` için doğrulanmış model dosyalarını hazırlayın. Bu sürümde Claude bağlantısı örnek API yanıtlarıyla sınandı. Canlı kullanım bir Claude API anahtarı gerektirir.
