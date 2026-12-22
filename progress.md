# CareerPilot — İlerleme

## Şu anki aşama
Aşama 6 — AI altyapısı (client, model yönlendirme, maliyet kaydı, bütçe)

## Tamamlananlar
- [x] 2026-12-03 Mimari ve yol haritası onaylandı
- [x] 2026-12-03 0.1–0.4 Homebrew, uv, gh, git kimliği kontrol edildi; Python 3.12.16 (uv) kuruldu
- [x] 2026-12-03 0.5–0.7 git init, .gitignore, CLAUDE.md, README.md, .env.example, tasarım dokümanı
- [x] 2026-12-03 0.8–0.9 İlk commit; public GitHub reposu oluşturuldu ve push edildi
- [x] **Aşama 0 tamamlandı**
- [x] 2026-12-03 Aşama 1: FastAPI /health, .env'den tipli ayarlar (pydantic-settings), pytest (7 test), ruff
- [x] **Aşama 1 tamamlandı**
- [x] 2026-12-03 Aşama 2: Postgres.app (PostgreSQL 19), SQLAlchemy 2 + psycopg 3, /health/db, rollback'li test DB fixture'ı, Alembic (13 test)
- [x] **Aşama 2 tamamlandı**
- [x] 2026-12-03 Aşama 3: applications + application_events tabloları (ilk migration), başvuru ve olay CRUD API'si, /health/db sunucu logu (31 test)
- [x] **Aşama 3 tamamlandı**
- [x] 2026-12-03 Aşama 4: React + TS + Vite frontend, TanStack Query, tablo + yan panel Tracker ekranı (başvuru/olay ekle-düzenle-sil, durum filtresi, arama), Vite proxy (26 frontend testi)
- [x] **Aşama 4 tamamlandı**
- [x] 2026-12-22 Aşama 12'den öne alındı: GitHub Actions CI (backend + frontend + Docker duman testi), `docker compose up` ile tek komutla çalıştırma, işverene yönelik README ve ekran görüntüleri (uydurma verilerle)
- [x] 2026-12-22 İş arama notları kişisel veri içerdiği için repo dışında tutuluyor.
- [x] 2026-12-22 Aşama 5: 4 kariyer profili (düzenlenebilir), PDF CV yükleme + pypdf ile metin çıkarma + metni düzeltme, ana CV, PDF'i indirme; sekmeli arayüz (64 backend, 39 frontend testi)
- [x] **Aşama 5 tamamlandı**

## Sıradaki görev
Aşama 6 tasarımı: AI altyapısı (app/ai/ istemcisi, model tablosu, ai_usage_log, aylık bütçe)

## Kararlar
- Modüler monolit; PostgreSQL Aşama 2'de
- İlk modül: Application Tracker
- 4 kariyer profili; TR + EN ilanlar
- Model yönlendirme: Haiku (puanlama) / Sonnet (CV) / Opus (yalnızca istenirse)
- CV PDF'leri data/ yerine PostgreSQL'de (bytea) saklanır (Aşama 5 tasarımı)

## Öğrendiklerim
- uv, Python sürümlerini sistem Python'una dokunmadan kendi klasöründe kurar.
- .gitignore, hassas dosyaların (.env, CV'ler) yanlışlıkla GitHub'a gitmesini engeller.
- TDD: önce test yazılır, başarısız olduğu görülür, sonra kod yazılır.
- Dependency injection: endpoint ayarları kendisi okumaz, FastAPI `Depends` ile verir; testte `dependency_overrides` ile değiştirilir.
- pydantic-settings: .env değerlerini tipleriyle doğrular; geçersiz değer uygulamayı başlangıçta durdurur.
- TestClient: sunucu açmadan HTTP isteklerini test eder.
- ORM/Session: SQLAlchemy tabloları Python sınıfı olarak tanımlar; Session bir "iş birimi"dir, değişiklikler commit ile kalıcı olur.
- Test yalıtımı: her test bir transaction içinde çalışır ve sonunda rollback edilir; testler iz bırakmaz.
- Migration (Alembic): şema değişiklikleri sürüm dosyalarıyla takip edilir, kod gibi geçmişi olur.
- Hata mesajlarında bağlantı adresi gibi detaylar dışarı verilmez (503 + genel mesaj).
- Model (ORM) veritabanı tablosudur; şema (Pydantic) API'ye giren/çıkan veridir. İkisi ayrı tutulur.
- PATCH: `model_dump(exclude_unset=True)` sadece gönderilen alanları günceller; açıkça `null` gönderilen zorunlu alan 422 ile reddedilir.
- 404 = kayıt yok, 422 = gönderilen veri geçersiz, 500 = sunucu hatası (asla kullanıcı verisi yüzünden olmamalı).
- FK `ondelete=CASCADE`: başvuru silinince olayları da silinir.
- Migration kayma testi: modeller ile migration'lar ayrışırsa `alembic check` testi kırar.
- Saat dilimi: olay saatleri `+03:00` gibi offset ile saklanır (AwareDatetime).
- Vite proxy: tarayıcı `/api/...` çağırır, Vite bunu backend'e iletir; CORS ayarı gerekmez.
- TanStack Query: sunucu verisini (yükleniyor/hata/önbellek) yönetir; kayıt sonrası `invalidateQueries` listeyi yeniler.
- `datetime-local` saat dilimi vermez; `new Date(v).toISOString()` ile offset'li (UTC) gönderilir.
- Testing Library: bileşen kullanıcının gördüğü gibi test edilir (etiket, buton adı); `fetch` sahte backend ile değiştirilir.
- CI: GitHub her push'ta testleri temiz bir makinede çalıştırır; "bende çalışıyor" sorununu yakalar.
- Docker Compose: veritabanı, backend ve frontend ayrı container'lar; `depends_on` + healthcheck ile doğru sırada açılırlar.
- nginx `proxy_pass http://backend:8000/;` sondaki `/` ile `/api` önekini siler; Vite proxy'siyle aynı sözleşme.
- Multipart upload: dosya JSON ile değil `multipart/form-data` ile gönderilir; tarayıcı sınır (boundary) başlığını kendisi koyar, bu yüzden Content-Type elle yazılmaz.
- PDF'i veritabanında (bytea) tutmak: tek yedek, tek Docker volume'u; test geri alma (rollback) dosyaları da kapsar. Kısmi benzersiz indeks "en fazla bir ana CV" kuralını veritabanında garanti eder.

## Açık sorular
-
