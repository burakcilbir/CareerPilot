# CareerPilot — İlerleme

## Şu anki aşama
Aşama 3 — Application Tracker API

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

## Sıradaki görev
Aşama 3 planını yazmak (applications + application_events tabloları, ilk migration, CRUD API)

## Kararlar
- Modüler monolit; PostgreSQL Aşama 2'de
- İlk modül: Application Tracker
- 4 kariyer profili; TR + EN ilanlar
- Model yönlendirme: Haiku (puanlama) / Sonnet (CV) / Opus (yalnızca istenirse)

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

## Açık sorular
-
