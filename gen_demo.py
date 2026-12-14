"""Génère un jeu de données 100 % fictif (même structure que parser.js) -> demo.json + net_demo.js"""
import json, random
random.seed(7)

GROUPS = {
  "Atlas":  [("ATLAS NORD", "Lille", "91001"), ("ATLAS EST", "Reims", "91002")],
  "Boréal": [("BOREAL TRUCKS", "Rennes", "91003")],
  "Cèdre":  [("CEDRE PL LYON", "Lyon", "91004"), ("CEDRE PL GRENOBLE", "Grenoble", "91005")],
  "Delta":  [("DELTA POIDS LOURDS", "Bordeaux", "91006")],
  "Éole":   [("EOLE TRUCKS", "Nantes", "91007")],
  "Fjord":  [("FJORD VI", "Strasbourg", "91008"), ("FJORD VI METZ", "Metz", "91009")],
  "Réseau direct": [("TRUCKS DIRECT PARIS", "Paris", "91010")],
}
OUT_DPP = [("GARAGE DU PORT", "Toulon")]          # concession sans DPP dealer
SP_TOWNS = {"Atlas": ["Arras", "Calais", "Laon"], "Boréal": ["Vannes", "Quimper", "Saint-Malo", "Laval"], "Cèdre": ["Annecy", "Valence", "Chambéry", "Vienne", "Bourg"],
            "Delta": ["Pau", "Agen"], "Éole": ["Angers", "Cholet", "La Roche"], "Fjord": ["Colmar", "Nancy", "Épinal", "Mulhouse", "Verdun"], "Indépendant": ["Limoges", "Tours"]}
PROG = [1.46, 0.82, 1.07, 0.63, 0.71, 1.12, 0.47, 1.9, 0.88, 0.39, 0.25]

def seg(total):  # split into FA<16, FA16+, FT
    a = int(total * .1); b = int(total * .75); return a, b, total - a - b

# ---------- activité ----------
dealers, k = [], 0
for g, lst in GROUPS.items():
    for name, city, code in lst:
        tgt = random.randint(12, 50) * 10
        pot = round(tgt * PROG[k]); inv = round(pot * random.uniform(.8, .92)); ob = pot - inv
        dealers.append(dict(name=name, orders=pot + random.randint(5, 40), ob=ob, invoiced=inv, potential=pot, target=tgt, progress=pot / tgt,
                            todo=tgt - pot, obNext=random.randint(10, 160), invPrev=round(tgt * random.uniform(.8, 1.2)), _g=g, _city=city, _code=code))
        k += 1
for name, city in OUT_DPP:
    tgt = 160; pot = round(tgt * PROG[k]); inv = pot - 6
    dealers.append(dict(name=name, orders=pot, ob=6, invoiced=inv, potential=pot, target=tgt, progress=pot / tgt, todo=tgt - pot,
                        obNext=12, invPrev=170, _g="Indépendant", _city=city, _code=None))
def agg(rows):
    o = {f: sum(r[f] for r in rows) for f in ["orders", "ob", "invoiced", "potential", "target", "obNext", "invPrev"]}
    o["progress"] = o["potential"] / o["target"]; o["todo"] = o["target"] - o["potential"]; return o
network = agg(dealers)
direct = dict(orders=180, ob=20, invoiced=150, potential=170, target=240, progress=170 / 240, todo=70, obNext=40, invPrev=210)
france = {f: network[f] + direct[f] for f in ["orders", "ob", "invoiced", "potential", "target", "obNext", "invPrev"]}
france["progress"] = france["potential"] / france["target"]; france["todo"] = france["target"] - france["potential"]
groups = [dict(name="Groupe " + g.upper(), **agg([d for d in dealers if d["_g"] == g])) for g in ["Atlas", "Cèdre", "Fjord"]]
activity = dict(week=49, date="2026-12-07", dealers=[{x: v for x, v in d.items() if not x.startswith("_")} for d in dealers],
                groups=groups, totals=dict(network=network, direct=direct, france=france))

# ---------- DPP ----------
DMAX = [20, 20, 15, 15, 15, 15, 15, 15, 20, 20, 10]
def kpis(mx, level):
    return [m if random.random() < level else (0 if random.random() < .5 else random.randint(1, m - 1)) for m in mx]
dd = []
levels = [.75, .45, .85, .35, .5, .9, .4, .55, .3, .45]
for d, lv in zip([d for d in dealers if d["_code"]], levels):
    kp = kpis(DMAX, lv); tot = sum(kp)
    cls = "B" if tot >= 140 else "C" if tot >= 125 else "D"; fac = {"B": .85, "C": .7, "D": 0}[cls]
    perf = round(d["progress"] * random.uniform(.9, 1.1), 4)
    bfy = round(d["target"] * random.uniform(500, 900) * fac, 2)
    dd.append(dict(code=d["_code"], name=d["name"].title(), city=d["_city"], kpi=kp, total=tot, cls=cls, factor=fac,
                   bonusYtd=round(bfy * .9, 2), bonusFy=bfy, tractorPerf=perf, tractorCls="A" if perf >= 1.1 else "B" if perf >= 1 else "D"))
