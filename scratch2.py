import pickle, re
from ordotools import LiturgicalCalendar
seen,ex=pickle.load(open("scratch_s.pkl","rb"))
nob={}
for dio in ("Roman","Australiae","D. Rhendonensis","Ad Melbournensis"):
  for y in (2024,2025,2026,2027):
    for f in LiturgicalCalendar(y,dio,"la").build():
      nob[f.id]=f.nobility
def base(i): return re.sub(r"_oct_\d+$","",i)
for (w,l,o),n in sorted(seen.items()):
    a=nob.get(w) or nob.get(base(w)); b=nob.get(l) or nob.get(base(l))
    if a and b and a[3]==b[3] and a[3] in (1,2,3):
        print(w,l,o,n,ex[(w,l,o)][0],ex[(w,l,o)][1].date(),a[3])
