#!/usr/bin/env python3
"""A second check of every game, sharing no code with the project. Python standard library only.

    python3 scripts/verify.py          (needs no key and no install)

Takes the transaction list from docs/evidence/games.json, fetches each one from the public rollup,
decodes the program's events by hand and works the results out again from the rules in the README.
"""
import base64, hashlib, json, pathlib, struct, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

RPC = "https://devnet-tee.magicblock.app"
FILE = pathlib.Path(__file__).resolve().parent.parent / "docs/evidence/games.json"
DECIMALS = [6, 9, 8, 8]  # dUSDC, dSOL, dBTC, dETH
# Borsh layouts of the events (programs/claw-street/src/events.rs). 32s is a public key.
LAYOUT = {
    "DropInitiated": ("<32sQiiHHBbQQihQ", "player round x z capsule align asset side entry exit ppm boost nonce"),
    "LiftStarted": ("<32sQQHiiHHBb", "player round nonce capsule x z align start asset side"),
    "LiftStep": ("<QQqIB", "nonce price at grip status"),
    "Traded": ("<32sBBQQQQQ", "player src dst amount_in amount_out usd price_src price_dst"),
    "FaceOffOpened": ("<32sIBbB", "player id asset side house"),
    "FaceOffStarted": ("<IBQq", "id asset entry entry_at"),
    "FaceOffDone": ("<IBQQiB", "id asset entry exit ppm outcome"),
}
TAG = {hashlib.sha256(b"event:" + n.encode()).digest()[:8]: n for n in LAYOUT}


def fetch(sig):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "getTransaction", "params": [sig, {"maxSupportedTransactionVersion": 1, "commitment": "confirmed", "encoding": "json"}]}).encode()
    for attempt in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(RPC, body, {"content-type": "application/json", "user-agent": "verify.py"}), timeout=20) as r:
                logs = json.load(r)["result"]["meta"]["logMessages"]
            break
        except Exception:
            if attempt == 7:
                raise
            time.sleep(0.3 * 2**attempt)
    out = []
    for line in logs:
        if line.startswith("Program data: "):
            raw = base64.b64decode(line[14:])
            name = TAG.get(raw[:8])
            if name:
                fmt, keys = LAYOUT[name]
                out.append((name, dict(zip(keys.split(), struct.unpack(fmt, raw[8:]))), sig))
    return out


def toward_zero(a, b):
    return abs(a) // b * (1 if a >= 0 else -1)


def ppm(entry, now):
    return toward_zero((now - entry) * 1_000_000, entry)


def lift_step(grip, side, before, price, seconds):
    """The rule of the Lift. Grip runs from 0 to 1,000,000."""
    width = max(1200 * (20 - seconds) // 20 if seconds < 20 else 0, 60)
    step = toward_zero(side * (price - before) * 10**12, before * width)
    room = min(grip, 10**6 - grip)
    grip += max(-room, min(room, step))
    return 0 if grip <= 5000 else 10**6 if grip >= 995_000 else grip


def main():
    lists = json.loads(FILE.read_text())
    count, wrong = {}, []

    def check(what, ok, sig):
        count[what] = count.get(what, 0) + 1
        if not ok:
            wrong.append((what, sig))

    with ThreadPoolExecutor(20) as pool:
        for name, sigs in lists.items():
            offers, nonces, lift = {}, set(), None
            for kind, e, sig in (x for events in pool.map(fetch, sigs) for x in events):
                if kind == "DropInitiated":
                    nonces.add(e["nonce"])
                    move = ppm(e["entry"], e["exit"]) if e["asset"] else 0
                    check("drops from before the lift", e["ppm"] == move and e["boost"] == max(-1500, min(1500, e["side"] * move * 3)), sig)
                elif kind == "LiftStarted":
                    nonces.add(e["nonce"])
                    lift = {**e, "grip": e["start"] * 100, "price": 0, "at": 0}
                    count["lifts"] = count.get("lifts", 0) + 1
                elif kind == "LiftStep":
                    if not lift["price"] and e["price"]:
                        lift["entry_at"], want = e["at"], lift["grip"]
                    elif e["at"] > lift["at"]:
                        want = lift_step(lift["grip"], lift["side"], lift["price"], e["price"], e["at"] - lift["entry_at"])
                    else:
                        want = lift["grip"]
                    check("price steps of the lifts", e["nonce"] == lift["nonce"] and e["grip"] == want, sig)
                    lift.update(price=e["price"], at=e["at"], grip=e["grip"])
                elif kind == "Traded":
                    usd = e["amount_in"] * e["price_src"] // (100 * 10 ** DECIMALS[e["src"]]) * 9950 // 10000
                    check("trades", e["usd"] == usd and e["amount_out"] == usd * 100 * 10 ** DECIMALS[e["dst"]] // e["price_dst"], sig)
                elif kind == "FaceOffOpened":
                    offers[e["id"]] = e
                elif kind == "FaceOffStarted":
                    offers[e["id"]]["entry"] = e["entry"]
                elif kind == "FaceOffDone" and "entry" in offers.get(e["id"], {}) and e["exit"]:
                    o = offers[e["id"]]
                    gain = ppm(o["entry"], e["exit"]) * o["side"]
                    diff = (e["exit"] - o["entry"]) * o["side"]
                    winner = (1 if gain > 100 else 2) if o["house"] else (1 if diff > 0 else 2 if diff < 0 else 3)
                    check("face-offs", e["outcome"] == winner and e["entry"] == o["entry"], sig)
            # The program numbers its drops, lifts and face-offs, so a hole in a series would be a game left out of the list.
            for series in (nonces, set(offers)):
                for i in range(1, max(series, default=0) + 1):
                    check("numbers in the series", i in series, f"{name} {i}")
    for what, n in sorted(count.items()):
        print(f"{what}: {n - sum(w == what for w, _ in wrong)} of {n} match")
    for what, sig in wrong:
        print("WRONG", what, sig)
    sys.exit(1 if wrong or not count else 0)


if __name__ == "__main__":
    main()
