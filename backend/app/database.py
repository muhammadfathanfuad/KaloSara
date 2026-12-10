import sqlite3
from typing import List, Dict, Any
from app.config import settings


def init_db() -> None:
    settings.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS certificates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cert_id TEXT UNIQUE NOT NULL,
            recipient TEXT NOT NULL,
            course TEXT NOT NULL,
            issued_date TEXT NOT NULL,
            sha256_hex TEXT NOT NULL,
            signature_b64 TEXT NOT NULL,
            psnr_db REAL NOT NULL,
            ssim REAL NOT NULL,
            exec_time_ms REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    conn.commit()
    conn.close()


def insert_certificate_log(record: Dict[str, Any]) -> None:
    conn = sqlite3.connect(settings.DB_PATH)
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT OR REPLACE INTO certificates
        (cert_id, recipient, course, issued_date, sha256_hex, signature_b64, psnr_db, ssim, exec_time_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["cert_id"],
            record["recipient"],
            record["course"],
            record["issued_date"],
            record["sha256_hex"],
            record["signature_b64"],
            record["psnr_db"],
            record["ssim"],
            record["exec_time_ms"],
        ),
    )
    conn.commit()
    conn.close()


def fetch_certificate_logs(limit: int = 20) -> List[Dict[str, Any]]:
    conn = sqlite3.connect(settings.DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM certificates ORDER BY created_at DESC LIMIT ?", (limit,)
    )
    rows = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return rows