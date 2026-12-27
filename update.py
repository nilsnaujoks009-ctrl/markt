# Holt die OPSUCHT-Marktdaten und schreibt data.json
import json, time, urllib.request, urllib.parse

API = "https://api.opsucht.net"

def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "privater-marktrechner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

items = []
for group in get("/market/prices").values():
    for name, orders in group.items():
        b = [o for o in orders if o["orderSide"].upper() == "BUY" and o["price"] > 0 and o["activeOrders"] > 0]
        s = [o for o in orders if o["orderSide"].upper() == "SELL" and o["price"] > 0 and o["activeOrders"] > 0]
        if not b or not s:
            continue
        if min(o["price"] for o in b) > max(o["price"] for o in s):
            b, s = s, b
        items.append({"name": name,
                      "buy": max(o["price"] for o in b), "sell": min(o["price"] for o in s),
                      "nb": sum(o["activeOrders"] for o in b), "ns": sum(o["activeOrders"] for o in s)})

# Verlauf nur fuer die 60 aussichtsreichsten Items, mit Pause dazwischen
good = [i for i in items if i["sell"] * 0.95 > i["buy"] and min(i["nb"], i["ns"]) >= 10]
good.sort(key=lambda i: (i["sell"] * 0.95 - i["buy"]) * min(i["nb"], i["ns"]), reverse=True)
for i in good[:60]:
    try:
        days = get("/market/history/" + urllib.parse.quote(i["name"]))["DAILY"]
        days = sorted(days, key=lambda d: str(d["timestamp"]))[-14:]
        week = days[-7:]
        i["qty"] = sum(d["items"] for d in week) / len(week)
        i["tx"] = sum(d["transactions"] for d in week) / len(week)
        i["prices"] = [d["avgPrice"] for d in days]
    except Exception as e:
        print("Kein Verlauf fuer", i["name"], e)
    time.sleep(1)

if not items:
    raise SystemExit("Keine Preise erhalten")
with open("data.json", "w") as f:
    json.dump({"time": int(time.time()), "items": items}, f)
print(len(items), "Items gespeichert")
