import ast, difflib, json, os, subprocess

EXCLUDE_PREFIX = ('graphify-out/', '.antigravitycli/', 'web/')
EXCLUDE_EXACT = {'.github/workflows/ide-dashboard.yml', 'ordotools/sanctoral/country/_TEMPLATE.py', 'ordotools/sanctoral/diocese/_TEMPLATE.py',
                 'ordotools/old_ordotools.sqlite3', 'ordotools/ordotools.sqlite3', 'performance_trend.png'}

def syms_of(path, src):
    try: tree = ast.parse(src)
    except SyntaxError: return None
    out = []
    def walk(body, prefix, in_class):
        for n in body:
            if isinstance(n, ast.ClassDef):
                q = prefix + n.name
                out.append((q, 'class', n.lineno, n.end_lineno)); walk(n.body, q + '.', True)
            elif isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                q = prefix + n.name
                def dn(dd):
                    return dd.id if isinstance(dd, ast.Name) else dd.attr if isinstance(dd, ast.Attribute) else ''
                prop = any(dn(dd).endswith('property') for dd in n.decorator_list)
                k = 'property' if prop else ('method' if in_class else 'func')
                out.append((q, k, n.lineno, n.end_lineno))
                walk(n.body, q + '.', False)
    walk(tree.body, '', False)
    return out

def import_targets(path, src, known):
    """return list of (target_path, lineno) for imports that resolve to a known repo file"""
    try: tree = ast.parse(src)
    except SyntaxError: return []
    res = []
    pkgdir = os.path.dirname(path)
    def resolve_mod(parts):
        base = '/'.join(parts)
        for c in (base + '.py', base + '/__init__.py'):
            if c in known: return c
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            for a in n.names:
                t = resolve_mod(a.name.split('.'))
                if t: res.append((t, n.lineno))
        elif isinstance(n, ast.ImportFrom):
            if n.level:
                base = pkgdir.split('/') if pkgdir else []
                base = base[:len(base) - (n.level - 1)] if n.level > 1 else base
                parts = base + (n.module.split('.') if n.module else [])
            else:
                parts = n.module.split('.') if n.module else []
            t = resolve_mod(parts)
            if t: res.append((t, n.lineno))
            for a in n.names:
                t2 = resolve_mod(parts + [a.name])
                if t2: res.append((t2, n.lineno))
    return res

def linemap(old, new):
    sm = difflib.SequenceMatcher(None, old, new, autojunk=False)
    ops = sm.get_opcodes()
    def m(line, end=False):
        i = line - 1
        for tag, i1, i2, j1, j2 in ops:
            if i1 <= i < i2 or (i == i1 == i2):
                if tag == 'equal': return j1 + (i - i1) + 1
                return (j2 if end else j1 + 1) if j2 > j1 else j1 + (0 if end else 1)
        return len(new)
    def changed(s, e):
        for tag, i1, i2, j1, j2 in ops:
            if tag != 'equal' and i1 < e and max(i2, i1 + 1) > s - 1: return True
        return False
    return m, changed
