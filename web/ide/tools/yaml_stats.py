"""Facts about data/**/*.yaml computed from a repo checkout, for the YAML reference section."""
import glob, os, collections, yaml

def feasts_of(path):
    y = yaml.safe_load(open(path, encoding='utf8'))
    return y, (y.get('feasts') or [])

def compute(repo):
    files, T, R = [], None, None
    allf = []
    for p in sorted(glob.glob(os.path.join(repo, 'data', '**', '*.yaml'), recursive=True)):
        rel = os.path.relpath(p, repo).replace(os.sep, '/')
        y, fs = feasts_of(p)
        ids = [f.get('id') for f in fs]
        files.append({'p': rel, 'cycle': y.get('cycle'), 'diocese_name': y.get('diocese_name'), 'country': y.get('country'),
                      'feasts': len(fs), 'lines': sum(1 for _ in open(p, encoding='utf8')),
                      'ids': [str(i) for i in ids[:3]], 'noid': sum(1 for i in ids if i is None),
                      'oct': sum(1 for f in fs if f.get('infra_oct_name'))})
        for f in fs: allf.append((rel, y, f))
    def agg(sel, flt=lambda f: True):
        fs = [f for rel, y, f in allf if sel(rel, y) and flt(f)]
        C = collections.Counter
        s = {'n': len(fs)}
        s['id_str'] = sum(1 for f in fs if isinstance(f.get('id'), str) and not str(f.get('id')).isdigit())
        s['id_int'] = sum(1 for f in fs if isinstance(f.get('id'), int))
        s['id_none'] = sum(1 for f in fs if f.get('id') is None)
        s['langs'] = dict(C(l for f in fs for l, v in (f.get('name_translations') or {}).items() if v))
        s['oct'] = sum(1 for f in fs if f.get('infra_oct_name'))
        s['rank_verbose'] = len({f.get('rank_verbose') for f in fs})
        s['rank_numeric'] = sorted({f.get('rank_numeric') for f in fs if f.get('rank_numeric') is not None})
        s['rank23'] = sum(1 for f in fs if f.get('rank_numeric') == 23)
        s['color'] = dict(C(f.get('color') for f in fs).most_common())
        s['office'] = {str(k): v for k, v in C(f.get('office_type') for f in fs).most_common()}
        mp = [f.get('mass_properties') or {} for f in fs]
        s['seq'] = sum(1 for m in mp if 'sequence' in m); s['seq_legacy'] = sum(1 for m in mp if 'seq' in m)
        s['multi_mass'] = [str(f.get('id')) for f, m in zip(fs, mp) if m and not {'introit', 'gloria', 'credo', 'preface'} & set(m)]
        s['com_nonempty'] = sum(1 for f in fs if f.get('commemorations'))
        s['com_ids'] = sorted({str(c.get('id') if isinstance(c, dict) else c) for f in fs for c in (f.get('commemorations') or [])})
        s['alt_mass'] = sum(1 for f in fs if 'alt_mass_properties' in f)
        s['nob6'] = sum(1 for f in fs if len(f.get('nobility') or []) == 6)
        s['nob_none'] = sum(1 for f in fs if not f.get('nobility'))
        nv = [v for f in fs for v in (f.get('nobility') or []) if isinstance(v, int)]
        s['nob_range'] = [min(nv), max(nv)] if nv else [0, 0]
        s['date00'] = sum(1 for f in fs if f.get('date') == '00-00')
        return s
    return {'files': files,
            'all': agg(lambda r, y: True),
            'temporal': agg(lambda r, y: 'cycle' in y, lambda f: not str(f.get('id')).startswith('999')),
            'orations': agg(lambda r, y: 'cycle' in y, lambda f: str(f.get('id')).startswith('999')),
            'roman': agg(lambda r, y: r.endswith('roman.yaml')),
            'other': agg(lambda r, y: 'cycle' not in y and not r.endswith('roman.yaml'))}

if __name__ == '__main__':
    import json, sys
    print(json.dumps(compute(sys.argv[1]), indent=1, ensure_ascii=False))
