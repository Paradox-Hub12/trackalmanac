"""Extra pages built from the history data: one page per driver (/history/drivers/<id>/), one per circuit
(/history/circuits/<id>/) and the season review (/review/<year>/).

build.py calls these after historylib.compute(base, D), so `base` already includes the current season's races.
Every page is plain HTML that search engines read; the app opens the matching interactive card (driver and
circuit pages) or shows the same HTML (season review, kept in the app as REVIEW_HTML).
"""
import json, re, unicodedata
from html import escape as _h

NONSTART = {1, 2, 3, 4, 9}
SITE = "https://trackalmanac.com"


def _norm(s): return unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
def _ord(n): return "%d%s" % (n, "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))
def _yrs(y): return "" if not y else (str(y[0]) if y[0] == y[1] else "%d–%d" % (y[0], y[1]))
def _and(xs):
    xs = list(xs)
    return "" if not xs else xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]


class Ctx:
    """Shared lookups. h = helpers from build.py (esc, table, sec, pagehead, fmtn, fmt_date)."""
    def __init__(self, H, base, D, h, year_now, race_path):
        self.H, self.B, self.D, self.h, self.year = H, base, D, h, year_now
        self.race_path = race_path                      # function(round) -> /races/<year>/<slug>/
        self.dv = {d["i"]: d for d in H["drivers"]}
        self.cv = {c["i"]: c for c in H["circuits"]}
        self.cid = {c["id"]: c for c in H["circuits"]}
        self.CN = base["cons"]
        self.ccn = H.get("ccn", {})
        self.lay2c = {}
        for c in H["circuits"]:
            for L in c.get("layouts", []): self.lay2c[L[0]] = c
        # circuit of every race, by (season, Grand Prix name): the circuits' own race lists include the current season
        self.gp_c = {}
        for c in H["circuits"]:
            for row in c.get("races", []): self.gp_c[(row[0], row[1])] = c

    def race_circuit(self, R):
        c = self.gp_c.get((R["y"], R["gp"]))
        if c: return c
        return self.cv.get(R["c"]) if R.get("c") is not None else self.lay2c.get(R.get("lay"))

    def dlink(self, i, text=None):
        d = self.dv.get(i)
        if not d: return ""
        return '<a href="/history/drivers/%s/">%s</a>' % (d["id"], self.h.esc(text or d["n"]))

    def clink(self, c, text=None):
        return '<a href="/history/circuits/%s/">%s</a>' % (c["id"], self.h.esc(text or c["n"]))

    def ylink(self, y):
        return '<a href="/championship/">%d</a>' % y if y == self.year else '<a href="/archive/%d/">%d</a>' % (y, y)

    def country(self, cc): return self.ccn.get(cc, cc or "")


