/* Framework Crosswalk: calculations. Shared by the browser and by the tests. No dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CrosswalkCalc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function counts(status, a) { return status === "depends" ? !!a.count_depends : status === "full" || status === "partial"; }

  // One item, given the frameworks selected. Returns the asks and the reuse arithmetic.
  function itemStats(item, selected, a, weights) {
    var asking = [];
    selected.forEach(function (fw) {
      var c = item.asks[fw];
      if (c && counts(c.status, a)) asking.push({ fw: fw, status: c.status });
    });
    var n = asking.length, full = asking.filter(function (x) { return x.status === "full"; }).length;
    var H = a.hours_per_item, e = a.reuse_effort_pct / 100, wOther = weights.partial;
    var fullExtra = full > 0 ? full - 1 : 0;
    var otherExtra = n === 0 ? 0 : (full > 0 ? n - full : n - 1);
    var repeats = fullExtra * weights.full + otherExtra * wOther;
    var without = n * H;
    var withReuse = n === 0 ? 0 : H + H * (fullExtra * (1 - weights.full * (1 - e)) + otherExtra * (1 - wOther * (1 - e)));
    return { item: item, asking: asking, asks: n, full: full, repeats: repeats, hoursWithout: without, hoursWith: withReuse };
  }

  function compute(data, selected, a) {
    var weights = data.meta.weights;
    selected = data.frameworks.map(function (f) { return f.id; }).filter(function (id) { return selected.indexOf(id) >= 0; });
    var per = data.items.map(function (it) { return itemStats(it, selected, a, weights); });
    var total = 0, distinct = 0, repeats = 0, hw = 0, hr = 0;
    per.forEach(function (p) { total += p.asks; if (p.asks > 0) distinct++; repeats += p.repeats; hw += p.hoursWithout; hr += p.hoursWith; });
    var perFw = {}, unique = {};
    selected.forEach(function (fw) { perFw[fw] = { asks: 0, shared: 0, unique: 0 }; unique[fw] = []; });
    per.forEach(function (p) {
      p.asking.forEach(function (x) {
        perFw[x.fw].asks++;
        if (p.asks > 1) perFw[x.fw].shared++; else { perFw[x.fw].unique++; unique[x.fw].push(p.item); }
      });
    });
    var matrix = {};
    selected.forEach(function (ra) {
      matrix[ra] = {};
      selected.forEach(function (cb) {
        var ofA = 0, both = 0;
        per.forEach(function (p) {
          var hasA = p.asking.some(function (x) { return x.fw === ra; }), hasB = p.asking.some(function (x) { return x.fw === cb; });
          if (hasA) { ofA++; if (hasB) both++; }
        });
        matrix[ra][cb] = { shared: both, of: ofA, pct: ofA ? both / ofA : 0 };
      });
    });
    var saved = hw - hr;
    return {
      selected: selected, perItem: per, totalAsks: total, distinctItems: distinct, repeatAsks: repeats,
      reusableShare: total ? repeats / total : 0, hoursWithout: hw, hoursWith: hr, hoursSaved: saved,
      savedShare: hw ? saved / hw : 0, costSaved: saved * a.hourly_cost, perFramework: perFw, unique: unique, matrix: matrix
    };
  }

  // Pair statistics for the pre-rendered pair pages. Counts every ask, including sector-dependent ones.
  function pair(data, a, b) {
    var both = [], onlyA = [], onlyB = [];
    data.items.forEach(function (it) {
      var ca = it.asks[a], cb = it.asks[b];
      if (ca && cb) both.push(it); else if (ca) onlyA.push(it); else if (cb) onlyB.push(it);
    });
    var na = both.length + onlyA.length, nb = both.length + onlyB.length;
    return { both: both, onlyA: onlyA, onlyB: onlyB, countA: na, countB: nb, pctA: na ? both.length / na : 0, pctB: nb ? both.length / nb : 0 };
  }

  function minConfidence(x, y) { var o = ["low", "medium", "high"]; return o[Math.min(o.indexOf(x), o.indexOf(y))]; }

  function daysBetween(isoA, isoB) { return Math.round((Date.parse(isoB + "T00:00:00Z") - Date.parse(isoA + "T00:00:00Z")) / 86400000); }

  return { compute: compute, pair: pair, itemStats: itemStats, minConfidence: minConfidence, daysBetween: daysBetween, counts: counts };
});

/* Minimal .xlsx writer and the crosswalk workbook. Shared by the browser export and the build. No dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CrosswalkXlsx = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var enc = new TextEncoder();
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xffffffff; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) { // stored, no compression
    var parts = [], central = [], offset = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var head = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push({ name: name, crc: crc, size: data.length, offset: offset });
      offset += head.length + name.length + data.length;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function (c) {
      var h = [].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset));
      parts.push(new Uint8Array(h), c.name); cdSize += h.length + c.name.length;
    });
    parts.push(new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(central.length), u16(central.length), u32(cdSize), u32(cdStart), u16(0))));
    var len = parts.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(len), pos = 0;
    parts.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); }
  function col(n) { var s = ""; n++; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }
  // Styles: 0 normal, 1 header, 2 input, 3 percent, 4 wrapped text, 5 title, 6 number 1dp, 7 input percent, 8 money, 9 bold
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.0"/><numFmt numFmtId="165" formatCode="#,##0"/></numFmts><fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF0000FF"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF000140"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000140"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="9" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>';
  function sheetXml(sh) {
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    if (sh.freeze) x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + sh.freeze + '" topLeftCell="A' + (sh.freeze + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    if (sh.widths) x += "<cols>" + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>";
    x += "<sheetData>";
    sh.rows.forEach(function (row, r) {
      if (!row || !row.length) return;
      x += '<row r="' + (r + 1) + '">';
      row.forEach(function (c, i) {
        if (c === null || c === undefined || c === "") return;
        if (typeof c !== "object") c = { v: c };
        var ref = col(i) + (r + 1), s = c.s ? ' s="' + c.s + '"' : "";
        if (c.f) x += '<c r="' + ref + '"' + s + (typeof c.v === "string" ? ' t="str"' : "") + "><f>" + esc(c.f) + "</f>" + (c.v !== undefined ? "<v>" + esc(c.v) + "</v>" : "") + "</c>";
        else if (typeof c.v === "number") x += '<c r="' + ref + '"' + s + "><v>" + c.v + "</v></c>";
        else x += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(c.v) + "</t></is></c>";
      });
      x += "</row>";
    });
    return x + "</sheetData></worksheet>";
  }
  function workbook(sheets) {
    var files = [
      { name: "[Content_Types].xml", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>" },
      { name: "_rels/.rels", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: "xl/workbook.xml", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>' },
      { name: "xl/_rels/workbook.xml.rels", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: "xl/styles.xml", text: STYLES }
    ];
    sheets.forEach(function (s, i) { files.push({ name: "xl/worksheets/sheet" + (i + 1) + ".xml", text: sheetXml(s) }); });
    return zip(files);
  }

  var LABEL = { full: "Full", partial: "Partial", depends: "Depends" };
  // Builds the full crosswalk workbook. `selected` and `a` (assumptions) set the starting values; every result is a live formula.
  function build(data, selected, a, result, pairFn, link) {
    var F = data.frameworks, n = data.items.length, first = 2, last = n + 1;
    var H = function (v) { return { v: v, s: 1 }; }, W = function (v) { return { v: v, s: 4 }; };
    var fwById = {}; F.forEach(function (f) { fwById[f.id] = f; });
    var srcById = {}; data.sources.forEach(function (s) { srcById[s.id] = s; });
    var topicName = {}; data.topics.forEach(function (t) { topicName[t.id] = t.name; });
    var c0 = 3, cA = col(c0), cZ = col(c0 + F.length - 1); // status columns D..L
    var sel = "Result!$B$5:$" + col(F.length) + "$5";

    var readme = { name: "README", widths: [120], rows: [
      [{ v: "Framework Crosswalk: collect once, report to many", s: 5 }],
      [W("Free tool from the Novisto App Center. Sources last checked: " + data.meta.last_reviewed + ". Data version " + data.meta.version + ".")],
      [W(link ? "Link to this result: " + link : "Tool: " + data.meta.site_url + "/")],
      [],
      [{ v: "What is in this workbook", s: 9 }],
      [W("Result: your selection and assumptions (yellow cells are inputs, change them freely) and the headline numbers, all as formulas.")],
      [W("Matrix: the " + n + " data items against the nine frameworks, with the per-item arithmetic.")],
      [W("Mappings: one row per data item and framework, with the reference, source, confidence, whether the identifier was checked on the review date, and notes. This is the raw data.")],
      [W("Pairs: overlap between each pair of frameworks, with the published interoperability source and a confidence level.")],
      [W("Sources: every document the mappings rest on. Unconfirmed: what could not be confirmed on the review date.")],
      [W("Methodology & Assumptions: how each number is derived, and what is data, assumption or estimate.")],
      [],
      [{ v: "Important", s: 9 }]
    ].concat(data.legal.full.map(function (p) { return [W(p)]; })) };

    var res = { name: "Result", widths: [58, 16, 16, 16, 16, 16, 16, 16, 16, 16], rows: [] };
    res.rows[0] = [{ v: "Your result", s: 5 }];
    res.rows[2] = [{ v: "Frameworks you answer (1 = yes, 0 = no). Change these to test another mix.", s: 9 }];
    res.rows[3] = [H("Framework")].concat(F.map(function (f) { return H(f.short); }));
    res.rows[4] = ["Selected"].concat(F.map(function (f) { return { v: selected.indexOf(f.id) >= 0 ? 1 : 0, s: 2 }; }));
    res.rows[6] = [{ v: "Assumptions (yours to change)", s: 9 }];
    res.rows[7] = ["Hours to collect, check and approve one data item for one framework", { v: a.hours_per_item, s: 2 }, "Assumption"];
    res.rows[8] = ["Effort still needed when reusing an item for another framework", { v: a.reuse_effort_pct / 100, s: 7 }, "Assumption"];
    res.rows[9] = ["Loaded cost per hour (" + a.currency + ")", { v: a.hourly_cost, s: 2 }, "Assumption"];
    res.rows[10] = ["Count asks that depend on sector or materiality (1 = yes, 0 = no)", { v: a.count_depends ? 1 : 0, s: 2 }, "Assumption"];
    res.rows[11] = ["Weight of a partial or sector-dependent match as a repeat", { v: data.meta.weights.partial, s: 2 }, "Assumption"];
    res.rows[13] = [{ v: "Results (formulas)", s: 9 }];
    var R = result;
    res.rows[14] = ["Total asks across the selected frameworks", { f: "SUM(Matrix!M" + first + ":M" + last + ")", v: R.totalAsks, s: 8 }, "Calculated from data"];
    res.rows[15] = ["Distinct data items behind those asks", { f: 'COUNTIF(Matrix!M' + first + ":M" + last + ',">0")', v: R.distinctItems, s: 8 }, "Calculated from data"];
    res.rows[16] = ["Repeat asks (weighted)", { f: "SUM(Matrix!O" + first + ":O" + last + ")", v: R.repeatAsks, s: 6 }, "Calculated from data"];
    res.rows[17] = ["Reusable share of asks", { f: "IF(B15=0,0,B17/B15)", v: R.reusableShare, s: 3 }, "Calculated from data"];
    res.rows[18] = ["Hours a year if every ask is answered from scratch", { f: "SUM(Matrix!P" + first + ":P" + last + ")", v: R.hoursWithout, s: 8 }, "Estimate"];
    res.rows[19] = ["Hours a year if each item is collected once and reused", { f: "SUM(Matrix!Q" + first + ":Q" + last + ")", v: R.hoursWith, s: 8 }, "Estimate"];
    res.rows[20] = ["Hours saved a year", { f: "B19-B20", v: R.hoursSaved, s: 8 }, "Estimate"];
    res.rows[21] = ["Cost saved a year (" + a.currency + ")", { f: "B21*B10", v: R.costSaved, s: 8 }, "Estimate"];
    res.rows[23] = [W(data.legal.short)];

    var mx = { name: "Matrix", freeze: 1, widths: [26, 40, 50].concat(F.map(function () { return 11; }), [8, 8, 10, 12, 12]), rows: [] };
    mx.rows.push([H("Topic"), H("Data item"), H("What is asked, in plain words")].concat(F.map(function (f) { return H(f.short); }), [H("Asks"), H("Full asks"), H("Repeats (weighted)"), H("Hours, from scratch"), H("Hours, with reuse")]));
    data.items.forEach(function (it, i) {
      var r = i + 2, rng = cA + r + ":" + cZ + r, p = R.perItem[i];
      var row = [topicName[it.topic], W(it.name), W(it.description)].concat(F.map(function (f) { return it.asks[f.id] ? LABEL[it.asks[f.id].status] : ""; }));
      row.push({ f: 'SUMPRODUCT(((' + rng + '="Full")+(' + rng + '="Partial")+(' + rng + '="Depends")*Result!$B$11)*' + sel + ")", v: p.asks });
      row.push({ f: 'SUMPRODUCT((' + rng + '="Full")*' + sel + ")", v: p.full });
      row.push({ f: "IF(M" + r + "=0,0,IF(N" + r + ">0,(N" + r + "-1)+Result!$B$12*(M" + r + "-N" + r + "),Result!$B$12*(M" + r + "-1)))", v: p.repeats, s: 6 });
      row.push({ f: "M" + r + "*Result!$B$8", v: p.hoursWithout, s: 6 });
      row.push({ f: "IF(M" + r + "=0,0,Result!$B$8*(1+IF(N" + r + ">0,(N" + r + "-1)*Result!$B$9+(M" + r + "-N" + r + ")*(1-Result!$B$12*(1-Result!$B$9)),(M" + r + "-1)*(1-Result!$B$12*(1-Result!$B$9)))))", v: p.hoursWith, s: 6 });
      mx.rows.push(row);
    });

    var mp = { name: "Mappings", freeze: 1, widths: [26, 40, 20, 10, 44, 12, 12, 44, 60], rows: [[H("Topic"), H("Data item"), H("Framework"), H("Match"), H("Reference (number or topic name only)"), H("Confidence"), H("Identifier checked on review date"), H("Source"), H("Note")]] };
    data.items.forEach(function (it) {
      F.forEach(function (f) {
        var c = it.asks[f.id]; if (!c) return;
        mp.rows.push([topicName[it.topic], W(it.name), f.name, LABEL[c.status], W(c.reference), c.confidence, c.identifier_checked ? "Yes" : "No", W(srcById[c.source] ? srcById[c.source].title : c.source), W(c.note || "")]);
      });
    });

    var pr = { name: "Pairs", freeze: 1, widths: [22, 22, 10, 10, 10, 12, 12, 12, 60, 70], rows: [[H("Framework A"), H("Framework B"), H("Items both ask"), H("Items A asks"), H("Items B asks"), H("Share of A also in B"), H("Share of B also in A"), H("Confidence"), H("Published sources"), H("Note")]] };
    data.pairs.forEach(function (p, i) {
      var s = pairFn(data, p.a, p.b), r = i + 2;
      pr.rows.push([fwById[p.a].name, fwById[p.b].name, s.both.length, s.countA, s.countB, { f: "IF(D" + r + "=0,0,C" + r + "/D" + r + ")", v: s.pctA, s: 3 }, { f: "IF(E" + r + "=0,0,C" + r + "/E" + r + ")", v: s.pctB, s: 3 }, p.confidence, W(p.sources.map(function (id) { return srcById[id] ? srcById[id].title : id; }).join("; ")), W(p.note)]);
    });

    var so = { name: "Sources", freeze: 1, widths: [60, 30, 12, 16, 70, 70], rows: [[H("Title"), H("Publisher"), H("Date"), H("Type"), H("Link"), H("Note")]] };
    data.sources.forEach(function (s) { so.rows.push([W(s.title), W(s.publisher), s.date, s.type, W(s.url), W(s.note)]); });

    var un = { name: "Unconfirmed", widths: [140], rows: [[{ v: "What we could not confirm on " + data.meta.last_reviewed, s: 5 }]].concat(data.unconfirmed.map(function (u) { return [W(u)]; })) };

    var me = { name: "Methodology & Assumptions", widths: [34, 110], rows: [
      [{ v: "Methodology and assumptions", s: 5 }],
      [{ v: "Data item", s: 9 }, W("One fact a company collects, such as Scope 1 emissions or collective bargaining coverage. The crosswalk has " + n + " of them. It is not a list of every datapoint in every framework.")],
      [{ v: "Ask", s: 9 }, W("One framework wanting one data item. 'Full' means the framework asks for the item directly. 'Partial' means it asks for something close or only part of it. 'Depends' means it asks only in some sectors or only if the matter is material.")],
      [{ v: "Total asks", s: 9 }, W("Count of asks across the selected frameworks (Matrix column M). Actual data: read from the mappings.")],
      [{ v: "Repeat asks", s: 9 }, W("For each data item, every ask after the first is a repeat. A full match counts 1. A partial or sector-dependent match counts by the weight on the Result sheet, 0.5 by default (Matrix column O). The weight is an assumption.")],
      [{ v: "Reusable share", s: 9 }, W("Repeat asks divided by total asks. A share of the asks in this crosswalk, not of each framework's full datapoint list.")],
      [{ v: "Hours from scratch", s: 9 }, W("Total asks multiplied by hours per item. Estimate built on an assumption.")],
      [{ v: "Hours with reuse", s: 9 }, W("First ask for an item costs the full hours. Each repeat costs hours x (1 - match weight x (1 - reuse effort)). Estimate built on assumptions.")],
      [{ v: "Hours and cost saved", s: 9 }, W("Hours from scratch minus hours with reuse, then multiplied by the hourly cost. Estimates. They are not benchmarks and say nothing about any product.")],
      [{ v: "Default assumptions", s: 9 }, W("Hours per item " + data.meta.default_assumptions.hours_per_item + ", reuse effort " + data.meta.default_assumptions.reuse_effort_pct + "%, hourly cost " + data.meta.default_assumptions.hourly_cost + ". These are placeholders chosen by the authors, with no survey behind them. Replace them with your own.")],
      [{ v: "Pair overlap", s: 9 }, W("For frameworks A and B: items both ask for, divided by items A asks for. Every match type counts as one.")],
      [{ v: "Confidence", s: 9 }, W("High: the reference was read from the primary source or a mapping published by the framework owner. Medium: the reference is to the right requirement, but the detail was not confirmed or the official mapping describes an earlier version. Low: our own reading, with no published mapping.")],
      [{ v: "Identifier checked", s: 9 }, W("Yes means the requirement, paragraph or question number was seen in a primary source on the review date. It does not mean the wording was compared line by line.")],
      [{ v: "Sources", s: 9 }, W("Listed on the Sources sheet. ISSB and SASB text is copyrighted, so requirements are referred to by number or topic name only.")],
      [{ v: "Exclusions and limits", s: 9 }, W("No sector-specific datapoints beyond one placeholder row. No scoring or weighting used by raters. ESRS (2026) is mapped at Disclosure Requirement level. See the Unconfirmed sheet.")],
      [{ v: "Legal", s: 9 }, W(data.legal.short)]
    ] };
    return workbook([readme, res, mx, mp, pr, so, un, me]);
  }
  return { build: build, workbook: workbook };
});

/* Framework Crosswalk: browser app. No tracking, no network calls. State lives in the URL and in localStorage. */
(function () {
  "use strict";
  var D = JSON.parse(document.getElementById("xw-data").textContent);
  var C = window.CrosswalkCalc, KEY = "novisto-framework-crosswalk-v1";
  var $ = function (id) { return document.getElementById(id); };
  var FW = {}; D.frameworks.forEach(function (f) { FW[f.id] = f; });
  var SRC = {}; D.sources.forEach(function (s) { SRC[s.id] = s; });
  var DEF = D.meta.default_assumptions;
  var state = { f: [], a: clone(DEF) }, result = null;
  var params = new URLSearchParams(location.search);
  if (params.get("embed") === "1") document.documentElement.classList.add("embed");

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n, dp) { return Number(n).toLocaleString("en-US", { maximumFractionDigits: dp || 0, minimumFractionDigits: dp || 0 }); }
  function pct(x) { return Math.round(x * 100) + "%"; }
  function money(n) { return state.a.currency + num(Math.round(n)); }
  function store(patch) { try { var s = JSON.parse(localStorage.getItem(KEY) || "{}"); Object.keys(patch).forEach(function (k) { s[k] = patch[k]; }); localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  function clampNum(v, lo, hi, d) { v = parseFloat(v); if (!isFinite(v)) return d; return Math.min(hi, Math.max(lo, v)); }
  function say(m) { var s = $("status"); s.textContent = ""; setTimeout(function () { s.textContent = m; }, 30); clearTimeout(say.t); say.t = setTimeout(function () { s.textContent = ""; }, 8000); }

  /* ---- state <-> URL ---- */
  function fromParams(p) {
    var st = { f: [], a: clone(DEF) };
    (p.get("f") || "").split(",").forEach(function (id) { if (FW[id] && st.f.indexOf(id) < 0) st.f.push(id); });
    if (p.has("h")) st.a.hours_per_item = clampNum(p.get("h"), 0.1, 200, DEF.hours_per_item);
    if (p.has("r")) st.a.reuse_effort_pct = clampNum(p.get("r"), 0, 100, DEF.reuse_effort_pct);
    if (p.has("c")) st.a.hourly_cost = clampNum(p.get("c"), 0, 100000, DEF.hourly_cost);
    if (p.has("p")) st.a.people = Math.round(clampNum(p.get("p"), 1, 10000, DEF.people));
    if (p.has("cur")) st.a.currency = String(p.get("cur")).slice(0, 4).replace(/[<>&"]/g, "");
    if (p.has("d")) st.a.count_depends = p.get("d") !== "0";
    return st;
  }
  function query(st) {
    var q = new URLSearchParams();
    q.set("f", st.f.join(","));
    if (st.a.hours_per_item !== DEF.hours_per_item) q.set("h", st.a.hours_per_item);
    if (st.a.reuse_effort_pct !== DEF.reuse_effort_pct) q.set("r", st.a.reuse_effort_pct);
    if (st.a.hourly_cost !== DEF.hourly_cost) q.set("c", st.a.hourly_cost);
    if (st.a.people !== DEF.people) q.set("p", st.a.people);
    if (st.a.currency !== DEF.currency) q.set("cur", st.a.currency);
    if (!st.a.count_depends) q.set("d", "0");
    return q.toString().replace(/%2C/g, ",");
  }
  function base() { return location.protocol === "file:" ? location.href.split("?")[0].split("#")[0] : D.meta.site_url.replace(/\/$/, "") + "/"; }
  function link(st) { return base() + "?" + query(st || state); }

  /* ---- inputs ---- */
  function readInputs() {
    state.f = Array.prototype.filter.call(document.querySelectorAll('input[name="fw"]'), function (i) { return i.checked; }).map(function (i) { return i.value; });
    state.a.hours_per_item = clampNum($("a_hours").value, 0.1, 200, DEF.hours_per_item);
    state.a.reuse_effort_pct = clampNum($("a_reuse").value, 0, 100, DEF.reuse_effort_pct);
    state.a.hourly_cost = clampNum($("a_cost").value, 0, 100000, DEF.hourly_cost);
    state.a.people = Math.round(clampNum($("a_people").value, 1, 10000, DEF.people));
    state.a.currency = $("a_cur").value;
    state.a.count_depends = $("a_dep").checked;
  }
  function writeInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="fw"]'), function (i) { i.checked = state.f.indexOf(i.value) >= 0; });
    $("a_hours").value = state.a.hours_per_item; $("a_reuse").value = state.a.reuse_effort_pct; $("a_cost").value = state.a.hourly_cost;
    $("a_people").value = state.a.people; $("a_dep").checked = !!state.a.count_depends;
    var cur = $("a_cur"); if (!Array.prototype.some.call(cur.options, function (o) { return o.value === state.a.currency; })) state.a.currency = DEF.currency; cur.value = state.a.currency;
  }

  /* ---- rendering ---- */
  function bucket(p) { return p >= 0.8 ? 5 : p >= 0.6 ? 4 : p >= 0.4 ? 3 : p >= 0.2 ? 2 : 1; }
  function badge(c) { return c.status === "full" ? "" : ' <span class="tag ' + c.status + '">' + (c.status === "partial" ? "partial" : "depends") + "</span>"; }
  function conf(c) { return '<span class="conf ' + c.confidence + '" title="Confidence: ' + c.confidence + (c.identifier_checked ? ". Identifier checked " + D.meta.last_reviewed : ". Identifier not re-checked on the review date") + '">' + c.confidence + (c.identifier_checked ? " ✓" : "") + "</span>"; }

  function render() {
    var n = state.f.length;
    $("count").textContent = n === 0 ? "Nothing ticked yet." : n + " of " + D.frameworks.length + " ticked.";
    $("results").hidden = n < 2; $("hint").hidden = n >= 2;
    if (n < 2) { $("hint").textContent = n === 1 ? "Tick at least one more. Overlap needs two or more frameworks." : "Tick two or more frameworks to see the overlap."; result = null; return; }
    var R = result = C.compute(D, state.f, state.a), names = R.selected.map(function (id) { return FW[id].short; });
    $("r_headline").innerHTML = "<b>" + pct(R.reusableShare) + "</b> of the asks from " + (n === 2 ? "these two" : "these " + n) + " are repeats: data you could collect once and reuse.";
    $("r_sub").textContent = num(R.totalAsks) + " asks across " + names.join(", ") + " come down to " + num(R.distinctItems) + " distinct data items in this crosswalk.";
    $("t_asks").textContent = num(R.totalAsks); $("t_items").textContent = num(R.distinctItems);
    $("t_share").textContent = pct(R.reusableShare); $("t_hours").textContent = num(Math.round(R.hoursSaved));
    $("bar_fill").style.width = Math.round(R.reusableShare * 100) + "%";

    // heatmap (reworked 15 Dec 2026: direction in the labels, a sentence for every cell)
    var say = function (ra, cb) { var m = R.matrix[ra][cb]; return "Answer " + FW[cb].short + " and you already hold " + (m.shared === m.of ? "all " + m.of : m.shared + " of the " + m.of) + " items " + FW[ra].short + " asks for (" + pct(m.pct) + ")."; };
    var h = '<caption>How much of each framework another one already covers</caption><thead><tr><th scope="col"><span class="sr">Framework</span></th>' + R.selected.map(function (id) { return '<th scope="col"><small>also asked by</small>' + esc(FW[id].short) + "</th>"; }).join("") + "</tr></thead><tbody>";
    R.selected.forEach(function (ra) {
      h += '<tr><th scope="row">' + esc(FW[ra].short) + "<small>asks for " + R.matrix[ra][ra].of + " items</small></th>";
      R.selected.forEach(function (cb) {
        var m = R.matrix[ra][cb];
        if (ra === cb) h += '<td class="hm self" aria-hidden="true">–</td>';
        else h += '<td class="hm b' + bucket(m.pct) + '" tabindex="0" data-ra="' + esc(ra) + '" data-cb="' + esc(cb) + '" title="' + esc(say(ra, cb)) + '"><span class="sr">' + esc(say(ra, cb)) + " </span>" + pct(m.pct) + "<small>" + m.shared + " item" + (m.shared === 1 ? "" : "s") + "</small></td>";
      });
      h += "</tr>";
    });
    $("heatmap").innerHTML = h + "</tbody>";
    var box = document.getElementById("hm-read");
    if (!box) { box = document.createElement("div"); box.id = "hm-read"; box.setAttribute("aria-live", "polite"); var host = $("heatmap").closest(".scroll,.tablewrap,.tw") || $("heatmap"); host.parentNode.insertBefore(box, host.nextSibling); }
    var pairs = []; R.selected.forEach(function (ra) { R.selected.forEach(function (cb) { if (ra !== cb) pairs.push([ra, cb, R.matrix[ra][cb].pct]); }); });
    if (R.selected.length < 2) box.innerHTML = "";
    else if (R.selected.length === 2) box.innerHTML = pairs.map(function (p) { return "<p>" + esc(say(p[0], p[1])) + "</p>"; }).join("");
    else { pairs.sort(function (x, y) { return y[2] - x[2]; }); box.innerHTML = '<p><strong>Biggest overlaps</strong></p>' + pairs.slice(0, 3).map(function (p) { return "<p>" + esc(say(p[0], p[1])) + "</p>"; }).join("") + '<p class="hint">Select any cell to read it in words.</p>'; }
    if (!$("heatmap").getAttribute("data-wired")) {
      $("heatmap").setAttribute("data-wired", "1");
      var pick = function (e) { var td = e.target.closest && e.target.closest("td.hm[data-ra]"); if (!td) return; if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; if (e.type === "keydown") e.preventDefault();
        [].forEach.call($("heatmap").querySelectorAll("td.pick"), function (x) { x.classList.remove("pick"); }); td.classList.add("pick");
        document.getElementById("hm-read").innerHTML = "<p>" + esc(td.getAttribute("title")) + "</p>"; };
      $("heatmap").addEventListener("click", pick); $("heatmap").addEventListener("keydown", pick);
    }

    // hours
    $("h_without").textContent = num(Math.round(R.hoursWithout)); $("h_with").textContent = num(Math.round(R.hoursWith));
    $("h_saved").textContent = num(Math.round(R.hoursSaved)); $("h_cost").textContent = money(R.costSaved);
    $("h_formula").textContent = num(R.totalAsks) + " asks × " + state.a.hours_per_item + " h = " + num(Math.round(R.hoursWithout)) + " h from scratch. With reuse, the first ask for each of the " + num(R.distinctItems) + " items costs " + state.a.hours_per_item + " h and each full repeat costs " + state.a.reuse_effort_pct + "% of that. Partial and sector-dependent repeats are treated as half reusable.";

    // unique asks
    var u = "";
    R.selected.forEach(function (id) {
      var list = R.unique[id];
      u += '<div class="ucard"><h4>' + esc(FW[id].name) + ' <span class="pill">' + list.length + "</span></h4>";
      u += list.length ? "<ul>" + list.map(function (it) { var c = it.asks[id]; return "<li><b>" + esc(it.name) + "</b>" + badge(c) + '<br><span class="ref">' + esc(c.reference) + "</span> " + conf(c) + "</li>"; }).join("") + "</ul>" : "<p class=\"muted\">Nothing in this crosswalk is asked for by " + esc(FW[id].short) + " alone, given the others you ticked.</p>";
      u += "</div>";
    });
    $("unique").innerHTML = u;

    // detail by topic
    var d = "";
    D.topics.forEach(function (t) {
      var rows = R.perItem.filter(function (p) { return p.item.topic === t.id && p.asks > 0; });
      if (!rows.length) return;
      var rep = rows.filter(function (p) { return p.asks > 1; }).length;
      d += "<details><summary><span>" + esc(t.name) + '</span><span class="muted">' + rows.length + " items, " + rep + " asked more than once</span></summary><div class=\"scroll\" tabindex=\"0\" role=\"region\" aria-label=\"" + esc(t.name) + ' mappings"><table class="xw"><thead><tr><th scope="col">Data item</th>' + R.selected.map(function (id) { return '<th scope="col">' + esc(FW[id].short) + "</th>"; }).join("") + "</tr></thead><tbody>";
      rows.sort(function (x, y) { return y.asks - x.asks; }).forEach(function (p) {
        d += '<tr><th scope="row">' + esc(p.item.name) + '<span class="desc">' + esc(p.item.description) + "</span></th>";
        R.selected.forEach(function (id) {
          var c = p.item.asks[id];
          if (!c || !C.counts(c.status, state.a)) d += '<td class="none"><span class="sr">Not asked</span><span aria-hidden="true">·</span></td>';
          else d += "<td><span class=\"ref\">" + esc(c.reference) + "</span>" + badge(c) + "<br>" + conf(c) + (c.note ? '<details class="note"><summary>Note</summary>' + esc(c.note) + " Source: " + esc(SRC[c.source] ? SRC[c.source].title : c.source) + ".</details>" : "") + "</td>";
        });
        d += "</tr>";
      });
      d += "</tbody></table></div></details>";
    });
    $("detail").innerHTML = d;

    // brief for leadership
    var top = R.perItem.filter(function (p) { return p.asks > 1; }).sort(function (x, y) { return y.asks - x.asks; }).slice(0, 8);
    $("brief").innerHTML = '<p class="eyebrow">One-page brief</p><h2>The same sustainability data is being asked for ' + (R.totalAsks ? (R.totalAsks / R.distinctItems).toFixed(1) : "0") + " times over</h2><p>We answer " + esc(names.join(", ")) + ". Across them we face <b>" + num(R.totalAsks) + " asks</b> that come down to <b>" + num(R.distinctItems) + " distinct data items</b>. <b>" + pct(R.reusableShare) + "</b> of those asks could be answered from data collected once.</p>" +
      '<div class="brief-grid"><div><span>' + num(Math.round(R.hoursWithout)) + '</span>hours a year answering each ask from scratch</div><div><span>' + num(Math.round(R.hoursWith)) + '</span>hours a year collecting once and reusing</div><div><span>' + num(Math.round(R.hoursSaved)) + "</span>hours a year saved, about " + esc(money(R.costSaved)) + "</div></div>" +
      "<h3>Asked for most often</h3><ul>" + top.map(function (p) { return "<li><b>" + esc(p.item.name) + "</b>: " + p.asking.map(function (x) { return esc(FW[x.fw].short); }).join(", ") + "</li>"; }).join("") + "</ul>" +
      "<h3>Assumptions behind the hours</h3><p>" + state.a.hours_per_item + " hours to collect, check and approve one data item for one framework. " + state.a.reuse_effort_pct + "% of that effort still needed when an item is reused. " + esc(state.a.currency) + num(state.a.hourly_cost) + " loaded cost per hour. These are our own estimates and should be checked with the team.</p>" +
      '<p class="muted">Counts are shares of a ' + D.items.length + "-item crosswalk built from public interoperability material, sources last checked " + D.meta.last_reviewed + ". Result link: " + esc(link()) + "</p><p class=\"legal-s\">" + esc(D.legal.short) + "</p>";

    // links that carry the result
    var ptime = Math.min(70, Math.max(0, Math.round(R.savedShare * 100 / 5) * 5));
    var kq = new URLSearchParams({ rate: state.a.hourly_cost, core_n: state.a.people, core_h: Math.round(R.hoursWithout / state.a.people), p_time: ptime, cur: state.a.currency, from: "framework-crosswalk" });
    $("kit").href = D.meta.links.champions_kit + "?" + kq.toString();
    $("kit_note").textContent = "Opens with " + state.a.people + " people at " + num(Math.round(R.hoursWithout / state.a.people)) + " hours each, " + state.a.currency + state.a.hourly_cost + " an hour and " + ptime + "% time saved.";
    $("colleague").href = "mailto:?subject=" + encodeURIComponent("How much of our sustainability reporting overlaps") + "&body=" + encodeURIComponent("I ran our frameworks (" + names.join(", ") + ") through a free crosswalk. " + pct(R.reusableShare) + " of the asks could reuse data we already collect.\n\nSee the result and change the assumptions:\n" + link() + "\n\n" + D.legal.short);
  }

  function textResult(st, R) {
    var a = st.a, names = R.selected.map(function (id) { return FW[id].name; }), L = [];
    L.push("Frameworks: " + names.join(", "));
    L.push("- " + num(R.totalAsks) + " asks come down to " + num(R.distinctItems) + " distinct data items.");
    L.push("- " + pct(R.reusableShare) + " of asks could reuse data collected once.");
    L.push("- Hours a year: " + num(Math.round(R.hoursWithout)) + " from scratch, " + num(Math.round(R.hoursWith)) + " with reuse, " + num(Math.round(R.hoursSaved)) + " saved (about " + a.currency + num(Math.round(R.costSaved)) + ").");
    L.push("- Assumptions: " + a.hours_per_item + " h per item per framework, " + a.reuse_effort_pct + "% effort on reuse, " + a.currency + a.hourly_cost + " per hour" + (a.count_depends ? "" : ", sector-dependent asks left out") + ".");
    var pairs = [];
    R.selected.forEach(function (x, i) { R.selected.slice(i + 1).forEach(function (y) { pairs.push(FW[x].short + " and " + FW[y].short + ": " + R.matrix[x][y].shared + " shared items"); }); });
    if (pairs.length <= 10) L.push("- Overlap by pair: " + pairs.join("; ") + ".");
    R.selected.forEach(function (id) { var u = R.unique[id]; if (u.length) L.push("- Only " + FW[id].short + " asks for: " + u.slice(0, 6).map(function (it) { return it.name; }).join("; ") + (u.length > 6 ? "; and " + (u.length - 6) + " more" : "") + "."); });
    L.push("Link: " + link(st));
    return L.join("\n");
  }
  function wrap(body) {
    return "FRAMEWORK CROSSWALK (Novisto App Center)\nRun on " + new Date().toISOString().slice(0, 10) + ". Sources last checked " + D.meta.last_reviewed + ". Shares are of a " + D.items.length + "-item crosswalk, not of each full framework.\n\n" + body + "\n\n" + D.legal.short;
  }
  function copy(text, okMsg) {
    function fallback() { var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} document.body.removeChild(t); say(ok ? okMsg : "Could not copy automatically. Use Print or save as PDF instead."); }
    try { navigator.clipboard.writeText(text).then(function () { say(okMsg); }, fallback); } catch (e) { fallback(); }
  }
  function mail(subject, body) {
    var enc = encodeURIComponent(body);
    if (enc.length > 1800) { copy(body, "The result was copied. A draft is opening in your mail app: paste the text into it."); enc = encodeURIComponent("[The result was copied to your clipboard. Paste it here.]"); }
    else say("Opening a draft in your own mail app. Add your address and send. If nothing opens, use Copy results.");
    location.href = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + enc;
  }

  /* ---- saved results ---- */
  function saved() { return load().saved || []; }
  function renderSaved() {
    var s = saved(), box = $("saved");
    box.hidden = s.length === 0; if (!s.length) return;
    $("saved_list").innerHTML = s.map(function (x, i) {
      var st = fromParams(new URLSearchParams(x.q)), R = C.compute(D, st.f, st.a);
      return "<li><a href=\"?" + esc(x.q) + '">' + esc(R.selected.map(function (id) { return FW[id].short; }).join(" + ")) + "</a><span>" + pct(R.reusableShare) + " reusable, " + num(Math.round(R.hoursSaved)) + ' h saved</span><button type="button" class="linkbtn" data-remove="' + i + '" aria-label="Remove this saved result">Remove</button></li>';
    }).join("");
  }
  function allText() {
    return wrap(saved().map(function (x, i) { var st = fromParams(new URLSearchParams(x.q)); return "RESULT " + (i + 1) + "\n" + textResult(st, C.compute(D, st.f, st.a)); }).join("\n\n"));
  }

  function update(push) {
    readInputs(); render();
    store({ current: query(state) });
    if (push !== false && location.protocol !== "file:") { try { history.replaceState(null, "", state.f.length ? "?" + query(state) + (document.documentElement.classList.contains("embed") ? "&embed=1" : "") : location.pathname); } catch (e) {} }
  }

  /* ---- events ---- */
  $("form").addEventListener("input", function () { update(); });
  $("form").addEventListener("change", function () { update(); });
  $("form").addEventListener("submit", function (e) { e.preventDefault(); });
  $("all").addEventListener("click", function () { Array.prototype.forEach.call(document.querySelectorAll('input[name="fw"]'), function (i) { i.checked = true; }); update(); });
  $("reset_assump").addEventListener("click", function () { state.a = clone(DEF); writeInputs(); update(); say("Assumptions are back to the starting values."); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act],[data-remove]"); if (!b) return;
    if (b.dataset.remove !== undefined) { var s = saved(); s.splice(+b.dataset.remove, 1); store({ saved: s }); renderSaved(); return; }
    var act = b.dataset.act;
    if (act === "start-over") { state = { f: [], a: clone(DEF) }; writeInputs(); update(); $("form").scrollIntoView({ behavior: "smooth" }); say("Cleared. Saved results are kept until you clear them."); return; }
    if (act === "email-all") return mail("My framework crosswalk results", allText());
    if (act === "copy-all") return copy(allText(), "All saved results copied.");
    if (act === "clear-all") { store({ saved: [] }); renderSaved(); return say("Saved results cleared."); }
    if (!result) return;
    if (act === "email") mail("My framework crosswalk result", wrap(textResult(state, result)));
    if (act === "copy") copy(wrap(textResult(state, result)), "Result copied. Paste it into an email, a document or a chat.");
    if (act === "link") copy(link(), "Link copied. Whoever opens it sees this result.");
    if (act === "print") { document.body.classList.remove("print-brief"); window.print(); }
    if (act === "brief") { document.body.classList.add("print-brief"); window.print(); setTimeout(function () { document.body.classList.remove("print-brief"); }, 500); }
    if (act === "keep") { var s2 = saved(), q = query(state); if (!s2.some(function (x) { return x.q === q; })) s2.push({ q: q }); store({ saved: s2.slice(-12) }); renderSaved(); say("Kept. Change the ticks to compare another mix."); $("saved").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    if (act === "xlsx") {
      var bytes = window.CrosswalkXlsx.build(D, state.f, state.a, result, C.pair, link());
      var url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })), a = document.createElement("a");
      a.href = url; a.download = "Framework Crosswalk - " + result.selected.map(function (id) { return FW[id].short; }).join(" ") + " - " + D.meta.last_reviewed + ".xlsx"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000); say("Workbook downloaded. It is built in your browser. Nothing was uploaded.");
    }
  });
  var reopen = [];
  window.addEventListener("beforeprint", function () { reopen = []; Array.prototype.forEach.call(document.querySelectorAll("#detail > details, .faq details"), function (d) { if (!d.open) { d.open = true; reopen.push(d); } }); });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-brief"); reopen.forEach(function (d) { d.open = false; }); });

  /* ---- start ---- */
  if (params.has("f")) state = fromParams(params);
  else { var cur = load().current; if (cur) state = fromParams(new URLSearchParams(cur)); }
  writeInputs(); update(false); renderSaved();
})();
