"""Trains the small classifier on top of the sentence vectors and word features.

  python train/train.py <features folder> <out.json> set-a set-b set-c

First it holds out one author at a time, trains on the others and prints how well
the held-out author's messages are handled. That is the honest guide for choices
such as the threshold. Then it trains on everything and writes the weights.
The blind test set is never read here.
"""
import base64, json, sys, warnings
import numpy as np
from scipy import sparse
from sklearn.linear_model import LogisticRegression

GROUPS = ["health", "money", "love", "family", "work", "legal", "beliefs", "contact", "secrets"]
SLOTS = 1 << 15
# Chosen with one author held out at a time (see main), never on the test messages.
CE, CW = 2.0, 15.0         # how freely the two halves may fit the training data
GE, GW = 1.0, 3.0          # the same for naming the group
NEIGHBOUR = 0.0            # unmarked lines inside a private message teach nothing
SURE = 2.0                 # above this the page counts it; below, it is shown as "maybe" (0.9% false alarms on held-out authors)
FALSE_ALARMS = 0.05        # the threshold allows this share on held-out authors
warnings.filterwarnings("ignore", category=FutureWarning)


def load(folder, name):
    d = json.load(open(f"{folder}/{name}.json"))
    P = d["pieces"]
    V = np.fromfile(f"{folder}/{name}.vec", dtype=np.float32).reshape(len(P), -1)
    rows, cols = [], []
    for i, p in enumerate(P):
        rows += [i] * len(p["words"]); cols += p["words"]
    W = sparse.csr_matrix((np.ones(len(rows), np.float32), (rows, cols)), shape=(len(P), SLOTS))
    W = sparse.diags(1 / np.sqrt(np.asarray(W.sum(1)).ravel() + 1e-9)) @ W
    return P, V, W.tocsr()


def private_message_ids(P):
    return {p["mi"] for p in P if p["groups"]}


def fit(P, V, W):
    priv = private_message_ids(P)
    y = np.array([1 if p["groups"] else 0 for p in P])
    w = np.array([1.0 if p["groups"] or p["mi"] not in priv else NEIGHBOUR for p in P])
    pos = w[y == 1].sum(); w = w * np.where(y == 1, w[y == 0].sum() / pos * 0.6, 1.0)
    e = LogisticRegression(C=CE, max_iter=2000).fit(V, y, sample_weight=w)
    t = LogisticRegression(C=CW, max_iter=2000).fit(W, y, sample_weight=w)
    idx = [i for i, p in enumerate(P) for _ in p["groups"]]
    lab = [GROUPS.index(g) for p in P for g in p["groups"]]
    ge = LogisticRegression(C=GE, max_iter=2000, class_weight="balanced").fit(V[idx], lab)
    gw = LogisticRegression(C=GW, max_iter=2000, class_weight="balanced").fit(W[idx], lab)
    a = [i for i, p in enumerate(P) if p["about"]]
    ab = LogisticRegression(C=6.0, max_iter=2000, class_weight="balanced").fit(W[a], [1 if P[i]["about"] == "other" else 0 for i in a])
    return dict(e=e, t=t, ge=ge, gw=gw, ab=ab)


def message_view(P, s):
    n = max(p["mi"] for p in P) + 1
    best = np.full(n, -99.0); lab = np.zeros(n)
    for p, v in zip(P, s):
        best[p["mi"]] = max(best[p["mi"]], v)
        if p["groups"]: lab[p["mi"]] = 1
    return best, lab


def at_false_alarms(best, lab, rate):
    neg = np.sort(best[lab == 0])[::-1]
    thr = neg[int(rate * len(neg))]
    return (best[lab == 1] > thr).mean(), thr


