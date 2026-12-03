# CareerPilot AI
Kişisel kariyer asistanı. Tek kullanıcı, yerel çalışır. Modüler monolit.
Hedef: Türkiye + yurt dışı + remote; TR ve EN ilanlar.
Kariyer profilleri: Yazılım, AI/Data, QA, E-commerce.
Tasarım: docs/superpowers/specs/2026-12-03-careerpilot-design.md

## Stack
- backend/: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, pytest, ruff (uv ile)
- frontend/: React + TypeScript + Vite
- DB: PostgreSQL (Aşama 2'den itibaren)

## Yapı (backend/app)
- models/: SQLAlchemy ORM tabloları · schemas/: Pydantic giriş/çıkış · routers/: endpoint'ler
- services/: yalnızca gerçek iş mantığı olduğunda eklenir (düz CRUD router'da kalır)
- Şema değişikliği = model + `alembic revision --autogenerate` + üretilen dosyayı okuyup kontrol et

## Komutlar
- cd backend && uv run pytest
- cd backend && uv run fastapi dev app/main.py
- cd backend && uv run alembic upgrade head
- cd backend && uv run alembic revision --autogenerate -m "..."
- cd frontend && npm run dev (backend 8000'de çalışmalı; /api proxy'si)
- cd frontend && npm test · npm run check (test + lint + build)
- DB testleri Postgres.app'in çalışmasını gerektirir (careerpilot_test veritabanı). Testler yalnızca adı `_test` ile biten DB'de çalışır.

## Kurallar
- Kullanıcıyla Türkçe konuş; önemli kodun "neden"ini açıkla. Kullanıcı öğreniyor.
- Önce planla, onay al, sonra uygula. Küçük adımlar; her adım test edilir.
- Claude çağrıları yalnızca app/ai/ üzerinden. Her çağrı ai_usage_log'a yazılır.
- Model seçimi app/ai/models.py tablosundan; işe uygun en ucuz model. Opus sadece kullanıcı isterse.
- API anahtarı yalnızca .env'de. .env ve data/ asla commit edilmez.
- CV'de olmayan bilgi üretilmez. Üretilen belge kullanıcı onayı olmadan "hazır" sayılmaz.
- Hiçbir başvuru otomatik gönderilmez. Kullanım şartlarını ihlal eden scraping yapılmaz.
- Her görev sonunda progress.md güncellenir.
