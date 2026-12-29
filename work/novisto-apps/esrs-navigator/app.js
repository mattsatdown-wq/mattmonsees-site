/* Pure logic shared by the browser app and the tests. No DOM, no network. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NVXLogic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FY_MIN = 2026, FY_MAX = 2030;

  /** Accepts "E1,S1", "ESRS E1|esrs-s1", "climate-change, own workforce" and returns standard codes in standard order. */
  function parseTopics(raw, standards) {
    if (!raw) return [];
    var want = String(raw).split(/[,|;+]/).map(function (s) { return s.trim().toLowerCase().replace(/^esrs[\s_-]*/, "").replace(/[\s_]+/g, "-"); }).filter(Boolean);
    return standards.filter(function (s) {
      if (!s.selectable) return false;
      var keys = [s.code.toLowerCase(), s.name.toLowerCase().replace(/\s+/g, "-")].concat(s.aliases || []);
      return want.some(function (w) { return keys.indexOf(w) !== -1; });
    }).map(function (s) { return s.code; });
  }

  function normalizeState(s, data) {
    var types = data.undertakingTypes.map(function (t) { return t.id; });
    var o = {
      u: types.indexOf(s.u) !== -1 ? s.u : "",
      fy: Math.min(FY_MAX, Math.max(FY_MIN, parseInt(s.fy, 10) || 2027)),
      route: ["2023", "2026", "2023-reliefs"].indexOf(s.route) !== -1 ? s.route : "2026",
      first: parseInt(s.first, 10) || 2027,
      topics: parseTopics(Array.isArray(s.topics) ? s.topics.join(",") : s.topics, data.standards),
      slice: "",
      from: s.from === "dma-starter" ? "dma-starter" : ""
    };
    if (o.u === "oth") { if (o.fy < 2027) o.fy = 2027; o.first = Math.min(o.fy, Math.max(2027, o.first)); o.route = "2026"; }
    else { o.first = 0; if (o.fy !== 2026) o.route = "2026"; }
    var codes = data.standards.map(function (x) { return x.code; });
    if (s.slice && codes.indexOf(String(s.slice).toUpperCase()) !== -1) o.slice = String(s.slice).toUpperCase();
    return o;
  }

  function stateToQuery(s) {
    var p = [];
    if (s.topics && s.topics.length) p.push("topics=" + s.topics.join(","));
    if (s.u) p.push("u=" + s.u);
    if (s.u) p.push("fy=" + s.fy);
    if (s.u && s.u !== "oth" && s.fy === 2026) p.push("route=" + s.route);
    if (s.u === "oth") p.push("first=" + s.first);
    if (s.slice) p.push("slice=" + s.slice);
    return p.join("&");
  }

  function queryToState(qs, data) {
    var q = {};
    String(qs || "").replace(/^[?#]/, "").split("&").forEach(function (kv) {
      var i = kv.indexOf("="); if (i < 1) return;
      try { q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " ")); } catch (e) { /* ignore bad escapes */ }
    });
    var topics = q.topics || q.t || q.material || q.materialTopics || "";
    return { has: !!(topics || q.u), state: normalizeState({ u: q.u, fy: q.fy, route: q.route, first: q.first, topics: topics, slice: q.slice, from: q.from || q.source }, data) };
  }

  /** True when the user reports under ESRS (2023) this year, so the 2026 list is a preview. */
  function isPreview(s) { return s.u !== "oth" && s.fy === 2026 && s.route !== "2026"; }

  var WORDS = { "": 1, two: 2, three: 3, four: 4 };
  /**
   * Reads one EFRAG phase-in cell for the chosen undertaking type and year.
   * Returns null (no phase-in), or { omit: "yes" | "partly" | "no", text, raw }.
   */
  function phaseFor(dp, s, types) {
    var t = types.filter(function (x) { return x.id === s.u; })[0];
    if (!t || !dp.phase) return null;
    var raw = dp.phase[t.phaseKey];
    if (!raw) return null;
    var fy = isPreview(s) ? 2027 : s.fy;
    var segs = raw.split(" / ").map(function (seg) {
      var m = /^(?:(.+?):\s*)?(?:prior to FY (\d{4})|first (?:(two|three|four) )?FY of reporting)$/.exec(seg.trim());
      if (!m) return { label: seg, known: false };
      var on = m[2] ? fy < +m[2] : (fy - s.first + 1) <= WORDS[m[3] || ""];
      return { label: m[1] || "", known: true, on: on };
    });
    if (segs.some(function (x) { return !x.known; })) return { omit: "partly", raw: raw, text: "Phase-in applies: " + raw + ". Read ESRS 1 paragraphs 125 to 127." };
    var on = segs.filter(function (x) { return x.on; });
    if (!on.length) return { omit: "no", raw: raw, text: "Phase-in has ended for FY" + fy + " (" + raw + ")." };
    if (on.length === segs.length && segs.every(function (x) { return !x.label; })) return { omit: "yes", raw: raw, text: "May be omitted for FY" + fy + " (" + raw + ")." };
    return { omit: "partly", raw: raw, text: "Partly phased in for FY" + fy + ": " + on.map(function (x) { return x.label || "all"; }).join("; ") + " (" + raw + ")." };
  }

  function obligation(dp, labels) {
    if (dp.kind === "technical") return labels.technical;
    if (dp.kind === "gdr" || dp.kind === "gdr-ref") return labels.gdr;
    if (/^conditional/i.test(dp.cond || "")) return labels.conditional;
    if (/^alternative/i.test(dp.cond || "")) return labels.alternative;
    return labels.shall;
  }

  function buildResult(data, s) {
    var stdIndex = {}; data.standards.forEach(function (x, i) { stdIndex[x.code] = i; });
    var inScope = function (code) { return code === "ESRS2" || s.topics.indexOf(code) !== -1; };
    var sliced = function (code) { return !s.slice || s.slice === code; };
    var by23 = {}; data.datapoints2023.forEach(function (d) { by23[d.id] = d; });
    var collect = data.datapoints2026.filter(function (d) { return inScope(d.std) && sliced(d.std); }).map(function (d) {
      return { dp: d, phase: phaseFor(d, s, data.undertakingTypes), obligation: obligation(d, data.obligationLabels), from: (d.from2023 || []).map(function (id) { return by23[id] || { id: id, name: "" }; }) };
    });
    var stop = [];
    data.datapoints2023.forEach(function (d) {
      if (!sliced(d.std)) return;
      if (inScope(d.std)) { if (d.status === "removed") stop.push({ dp: d, why: "Not in EFRAG's 2026 list: no 2026 datapoint maps to it." }); }
      else if (d.irrespectiveOfMateriality && !d.voluntary && d.std !== "ESRS2") stop.push({ dp: d, why: "Topic not selected as material. In 2023 this was required whatever the materiality outcome; ESRS (2026) has no such datapoints." });
    });
    stop.forEach(function (x) {
      x.was = x.dp.voluntary ? data.obligationLabels.voluntary2023 : x.dp.irrespectiveOfMateriality ? data.obligationLabels.irrespective2023 : data.obligationLabels.mandatory2023;
      x.check = x.dp.euLaw ? "Tagged " + x.dp.euLaw.replace(/\s*\+\s*/g, " + ") + " in the 2023 list (other EU law). Investors or lenders may still ask for it." : "Confirm you do not need it for fair presentation, an entity-specific disclosure, ratings or internal use.";
    });
    var cnt = function (arr, f) { return arr.filter(f).length; };
    var perStd = data.standards.filter(function (x) { return sliced(x.code); }).map(function (x) {
      return { code: x.code, label: x.label, name: x.name, selected: inScope(x.code),
        collect: cnt(collect, function (r) { return r.dp.std === x.code; }), stop: cnt(stop, function (r) { return r.dp.std === x.code; }) };
    }).filter(function (x) { return x.collect || x.stop; });
    return {
      state: s, preview: isPreview(s), collect: collect, stop: stop, perStd: perStd,
      counts: {
        collect: collect.length,
        omitYes: cnt(collect, function (r) { return r.phase && r.phase.omit === "yes"; }),
        omitPartly: cnt(collect, function (r) { return r.phase && r.phase.omit === "partly"; }),
        kept: cnt(collect, function (r) { return r.dp.status === "kept"; }),
        changed: cnt(collect, function (r) { return r.dp.status === "changed"; }),
        added: cnt(collect, function (r) { return r.dp.status === "added"; }),
        stop: stop.length, stopVoluntary: cnt(stop, function (r) { return r.dp.voluntary; }),
        stopFlagged: cnt(stop, function (r) { return r.dp.euLaw; })
      }
    };
  }

  function profileText(data, s) {
    var t = data.undertakingTypes.filter(function (x) { return x.id === s.u; })[0];
    var bits = [t ? t.label : "Undertaking type not set", "financial year " + s.fy];
    if (s.u === "oth") bits.push("first reporting year " + s.first);
    if (s.u !== "oth" && s.fy === 2026) bits.push({ "2023": "staying on ESRS (2023)", "2026": "applying ESRS (2026) early", "2023-reliefs": "ESRS (2023) plus the eight reliefs" }[s.route]);
    return bits.join(", ");
  }
  function topicsText(data, s) {
    var names = data.standards.filter(function (x) { return s.topics.indexOf(x.code) !== -1; }).map(function (x) { return x.label.replace("ESRS ", "") + " " + x.name; });
    return names.length ? names.join("; ") : "none selected (ESRS 2 only)";
  }

  /** Plain-text result for email and clipboard. full=true adds the list of datapoints that are candidates to stop collecting. */
  function summaryText(data, res, url, full) {
    var c = res.counts, s = res.state, L = [];
    L.push(data.meta.toolName + (s.slice ? " (" + s.slice.replace("ESRS2", "ESRS 2") + " only)" : ""));
    L.push("Profile: " + profileText(data, s));
    L.push("Material topics: " + topicsText(data, s));
    if (res.preview) L.push("Note: you are on ESRS (2023) for financial year 2026, so nothing drops this year. The figures below are what changes when you move to ESRS (2026), shown for financial year 2027.");
    L.push("");
    L.push("To collect under ESRS (2026): " + c.collect + " listed datapoints, each still subject to materiality of the information.");
    L.push("  Kept " + c.kept + ", changed " + c.changed + ", added " + c.added + ".");
    if (c.omitYes || c.omitPartly) L.push("  Phase-in: " + c.omitYes + " may be omitted this year, " + c.omitPartly + " partly.");
    L.push("Candidates to stop collecting: " + c.stop + " datapoints from ESRS (2023) that are no longer listed" + (c.stopVoluntary ? " (" + c.stopVoluntary + " of them were voluntary)" : "") + ".");
    if (c.stopFlagged) L.push("  " + c.stopFlagged + " of these carry an SFDR, Pillar 3, Benchmark or Climate Law tag. Check who else uses them before you stop.");
    L.push("");
    L.push("By standard (collect / stop):");
    res.perStd.forEach(function (p) { L.push("  " + p.label + " " + p.name + ": " + p.collect + " / " + p.stop + (p.selected ? "" : " (not selected)")); });
    if (full && res.stop.length) {
      L.push(""); L.push("Candidates to stop collecting (ESRS 2023 ID, name):");
      res.stop.forEach(function (r) { L.push("  " + r.dp.id + "  " + r.dp.name + (r.dp.voluntary ? " [was voluntary]" : "") + (r.dp.euLaw ? " [" + r.dp.euLaw + "]" : "")); });
    }
    L.push("");
    if (url) L.push("Rebuild this result: " + url);
    L.push("Sources: EFRAG 2026 Draft List of Datapoints (" + data.import.efragListVersion + ", draft) and EFRAG IG 3 (2024); Delegated Regulation (EU) 2026/1563. Rules last checked " + data.meta.lastReviewed + ".");
    L.push(data.legal.short);
    return L.join("\n");
  }

  return { parseTopics: parseTopics, normalizeState: normalizeState, stateToQuery: stateToQuery, queryToState: queryToState, isPreview: isPreview, phaseFor: phaseFor, obligation: obligation, buildResult: buildResult, profileText: profileText, topicsText: topicsText, summaryText: summaryText, FY_MIN: FY_MIN, FY_MAX: FY_MAX };
});

