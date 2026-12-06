# Yol haritası

## Öncelikli

- Qwen 1.5B'nin Türkçe anlam hataları için tekrarlanabilir, izinli diyalog veri kümesi ve kör insan değerlendirmesi.
- Sadece kurulu Ollama modellerini gösteren seçim ve daha açık bağlantı/onay akışı.
- İptalin çalışan OPUS işini cümle aralarında gerçekten durdurması: worker olay döngüsüne dönmediği için iptal mesajı iş bitene kadar işlenmiyor. Tarayıcı testinde başarısız denetim olarak duruyor.
- Model değişimi, aynı görselin birden fazla öğesi ve gezinme için tarayıcı regresyon kapsamını artırma. İptalden sonra modelin yeniden yüklenmemesi ve BÜYÜK HARF çok cümleli balon artık tarayıcı testinde.
- İlk OPUS model yüklemesini (geliştirme makinesinde ~37 sn) kısaltma veya ilerlemesini kullanıcıya daha açık gösterme.
- Gerçek manga siteleri ve uzun süreli oturumlarda bellek/sızıntı ve kaydırma ölçümü.

## OCR ve yerleştirme

- Tesseract satırlarını ayrı balonlara güvenilir gruplama; panel sırası ve büyük balonların parça sınırları.
- Düşük güvenli OCR için kullanıcı kaynak metni düzeltmesi.
- Satır sonu tiresini kekeleme/kesik konuşmadan (`I- I`, `WAIT- WHAT?`) ayırma; şu an çeviri öncesi düzeltme bunları birleştiriyor.
- Sözlükte olmayan özel adları ve kısaltmaları (`OK`, `MR.`) cümle düzenine çevirirken koruma.
- Tek satırlık sahte balon filtresini izinli gerçek manga örneklerinde ölçme; şimdilik yalnızca sentetik sayfalarda ölçüldü.
- Karmaşık object-fit/kırpma/döndürme ve renkli balonlarda daha iyi metin yerleştirme.

## Deneysel

- WebGPU/Qwen modelinin küçük cihazlarda geçerli çıktı ve kabul edilebilir gecikme üretmesi. Mevcut denemesi başarısızdır.
- GPU bellek kaybı/driver hataları için daha iyi tanılama.
- Lisansı uygun alternatif modelleri kontrollü değerlendirme; ölçüm yapmadan “daha kaliteli/hızlı” iddiası yok.

Bu liste tamamlanma taahhüdü değildir. Yeni görev açarken çalışma kapsamını, test yöntemini ve kabul ölçütünü netleştirin.
