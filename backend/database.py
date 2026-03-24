import os
import logging
import httpx

logger = logging.getLogger(__name__)

_NEON_HOST = os.getenv("NEON_HOST", "")
_NEON_USER = os.getenv("NEON_USER", "")
_NEON_PASS = os.getenv("NEON_PASS", "")
_NEON_DB   = os.getenv("NEON_DB",   "neondb")

_CONN_STR = (
    f"postgresql://{_NEON_USER}:{_NEON_PASS}"
    f"@{_NEON_HOST}/{_NEON_DB}?sslmode=require"
)
_SQL_URL  = f"https://{_NEON_HOST}/sql"
_HEADERS  = {
    "Content-Type": "application/json",
    "Neon-Connection-String": _CONN_STR,
}

# Shared httpx client (connection pool, keep-alive)
_client = httpx.Client(timeout=30)


def _run(sql: str, params: list | None = None) -> dict:
    payload = {"query": sql}
    if params is not None:
        payload["params"] = [str(p) if p is not None else None for p in params]
    resp = _client.post(_SQL_URL, headers=_HEADERS, json=payload)
    if resp.status_code != 200:
        raise RuntimeError(
            f"NeonDB SQL error {resp.status_code}: {resp.text[:300]}"
        )
    return resp.json()


def query_all(sql: str, params: list | None = None) -> list[dict]:
    """Return all rows as list of dicts."""
    result = _run(sql, params)
    return result.get("rows", [])


def query_one(sql: str, params: list | None = None) -> dict | None:
    """Return first row as dict or None."""
    rows = query_all(sql, params)
    return rows[0] if rows else None


def execute(sql: str, params: list | None = None) -> int:
    """Execute DML/DDL, return affected row count."""
    result = _run(sql, params)
    return result.get("rowCount") or 0


def execute_returning(sql: str, params: list | None = None) -> dict | None:
    """Execute INSERT/UPDATE with RETURNING clause, return first row."""
    result = _run(sql, params)
    rows = result.get("rows", [])
    return rows[0] if rows else None


def execute_script(statements: list[str]):
    """Execute multiple DDL statements in sequence."""
    for stmt in statements:
        stmt = stmt.strip()
        if stmt:
            _run(stmt)

