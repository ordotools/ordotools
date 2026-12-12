from typing import Dict, Optional
from ordotools.tools.db import get_connection


class TranslationsRepository:
    def __init__(self, db_path: Optional[str] = None):
        self.conn = get_connection(db_path)

    def get_translations(self, lang: str) -> Dict[str, str]:
        """All translations for a language, keyed by feast ID."""
        # descending, so the oldest row wins when a feast ID is duplicated
        cursor = self.conn.execute(
            "SELECT feast_id, translation FROM translations "
            "WHERE language_code = ? ORDER BY id DESC",
            (lang,)
        )
        return dict(cursor.fetchall())
