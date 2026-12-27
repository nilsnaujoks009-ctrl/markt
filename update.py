# Holt OPSUCHT-Marktdaten, sammelt den Preisverlauf und schreibt die Dateien fuer die Webseite
import json, os, time, statistics, urllib.request, urllib.parse

API = "https://api.opsucht.net"
STORE = "store"   # dauerhaft gespeicherte Daten (Branch "data")
SITE = "site"     # fertige Webseite
now = int(time.time())

def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "privater-marktrechner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def load(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        return default

def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))

def valid(orders, side):
    return [o for o in orders if o["orderSide"].upper() == side and o["price"] > 0 and o["activeOrders"] > 0]

items = []
for category, group in get("/market/prices").items():
    for name, orders in group.items():
        b, s = valid(orders, "BUY"), valid(orders, "SELL")
        if b and s and min(o["price"] for o in b) > max(o["price"] for o in s):
            b, s = s, b
        if not b and not s:
            continue
        items.append({"name": name, "cat": category,
                      "buy": max((o["price"] for o in b), default=None),
                      "sell": min((o["price"] for o in s), default=None),
                      "nb": sum(o["activeOrders"] for o in b), "ns": sum(o["activeOrders"] for o in s)})
if not items:
    raise SystemExit("Keine Preise erhalten")

hist = {i["name"]: load(f"{STORE}/{i['name']}.json", {"own": [], "api": [], "checked": 0}) for i in items}

# Offiziellen Tagesverlauf nachladen: je Lauf die 80 am laengsten nicht geprueften Items
for i in sorted(items, key=lambda i: hist[i["name"]]["checked"])[:80]:
    h = hist[i["name"]]
    try:
        days = get("/market/history/" + urllib.parse.quote(i["name"]))["DAILY"]
        known = {d[0]: d for d in h["api"]}
        for d in days:
            day = str(d["timestamp"])[:10]
            known[day] = [day, d["avgPrice"], d["minPrice"], d["maxPrice"], d["items"], d["transactions"]]
        h["api"] = [known[k] for k in sorted(known)][-400:]
        h["checked"] = now
    except Exception as e:
        print("Kein Verlauf fuer", i["name"], e)
    time.sleep(1)

def compress(points):
    """Die letzten 14 Tage stuendlich behalten, davor einen Punkt pro Tag."""
    old = {p[0] // 86400: p for p in points if p[0] < now - 14 * 86400}
    return [old[k] for k in sorted(old)] + [p for p in points if p[0] >= now - 14 * 86400]

def change(own, hours):
    """Aenderung des Angebotspreises in Prozent gegenueber dem Stand vor x Stunden."""
    past = [p for p in own if p[0] <= now - hours * 3600 and p[2]]
    if not past or not own[-1][2] or past[-1][0] < now - hours * 3600 * 2:
        return None
    return round((own[-1][2] / past[-1][2] - 1) * 100, 1)

for i in items:
    h = hist[i["name"]]
    h["own"] = compress(h["own"] + [[now, i["buy"], i["sell"]]])
    week = h["api"][-7:]
    avg = [d[1] for d in h["api"][-14:] if d[1]]
    if week:
        i["tx"] = round(sum(d[5] for d in week) / len(week), 1)
        i["qty"] = round(sum(d[4] for d in week) / len(week))
    if len(avg) >= 3:
        i["med"] = round(statistics.median(avg), 2)
        i["vol"] = round(statistics.pstdev(avg) / statistics.mean(avg), 2)
        i["spark"] = avg
    i["d1"], i["d7"] = change(h["own"], 24), change(h["own"], 168)
    save(f"{STORE}/{i['name']}.json", h)
    save(f"{SITE}/items/{i['name']}.json", h)

# Rohstoffhaendler: nur normale Items (ohne Sonder-Items mit Klammern)
def label(source):
    if "text:" in source:
        return [t.split('"')[1] for t in source.split("text:")[1:] if t.split('"')[1]][0]
    return source.replace("minecraft:", "").upper()

merchant = []
try:
    for m in get("/merchant/rates"):
        merchant.append({"name": label(m["source"]), "target": m["target"], "base": m["base"], "rate": m["exchangeRate"]})
except Exception as e:
    print("Keine Haendlerkurse", e)

# Auktionen: mit gleichen Angeboten vergleichen (gleicher Name, Material, Verzauberungen)
auctions = []
try:
    raw, groups = get("/auctions/active"), {}
    for a in raw:
        it = a["item"]
        key = (it.get("displayName"), it["material"], json.dumps(it.get("enchantments") or {}, sort_keys=True))
        groups.setdefault(key, []).append(a)
    for (title, material, _), group in groups.items():
        unit = [a["instantBuyPrice"] / max(1, a["item"]["amount"]) for a in group if a.get("instantBuyPrice")]
        if len(unit) < 4:
            continue
        usual = statistics.median(unit)
        for a in group:
            amount = max(1, a["item"]["amount"])
            price = a.get("instantBuyPrice")
            if price and price / amount < usual * 0.75:
                auctions.append({"icon": a["item"].get("icon"), "title": title or material, "material": material, "amount": amount, "price": price,
                                 "usual": round(usual * amount), "count": len(unit), "end": a["endTime"]})
    auctions.sort(key=lambda a: a["usual"] - a["price"], reverse=True)
except Exception as e:
    print("Keine Auktionen", e)

save(f"{SITE}/data.json", {"time": now, "items": items, "merchant": merchant, "auctions": auctions[:60]})
print(len(items), "Items gespeichert")