# ---------------------------------------------------------------- drivers
def driver_pages(X):
    esc, table, sec, pagehead, fmtn = X.h.esc, X.h.table, X.h.sec, X.h.pagehead, X.h.fmtn
    B, H = X.B, X.H
    # one pass over every race: season lines and wins per driver
    seasons, wins, sprints = {}, {}, {}
    for R in B["races"]:
        y = R["y"]
        for row in R["rows"]:
            i, pos, code, pts, grid, pole = row[0], row[1], row[2], row[3], row[4], row[6]
            s = seasons.setdefault(i, {}).setdefault(y, {"teams": [], "e": 0, "s": 0, "w": 0, "p": 0, "pl": 0, "pts": 0.0, "pos": []})
            if pos: s["pos"].append(pos)
            t = X.CN[row[7]] if 0 <= row[7] < len(X.CN) else ""
            if t and t not in s["teams"]: s["teams"].append(t)
            s["e"] += 1
            if code not in NONSTART: s["s"] += 1
            if pos == 1:
                s["w"] += 1
                wins.setdefault(i, []).append((R, row))
            if 1 <= pos <= 3: s["p"] += 1
            if pole: s["pl"] += 1
            s["pts"] += pts or 0
        for sp in R.get("sp") or []:
            if sp[0] is None: continue
            s = seasons.setdefault(sp[0], {}).setdefault(y, {"teams": [], "e": 0, "s": 0, "w": 0, "p": 0, "pl": 0, "pts": 0.0, "pos": []})
            s["pts"] += sp[2] or 0
    # championship position by year: the history file's standings, plus the current season from the site's table
    champ = {}
    for y, rows in (B.get("standings") or {}).items():
        for r in rows: champ[(int(y), r[1])] = (r[0], r[2])
    # since 1991 every result counts, so the full order follows from the points (ties: most wins, then 2nds, ...)
    byyear = {}
    for i, ys in seasons.items():
        for y, s in ys.items():
            if 1991 <= y < X.year: byyear.setdefault(y, []).append((i, s))
    for y, L in byyear.items():
        top = {r[1]: r for r in (B.get("standings") or {}).get(str(y), [])}
        L.sort(key=lambda t: (-round(t[1]["pts"], 1), [-t[1]["pos"].count(k) for k in range(1, 30)]))
        # a driver above the official top three on points was excluded from that championship (Schumacher, 1997)
        floor = min((r[2] for r in top.values()), default=0)
        out_ = {i for i, s in L if top and i not in top and s["pts"] > floor + 0.01}
        for i in out_: champ[(y, i)] = ("Excluded", 0)
        rest = [t for t in L if t[0] not in out_]
        for i, s in rest:                      # equal points share a position, as the period tables show them
            if (y, i) in champ or s["pts"] <= 0: continue
            above = sum(1 for _, o in rest if round(o["pts"], 1) > round(s["pts"], 1))
            tied = sum(1 for _, o in rest if round(o["pts"], 1) == round(s["pts"], 1)) > 1
            champ[(y, i)] = ("=" + _ord(above + 1) if tied else above + 1, s["pts"])
    full = {_norm(d[0]): k + 1 for k, d in enumerate(X.D["DRIVERS"])}
    for d in H["drivers"]:
        k = full.get(_norm(d["n"]))
        if k and d["y"] and d["y"][1] == X.year:
            champ[(X.year, d["i"])] = (k, X.D["DRIVERS"][k - 1][3])
    pages = []
    for d in H["drivers"]:
        i = d["i"]; nm = esc(d["n"]); cty = X.country(d["cc"])
        teams = d.get("teams") or []
        yr = _yrs(d["y"])
        bits = ["%s start%s" % (fmtn(d["s"]), "" if d["s"] == 1 else "s")] if d["s"] else ["%s entr%s, no race starts" % (fmtn(d["e"]), "y" if d["e"] == 1 else "ies")]
        if d["w"]: bits.append("%s win%s" % (fmtn(d["w"]), "" if d["w"] == 1 else "s"))
        if d["p"]: bits.append("%s podium%s" % (fmtn(d["p"]), "" if d["p"] == 1 else "s"))
        if d["pl"]: bits.append("%s pole position%s" % (fmtn(d["pl"]), "" if d["pl"] == 1 else "s"))
        title_txt = ("%d-time Formula 1 World Champion (%s). " % (d["t"], _and(map(str, d["ty"]))) if d["t"] > 1 else
                     "Formula 1 World Champion in %d. " % d["ty"][0] if d["t"] == 1 else "")
        lead = "%s%s%s %s the Formula 1 World Championship %s%s: %s." % (
            title_txt, nm, " (%s)" % esc(cty) if cty else "", "raced in" if d["s"] else "entered", "in %s" % yr if d["y"] and d["y"][0] == d["y"][1] else "from %d to %d" % tuple(d["y"]) if d["y"] else "",
            " for %s" % esc(_and(teams)) if teams else "", _and(bits))
        if d.get("act"): lead += " On the %d grid." % X.year
        stats = [("Starts", fmtn(d["s"]), "%s entries" % fmtn(d["e"]) if d["e"] != d["s"] else ""),
                 ("Wins", fmtn(d["w"]), ("%g%% of starts" % round(100 * d["w"] / d["s"], 1)) if d["s"] and d["w"] else ""),
                 ("Podiums", fmtn(d["p"]), ""), ("Pole positions", fmtn(d["pl"]), ""), ("Fastest laps", fmtn(d["fl"]), ""),
                 ("Points", fmtn(d["pts"]), ""), ("World titles", fmtn(d["t"]), ", ".join(map(str, d["ty"]))),
                 ("Best finish", _ord(d["br"]) if d.get("br") else "—", ""), ("Best grid", _ord(d["bg"]) if d.get("bg") else "—", ""),
                 ("Seasons", fmtn(d["ns"]), yr), ("Laps raced", fmtn(d["laps"]), "")]
        if d.get("ss"): stats.append(("Sprint wins", fmtn(d["sw"]), "%d sprint%s" % (d["ss"], "" if d["ss"] == 1 else "s")))
        if d.get("gs"): stats.append(("Grand slams", fmtn(d["gs"]), "pole, win, fastest lap, led every lap"))
        grid = '<div class="facts hstats">%s</div>' % "".join('<div><span class="lbl">%s</span><b>%s</b>%s</div>' % (a, b, "<small>%s</small>" % esc(c) if c else "") for a, b, c in stats)
        prof = []
        if d.get("dob"): prof.append(("Born", X.h.fmt_date(d["dob"]) + (", %s" % d["pob"] if d.get("pob") else "") + (", %s" % X.country(d["cob"]) if d.get("cob") and d.get("cob") != d.get("cc") else "")))
        if d.get("dod"): prof.append(("Died", X.h.fmt_date(d["dod"])))
        if cty: prof.append(("Nationality", cty + (" / %s" % X.country(d["cc2"]) if d.get("cc2") else "")))
        if d.get("no"): prof.append(("Car number", str(d["no"])))
        if d.get("ab"): prof.append(("Code", d["ab"]))
        if teams: prof.append(("Teams", " · ".join(teams)))
        out = [pagehead(nm, lead, "Formula 1 driver · %s" % esc(cty) if cty else "Formula 1 driver"),
               sec("Career statistics", grid, "World Championship races")]
        if prof: out.append(sec("Profile", '<div class="tw"><table class="t kv"><tbody>%s</tbody></table></div>' % "".join("<tr><th>%s</th><td>%s</td></tr>" % (a, esc(b)) for a, b in prof)))
        if d.get("facts"): out.append(sec("Achievements and facts", "<ul class=\"hfacts\">%s</ul>" % "".join("<li>%s</li>" % esc(f) for f in d["facts"])))
        rows = []
        for y in sorted(seasons.get(i, {})):
            s = seasons[i][y]; cp = champ.get((y, i))
            rows.append([X.ylink(y), esc(" / ".join(s["teams"])), s["s"], s["w"] or "", s["p"] or "", s["pl"] or "", fmtn(round(s["pts"], 1)) if s["pts"] else "",
                         (esc(cp[0]) if isinstance(cp[0], str) else "<b>%s</b>" % _ord(cp[0]) if cp[0] == 1 else _ord(cp[0])) if cp else ""])
        if rows: out.append(sec("Season by season", table(["Season", "Team", "Starts", "Wins", "Podiums", "Poles", "Points", "Championship"], rows)))
        W = wins.get(i, [])
        if W:
            wr = []
            for k, (R, row) in enumerate(W):
                c = X.race_circuit(R)
                gp = esc(R["gp"])
                if R["y"] == X.year and X.race_path(R["r"]): gp = '<a href="%s">%s</a>' % (X.race_path(R["r"]), gp)
                wr.append([k + 1, X.ylink(R["y"]), gp, X.clink(c) if c else "", esc(X.CN[row[7]] if 0 <= row[7] < len(X.CN) else ""), _ord(row[4]) if row[4] else "pit lane"])
            out.append(sec("Every Grand Prix win", table(["#", "Season", "Grand Prix", "Circuit", "Team", "From"], wr), "%d win%s" % (len(W), "" if len(W) == 1 else "s")))
        out.append('<p class="dmore"><a href="/history/">All Formula 1 drivers</a> · <a href="/history/circuits/">All circuits</a> · <a href="/archive/">Season archive</a></p>')
        desc = "%s%s: %s in Formula 1 (%s)%s. Season-by-season results%s, records and career facts." % (
            d["n"], " (%s)" % cty if cty else "", _and(bits), yr, ", %d-time world champion" % d["t"] if d["t"] > 1 else ", world champion %d" % d["ty"][0] if d["t"] == 1 else "", ", every Grand Prix win" if d["w"] else "")
        ld = {"@context": "https://schema.org", "@type": "Person", "name": d["n"], "url": SITE + "/history/drivers/%s/" % d["id"],
              "jobTitle": "Racing driver"}
        if d.get("dob"): ld["birthDate"] = d["dob"]
        if d.get("dod"): ld["deathDate"] = d["dod"]
        if cty: ld["nationality"] = {"@type": "Country", "name": cty}
        pages.append({"key": "history-" + d["id"], "path": "/history/drivers/%s/" % d["id"],
                      "title": "%s: F1 Career Stats, Wins & Results | Track Almanac" % d["n"], "desc": desc, "h1": d["n"],
                      "main": "".join(out), "sheet": "F1 HISTORY", "bc": [("History", "/history/"), (d["n"], "/history/drivers/%s/" % d["id"])], "ld": [ld]})
    return pages


