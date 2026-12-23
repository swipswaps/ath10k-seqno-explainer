import os
import sqlite3
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

DB_PATH = os.environ.get("EXPLAINER_DB_PATH", "/data/explainer.db")
app = FastAPI(title="ath10k-seqno-explainer backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

VECTOR_MODE = "memory-fallback"
VECTOR_ERROR = ""

class CheckpointIn(BaseModel):
    ts: str
    staSeq: int
    apExpected: int
    isDropped: bool
    note: str = ""

def open_db():
    global VECTOR_MODE, VECTOR_ERROR
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    try:
        import sqlite_vec
        conn.enable_load_extension(True)
        sqlite_vec.load(conn)
        conn.enable_load_extension(False)
        VECTOR_MODE = "sqlite-vec"
        VECTOR_ERROR = ""
    except Exception as exc:
        VECTOR_MODE = "memory-fallback"
        VECTOR_ERROR = str(exc)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS checkpoints ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, sta_seq INTEGER, "
        "ap_expected INTEGER, is_dropped INTEGER, note TEXT);"
    )
    conn.execute(
        "CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(ts, note);"
    )
    return conn

@app.get("/api/health")
def health():
    conn = open_db()
    try:
        return {
            "status": "ok",
            "db": DB_PATH,
            "vector_mode": VECTOR_MODE,
            "vector_error": VECTOR_ERROR
        }
    finally:
        conn.close()

@app.get("/api/checkpoints")
def list_checkpoints(q: str = Query(default="")):
    conn = open_db()
    try:
        if q.strip():
            rows = conn.execute(
                "SELECT ts, note FROM notes_fts WHERE notes_fts MATCH ? LIMIT 50;",
                (q,)
            ).fetchall()
            return {"items": [{"ts": r[0], "note": r[1]} for r in rows]}
        rows = conn.execute(
            "SELECT ts, sta_seq, ap_expected, is_dropped, note "
            "FROM checkpoints ORDER BY id DESC LIMIT 50;"
        ).fetchall()
        return {
            "items": [
                {"ts": r[0], "staSeq": r[1], "apExpected": r[2],
                 "isDropped": bool(r[3]), "note": r[4]}
                for r in rows
            ]
        }
    finally:
        conn.close()

@app.post("/api/checkpoints")
def create_checkpoint(item: CheckpointIn):
    conn = open_db()
    try:
        conn.execute(
            "INSERT INTO checkpoints (ts, sta_seq, ap_expected, is_dropped, note) "
            "VALUES (?, ?, ?, ?, ?);",
            (item.ts, item.staSeq, item.apExpected, int(item.isDropped), item.note)
        )
        conn.execute(
            "INSERT INTO notes_fts (ts, note) VALUES (?, ?);",
            (item.ts, item.note)
        )
        conn.commit()
        return {"stored": True}
    finally:
        conn.close()