/* Tiny .xlsx writer. Runs in the browser and in Node. No dependencies, no compression (files stay small enough). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NVXXlsx = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var enc = new TextEncoder();
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function col(n) { var s = ""; n++; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }

  // Styles: 0 plain, 1 header (bold, white on navy), 2 wrapped text, 3 title, 4 bold
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="4"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF000140"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000140"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>';

  function sheetXml(sh) {
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (sh.freeze) x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + sh.freeze + '" topLeftCell="A' + (sh.freeze + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    if (sh.widths) x += "<cols>" + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>";
    x += "<sheetData>";
    sh.rows.forEach(function (row, r) {
      x += '<row r="' + (r + 1) + '">';
      row.forEach(function (cell, c) {
        if (cell === null || cell === undefined || cell === "") return;
        var ref = col(c) + (r + 1), s = 0, v = cell;
        if (typeof cell === "object") { s = cell.s || 0; v = cell.f !== undefined ? cell : cell.v; }
        var st = s ? ' s="' + s + '"' : "";
        if (v && typeof v === "object" && v.f !== undefined) x += '<c r="' + ref + '"' + st + "><f>" + esc(v.f) + "</f></c>";
        else if (typeof v === "number") x += '<c r="' + ref + '"' + st + "><v>" + v + "</v></c>";
        else x += '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + "</t></is></c>";
      });
      x += "</row>";
    });
    x += "</sheetData>";
    if (sh.filter) x += '<autoFilter ref="' + sh.filter + '"/>';
    return x + "</worksheet>";
  }

  function zip(files) {
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), raw = enc.encode(f.text), crc = crc32(raw), data = f.deflated || raw, meth = f.deflated ? 8 : 0;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, meth, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, meth, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (n, p) { return n + p.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    var all = parts.concat(central, [new Uint8Array(e.buffer)]);
    var out = new Uint8Array(all.reduce(function (n, p) { return n + p.length; }, 0)), pos = 0;
    all.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }

  /** sheets: [{ name, rows: [[cell]], widths: [n], freeze: n, filter: "A1:F1" }]; cell: string | number | {v, s} | {f, s}. Returns Uint8Array. */
  function build(sheets) { return zip(parts(sheets)); }
  /** Same as build(), but compresses when the browser can (CompressionStream). Returns a Promise of Uint8Array. */
  function buildAsync(sheets) {
    var files = parts(sheets);
    if (typeof CompressionStream === "undefined" || typeof Response === "undefined") return Promise.resolve(zip(files));
    return Promise.all(files.map(function (f) {
      var stream = new Blob([enc.encode(f.text)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      return new Response(stream).arrayBuffer().then(function (b) { f.deflated = new Uint8Array(b); });
    })).then(function () { return zip(files); }, function () { files.forEach(function (f) { delete f.deflated; }); return zip(files); });
  }
  function parts(sheets) {
    var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    var files = [
      { name: "[Content_Types].xml", text: H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>" },
      { name: "_rels/.rels", text: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: "xl/workbook.xml", text: H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>' },
      { name: "xl/_rels/workbook.xml.rels", text: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: "xl/styles.xml", text: STYLES }
    ].concat(sheets.map(function (s, i) { return { name: "xl/worksheets/sheet" + (i + 1) + ".xml", text: sheetXml(s) }; }));
    return files;
  }
  return { build: build, buildAsync: buildAsync, col: col };
});

/* Turns a result into the sheets of the downloadable checklist workbook. Shared by the browser app and the tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./logic.js"));
  else root.NVXWorkbook = factory(root.NVXLogic);
})(typeof self !== "undefined" ? self : this, function (Logic) {
  "use strict";
  var H = function (v) { return { v: v, s: 1 }; }, W = function (v) { return { v: v, s: 2 }; }, B = function (v) { return { v: v, s: 4 }; };

  function makeSheets(data, res, url, done, today) {
    var s = res.state, std = {}, reasons = data.statusRules.reasonLabels;
    data.standards.forEach(function (x) { std[x.code] = x; });
    var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };

    var collectHead = ["Done", "Owner", "Notes", "2026 ID", "Standard", "Disclosure requirement", "DR title", "Paragraph", "Guidance", "Datapoint", "Data type", "Obligation", "Condition set in paragraph", "Breakdown (* = required)", "Other EU law tag", "Change vs 2023", "What changed", "2023 ID(s)", "2023 name(s)", "Phase-in for your profile", "May omit this year"];
    var collect = [collectHead.map(H)].concat(res.collect.map(function (r) {
      var d = r.dp, x = std[d.std];
      return [done && done[d.id] ? "Yes" : "", "", "", d.id, x.label, d.dr, x.drTitles[d.dr] || "", d.para || "", d.ar || "", W(d.name), d.type || "", W(r.obligation), d.condPara || "", W(d.disaggregation || ""), d.euLaw || "",
        cap(d.status), W(d.statusNote || (d.changeReasons || []).map(function (c) { return reasons[c] || c; }).join("; ")), W(r.from.map(function (f) { return f.id; }).join(", ")), W(r.from.map(function (f) { return f.name; }).filter(Boolean).join(" | ")),
        W(r.phase ? r.phase.raw : ""), r.phase ? cap(r.phase.omit) : "No"];
    }));

    var stopHead = ["Decision", "Owner", "Notes", "2023 ID", "Standard", "Disclosure requirement", "Paragraph", "Datapoint", "Data type", "Status in 2023", "Other EU law tag", "Why it is on this list", "Check before you stop"];
    var stop = [stopHead.map(H)].concat(res.stop.map(function (r) {
      var d = r.dp;
      return ["", "", "", d.id, std[d.std].label, d.dr, d.para || "", W(d.name), d.type || "", W(r.was), d.euLaw || "", W(r.why), W(r.check)];
    }));

    var nC = collect.length, nS = stop.length, rng = function (sheet, c, n) { return "'" + sheet + "'!$" + c + "$2:$" + c + "$" + Math.max(n, 2); };
    var sumHead = ["Standard", "Topic", "Selected", "To collect", "Kept", "Changed", "Added", "May omit this year (phase-in)", "Marked done", "Candidates to stop", "Of which voluntary in 2023"];
    var summary = [[{ v: "Summary by standard", s: 3 }], [], sumHead.map(H)];
    res.perStd.forEach(function (p) {
      var q = '"' + p.label + '"', cs = function (colLetter, val) { return { f: "COUNTIFS(" + rng("To collect", "E", nC) + "," + q + "," + rng("To collect", colLetter, nC) + ',"' + val + '")' }; };
      summary.push([p.label, p.name, p.selected ? "Yes" : "No", { f: "COUNTIF(" + rng("To collect", "E", nC) + "," + q + ")" }, cs("P", "Kept"), cs("P", "Changed"), cs("P", "Added"), cs("U", "Yes"), cs("A", "Yes"),
        { f: "COUNTIF(" + rng("Stop collecting", "E", nS) + "," + q + ")" }, { f: "COUNTIFS(" + rng("Stop collecting", "E", nS) + "," + q + "," + rng("Stop collecting", "J", nS) + ',"' + data.obligationLabels.voluntary2023 + '")' }]);
    });
    var first = 4, last = 3 + res.perStd.length;
    summary.push([B("Total"), "", ""].concat(["D", "E", "F", "G", "H", "I", "J", "K"].map(function (c) { return { f: "SUM(" + c + first + ":" + c + last + ")", s: 4 }; })));
    summary.push([]);
    summary.push([W("Counts are formulas over the 'To collect' and 'Stop collecting' sheets, so they follow your edits. Type Yes in the Done column to track progress.")]);

    var readme = [[{ v: data.meta.toolName + ": my datapoint checklist", s: 3 }], [],
      [B("Generated"), today], [B("Profile"), W(Logic.profileText(data, s))], [B("Material topics"), W(Logic.topicsText(data, s))]];
    if (s.slice) readme.push([B("Slice"), std[s.slice].label + " only"]);
    if (url) readme.push([B("Rebuild this result"), url]);
    readme.push([B("Rules last checked"), data.meta.lastReviewed], [B("EFRAG list version"), data.import.efragListVersion + " (draft)"], []);
    if (res.preview) readme.push([B("Read this first"), W("You chose to stay on ESRS (2023) for financial year 2026. Nothing drops out of your collection this year. This workbook shows what changes when you move to ESRS (2026), with phase-ins shown for financial year 2027.")], []);
    readme.push([B("Sheets")], ["To collect", W("Datapoints listed for ESRS 2 and your material topics under ESRS (2026). A listed datapoint is reported only if the information is material (ESRS 1 paragraph 24).")],
      ["Stop collecting", W("Datapoints from ESRS (2023) that are no longer listed. Candidates to stop collecting once you report under ESRS (2026). Read the 'Check before you stop' column.")],
      ["Summary", "Counts by standard."], ["Methodology & assumptions", "How the labels are derived, what could not be confirmed, and sources."], [], [B("Important")]);
    data.legal.long.forEach(function (p) { readme.push(["", W(p)]); });

    var meth = [[{ v: "Methodology & assumptions", s: 3 }], [], [B("How each label is derived")]];
    ["kept", "changed", "added", "removed"].forEach(function (k) { meth.push([cap(k), W(data.statusRules[k])]); });
    meth.push([], [B("Obligation")], ["", W(data.obligationLabels._note)], ["", W("Policy, action and target datapoints (GDR) are disclosed only where you have adopted such policies, actions or targets for a material topic (ESRS 2 paragraphs 38 and 39, as cited in EFRAG's list).")],
      [], [B("Phase-in")], ["", W("The 'Phase-in for your profile' column is EFRAG's text for your undertaking type (ESRS 1 paragraphs 125 to 127). 'May omit this year' compares it with the financial year you chose: Yes, Partly (only part of the datapoint or scope is phased in) or No.")],
      [], [B("Stop collecting")], ["", W("Includes every 2023 datapoint in ESRS 2 and your selected topics that no 2026 datapoint maps to. For environmental topics you did not select, it also includes the non-voluntary 2023 IRO-1 datapoints, which were required whatever the materiality outcome.")],
      [], [B("Could not be confirmed")]);
    data.unconfirmed.forEach(function (u) { meth.push(["", W(u)]); });
    meth.push([], [B("Sources")]);
    data.sources.forEach(function (x) { meth.push([x.primary ? "Primary" : "Cross-check", W(x.title + " (" + x.publisher + "). " + x.url + " Checked " + x.checked + ".")]); });

    return [
      { name: "Read me", rows: readme, widths: [24, 110] },
      { name: "Summary", rows: summary, widths: [12, 34, 10, 12, 10, 10, 10, 18, 12, 14, 16] },
      { name: "To collect", rows: collect, widths: [7, 14, 20, 20, 10, 10, 34, 10, 14, 60, 14, 26, 12, 26, 14, 11, 34, 18, 50, 30, 10], freeze: 1, filter: "A1:U" + nC },
      { name: "Stop collecting", rows: stop, widths: [12, 14, 20, 16, 10, 12, 10, 60, 14, 26, 14, 44, 44], freeze: 1, filter: "A1:M" + nS },
      { name: "Methodology & assumptions", rows: meth, widths: [24, 120] }
    ];
  }
  return { makeSheets: makeSheets };
});

/* Browser app. Everything runs locally: no network calls except loading data.json from this site. */
(function () {
  "use strict";
  var L = window.NVXLogic, X = window.NVXXlsx, WB = window.NVXWorkbook;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var KEY = "nvx-esrs-navigator-v1";
  var store = { get: function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, set: function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode: carry on without saving */ } } };
  var params = new URLSearchParams(location.search);
  if (params.get("embed") === "1") document.documentElement.classList.add("embed");

  /* ---------- filters on the pre-rendered standard pages ---------- */
  $$("[data-filter-for]").forEach(function (box) {
    var scope = document.getElementById(box.getAttribute("data-filter-for")), status = $("select", box), search = $("input", box), out = $("[data-count]", box);
    function run() {
      var st = status.value, q = search.value.trim().toLowerCase(), n = 0;
      $$(".dp", scope).forEach(function (li) {
        var ok = (!st || li.getAttribute("data-status") === st) && (!q || li.textContent.toLowerCase().indexOf(q) !== -1);
        li.hidden = !ok; if (ok) n++;
      });
      $$(".drgroup", scope).forEach(function (g) { g.hidden = !$$(".dp", g).some(function (li) { return !li.hidden; }); });
      out.textContent = n + " shown";
    }
    status.addEventListener("change", run); search.addEventListener("input", run);
  });

  var form = $("#nv-form");
  if (!form) return;
  var out = $("#nv-result"), toast, data = null, mem = store.get(), current = null;
  mem.done = mem.done || {}; mem.saved = mem.saved || [];

  function say(msg) { toast = $("#nv-toast"); if (toast) { toast.textContent = ""; setTimeout(function () { toast.textContent = msg; }, 30); } }
  function copy(text, okMsg) {
    var done = function () { say(okMsg); };
    var fallback = function () { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { say("Copy did not work in this browser. Select the text and copy it by hand."); } ta.remove(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function mail(subject, body) {
    var href = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    var a = document.createElement("a"); a.href = href; if (document.documentElement.classList.contains("embed")) a.target = "_top";
    document.body.appendChild(a); a.click(); a.remove();
    say("Opening your email app. Nothing is sent to Novisto.");
  }
  function linkFor(state) { return location.origin + location.pathname + "?" + L.stateToQuery(state) + "#result"; }

  /* ---------- form <-> state ---------- */
  function readForm() {
    var u = (form.elements.u.value || ""), route = form.elements.route.value || "2026";
    return L.normalizeState({ u: u, fy: $("#nv-fy").value, route: route, first: $("#nv-first").value, topics: $$("input[name=topic]:checked", form).map(function (i) { return i.value; }) }, data);
  }
  function writeForm(s) {
    $$("input[name=u]", form).forEach(function (i) { i.checked = i.value === s.u; });
    $("#nv-fy").value = String(s.fy);
    $$("input[name=route]", form).forEach(function (i) { i.checked = i.value === s.route; });
    if (s.first) $("#nv-first").value = String(s.first);
    $$("input[name=topic]", form).forEach(function (i) { i.checked = s.topics.indexOf(i.value) !== -1; });
    syncForm();
  }
  function syncForm() {
    var u = form.elements.u.value, fy = +$("#nv-fy").value;
    $("#nv-route").hidden = !(u && u !== "oth" && fy === 2026);
    $("#nv-first-wrap").hidden = u !== "oth";
    $$("#nv-fy option").forEach(function (o) { o.disabled = u === "oth" && +o.value < 2027; });
    if (u === "oth" && fy < 2027) $("#nv-fy").value = "2027";
  }

  /* ---------- rendering ---------- */
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  function dpCollect(r) {
    var d = r.dp, reasons = data.statusRules.reasonLabels, id = "t-" + d.id;
    var h = '<li class="dp has-tick"><input type="checkbox" id="' + id + '" data-done="' + esc(d.id) + '"' + (mem.done[d.id] ? " checked" : "") + ' aria-label="Mark ' + esc(d.id) + ' as done">';
    h += '<label class="nm" for="' + id + '">' + esc(d.name) + "</label>";
    h += '<div><span class="badge b-' + d.status + '">' + cap(d.status) + '</span><span class="badge b-cond">' + esc(r.obligation) + "</span>" + (r.phase && r.phase.omit !== "no" ? '<span class="badge b-phase">' + (r.phase.omit === "yes" ? "May omit this year" : "Partly phased in") + "</span>" : "") + "</div>";
    h += '<div class="meta"><code>' + esc(d.id) + "</code> paragraph " + esc(d.para || "n/a") + (d.ar ? ", " + esc(d.ar) : "") + (d.type ? " · " + esc(d.type) : "") + (d.disaggregation ? " · breakdown: " + esc(d.disaggregation) : "") + (d.euLaw ? " · " + esc(d.euLaw) : "") + "</div>";
    if (r.phase && r.phase.omit !== "no") h += '<div class="meta">' + esc(r.phase.text) + "</div>";
    if (d.status === "changed") h += '<div class="was">Changed: ' + esc((d.changeReasons || []).map(function (c) { return reasons[c] || c; }).join("; ")) + ".</div>";
    if (d.statusNote) h += '<div class="was">' + esc(d.statusNote) + "</div>";
    if (r.from.length) h += '<div class="was">2023: ' + r.from.slice(0, 4).map(function (f) { return "<code>" + esc(f.id) + "</code> " + esc(f.name); }).join("; ") + (r.from.length > 4 ? "; and " + (r.from.length - 4) + " more (see the workbook)" : "") + "</div>";
    return h + "</li>";
  }
  function dpStop(r) {
    var d = r.dp;
    return '<li class="dp"><div class="nm">' + esc(d.name) + '</div><div><span class="badge b-removed">No longer listed</span><span class="badge b-cond">' + esc(r.was) + "</span></div>" +
      '<div class="meta"><code>' + esc(d.id) + "</code> " + esc(d.dr) + " paragraph " + esc(d.para || "n/a") + (d.type ? " · " + esc(d.type) : "") + '</div><div class="was">' + esc(r.check) + "</div></li>";
  }
  function groups(rows, itemFn, drTitle) {
    return data.standards.map(function (st) {
      var mine = rows.filter(function (r) { return r.dp.std === st.code; });
      if (!mine.length) return "";
      var h = '<details class="grp"><summary><span>' + esc(st.label + " " + st.name) + '</span><span class="n">' + mine.length + " datapoints</span></summary>", last = null, open = false;
      mine.forEach(function (r) {
        if (r.dp.dr !== last) { if (open) h += "</ul>"; last = r.dp.dr; open = true; h += '<h4 class="drh">' + esc(r.dp.dr + (drTitle && st.drTitles[r.dp.dr] ? " " + st.drTitles[r.dp.dr] : "")) + '</h4><ul class="dps">'; }
        h += itemFn(r);
      });
      return h + "</ul></details>";
    }).join("");
  }
  function doneCount(res) { return res.collect.filter(function (r) { return mem.done[r.dp.id]; }).length; }

  function render(res, focus) {
    current = res;
    var c = res.counts, s = res.state, h = "";
    h += '<h2 id="res-h" tabindex="-1">' + (s.slice ? esc(res.perStd[0] ? res.perStd[0].label + " " + res.perStd[0].name : s.slice) + ": your slice of the checklist" : "Your datapoint checklist") + "</h2>";
    h += '<p class="sub"><strong>Profile:</strong> ' + esc(L.profileText(data, s)) + ".<br><strong>Material topics:</strong> " + esc(L.topicsText(data, s)) + ".</p>";
    if (s.slice) h += '<p class="timing">You are looking at one standard only. <a href="?' + esc(L.stateToQuery(Object.assign({}, s, { slice: "" }))) + '#result">Show the whole checklist</a>.</p>';
    if (res.preview) h += '<p class="timing warn"><strong>Nothing drops this year.</strong> You chose to stay on ESRS (2023) for financial year 2026. What follows is what changes when you move to ESRS (2026), with phase-ins shown for financial year 2027.</p>';
    if (s.u === "w1s" && s.fy >= 2027) h += '<p class="timing warn">Check that you are still in scope. The Omnibus changes to the CSRD narrowed who must report from financial year 2027. That question is outside this tool.</p>';
    h += '<ul class="stats"><li><b>' + c.collect + "</b><span>listed datapoints to collect under ESRS (2026), if material</span></li><li><b>" + c.stop + "</b><span>candidates to stop collecting" + (c.stopVoluntary ? " (" + c.stopVoluntary + " were voluntary)" : "") + "</span></li><li><b>" + (c.changed + c.added) + "</b><span>changed or added: " + c.changed + " changed, " + c.added + " added</span></li><li><b>" + (c.omitYes + c.omitPartly) + "</b><span>phased in this year: " + c.omitYes + " may be omitted, " + c.omitPartly + " partly</span></li></ul>";
    h += '<div class="actions"><button class="btn primary" type="button" data-act="xlsx">Download my checklist (.xlsx)</button><button class="btn" type="button" data-act="copy">Copy results</button><button class="btn" type="button" data-act="link">Copy link to this result</button><button class="btn" type="button" data-act="print">Print or save as PDF</button><button class="btn ghost" type="button" data-act="reset">Start over</button></div>';
    h += '<p class="toast" id="nv-toast" role="status" aria-live="polite"></p>';
    if (!s.slice) {
      h += '<div class="share status"><h3 style="margin-top:0">Send to a colleague</h3><p class="fine">Give a data owner a link that opens only their standard. The link carries your selections, nothing else.</p><div class="row"><div><label class="lbl" for="nv-slice">Their standard</label><select id="nv-slice">' +
        res.perStd.map(function (p) { return '<option value="' + p.code + '">' + esc(p.label + " " + p.name) + "</option>"; }).join("") + '</select></div><button class="btn" type="button" data-act="slice-copy">Copy their link</button><button class="btn" type="button" data-act="slice-email">Email their link</button></div></div>';
    }
    h += "<h3>To collect under ESRS (2026)</h3><p class=\"fine\" id=\"nv-progress\"></p>" + groups(res.collect, dpCollect, true);
    h += "<h3>Candidates to stop collecting</h3><p class=\"fine\">Datapoints from ESRS (2023) that are no longer listed. Stop only once you report under ESRS (2026), and read the check on each line first.</p>" + (res.stop.length ? groups(res.stop, dpStop, false) : '<p class="fine">None for this selection.</p>');
    h += '<p class="fine">' + esc(data.legal.short) + " Rules last checked " + esc(data.meta.lastReviewed) + ".</p>";
    out.innerHTML = h; out.classList.add("done");
    progress();
    if (focus) { var hh = $("#res-h"); hh.focus({ preventScroll: true }); hh.scrollIntoView({ block: "start" }); }
  }
  function progress() { var p = $("#nv-progress"); if (p && current) p.textContent = doneCount(current) + " of " + current.collect.length + " marked done. Ticks are saved in this browser only."; }

  /* ---------- saved checks ---------- */
  function label(s) { return (s.topics.length ? s.topics.join(", ") : "ESRS 2 only") + " · " + L.profileText(data, s); }
  function remember(res) {
    if (res.state.slice) return;
    var q = L.stateToQuery(res.state), text = L.summaryText(data, res, linkFor(res.state), false);
    mem.saved = mem.saved.filter(function (x) { return x.q !== q; });
    mem.saved.unshift({ q: q, label: label(res.state), text: text, at: new Date().toISOString().slice(0, 10) });
    mem.saved = mem.saved.slice(0, 8);
  }
  function renderSaved() {
    var box = $("#nv-saved"), sec = $("#saved");
    sec.hidden = mem.saved.length < 1;
    if (!mem.saved.length) return;
    box.innerHTML = '<ul class="saved">' + mem.saved.map(function (x, i) { return "<li><span><a href=\"?" + esc(x.q) + '#result">' + esc(x.label) + '</a> <span class="fine">' + esc(x.at) + '</span></span><button class="btn ghost" type="button" data-remove="' + i + '" aria-label="Remove check: ' + esc(x.label) + '">Remove</button></li>'; }).join("") + "</ul>";
  }
  function allText() { return mem.saved.map(function (x, i) { return "CHECK " + (i + 1) + " of " + mem.saved.length + "\n" + x.text; }).join("\n\n----------\n\n"); }

  /* ---------- actions ---------- */
  function build(focus) {
    var s = readForm();
    if (!s.u) { $("#nv-err").textContent = "Choose your undertaking type first. It decides which phase-ins apply."; $("input[name=u]", form).focus(); return; }
    $("#nv-err").textContent = "";
    run(s, focus);
  }
  function run(s, focus) {
    var res = L.buildResult(data, s);
    remember(res); mem.state = Object.assign({}, s, { slice: "" }); store.set(mem);
    try { history.replaceState(null, "", "?" + L.stateToQuery(s) + (params.get("embed") === "1" ? "&embed=1" : "") + "#result"); } catch (e) { /* file:// */ }
    render(res, focus); renderSaved();
  }
  function download() {
    var today = new Date().toISOString().slice(0, 10);
    X.buildAsync(WB.makeSheets(data, current, linkFor(current.state), mem.done, today)).then(function (bytes) {
    var blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "ESRS 2026 datapoint checklist " + (current.state.slice || current.state.topics.join("-") || "ESRS2") + " " + today + ".xlsx";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    say("Checklist downloaded. It was built in your browser.");
    });
  }
  out.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b || !current) return;
    var act = b.getAttribute("data-act"), s = current.state, url = linkFor(s);
    if (act === "xlsx") download();
    if (act === "email") mail("My ESRS (2026) datapoint checklist", L.summaryText(data, current, url, false));
    if (act === "copy") copy(L.summaryText(data, current, url, true), "Results copied.");
    if (act === "link") copy(url, "Link copied. It rebuilds this result from the address alone.");
    if (act === "print") { $$("details.grp", out).forEach(function (d) { d.open = true; }); window.print(); }
    if (act === "reset") { form.reset(); syncForm(); current = null; mem.state = null; store.set(mem); out.classList.remove("done"); out.innerHTML = '<p class="res-wait">Choose your profile and material topics, then build your checklist.</p>'; try { history.replaceState(null, "", location.pathname + (params.get("embed") === "1" ? "?embed=1" : "")); } catch (e2) { /* ignore */ } $("#nv-form-h").scrollIntoView(); $("input[name=u]", form).focus(); }
    if (act === "slice-copy" || act === "slice-email") {
      var code = $("#nv-slice").value, st = data.standards.filter(function (x) { return x.code === code; })[0], link = linkFor(Object.assign({}, s, { slice: code }));
      if (act === "slice-copy") copy(link, "Link for " + st.label + " copied.");
      else mail(st.label + " datapoints under ESRS (2026): your slice", "Here is the " + st.label + " (" + st.name + ") part of our ESRS (2026) datapoint checklist: what to collect and what we can probably stop collecting.\n\n" + link + "\n\n" + data.legal.short);
    }
  });
  out.addEventListener("change", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-done"); if (!id) return;
    if (e.target.checked) mem.done[id] = 1; else delete mem.done[id];
    store.set(mem); progress();
  });
  window.addEventListener("beforeprint", function () { $$("details.grp", out).forEach(function (d) { d.open = true; }); });
  $("#saved").addEventListener("click", function (e) {
    var r = e.target.closest("[data-remove]"), a = e.target.closest("[data-saved]");
    if (r) { mem.saved.splice(+r.getAttribute("data-remove"), 1); store.set(mem); renderSaved(); }
    if (!a) return;
    var act = a.getAttribute("data-saved"), st = $("#nv-saved-toast");
    var tell = function (m) { st.textContent = ""; setTimeout(function () { st.textContent = m; }, 30); };
    if (act === "email") { mail("My ESRS (2026) datapoint checks (" + mem.saved.length + ")", allText()); tell("Opening your email app. If it cuts a long message short, use Copy all instead."); }
    if (act === "copy") { copy(allText(), ""); tell("All checks copied as one summary."); }
    if (act === "clear") { mem.saved = []; mem.done = {}; store.set(mem); renderSaved(); progress(); $$("input[data-done]", out).forEach(function (i) { i.checked = false; }); }
  });
  form.addEventListener("change", syncForm);
  form.addEventListener("submit", function (e) { e.preventDefault(); build(true); });

  /* ---------- start ---------- */
  fetch("data.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    data = d;
    var fromUrl = L.queryToState(location.search, data);
    if (fromUrl.has) {
      writeForm(fromUrl.state);
      if (fromUrl.state.u) run(fromUrl.state, location.hash === "#result");
      else { var n = $("#nv-dma"); n.hidden = false; n.textContent = (fromUrl.state.from === "dma-starter" ? "Material topics loaded from your Double Materiality Starter result: " : "Material topics loaded from your link: ") + L.topicsText(data, fromUrl.state) + ". Choose your undertaking type to finish."; }
    } else if (mem.state && mem.state.u) { var s = L.normalizeState(mem.state, data); writeForm(s); run(s, false); }
    else syncForm();
    renderSaved();
    $("#nv-build").disabled = false;
  }).catch(function () { out.innerHTML = '<p class="res-wait">The datapoint file did not load. Reload the page, or browse the standards below.</p>'; });
})();