# ---------------------------------------------------------------- circuits
def circuit_pages(X, maps):
    esc, table, sec, pagehead, fmtn = X.h.esc, X.h.table, X.h.sec, X.h.pagehead, X.h.fmtn
    TYPE = {"STREET": "Street circuit", "ROAD": "Road circuit", "RACE": "Permanent circuit"}
    DIR = {"CLOCKWISE": "Clockwise", "ANTI_CLOCKWISE": "Anti-clockwise", "CLOCKWISE_AND_ANTI_CLOCKWISE": "Both directions (figure of eight)"}
    tname = lambda k: esc(X.CN[k]) if k is not None and 0 <= k < len(X.CN) else ""
    pages = []
    for c in X.H["circuits"]:
        if not c.get("r"): continue
        nm = c.get("full") or c["n"]; cty = X.country(c["cc"])
        gps = [g[0] for g in c.get("gps", [])]
        lead = "%s in %s%s has hosted %s Formula 1 World Championship %s %s (%s). Latest layout: %s km with %s corners." % (
            esc(nm), esc(c.get("place") or ""), ", %s" % esc(cty) if cty else "", fmtn(c["r"]), "Grand Prix" if c["r"] == 1 else "Grands Prix",
            "in %d" % c["y"][0] if c["y"][0] == c["y"][1] else "from %d to %d" % tuple(c["y"]), esc(_and(gps)),
            ("%.3f" % c["len"]).rstrip("0").rstrip(".") if c.get("len") else "—", c.get("turns") or "—")
        out = [pagehead(esc(nm), lead, "Formula 1 circuit · %s" % esc(cty) if cty else "Formula 1 circuit")]
        d = maps.get(c.get("lay"))
        mp = ('<svg class="cmap cpage" viewBox="0 0 500 500" role="img" aria-label="Track map of %s"><path d="%s" fill="none" stroke="currentColor" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/></svg>' % (esc(nm), d)) if d else ""
        rec = c.get("rec")
        stats = [("Grands Prix", fmtn(c["r"]), _yrs(c["y"])), ("Seasons", fmtn(c.get("ns", 0)), ""),
                 ("Length", ("%.3f km" % c["len"]) if c.get("len") else "—", "latest layout"), ("Corners", str(c.get("turns") or "—"), ""),
                 ("Direction", DIR.get(c.get("dir"), "—"), ""), ("Type", TYPE.get(c.get("type"), (c.get("type") or "—").title()), ""),
                 ("Different winners", fmtn(c.get("nw", 0)), ""), ("Winners from pole", fmtn(c.get("pw", 0)), "")]
        if rec: stats.append(("Race lap record", esc(rec[1]), "%s, %d" % (X.dv.get(rec[2], {}).get("n", ""), rec[4])))
        grid = '<div class="facts hstats">%s</div>' % "".join('<div><span class="lbl">%s</span><b>%s</b>%s</div>' % (a, b, "<small>%s</small>" % esc(s) if s else "") for a, b, s in stats)
        out.append(sec("Circuit facts", ('<div class="cpwrap">%s%s</div>' % (mp, grid)) if mp else grid))
        if c.get("facts"): out.append(sec("Records and facts", "<ul class=\"hfacts\">%s</ul>" % "".join("<li>%s</li>" % esc(f) for f in c["facts"])))
        if c.get("wins"):
            out.append(sec("Most wins", table(["Driver", "Wins"], [[X.dlink(i), n] for i, n in c["wins"][:10]])))
        if c.get("cwins"):
            out.append(sec("Most successful teams", table(["Team", "Wins"], [[tname(k), n] for k, n in c["cwins"][:10]])))
        if c.get("poles"):
            out.append(sec("Most pole positions", table(["Driver", "Poles"], [[X.dlink(i), n] for i, n in c["poles"][:10]])))
        if rec:
            out.append(sec("Race lap record", "<p><b>%s</b> by %s (%s) in %d, an average of %s km/h.</p>" % (esc(rec[1]), X.dlink(rec[2]), tname(rec[3]), rec[4], fmtn(rec[5]) if rec[5] else "—")))
        rows = []
        for r in sorted(c.get("races", []), key=lambda r: r[0], reverse=True):
            rows.append([X.ylink(r[0]), esc(r[1]), X.dlink(r[2]), tname(r[3]), X.dlink(r[4]) if r[4] is not None else ""])
        if rows: out.append(sec("Every Formula 1 race at %s" % esc(c["n"]), table(["Season", "Grand Prix", "Winner", "Team", "Pole"], rows), "%d race%s" % (len(rows), "" if len(rows) == 1 else "s")))
        if len(c.get("layouts", [])) > 1:
            out.append(sec("Layouts", table(["Years", "Length", "Races"], [["%d–%d" % (L[1], L[2]) if L[1] != L[2] else str(L[1]), "%.3f km" % L[3] if L[3] else "—", L[5]] for L in c["layouts"]])))
        out.append('<p class="dmore"><a href="/history/circuits/">All Formula 1 circuits</a> · <a href="/history/">All drivers</a> · <a href="/archive/2027/">2027 calendar</a></p>')
        top = c["wins"][0] if c.get("wins") else None
        desc = "Formula 1 at %s (%s%s): %d %s %s, every winner and pole sitter%s%s, track map and layouts." % (
            nm, c.get("place") or "", ", %s" % cty if cty else "", c["r"], "Grand Prix" if c["r"] == 1 else "Grands Prix", "in %d" % c["y"][0] if c["y"][0] == c["y"][1] else "since %d" % c["y"][0],
            ", most wins: %s (%d)" % (X.dv[top[0]]["n"], top[1]) if top and top[0] in X.dv else "", ", lap record %s" % rec[1] if rec else "")
        ld = {"@context": "https://schema.org", "@type": "Place", "name": nm, "url": SITE + "/history/circuits/%s/" % c["id"],
              "address": {"@type": "PostalAddress", "addressLocality": c.get("place") or "", "addressCountry": c["cc"] or ""}}
        if c.get("lat") is not None: ld["geo"] = {"@type": "GeoCoordinates", "latitude": c["lat"], "longitude": c["lon"]}
        pages.append({"key": "hcirc-" + c["id"], "path": "/history/circuits/%s/" % c["id"],
                      "title": "%s: F1 Winners, Lap Record & History | Track Almanac" % c["n"], "desc": desc, "h1": nm,
                      "main": "".join(out), "sheet": "F1 HISTORY",
                      "bc": [("History", "/history/"), ("Circuits", "/history/circuits/"), (c["n"], "/history/circuits/%s/" % c["id"])], "ld": [ld]})
    return pages


