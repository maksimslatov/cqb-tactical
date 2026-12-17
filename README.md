# SAHA 07

Tarayıcı tabanlı tek kişilik poligon, 1v1 ve sekiz kişiye kadar ölüm maçı. Vite, Three.js, Rapier, Web Audio ve Supabase kullanır.

## Çalıştırma

Node.js 22.12 veya daha yeni bir LTS sürümü ile proje kökünde çalıştırın.

```sh
npm ci
npm run dev
npm run build
npm test
```

Vite çıktısı `dist/` altındadır. `Saha07.html` ayrı bir çevrimdışı sürümdür. Çevrimiçi mod için Vite veya Vercel adresini kullanın. WebGL 2, Web Audio, OffscreenCanvas ve fare kilidi destekleyen güncel masaüstü tarayıcısı gerekir. Yerel kaydın çalışması için tarayıcıda IndexedDB ve Web Crypto erişimi gerekir. Dosya adresinde tarayıcı depolamayı kısıtlıyorsa localhost kullanın.

## Supabase ve Vercel

1. Yeni bir Supabase projesinde [schema.sql](supabase/schema.sql) dosyasının tamamını SQL Editor üzerinden tek seferde çalıştırın. Aynı adlarda farklı tablolar varsa önce ayrı projede deneyin. Şema Auth, Realtime ve supabase_realtime yayınının mevcut olduğunu varsayar.
2. Authentication ayarlarında e-posta ile oturum açmayı ve Anonymous Sign-Ins seçeneğini etkinleştirin. Site URL alanına Vercel üretim adresini yazın. E-posta doğrulaması açıksa girişten önce doğrulama bağlantısını kullanın.
3. Yerel geliştirme için .env.example dosyasındaki iki alanı .env içinde tanımlayın. Vercel projesinde aynı VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY alanlarını Production ve gerekiyorsa Preview ortamlarına ekleyin. URL ve publishable anahtarı köşeli parantezsiz girin. VITE_ değerleri tarayıcıda okunabilir. Service role, secret veya veritabanı parolası kullanmayın.
4. Git deposunu Vercel'e bağlayın. Kök dizin package.json dosyasının olduğu dizindir. Vite yapılandırması vercel.json içindedir. Ortam değişkeni değiştiğinde yeniden derleyin.
5. İki ayrı tarayıcı profiliyle oturum açın. İlkinde harita ve mod seçip oda kurun. İkincisinde kodu girin. İki oyuncu da çatışmaya girdikten sonra hareket, Tab skoru, karşılıklı ateş, üç saniye sonra yeniden doğma, eşya satın alma ve tekrar girişte bakiye kontrollerini yapın. Aynı tarayıcı profilindeki sekmeler ortak Auth oturumu kullanabilir.

## Kurallar ve kontroller

- WASD hareket, Shift koşu, C veya Ctrl çömelme ve kayma, X hamle, Q ve E eğilme, boşluk zıplama ve tırmanma, F fener, R doldurma, 1–5 silah, Tab skor, Esc menü. Çevrimiçi menü maçı durdurmaz.
- 1v1 için 5, DM için 15 öldürme galibiyet getirir. Ev sahibi çıkınca oda kapanır. Bağlantısı kesilen ev sahibinin odası yaklaşık 90 saniyede zaman aşımına uğrar.
- Başlangıç 100 coin. Ürün başına 25, öldürme başına 10, galibiyete ek 50, antrenman hedefi başına 2 coin. Bulutta her hedef bir dakikalık ödül penceresinde bir kez sayılır. Yerel ilerleme buluta aktarılmaz.

## Güvenlik ve test kapsamı

İstemci bulut bakiyesini, envanteri ve skorları doğrudan yazamaz. Satın alma ve ödül tutarlarını SQL belirler. Atıcının isabet kaydı hedefin özel Postgres Changes akışına gider. Hedef son konumlarını ve görüş hattını denetler. SQL yalnızca hedefin onayladığı, süresi geçmemiş ve daha önce tüketilmemiş kaydı uygular.

Sunucuda fizik simülasyonu yoktur. Değiştirilmiş istemci isabet onayını reddedebilir, konumunu yanlış bildirebilir veya anlaşmalı oyuncular ödül toplayabilir. Antrenman isabetlerinde sunucu hedef numarasını ve ödül sıklığını doğrular. Yerel HKDF, AES-GCM ve HMAC koruması tarayıcıyı kontrol eden kişiye karşı güven sınırı oluşturmaz. Yerel depolama silinirse yerel ilerleme kaybolur.

npm test gerçek Rapier ve Web Crypto çalıştırır. Canvas, depolama ve ağ testlerinde tarayıcı veya taşıma katmanı taklit edilir. Canlı PostgreSQL, RLS, WebGL ve iki istemcili maç ayrıca sınanmalıdır.

## Özelleştirme ve satın alma

Ana menüdeki **Çok Oyunculu** ekranından hesap girişi, oda kurma ve katılma işlemlerine ulaşılır. **Silah Özelleştirme** ekranında modeli sürükleyerek döndürün ve tekerlekle yakınlaştırın. Silah üstündeki bağlantı noktaları veya sağdaki kategori düğmeleri aynı parça listesini açar. İmleci bir parçanın üzerine getirerek ya da klavyeyle odaklayarak takılı parçaya göre farkları görebilirsiniz.

Kilitli parçalar için açılan pencerede onay, satın alma ve kuşanmayı birlikte gerçekleştirir. İptal ve Escape bakiyeyi değiştirmez. Aynı silaha ait satın alınmış parçaları tekrar kuşanmak ücretsizdir. Operatör öğeleri tüm silahlarda ortaktır.

## Hızlı giriş, lobi ve grafikler

Hızlı giriş hemen Operator_XXXX adıyla yerel oturum açar. Kod varsa odaya katılmayı dener, yoksa oda tablosunu açar. Supabase oturumu arka planda kurulur.

P ile başlayan açık odalar genel Realtime kanallarına izin verilen projelerde anonim Auth kapalıyken de çalışır. Kurucu maçı yönetir. Bu maçlar bulut ödülü üretmez. Dereceli maçlar için Supabase oturumu ve özel kanallar gerekir. Yerel odalar aynı site ve tarayıcı profilindeki sekmelerle sınırlıdır.

Oda tablosu saha07:public-lobbies Presence duyurularını ve veritabanı kayıtlarını birleştirir. Tablo değişikliklerde ve 7 saniyede bir yenilenir. Açık oda kaydı 20 saniyede bir güncellenir ve yenilenmezse 55 saniyede geçersiz olur. Veritabanı desteği için supabase/schema.sql dosyasını Supabase SQL Editor üzerinden uygulayın. Git push şemayı güncellemez.

Düşük mod 256 piksel dokular ve 1 piksel oranıyla doğrudan çizim yapar. Orta mod 512 piksel dokular kullanır. İkisinde de dinamik gölgeler kapalıdır. Üst seviyelerde gölge haritası 1024 pikseldir. Ayarlardan FPS ve kare süresi sayacını açabilirsiniz. CPU çizim süresi GPU süresini içermez.

Yerel doğrulama için npm test ve npm run build çalıştırın. node bench.mjs sahne nesnelerini ve fizik adım sürelerini GPU gerektirmeden ölçer.
