/* Parsers for the 4 weekly DAF reports. Works in browser (window.XLSX) and node (require). */
(function (root) {
  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const num = (v) => (v === null || v === undefined || v === "" || isNaN(+v) ? null : +v);

  function S(X, ws) {
    const rg = X.utils.decode_range(ws["!ref"] || "A1:A1");
    const get = (r, c) => { const x = ws[X.utils.encode_cell({ r, c })]; return x ? x.v : null; };
    return { rg, get };
  }
  function findRow(sh, test, colMax) {
    for (let r = sh.rg.s.r; r <= sh.rg.e.r; r++)
      for (let c = 0; c <= (colMax || 3); c++) if (test(sh.get(r, c), r, c)) return r;
    return -1;
  }
  function headerMap(sh, r) {
    const m = [];
    for (let c = 0; c <= sh.rg.e.c; c++) { const v = sh.get(r, c); if (v != null && v !== "") m.push({ c, label: String(v), n: norm(v) }); }
    return m;
  }
  const col = (hm, start) => { const h = hm.find((x) => x.n.startsWith(norm(start))); return h ? h.c : -1; };

  function detect(X, wb) {
    const n = wb.SheetNames.map(norm);
    if (n.includes(norm("Rapport activité YTD"))) return "activity";
    if (n.includes("daf dealer") && n.includes("servicepartner")) return "dpp";
    if (n.includes("techniciandetail")) return "workforce";
    if (n.includes("regionalofficeranking")) return "dashboard";
    return null;
  }

  /* ---------- Rapport d'activité ---------- */
  function activity(X, wb) {
    const ws = wb.Sheets[wb.SheetNames.find((s) => norm(s) === norm("Rapport activité YTD"))];
    const sh = S(X, ws);
    let week = null, date = null;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const v = sh.get(r, c);
      if (typeof v === "string" && /week\s*(\d+)/i.test(v)) week = +v.match(/week\s*(\d+)/i)[1];
      if (v instanceof Date) date = v.getFullYear() + "-" + String(v.getMonth() + 1).padStart(2, "0") + "-" + String(v.getDate()).padStart(2, "0");
      if (typeof v === "number" && v > 40000 && v < 60000) date = X.SSF.format("yyyy-mm-dd", v);
    }
    const hr = findRow(sh, (v) => norm(v) === "orders ytd", sh.rg.e.c > 30 ? 10 : sh.rg.e.c);
    const hm = headerMap(sh, hr);
    const blk = (label) => { const c = col(hm, label); return c < 0 ? -1 : c + 3; }; // FA<16, FA16+, FT, Total
    const C = { orders: blk("ORDERS YTD"), ob: blk("ORDERBOARD"), invoiced: blk("INVOICED YTD"), potential: blk("INVOICE POTENTIAL"),
      target: blk("TARGETS"), progress: blk("Progress toward"), todo: blk("STILL TO BE DONE"), obNext: blk("ORDERBOARD (Y+1)"), invPrev: blk("TOTAL INVOICED past") };
    const read = (r) => { const o = {}; for (const k in C) o[k] = C[k] < 0 ? null : num(sh.get(r, C[k])); return o; };
    const dealers = [], groups = [], totals = {};
    let section = "network";
    for (let r = hr + 2; r <= sh.rg.e.r; r++) {
      const name = sh.get(r, 1);
      if (!name || typeof name !== "string") continue;
      const nn = norm(name);
      if (nn === "direct sales") { section = "direct"; continue; }
      if (nn.startsWith("total network")) { totals.network = read(r); continue; }
      if (nn.startsWith("total direct")) { totals.direct = read(r); continue; }
      if (nn.startsWith("total france")) { totals.france = read(r); continue; }
      if (nn.startsWith("groupe ")) { groups.push({ name: name.trim(), ...read(r) }); continue; }
      if (section === "network" && nn !== "total") { const o = read(r); if (o.target != null || o.potential != null) dealers.push({ name: name.trim(), ...o }); }
    }
    return { week, date, dealers, groups, totals };
  }

  /* ---------- DPP Forecast ---------- */
  const DK = [["Customer Satisfaction", "Satisf. client"], ["PACCAR Connect", "PACCAR Connect"], ["OTA", "OTA / Uptime"],
    ["Service Capacity", "Capacité atelier"], ["ITS", "ITS cases"], ["First Time Right", "First Time Right"], ["Parts Sales Total EFI", "Pièces EFI"],
    ["Part Sales TRP", "Pièces TRP"], ["DAF MultiSupport", "MultiSupport"], ["Paccar Financial", "PACCAR Financial"], ["Country specific", "Spécifique pays"]];
  const SK = [["Growth Path", "Growth Path"], ["Customer Satisfaction", "Satisf. client"], ["OTA", "OTA / Uptime"], ["ITS", "ITS cases"],
    ["First Time Right", "First Time Right"], ["Parts Sales Total EFI", "Pièces EFI"], ["Part Sales TRP", "Pièces TRP"], ["Country specific", "Spécifique pays"]];
  const PRE = [["Qualification for DAF Dealer", "Qualification certificat"], ["Dealer standards", "Standards 7.2.x"], ["Dealer Standard Training", "Formation standards"],
    ["Compulsory functions", "Fonctions DDPD"], ["Composite", "Composite"], ["Sales & Marketing", "Plan Sales & Marketing"]];
  const splitLoc = (s) => {
    s = String(s).trim(); const m = s.match(/^(\d{5})\s*-\s*(.*?)(?:\s*@\s*(.*))?$/);
    return m ? { code: m[1], name: m[2].trim(), city: (m[3] || "").split(",")[0].trim() } : { code: "", name: s, city: "" };
  };
  function dpp(X, wb) {
    const out = { dealers: [], sps: [], dealerKpis: DK.map((k) => k[1]), spKpis: SK.map((k) => k[1]), preLabels: PRE.map((k) => k[1]) };
    { // DAF Dealer
      const sh = S(X, wb.Sheets["DAF Dealer"]);
      const hr = findRow(sh, (v) => norm(v).startsWith("daf dealer per"));
      const hm = headerMap(sh, hr);
      const asof = (String(sh.get(hr, 1)).match(/(\d{2}-\d{2}-\d{4})/) || [])[1] || null;
      out.asof = asof;
      const kc = DK.map((k) => col(hm, k[0]));
      const cTot = col(hm, "Total points"), cCls = col(hm, "Bonus Class Kpi"), cFac = col(hm, "Kpi Factor"),
        cBy = col(hm, "Bonus amount Ytd (€)"), cBf = col(hm, "Bonus amount Fy (€)"), cTr = col(hm, "Performance Tractor >= 16 FY"),
        cTrCls = col(hm, "Target Achievement Tractor >=16 FY Group");
      for (let r = hr + 1; r <= sh.rg.e.r; r++) {
        const b = sh.get(r, 1); if (!b || !/^\s*\d{5}\s*-/.test(String(b))) continue;
        const kpi = kc.map((c) => num(sh.get(r, c)) || 0);
        out.dealers.push({ ...splitLoc(b), kpi, total: num(sh.get(r, cTot)) || 0, cls: sh.get(r, cCls) || "D", factor: num(sh.get(r, cFac)) || 0,
          bonusYtd: num(sh.get(r, cBy)) || 0, bonusFy: num(sh.get(r, cBf)) || 0, tractorPerf: num(sh.get(r, cTr)), tractorCls: sh.get(r, cTrCls) || null });
      }
      out.dealerMax = kc.map((_, i) => Math.max(...out.dealers.map((d) => d.kpi[i])));
    }
    { // Service partners
      const sh = S(X, wb.Sheets["ServicePartner"]);
      const hr = findRow(sh, (v) => norm(v).startsWith("service partner overview"));
      const hm = headerMap(sh, hr);
      const kc = SK.map((k) => col(hm, k[0])), pc = PRE.map((k) => col(hm, k[0]));
      const cPre = col(hm, "Precondition"), cTot = col(hm, "Total points"), cCls = col(hm, "Bonus Class"), cGap = col(hm, "Point manquant"),
        cTr = col(hm, "Instructor led"), cB = col(hm, "Bonus amount");
      for (let r = hr + 1; r <= sh.rg.e.r; r++) {
        const b = sh.get(r, 1); if (!b || !/^\s*\d{5}\s*-/.test(String(b))) continue;
        out.sps.push({ ...splitLoc(b), kpi: kc.map((c) => num(sh.get(r, c)) || 0), total: num(sh.get(r, cTot)) || 0, cls: sh.get(r, cCls) || "D",
          gapC: num(sh.get(r, cGap)), precond: sh.get(r, cPre) === "V", pre: pc.map((c) => sh.get(r, c) === "V"),
          trained: num(sh.get(r, cTr)), bonus: num(sh.get(r, cB)) || 0, assessed: (num(sh.get(r, cTot)) || 0) > 0 });
      }
      out.spMax = kc.map((_, i) => Math.max(...out.sps.map((d) => d.kpi[i])));
    }
    return out;
  }

  /* ---------- WorkForce ---------- */
  function workforce(X, wb) {
    const res = {};
    for (const [sheet, key] of [["TechnicianDetail", "tech"], ["TruckDetail", "sales"]]) {
      const ws = wb.Sheets[sheet]; if (!ws) continue;
      const sh = S(X, ws);
      const hr = findRow(sh, (v) => /overview per/i.test(String(v || "")));
      const hm = headerMap(sh, hr).filter((h) => /^\d{2}-\d{2}-\d{4}$/.test(h.label));
      const now = hm[hm.length - 1];
      const curYear = +now.label.slice(6);
      const prev = hm.find((h) => h.label === "31-12-" + (curYear - 1)) || hm[0];
      const groups = [], byLoc = {}; let total = null, cur = null;
      const cLoc = (headerMap(sh, hr).find((h) => h.n.startsWith("default location")) || { c: 4 }).c;
      for (let r = hr + 1; r <= sh.rg.e.r; r++) {
        const n = sh.get(r, 0); if (typeof n !== "string") continue;
        const ind = n.length - n.replace(/^\s+/, "").length;
        const g = { prev: num(sh.get(r, prev.c)) || 0, now: num(sh.get(r, now.c)) || 0 };
        if (ind === 8) { cur = n.trim().replace(/ - France$/, "").replace(/ S\.A\.S\.$| S\.A\.$/, ""); groups.push({ group: cur, ...g }); }
        if (ind > 8 && cur) {
          const code = String(sh.get(r, cLoc) || "").trim();
          if (code) { const o = byLoc[code] || (byLoc[code] = { group: cur, prev: 0, now: 0 }); o.prev += g.prev; o.now += g.now; }
        }
        if (n.trim() === "Total") total = g;
      }
      res[key] = { prevLabel: prev.label, nowLabel: now.label, groups, total, byLoc };
    }
    return res;
  }

  /* ---------- Dealer dashboard (usine) ---------- */
  function dashboard(X, wb) {
    const sh = S(X, wb.Sheets["RegionalOfficeRanking"]);
    const hr = findRow(sh, (v) => norm(v).startsWith("ranking per sales unit"), 3);
    const hm = headerMap(sh, hr);
    const cRank = hm.find((h) => h.n === "ranking"), cPrev = (hm.find((h) => h.c > 1 && h.n.startsWith("ranking per 3")) || { c: -1 }).c, cScore = hm.find((h) => h.n === "weighted score"),
      cSp = col(hm, "Work Force Sales"), cMe = col(hm, "Work Force Mechanic");
    const rows = [];
    for (let r = hr + 1; r <= sh.rg.e.r; r++) {
      const n = sh.get(r, 1); if (typeof n !== "string") continue;
      if ((n.length - n.replace(/^\s+/, "").length) !== 8) continue;
      rows.push({ group: n.trim().replace(/ - France$/, ""), rank: cRank ? num(sh.get(r, cRank.c)) : null, rankPrev: num(sh.get(r, cPrev)),
        score: cScore ? num(sh.get(r, cScore.c)) : null, salesPersons: num(sh.get(r, cSp)), mechanics: num(sh.get(r, cMe)) });
    }
    return { rows, count: rows.length };
  }

  const API = { detect, activity, dpp, workforce, dashboard, norm };
  if (typeof module !== "undefined") module.exports = API; else root.DAFParse = API;
})(typeof window !== "undefined" ? window : this);
