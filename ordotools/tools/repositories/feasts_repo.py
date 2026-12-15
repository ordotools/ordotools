"""Repository for all feast data (Sanctoral and Temporal)."""
import json
import sqlite3
from typing import Dict, Optional, List
# from datetime import datetime
from ordotools.tools.db import get_connection


class FeastsRepository:
    def __init__(self, db_path: Optional[str] = None):
        self.conn = get_connection(db_path)

    def get_feast(self, feast_id: str) -> Optional[Dict]:
        """Get a single feast by ID (numeric string or temporal name)."""
        cursor = self.conn.execute("SELECT * FROM feasts WHERE id = ?", (feast_id,))
        row = cursor.fetchone()
        return self._row_to_dict(row) if row else None

    def get_feasts_for_date(self, month: int, day: int, diocese_name: str = 'Roman') -> List[Dict]:
        """The diocese's and the universal feasts of a date, without those the
        diocese replaces by its own (`replaces`, docs/rubrics/occurrence.md).
        A replaced feast is dropped by name, whatever its date, and so has no
        octave either. IS NOT NULL: NOT IN a set holding NULL matches nothing.
        """
        cursor = self.conn.execute(
            """
            SELECT f.* FROM feasts f
            JOIN feast_date_assignments fda ON f.id = fda.feast_id
            JOIN dioceses d ON fda.diocese_id = d.id
            WHERE fda.month = ? AND fda.day = ? 
            AND (d.name_english = ? OR d.name_english = 'Roman')
            AND f.id NOT IN (
                SELECT l.replaces FROM feasts l
                JOIN feast_date_assignments a ON l.id = a.feast_id
                JOIN dioceses o ON a.diocese_id = o.id
                WHERE o.name_english = ? AND l.replaces IS NOT NULL)
            ORDER BY CASE WHEN d.name_english = ? THEN 1 ELSE 2 END ASC, f.rank_numeric ASC
            """,
            (month, day, diocese_name, diocese_name, diocese_name)
        )
        return [self._row_to_dict(row) for row in cursor.fetchall()]

    def in_roman_breviary(self, feast_id: str) -> bool:
        """DA.3.5 speaks of octaves "quae non sunt in Breviario Romano". A
        feast of the Roman calendar has its octave there, and so has a local
        feast that replaces a feast with an octave (Rennes' Peter and Paul); a
        local feast that replaces one without (St Patrick) does not.
        """
        return self.conn.execute(
            """
            SELECT 1 FROM feasts f
            LEFT JOIN feast_date_assignments a ON a.feast_id = f.id
            LEFT JOIN dioceses d ON a.diocese_id = d.id
            LEFT JOIN feasts r ON r.id = f.replaces
            WHERE f.id = ? AND (d.name_english = 'Roman' OR r.rank_verbose LIKE '%Oct%')
            """, (feast_id,)).fetchone() is not None

    def _row_to_dict(self, row: sqlite3.Row) -> Dict:
        """Convert new schema row to dictionary with parsed JSON."""
        return {
            'id': row['id'],
            'rank': [row['rank_numeric'], row['rank_verbose']],
            'color': row['color'],
            'office_type': row['office_type'] if row['office_type'] != 'False' else False,
            'mass_properties': json.loads(row['mass_properties']) if row['mass_properties'] else {},
            'alt_mass_properties': json.loads(row['alt_mass_properties']) if row['alt_mass_properties'] else {},
            'nobility': json.loads(row['nobility']) if row['nobility'] else [],
            'commemorations': json.loads(row['commemorations']) if row['commemorations'] else []
        }

    def save_feast(self, feast_data: Dict):
        """Insert or update a feast using the unified schema."""
        self.conn.execute(
            """
            INSERT INTO feasts (id, rank_verbose, rank_numeric, color, office_type, mass_properties, alt_mass_properties, nobility)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                rank_verbose=excluded.rank_verbose, rank_numeric=excluded.rank_numeric,
                color=excluded.color, office_type=excluded.office_type,
                mass_properties=excluded.mass_properties, alt_mass_properties=excluded.alt_mass_properties,
                nobility=excluded.nobility, commemorations=excluded.commemorations
            """,
            (
                str(feast_data['id']), feast_data['rank'][1], feast_data['rank'][0], 
                feast_data['color'], str(feast_data.get('office_type', False)),
                json.dumps(feast_data.get('mass_properties', {})),
                json.dumps(feast_data.get('alt_mass_properties', {})),
                json.dumps(feast_data.get('nobility', []))
            )
        )
        self.conn.commit()
