from fastapi import FastAPI

app = FastAPI(title="CareerPilot AI")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": "CareerPilot AI", "environment": "dev"}