# ---------------------------------------------------------------- season review
def _gap(s):
    m = re.match(r"^\+(?:(\d+):)?(\d+(?:\.\d+)?)s?$", str(s).strip())
    return (int(m.group(1) or 0) * 60 + float(m.group(2))) if m else None


def tm_card(team, col, la, lb_, a, b, ql, q, qn, r, rn, pa, pb, together, fmtn, also=()):
    """One team-mate battle as a card (same markup as the archive's, see tmCard in app.html)."""
    def bar(x, y):
        t = (x + y) or 1
        return '<span class="tmbar"><i style="flex:%s"></i><i style="flex:%s"></i></span>' % (x / t or 0.0001, y / t or 0.0001)
    def row(lab, x, y, n=None):
        return '<div class="tmr"><span class="tml">%s%s</span><b class="%s">%s</b>%s<b class="%s">%s</b></div>' % (
            lab, "<small>%d counted</small>" % n if n is not None else "", "win" if x > y else "", fmtn(x), bar(x, y), "win" if y > x else "", fmtn(y))
    lead = "" if pa == pb else a if pa > pb else b
    return ('<div class="tmb" style="--tc:%s"><div class="tmh"><b>%s</b><span>%d race%s together</span></div>'
            '<div class="tmn"><span class="%s">%s</span><em>vs</em><span class="%s">%s</span></div>%s%s%s<p class="tmf">%s</p>') % (
        col, team, together, "" if together == 1 else "s", "lead" if lead == a else "", la, "lead" if lead == b else "", lb_,
        row(ql, q[0], q[1], qn), row("Races", r[0], r[1], rn), row("Points", pa, pb),
        "Level on points" if not lead else "<b>%s</b> led on points" % lead) + (
        '<p class="tmalso"><span>Also drove</span> %s%s</p>' % (", ".join("%s (%d race%s)" % (_h(n_), c, "" if c == 1 else "s") for n_, c in also[:3]),
                                                             " + %d other%s" % (len(also) - 3, "" if len(also) == 4 else "s") if len(also) > 3 else "") if also else "") + "</div>"


