from pathlib import Path

import pymysql
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import db
from .state import assemble_state, get_rev, replace_state

WEB_DIR = Path(__file__).resolve().parents[2] / "web"
# The service worker and shell must always revalidate or updates never reach installed PWAs.
NO_CACHE_PATHS = {"/", "/index.html", "/sw.js"}

app = FastAPI(title="workout-tracker")


@app.middleware("http")
async def cache_headers(request: Request, call_next):
    response = await call_next(request)
    if request.url.path in NO_CACHE_PATHS:
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.get("/api/health")
def health():
    try:
        with db.get_conn() as conn, conn.cursor() as cur:
            cur.execute("SELECT 1")
        return {"ok": True, "db": True}
    except pymysql.Error:
        return {"ok": True, "db": False}


@app.get("/api/state")
def get_state():
    with db.get_conn() as conn, conn.cursor() as cur:
        rev, state = assemble_state(cur)
        return {"rev": rev, "state": state}


@app.put("/api/state")
async def put_state(request: Request):
    body = await request.json()
    if not isinstance(body, dict) or "rev" not in body or not _valid_doc(body.get("state")):
        raise HTTPException(422, "expected {rev, state} with a v1 state document")
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            current = get_rev(cur)
            if body["rev"] != current:
                raise HTTPException(409, f"stale rev {body['rev']}, server at {current}")
            replace_state(cur, body["state"], current + 1)
        conn.commit()
    return {"rev": current + 1}


@app.post("/api/import")
async def import_backup(request: Request):
    doc = await request.json()
    if not _valid_doc(doc):
        raise HTTPException(422, "not a v1 tracker backup (need v/ptr/logs)")
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            new_rev = get_rev(cur) + 1
            replace_state(cur, doc, new_rev)
        conn.commit()
        with conn.cursor() as cur:
            rev, state = assemble_state(cur)
    return {"rev": rev, "state": state}


def _valid_doc(doc):
    # Same acceptance check as the legacy Settings-tab restore box.
    return isinstance(doc, dict) and doc.get("v") == 1 and "ptr" in doc and "logs" in doc


@app.api_route("/", methods=["GET", "HEAD"])
def index():
    return FileResponse(WEB_DIR / "index.html")


app.mount("/", StaticFiles(directory=WEB_DIR), name="web")