SMAX = [10, 15, 15, 15, 15, 15, 15, 10]
sps, n = [], 1
for g, towns in SP_TOWNS.items():
    for t in towns:
        lv = random.choice([.2, .35, .5, .6, .7, .8])
        kp = kpis(SMAX, lv); tot = sum(kp); assessed = True
        if g == "Indépendant" and t == "Tours": kp = [0] * 8; tot = 0; assessed = False
        cls = "A" if tot >= 105 else "B" if tot >= 90 else "C" if tot >= 85 else "D"
        pre = [random.random() < .3, random.random() < .95, random.random() < .45, random.random() < .7, random.random() < .93, random.random() < .97]
        trained = random.randint(2, 10)
        name = (f"{g} {t}" if g != "Indépendant" else f"Garage {t}")
        sps.append(dict(code=f"92{n:03d}", name=name, city=t, kpi=kp, total=tot, cls=cls, gapC=tot - 85, precond=all(pre), pre=pre,
                        trained=trained, bonus=trained * {"A": 1000, "B": 800, "C": 500}.get(cls, 0) if all(pre) else 0, assessed=assessed, _g=g))
        n += 1
dpp = dict(dealers=dd, sps=[{x: v for x, v in s.items() if not x.startswith("_")} for s in sps],
           dealerKpis=["Satisf. client", "PACCAR Connect", "OTA / Uptime", "Capacité atelier", "ITS cases", "First Time Right", "Pièces EFI", "Pièces TRP", "MultiSupport", "PACCAR Financial", "Spécifique pays"],
           spKpis=["Growth Path", "Satisf. client", "OTA / Uptime", "ITS cases", "First Time Right", "Pièces EFI", "Pièces TRP", "Spécifique pays"],
           preLabels=["Qualification certificat", "Standards 7.2.x", "Formation standards", "Fonctions DDPD", "Composite", "Plan Sales & Marketing"],
           asof="05-12-2026", dealerMax=DMAX, spMax=SMAX)

# ---------- WorkForce ----------
byLoc, gt = {}, {}
def wf(code, g):
    now = random.randint(4, 14); prev = max(0, now + random.choice([0, 0, 1, 2, 3, -1, 4]))
    byLoc[code] = dict(group="Groupe " + g, prev=prev, now=now)
    t = gt.setdefault(g, [0, 0]); t[0] += prev; t[1] += now
for d in dealers:
    if d["_code"]: wf(d["_code"], d["_g"])
for s in sps: wf(s["code"], s["_g"])
tg = [dict(group="Groupe " + g, prev=v[0], now=v[1]) for g, v in sorted(gt.items())]
sg = [dict(group="Groupe " + g, prev=random.randint(2, 8), now=0) for g in sorted(gt)]
for s in sg: s["now"] = max(0, s["prev"] + random.choice([-1, 0, 0, 1]))
workforce = dict(tech=dict(prevLabel="31-12-2025", nowLabel="07-12-2026", groups=tg, total=dict(prev=sum(x["prev"] for x in tg), now=sum(x["now"] for x in tg)), byLoc=byLoc),
                 sales=dict(prevLabel="31-12-2025", nowLabel="07-12-2026", groups=sg, total=dict(prev=sum(x["prev"] for x in sg), now=sum(x["now"] for x in sg)), byLoc={}))
dashboard = dict(rows=[dict(group="Groupe " + g, rank=i + 1, rankPrev=i + 1, score=round(4 - i * .3, 2), salesPersons=3, mechanics=gt[g][1]) for i, g in enumerate(sorted(gt))], count=len(gt))

json.dump(dict(workforce=workforce, dashboard=dashboard, activity=activity, dpp=dpp), open("../src/demo-data.json", "w"), ensure_ascii=False)

# ---------- configuration NET correspondante ----------
lines = []
for d in dealers:
    nice = d["name"].title().replace("Pl ", "PL ").replace(" Vi", " VI")
    g = d["_g"]
    lines.append(f' {{k:"{d["name"]}",n:"{nice}",city:"{d["_city"]}"' + (f',dpp:"{d["_code"]}"' if d["_code"] else "") +
                 (f',wf:"Groupe {g}",dash:"Groupe {g}",sp:/^{g}\\b/i' if g != "Indépendant" else "") + "}")
open("net_demo.js", "w").write("const NET = [\n" + ",\n".join(lines) + "\n];")
print("ok", len(dealers), len(dd), len(sps), workforce["tech"]["total"], round(france["progress"], 3))
print([(x["name"], x["total"], x["cls"]) for x in dd])
