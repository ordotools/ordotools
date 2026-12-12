"""The Breviary's tables of occurrence and concurrence (after Divino Afflatu).

These are the only copy used by code; docs/rubrics/tables.md is the readable
one, and tests/test_citations.py keeps the two equal.

In both tables a ROW is the first (occurrence) or preceding (concurrence)
office and a COLUMN is the second or following one (preface to
docs/rubrics/tabellae.md). A cell is cited as OCC[{row}, {column}] or
CONC[{row}, {column}]; its number is a rule code explained below.

Occurrence codes:
    0  no such occurrence is possible
    1  Office of the first, nothing of the second
    2  Office of the second, nothing of the first
    3  Office of the first, commemoration of the second
    4  Office of the second, commemoration of the first
    5  Office of the first, translation of the second
    6  Office of the second, translation of the first
    7  Office of the nobler, commemoration of the other
    8  Office of the nobler, translation of the other

Concurrence codes (not yet applied by any code):
    0  no such concurrence is possible
    1  all of the following, nothing of the preceding
    2  all of the preceding, nothing of the following
    3  all of the following, commemoration of the preceding
    4  all of the preceding, commemoration of the following
    5  all of the nobler with commemoration of the other; if equal, from the
       chapter of the following with commemoration of the preceding
"""

OCC_ROWS = (
    'Duplex I classis',
    'Duplex II classis',
    'Dies Octava communis',
    'Duplex majus',
    'Duplex minus',
    'Semiduplex',
    'Dies infra Oct. communem',
    'Vigilia',
    'Dies Octava simplex',
    'Simplex',
)

OCC_COLUMNS = (
    'S. Maria in Sabbato',
    'Dies Octava simplex',
    'Feria major non privilegiata',
    'Dies infra Oct. communem',
    'infra III ordinis',
    'infra II ordinis',
    'Semiduplex',
    'Duplex minus',
    'Duplex majus',
    'Dies Octava communis vel III ordinis',
    'Dies Octava II ordinis',
    'Duplex II classis',
    'Duplex I classis',
    'Feria privilegiata, Vigilia I cl. vel dies infra Oct. I ordinis',
    'Dominica minor vel Vigilia Epiphaniae',
    'Dominica II classis',
    'Dominica I classis',
)

OCCURRENCE = (
    (0, 1, 3, 1, 3, 3, 3, 3, 3, 3, 6, 5, 8, 6, 3, 3, 6),  # Duplex I classis
    (0, 3, 3, 1, 3, 6, 3, 3, 3, 3, 6, 8, 6, 6, 3, 6, 6),  # Duplex II classis
    (0, 3, 3, 3, 3, 4, 3, 3, 3, 7, 4, 4, 4, 0, 4, 4, 4),  # Dies Octava communis
    (0, 3, 3, 3, 3, 4, 3, 3, 7, 4, 4, 4, 4, 4, 4, 4, 4),  # Duplex majus
    (0, 3, 3, 3, 3, 4, 3, 7, 4, 4, 4, 4, 4, 4, 4, 4, 4),  # Duplex minus
    (0, 3, 3, 3, 3, 4, 7, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4),  # Semiduplex
    (0, 3, 3, 7, 4, 4, 4, 4, 4, 4, 4, 2, 2, 0, 4, 4, 4),  # Dies infra Oct. communem
    (0, 3, 2, 4, 4, 4, 4, 4, 4, 4, 4, 4, 2, 2, 0, 0, 0),  # Vigilia
    (0, 7, 4, 4, 4, 4, 4, 4, 4, 4, 0, 4, 2, 0, 4, 4, 4),  # Dies Octava simplex
    (4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 2, 4, 4, 4, 4),  # Simplex
)

CONC_ROWS = (
    'Dominica',
    'Duplex I classis',
    'Duplex II classis',
    'Dies Octava privilegiata',
    'Dies Octava communis',
    'Duplex majus',
    'Duplex minus',
    'Semiduplex',
    'Dies infra Octavam privilegiatam',
    'Dies infra Octavam communem',
)

CONC_COLUMNS = (
    'Die Octava vel Festo simplici',
    'S. Maria in Sabbato',
    'Die infra Oct. communem',
    'Die infra Oct. privilegiatam',
    'Semiduplici',
    'Duplici minori',
    'Duplici majori',
    'Die Octava duplici majori',
    'Duplici II classis',
    'Duplici I classis',
    'Dominica vel Vigilia Epiphaniae',
)

CONCURRENCE = (
    (4, 0, 4, 4, 4, 4, 4, 4, 3, 3, 0),  # Dominica
    (2, 2, 2, 4, 4, 4, 4, 4, 4, 5, 4),  # Duplex I classis
    (2, 2, 2, 4, 4, 4, 4, 4, 5, 3, 4),  # Duplex II classis
    (4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 4),  # Dies Octava privilegiata
    (4, 4, 4, 4, 4, 4, 4, 5, 3, 1, 3),  # Dies Octava communis
    (4, 4, 4, 4, 4, 4, 5, 3, 3, 1, 3),  # Duplex majus
    (4, 4, 4, 4, 4, 5, 3, 3, 3, 1, 3),  # Duplex minus
    (4, 4, 4, 4, 5, 3, 3, 3, 1, 1, 3),  # Semiduplex
    (4, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3),  # Dies infra Octavam privilegiatam
    (4, 0, 0, 0, 3, 3, 3, 3, 1, 1, 3),  # Dies infra Octavam communem
)
