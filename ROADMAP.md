# Yol haritası

## Öncelikli

- OPUS-MT, Chrome ve TranslateGemma çıktıları için tekrarlanabilir, izinli diyalog veri kümesi ve kör insan değerlendirmesi.
- Model değişimi, aynı görselin birden fazla öğesi ve gezinme için tarayıcı regresyon kapsamını artırma. İptalden sonra modelin yeniden yüklenmemesi ve BÜYÜK HARF çok cümleli balon artık tarayıcı testinde.
- İlk OPUS model yüklemesinin (geliştirme makinesinde ~7 sn) ilerlemesini yüzde olarak gösterme; yüzde göstergesi yavaş okuma yoluna yol açtığı için kaldırıldı. Daha küçük `opus-mt_tiny_eng-tur` modelini ONNX'e dönüştürüp değerlendirme.
- Gerçek manga siteleri ve uzun süreli oturumlarda bellek/sızıntı ve kaydırma ölçümü.

## OCR ve yerleştirme

- Satırları ayrı balonlara güvenilir gruplama; panel sırası ve büyük balonların parça sınırları.
- Düşük güvenli OCR için kullanıcı kaynak metni düzeltmesi.
- Sözlükte olmayan özel adları cümle düzenine çevirirken koruma (`OK` ve yaygın unvan kısaltmaları korunuyor).
- Tek satırlık sahte balon filtresini izinli gerçek manga örneklerinde ölçme; şimdilik yalnızca sentetik sayfalarda ölçüldü.
- Karmaşık object-fit/kırpma/döndürme ve renkli balonlarda daha iyi metin yerleştirme.

## Deneysel

- TranslateGemma'nın düşük donanımda hızlandırılması.
- Lisansı uygun alternatif modelleri kontrollü değerlendirme; ölçüm yapmadan “daha kaliteli/hızlı” iddiası yok.

Bu liste tamamlanma taahhüdü değildir. Yeni görev açarken çalışma kapsamını, test yöntemini ve kabul ölçütünü netleştirin.