def season_review(X, lb=None):
    """The finished (or running) season in one page, from the site's own results."""
    esc, table, sec, pagehead, fmtn = X.h.esc, X.h.table, X.h.sec, X.h.pagehead, X.h.fmtn
    D, Y, H = X.D, X.year, X.H
    RACES, SEASON, DRV, CONS = D["RACES"], D["SEASON"], D["DRIVERS"], D["CONSTRUCTORS"]
    done = [r for r in RACES if r.get("res")]
    if not done: return ""
    last = lambda n: _norm(n.split()[-1])
    full = {last(d[0]): d for d in DRV}
    standin = {}
    for rk, m in (D.get("STANDINS") or {}).items():
        for k, v in m.items():
            if v[2] != "FP1 driver": standin[(int(rk), k)] = v
    def who(rnd, sur):
        k = _norm(sur).replace(" ", "")
        v = standin.get((rnd, k))
        if v: return next((d[0] for d in DRV if _norm(d[0]) == _norm(v[0])), v[0]), v[1]
        d = full.get(_norm(sur.split()[-1]))
        return (d[0], d[2]) if d else (sur, "")
    jr = lambda n: re.sub(r"\s+jr\.?$", "", _norm(n))
    hid = {jr(d["n"]): d for d in H["drivers"] if not d.get("act")}
    hid.update({jr(d["n"]): d for d in H["drivers"] if d.get("act")})     # current drivers win a name clash
    TC = D.get("TEAMS") or {}
    dot = lambda t: '<i class="tdot" style="background:%s" aria-hidden="true"></i>' % TC.get(t, "var(--ink-3)") if t else ""
    tm = lambda t: '<span class="tnm">%s%s</span>' % (dot(t), esc(t))
    def dl(name, t=None):
        d = hid.get(jr(name))
        if t is None: t = full.get(last(name), [0, 0, ""])[2]
        return '%s<a href="/history/drivers/%s/">%s</a>' % (dot(t), d["id"], esc(name)) if d else dot(t) + esc(name)
    rl = lambda r: '<a href="%s">%s</a>' % (X.race_path(r["r"]), esc(r["gp"].replace(" Grand Prix", " GP")))
    # per-driver season stats
    st = {}
    def S(n, t):
        return st.setdefault(n, {"t": t, "pts": 0.0, "w": 0, "p": 0, "pl": 0, "fl": 0, "sw": 0, "dnf": 0, "s": 0, "best": 99})
    sc = {"SC": 0, "VSC": 0, "RF": 0}
    gaps, climbs = [], []
    for r in done:
        se = SEASON.get(str(r["r"]), {})
        for x in se.get("race", []):
            n, t = who(r["r"], x[2]); s = S(n, t); s["s"] += 1
            s["pts"] += x[5] or 0
            if str(x[0]).isdigit():
                p = int(x[0]); s["best"] = min(s["best"], p)
                if p == 1: s["w"] += 1
                if p <= 3: s["p"] += 1
                if isinstance(x[6], int) and x[6] - p > 0: climbs.append((x[6] - p, x[6], p, n, r))
            elif str(x[4]).upper() != "DNS": s["dnf"] += 1
            if x[0] == "2":
                g = _gap(x[4])
                if g is not None: gaps.append((g, r))
        for x in se.get("sprint", []):
            n, t = who(r["r"], x[2]); s = S(n, t); s["pts"] += x[5] or 0
            if str(x[0]) == "1": s["sw"] += 1
        res = r["res"]
        if res.get("pole"): S(res["pole"], full.get(last(res["pole"]), [0, 0, ""])[2])["pl"] += 1
        if res.get("fl"): S(res["fl"][0], full.get(last(res["fl"][0]), [0, 0, ""])[2])["fl"] += 1
        seen = set()
        for kind, a, b in se.get("neutral", []):
            if kind in sc and (kind, a) not in seen: seen.add((kind, a)); sc[kind] += 1
    winners = [r["res"]["pod"][0][0] for r in done]
    poles = [r["res"].get("pole") for r in done if r["res"].get("pole")]
    podium = {p[0] for r in done for p in r["res"]["pod"]}
    sprints = [r for r in done if SEASON.get(str(r["r"]), {}).get("sprint")]
    ch = DRV[0]; cc = CONS[0]; fin = len(done) == len(RACES)
    hc = next((c for c in H.get("champs", []) if c["y"] == Y), None)
    dec = hc["dec"][0] if hc and hc.get("dec") else None
    chs = st.get(ch[0], {})
    # records
    youngest = None
    for cat in H.get("records", []):
        for it in cat["items"]:
            if it["t"] == "Youngest world champions" and it["rows"] and X.dv.get(it["rows"][0][0], {}).get("n") == ch[0]:
                youngest = it["rows"][0][1]
    # firsts this season, from the full history
    firsts = {"win": [], "pole": [], "podium": [], "debut": []}
    seenw, seenp, seenpod, seens = set(), set(), set(), set()
    for R in X.B["races"]:
        for row in R["rows"]:
            i = row[0]
            if row[2] not in NONSTART and i not in seens:
                seens.add(i)
                if R["y"] == Y: firsts["debut"].append((R, i))
            if row[1] == 1 and i not in seenw:
                seenw.add(i)
                if R["y"] == Y: firsts["win"].append((R, i))
            if row[6] and i not in seenp:
                seenp.add(i)
                if R["y"] == Y: firsts["pole"].append((R, i))
            if 1 <= row[1] <= 3 and i not in seenpod:
                seenpod.add(i)
                if R["y"] == Y: firsts["podium"].append((R, i))
    rnd = {r["r"]: r for r in RACES}
    fl_ = lambda L: _and("%s (%s)" % (X.dlink(i), rl(rnd[R["r"]]) if R["r"] in rnd else esc(R["gp"])) for R, i in L)

    head = pagehead("%d Formula 1 season review" % Y,
        "%s %s the %d Formula 1 World Championship with %s for %s, and %s took the Constructors' title with %s points. %s" % (
            esc(ch[0]), "won" if fin else "leads", Y, "%s points and %d win%s" % (fmtn(ch[3]), chs.get("w", 0), "" if chs.get("w") == 1 else "s"),
            esc(ch[2]), esc(cc[0]), fmtn(cc[1]),
            "%d races, %d different winners and %d different pole sitters." % (len(done), len(set(winners)), len(set(poles)))),
        "%d season · %s" % (Y, "final" if fin else "so far"))
    out = [head]
    # champions
    lines = ["<b>%s</b> (%s) became %d World Champion with %s points, %s ahead of %s." % (
        dl(ch[0]), esc(ch[2]), Y, fmtn(ch[3]), fmtn(ch[3] - DRV[1][3]), dl(DRV[1][0]))]
    left = hc.get("left") if hc else None
    words = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six"}
    if dec: lines.append("The title was decided at the %s%s." % (esc(dec), ", with %s race%s to go" % (words.get(left, left), "" if left == 1 else "s") if left else ""))
    if youngest:
        m = re.match(r"(\d+) y (\d+) d", youngest)
        age = "%s years and %s days" % m.groups() if m else youngest
        lines.append("Aged %s when he clinched it, %s is the youngest world champion in Formula 1 history." % (esc(age), esc(ch[0].split()[-1])))
    lines.append("<b>%s</b> won the Constructors' Championship with %s points, %s ahead of %s." % (esc(cc[0]), fmtn(cc[1]), fmtn(cc[1] - CONS[1][1]), esc(CONS[1][0])))
    if len(CONS) > 3 and CONS[2][1] - CONS[3][1] <= 5:
        lines.append("%s beat %s to third by %d point%s." % (esc(CONS[2][0]), esc(CONS[3][0]), CONS[2][1] - CONS[3][1], "" if CONS[2][1] - CONS[3][1] == 1 else "s"))
    cards = '<div class="rvchamp">%s%s</div>' % (
        '<div style="--tc:%s"><span class="lbl">Drivers&#39; champion</span><b>%s</b><small>%s · %s points · %d win%s</small></div>' % (
            TC.get(ch[2], "var(--signal)"), esc(ch[0]), esc(ch[2]), fmtn(ch[3]), chs.get("w", 0), "" if chs.get("w") == 1 else "s"),
        '<div style="--tc:%s"><span class="lbl">Constructors&#39; champions</span><b>%s</b><small>%s points</small></div>' % (
            TC.get(cc[0], "var(--signal)"), esc(cc[0]), fmtn(cc[1])))
    out.append(sec("The champions", cards + "<ul class=\"hfacts\">%s</ul>" % "".join("<li>%s</li>" % l for l in lines)))
    # numbers
    nums = [("Grands Prix", len(done), "of %d" % len(RACES) if not fin else ""), ("Sprints", len(sprints), ""),
            ("Different winners", len(set(winners)), ""), ("Different pole sitters", len(set(poles)), ""),
            ("Podium finishers", len(podium), ""), ("Points scorers", sum(1 for s in st.values() if s["pts"] > 0), ""),
            ("Safety Car periods", sc["SC"], ""), ("Virtual Safety Car periods", sc["VSC"], ""), ("Red flags", sc["RF"], "")]
    out.append(sec("The season in numbers", '<div class="facts hstats rvnums">%s</div>' % "".join('<div><span class="lbl">%s</span><b>%s</b>%s</div>' % (a, b, "<small>%s</small>" % c if c else "") for a, b, c in nums)))
    # driver table (final standings order)
    rows = []
    for k, d in enumerate(DRV):
        s = st.get(d[0])
        if not s or not s["s"]: continue
        rows.append([k + 1, dl(d[0], d[2]), esc(d[2]), "<b>%s</b>" % fmtn(d[3]), s["w"] or "", s["p"] or "", s["pl"] or "", s["fl"] or "", s["sw"] or "", s["dnf"] or "", _ord(s["best"]) if s["best"] < 99 else "—"])
    out.append(sec("Every driver's season", table(["Pos", "Driver", "Team", "Pts", "Wins", "Podiums", "Poles", "Fastest laps", "Sprint wins", "DNFs", "Best"], rows), "final standings order"))
    # wins by driver and team
    wcount = {}
    for w in winners: wcount[w] = wcount.get(w, 0) + 1
    tw = {}
    for w in winners: tw[full.get(last(w), [0, 0, "?"])[2]] = tw.get(full.get(last(w), [0, 0, "?"])[2], 0) + 1
    out.append(sec("Who won", '<div class="rvcols">%s%s</div>' % (
        table(["Driver", "Wins"], [[dl(n), c] for n, c in sorted(wcount.items(), key=lambda x: -x[1])]),
        table(["Team", "Wins"], [[tm(t), c] for t, c in sorted(tw.items(), key=lambda x: -x[1])]))))
    # race by race
    rows = []
    for r in done:
        res = r["res"]; w = res["pod"][0][0]; se = SEASON.get(str(r["r"]), {})
        p2 = next((x for x in se.get("race", []) if x[0] == "2"), None)
        wg = next((x[6] for x in se.get("race", []) if x[0] == "1"), "")
        rows.append([r["r"], rl(r), dl(w), esc(full.get(last(w), [0, 0, ""])[2]), "P%s" % wg if wg not in ("", None) else "", dl(res["pole"]) if res.get("pole") else "",
                     esc(p2[4]) if p2 else "", "Sprint" if r.get("sprint") else ""])
    out.append(sec("Race by race", table(["Rd", "Grand Prix", "Winner", "Team", "From", "Pole", "Margin", ""], rows)))
    # firsts
    fl = []
    if firsts["win"]: fl.append("<b>First Grand Prix wins:</b> %s." % fl_(firsts["win"]))
    if firsts["pole"]: fl.append("<b>First pole positions:</b> %s." % fl_(firsts["pole"]))
    if firsts["podium"]: fl.append("<b>First podiums:</b> %s." % fl_(firsts["podium"]))
    if firsts["debut"]: fl.append("<b>Debuts:</b> %s." % fl_(firsts["debut"]))
    if fl: out.append(sec("Firsts", "<ul class=\"hfacts\">%s</ul>" % "".join("<li>%s</li>" % l for l in fl)))
    # margins and climbs
    ml = []
    if gaps:
        g, r = min(gaps, key=lambda x: x[0]); ml.append("<b>Closest finish:</b> %.3f seconds, %s won the %s." % (g, dl(r["res"]["pod"][0][0]), rl(r)))
        g, r = max(gaps, key=lambda x: x[0]); ml.append("<b>Biggest winning margin:</b> %.3f seconds, %s at the %s." % (g, dl(r["res"]["pod"][0][0]), rl(r)))
    for gain, g0, p, n, r in sorted(climbs, key=lambda x: (-x[0], x[2]))[:3]:
        ml.append("<b>Climb of %d places:</b> %s from %s on the grid to %s at the %s." % (gain, dl(n), _ord(g0), _ord(p), rl(r)))
    if ml: out.append(sec("Margins and comebacks", "<ul class=\"hfacts\">%s</ul>" % "".join("<li>%s</li>" % l for l in ml)))
    # team-mate battles: the two drivers with most starts for each team
    starts = {}
    for r in done:
        for x in SEASON.get(str(r["r"]), {}).get("race", []):
            n, t = who(r["r"], x[2])
            if t: starts.setdefault(t, {}).setdefault(n, []).append(r["r"])
    rows = []
    for t, _ in CONS:
        allm = sorted(starts.get(t, {}).items(), key=lambda kv: -len(kv[1])); dm = allm[:2]
        if len(dm) < 2: continue
        also = [(n_, len(rs)) for n_, rs in allm[2:]]
        (a, ra), (b, rb) = dm
        q = [0, 0]; rc = [0, 0]; n_q = n_r = 0
        for rr in sorted(set(ra) & set(rb)):
            se = SEASON.get(str(rr), {})
            def pos(rows, name):
                for x in rows:
                    if who(rr, x[2])[0] == name: return int(x[0]) if str(x[0]).isdigit() else None
            qa, qb = pos(se.get("quali", []), a), pos(se.get("quali", []), b)
            if qa and qb: n_q += 1; q[0 if qa < qb else 1] += 1
            fa, fb = pos(se.get("race", []), a), pos(se.get("race", []), b)
            if fa and fb: n_r += 1; rc[0 if fa < fb else 1] += 1
        pa = st.get(a, {}).get("pts", 0); pb = st.get(b, {}).get("pts", 0)
        rows.append(tm_card(esc(t), TC.get(t, "var(--ink-3)"), dl(a, ""), dl(b, ""), a, b, "Qualifying", q, n_q, rc, n_r, pa, pb, len(set(ra) & set(rb)), fmtn, also))
    if rows: out.append(sec("Team-mate battles", '<div class="tmg">%s</div><p class="note2">Qualifying and races: head to head in the races both started (races: only when both finished). Points: each driver\'s season total, including races for another team.</p>' % "".join(rows),
                            "who qualified ahead, finished ahead and scored more"))
    # predictor
    if lb and lb.get("top"):
        t = lb["top"]
        out.append(sec("Track Almanac Predictor", "<p><b>%s</b> won the %d Predictor with %d points from %d races%s. <a href=\"/game/leaderboard/\">Final leaderboard</a> · <a href=\"/game/\">How the game works</a></p>" % (
            esc(t[0]["name"]), Y, t[0]["points"], t[0].get("races", 0),
            (", ahead of %s" % _and("%s (%d)" % (esc(x["name"]), x["points"]) for x in t[1:3])) if len(t) > 1 else "")))
    out.append('<p class="dmore"><a href="/championship/">%d championship standings</a> · <a href="/calendar/">%d calendar and results</a> · <a href="/archive/2027/">2027 calendar</a></p>' % (Y, Y))
    return '<div class="review">%s</div>' % "".join(out)