def main():
    folder, out, *names = sys.argv[1:]
    data = {n: load(folder, n) for n in names}
    allb = {k: [] for k in ("vectors only", "words only", "both")}; alll = []; gacc = []; abacc = []; shaped = []
    for h in names:
        tr = [data[n] for n in names if n != h]
        P = []; off = 0
        for Pp, _, _ in tr:
            P += [dict(p, mi=p["mi"] + off) for p in Pp]; off += max(p["mi"] for p in Pp) + 1
        m = fit(P, np.vstack([d[1] for d in tr]), sparse.vstack([d[2] for d in tr]).tocsr())
        P2, V2, W2 = data[h]
        se, st = m["e"].decision_function(V2), m["t"].decision_function(W2)
        line = []
        for k, s in (("vectors only", se), ("words only", st), ("both", (se + st) / 2)):
            b, l = message_view(P2, s); allb[k].append(b)
            line.append(f"{k}: " + " ".join(f"{100*at_false_alarms(b,l,r)[0]:.0f}%@{int(r*100)}%" for r in (0.05, 0.1, 0.15)))
        alll.append(l)
        print(f"held out {h}:  " + "   ".join(line))
        for p, a, b in zip(P2, se, st):
            if p["shapes"]: shaped.append(((a + b) / 2, bool(p["groups"]), p["kind"], p["shapes"][0]))
        pos = [i for i, p in enumerate(P2) if p["groups"]]
        g = np.argmax(m["ge"].predict_log_proba(V2[pos]) + m["gw"].predict_log_proba(W2[pos]), 1)
        gacc += [GROUPS[a] in P2[i]["groups"] for a, i in zip(g, pos)]
        abacc += [("other" if x else "me") == P2[i]["about"] for x, i in zip(m["ab"].predict(W2[pos]), pos)]
    L = np.concatenate(alll)
    print("\nshare of private messages found at a given false alarm rate, all held-out authors:")
    for k, b in allb.items():
        b = np.concatenate(b)
        print(f"  {k:13s} " + "  ".join(f"{100*at_false_alarms(b,L,r)[0]:.0f}% at {int(r*100)}%" for r in (0.03, 0.05, 0.1, 0.15, 0.2)))
    b = np.concatenate(allb["both"])
    thr = {str(r): float(at_false_alarms(b, L, r)[1]) for r in (0.03, 0.05, 0.08, 0.1, 0.15)}
    print("  thresholds", {k: round(v, 2) for k, v in thr.items()})
    print(f"  right group {100*np.mean(gacc):.0f}%, right person (me / someone else) {100*np.mean(abacc):.0f}%")

    print("  shape matches, model score: private lines lowest", sorted(round(float(x[0]), 1) for x in shaped if x[1])[:8],
          " harmless lines", sorted((round(float(x[0]), 1), x[2], x[3]) for x in shaped if not x[1]))

    P = []; off = 0
    for n in names:
        Pp = data[n][0]; P += [dict(p, mi=p["mi"] + off) for p in Pp]; off += max(p["mi"] for p in Pp) + 1
    m = fit(P, np.vstack([data[n][1] for n in names]), sparse.vstack([data[n][2] for n in names]).tocsr())
    r = lambda a, d=4: np.round(np.asarray(a), d).tolist()
    n = len(m["ge"].classes_)
    words = np.vstack([m["t"].coef_[0], m["gw"].coef_, m["ab"].coef_[0]])           # one row per head
    scale = np.abs(words).max(1) / 127
    packed = np.round(words / scale[:, None]).astype(np.int8).T                     # one byte per slot and head
    json.dump(dict(
        groups=[GROUPS[c] for c in m["ge"].classes_], threshold=round(thr[str(FALSE_ALARMS)], 3), veto=-1.5, sure=SURE,
        private=dict(v=r(m["e"].coef_[0]), vb=r(m["e"].intercept_[0]), wb=r(m["t"].intercept_[0])),
        group=[dict(v=r(m["ge"].coef_[i]), vb=r(m["ge"].intercept_[i]), wb=r(m["gw"].intercept_[i])) for i in range(n)],
        other=dict(wb=r(m["ab"].intercept_[0])),
        words=dict(scale=r(scale, 6), data=base64.b64encode(packed.tobytes()).decode())), open(out, "w"), separators=(",", ":"))
    print("wrote", out)


main()
