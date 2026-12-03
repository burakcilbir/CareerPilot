# CareerPilot — İlerleme

## Şu anki aşama
Aşama 2 — PostgreSQL entegrasyonu

## Tamamlananlar
- [x] 2026-12-03 Mimari ve yol haritası onaylandı
- [x] 2026-12-03 0.1–0.4 Homebrew, uv, gh, git kimliği kontrol edildi; Python 3.12.16 (uv) kuruldu
- [x] 2026-12-03 0.5–0.7 git init, .gitignore, CLAUDE.md, README.md, .env.example, tasarım dokümanı
- [x] 2026-12-03 0.8–0.9 İlk commit; public GitHub reposu oluşturuldu ve push edildi
- [x] **Aşama 0 tamamlandı**
- [x] 2026-12-03 Aşama 1: FastAPI /health, .env'den tipli ayarlar (pydantic-settings), pytest (7 test), ruff
- [x] **Aşama 1 tamamlandı**

## Sıradaki görev
Aşama 2 planını yazmak (Postgres.app, SQLAlchemy, Alembic, test DB)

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

## Açık sorular
-