# ---------------------------------------------------------------- archive season files
RACECC = {"albert": "AU", "shanghai": "CN", "suzuka": "JP", "miami": "US", "montreal": "CA", "monaco": "MC", "catalunya": "ES", "rbring": "AT",
          "silverstone": "GB", "spa": "BE", "hungaro": "HU", "zandvoort": "NL", "monza": "IT", "madring": "ES", "baku": "AZ", "sepang": "MY",
          "marina": "SG", "cota": "US", "mexico": "MX", "interlagos": "BR", "vegas": "US", "lusail": "QA", "yas": "AE"}
TEAMID = {"McLaren": ("mclaren", "GB"), "Mercedes": ("mercedes", "DE"), "Red Bull Racing": ("red-bull", "AT"), "Ferrari": ("ferrari", "IT"),
          "Williams": ("williams", "GB"), "Racing Bulls": ("racing-bulls", "IT"), "Aston Martin": ("aston-martin", "GB"),
          "Haas F1 Team": ("haas", "US"), "Audi": ("audi", "DE"), "Alpine": ("alpine", "FR"), "Cadillac": ("cadillac", "US")}


def arch_extra(D, hbase, year):
    """Adds the starting grid ("gr", same layout as "res") to every archive season, and builds the current season's
    archive file from the live data once the season is over (ARCHIVE[year] without "live")."""
    A_all = D.setdefault("ARCHDATA", {})
    if hbase:
        hid = {d["n"]: i for i, d in enumerate(hbase["drivers"])}
        by = {}
        for R in hbase["races"]: by.setdefault(R["y"], {})[R["r"]] = R
        for y, A in A_all.items():
            races = by.get(int(y))
            if not races or "gr" in A: continue
            out = []
            for d in A["D"]:
                i = hid.get(d[0]); cells = []
                for r in A["R"]:
                    R = races.get(r[0]); g = ""
                    if R is not None and i is not None:
                        gs = [row[4] for row in R["rows"] if row[0] == i]
                        if gs:
                            g = min(gs, key=lambda v: v if v else 999)
                            g = "PL" if g == 0 else str(g)
                    cells.append(g)
                out.append("|".join(cells))
            A["gr"] = out
    meta = (D.get("ARCHIVE") or {}).get(str(year)) or {}
    RACES = D["RACES"]
    if meta.get("live") or meta.get("next") or not all(r.get("res") for r in RACES): return
    SEASON, DRV, CONS = D["SEASON"], D["DRIVERS"], D["CONSTRUCTORS"]
    standin = {}
    for rk, m in (D.get("STANDINS") or {}).items():
        for k, v in m.items():
            if v[2] != "FP1 driver": standin[(int(rk), k)] = v
    full = {_norm(d[0].split()[-1]): d for d in DRV}
    def who(rnd, sur):
        v = standin.get((rnd, _norm(sur).replace(" ", "")))
        if v: return next((d[0] for d in DRV if _norm(d[0]) == _norm(v[0])), v[0]), v[1]
        d = full.get(_norm(sur.split()[-1]))
        return (d[0], d[2]) if d else (sur, "")
    hd = {d["n"]: d for d in (hbase or {}).get("drivers", [])}
    bio = {_norm(b["last"]): b for b in (D.get("BIO") or {}).values()}
    DRV = [list(d) for d in DRV]
    for r in RACES:      # drivers who raced but are not in the standings table (no points), e.g. a stand-in
        for kind in ("race", "sprint"):
            for x in SEASON.get(str(r["r"]), {}).get(kind, []):
                nm, t = who(r["r"], x[2])
                if not any(d[0] == nm for d in DRV): DRV.append([nm, "", t, 0])
    idx = {d[0]: i for i, d in enumerate(DRV)}
    n = len(RACES)
    res = [[""] * n for _ in DRV]; sp = [[""] * n for _ in DRV]; gr = [[""] * n for _ in DRV]; tm = [[""] * n for _ in DRV]
    pts = [[0.0] * n for _ in DRV]
    tid = lambda t: TEAMID.get(t, (_norm(t).replace(" ", "-"), ""))[0]
    Rrows = []
    for k, r in enumerate(RACES):
        se = SEASON.get(str(r["r"]), {})
        def put(rows, grid, kind):
            for x in rows:
                nm, t = who(r["r"], x[2]); i = idx.get(nm)
                if i is None: continue
                pos = str(x[0])
                if pos.isdigit(): cell = pos
                else:
                    st = str(x[4]).upper()
                    cell = "DNS" if st == "DNS" else "DSQ" if st in ("DSQ", "DQ") else "NC" if pos == "NC" and st not in ("DNF",) and False else "Ret"
                (res if kind == "race" else sp)[i][k] = cell
                pts[i][k] += x[5] or 0
                if kind == "race":
                    if t and t != DRV[i][2]: tm[i][k] = tid(t)
                    gr[i][k] = str(x[6]) if isinstance(x[6], int) and x[6] > 0 else ""
        put(se.get("race", []), True, "race"); put(se.get("sprint", []), False, "sprint")
        for g in se.get("grid", []):
            nm, _ = who(r["r"], g[2]); i = idx.get(nm)
            if i is not None: gr[i][k] = "PL" if str(g[0]) == "PL" else str(g[0])
        q = se.get("quali", []); res_ = r["res"]
        ix = lambda name: idx.get(who(r["r"], name)[0]) if name else None
        pole = ix(q[0][2]) if q else None
        flx = idx.get(res_["fl"][0]) if res_.get("fl") else None
        win = idx.get(res_["pod"][0][0])
        wt = who(r["r"], res_["pod"][0][0].split()[-1])[1] or (DRV[win][2] if win is not None else "")
        s1 = next((x for x in se.get("sprint", []) if str(x[0]) == "1"), None)
        Rrows.append([r["r"], r["gp"].replace(" (Sepang)", ""), RACECC.get(r["track"], ""), r["date"], r["circuit"], pole, flx, win, tid(wt),
                      ix(s1[2]) if s1 else None])
    Dl = []
    for i, d in enumerate(DRV):
        b = bio.get(_norm(d[0].split()[-1])); h = hd.get(d[0]) or {}
        Dl.append([d[0], (b or {}).get("code") or h.get("ab") or d[0].split()[-1][:3].upper(), tid(d[2]), d[3], str(i + 1), (b or {}).get("iso2") or h.get("cc") or ""])
    Cl = [[tid(c[0]), c[0], c[1], str(i + 1), TEAMID.get(c[0], ("", ""))[1]] for i, c in enumerate(CONS)]
    cum = []
    for i in range(len(DRV)):
        s, row = 0, []
        for k in range(n): s += pts[i][k]; row.append(int(s) if s == int(s) else s)
        cum.append(row)
    ccum = []
    for c in CONS:
        s, row = 0, []
        for k in range(n):
            for i, d in enumerate(DRV):
                if (tm[i][k] or tid(d[2])) == tid(c[0]): s += pts[i][k]
            row.append(int(s) if s == int(s) else s)
        ccum.append(row)
    A_all[str(year)] = {"R": Rrows, "D": Dl, "C": Cl, "res": ["|".join(x) for x in res], "sp": ["|".join(x) for x in sp],
                        "tm": ["|".join(x) for x in tm], "gr": ["|".join(x) for x in gr], "cum": cum, "ccum": ccum}
