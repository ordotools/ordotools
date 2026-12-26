import collections, pickle
from ordotools import LiturgicalCalendar
seen=collections.Counter(); ex={}
for dio in ("Roman","Australiae","D. Rhendonensis","Ad Melbournensis"):
  for y in range(1900,2101):
    cal=LiturgicalCalendar(y,dio,"la"); cal.build()
    for d,ds in cal.decisions.items():
      for x in ds:
        if x.winner and x.loser and x.stage=="occurrence":
          k=(x.winner,x.loser,x.outcome); seen[k]+=1; ex[k]=(dio,d)
pickle.dump((seen,ex),open("scratch_s.pkl","wb"))
print(len(seen))
