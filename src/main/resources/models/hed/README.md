## HED Model Files

Holistically-Nested Edge Detection (HED) modeli büyük boyutlu Caffe ağırlıkları kullanır.

Gerekli dosyalar:

1. `deploy.prototxt` ✅ (8.0 KB)
2. `hed_pretrained_bsds.caffemodel` ✅ (56 MB)

**Not:** Model dosyaları bu dizinde mevcuttur. Eğer dosyalar eksikse veya farklı bir konumda kullanmak istiyorsanız, uygulamayı çalıştırırken aşağıdaki JVM parametreleri ile dosya yollarını belirtebilirsiniz:

```
-Dhed.proto=/abs/path/to/deploy.prototxt
-Dhed.weights=/abs/path/to/hed_pretrained_bsds.caffemodel
```

Model dosyaları olmadan `ML_HED` algoritması çalışmayacak ve sunucu anlamlı bir hata mesajı döndürecektir.

