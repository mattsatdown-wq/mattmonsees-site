// ONE EDITABLE FILE for all content: criteria, weights, RFP questions, must-haves, demo scenarios,
// reference questions, FAQs, sources and legal text. After editing, run `node build.js`.
var RFPD = {
  meta: {
    // Change baseUrl when the site moves to a novisto.com subdomain. Everything else follows.
    baseUrl: "https://mattmonsees.com/work/novisto-apps/esg-rfp-builder",
    name: "ESG software RFP and vendor scorecard builder",
    short: "RFP and scorecard builder",
    checked: "2026-12-12",
    checkedText: "12 December 2026",
    hub: "https://mattmonsees.com/work/novisto-apps",
    novisto: "https://novisto.com",
    demo: "https://novisto.com/lp/book-a-demo",
    line: "Novisto is AI-powered sustainability management software for ESG reporting, carbon, risk and performance."
  },

  legal: {
    full: "General information only. This tool and everything it produces, including RFP text, question lists, weights and scores, is not legal, procurement, regulatory, accounting or other professional advice, and no advisor-client relationship is created. You are responsible for checking every output, adapting it to your organisation and its procurement rules, and verifying each vendor's claims yourself. Novisto gives no warranty that the content is accurate, complete or current and, to the fullest extent the law allows, accepts no liability for decisions made using it.",
    vendor: "Novisto sells sustainability software and may be one of the vendors you assess. The criteria and suggested weights come from the public sources listed on each page, and you can change every one of them.",
    privacy: "Your answers stay in your browser. Novisto does not receive or store them.",
    short: "General information only, not legal or procurement advice. You are responsible for verifying this output and every vendor claim. Novisto gives no warranty and accepts no liability. Novisto sells sustainability software and may be a vendor you assess."
  },

  // ---------- Scope modules ----------
  modules: [
    { id: "core", name: "ESG data collection and reporting", fixed: true },
    { id: "carbon", name: "Carbon accounting (Scope 1, 2 and 3)", on: true },
    { id: "dma", name: "Double materiality and risk (impacts, risks, opportunities)" },
    { id: "sup", name: "Supplier and value chain data" },
    { id: "xbrl", name: "Digital tagging (XBRL)" },
    { id: "bench", name: "Targets, analytics and benchmarking", on: true },
    { id: "ai", name: "AI features", on: true }
  ],

  frameworks: ["CSRD / ESRS", "IFRS S1 and S2 (ISSB)", "GRI", "SASB", "CDP", "EcoVadis", "TCFD", "California SB 253 / SB 261", "UK SRS", "Australia AASB S2", "S&P Global CSA"],

  drivers: [
    ["law", "A reporting rule that applies to us", "meet mandatory sustainability reporting requirements with data that can be assured"],
    ["requests", "Customer, investor and ratings requests", "answer customer, investor and ratings requests from one set of governed data"],
    ["carbon", "Carbon accounting and reduction", "measure emissions reliably and plan reductions"],
    ["replace", "Replacing a platform we have outgrown", "replace our current platform with one that covers our full scope"],
    ["first", "Moving off spreadsheets", "move sustainability data out of spreadsheets into a system of record"]
  ],
  entities: [["1-5", "1 to 5"], ["6-25", "6 to 25"], ["26-100", "26 to 100"], ["100+", "More than 100"]],
  contributors: [["<25", "Fewer than 25"], ["25-100", "25 to 100"], ["100-500", "100 to 500"], ["500+", "More than 500"]],
  assurance: [["none", "No assurance planned", "No external assurance is planned at present."], ["limited", "Limited assurance", "Our disclosures are, or will be, subject to limited assurance."], ["reasonable", "Reasonable assurance", "Our disclosures are, or will be, subject to reasonable assurance."], ["unsure", "Not sure yet", "Assurance requirements are still being confirmed. Vendors should assume assurance will be required."]],
  regions: ["European Union", "United Kingdom", "United States", "Canada", "Middle East", "Asia-Pacific", "No requirement"],

  // ---------- Weight presets (multipliers on the base weights, then scaled to 100) ----------
  presets: [
    { id: "balanced", name: "Balanced", note: "A neutral starting point.", m: {} },
    { id: "assurance", name: "Assurance first", note: "Your data will be checked by an auditor.", m: { au: 1.6, dq: 1.2, se: 1.2 } },
    { id: "firstyear", name: "First mandatory report", note: "You need to get a first compliant report out.", m: { fw: 1.4, rp: 1.4, im: 1.5, cf: 1.2 } },
    { id: "multi", name: "Many frameworks and questionnaires", note: "You answer several standards and customer requests.", m: { fw: 1.7, cf: 1.3, an: 1.2 } },
    { id: "carbon", name: "Carbon first", note: "Emissions depth matters most.", m: { ca: 2, "in": 1.3, dq: 1.1 } },
    { id: "cost", name: "Tight budget", note: "Three-year cost carries more weight.", m: { co: 2, im: 1.2 } }
  ],

  // ---------- Evaluation categories ----------
  // w = suggested base weight (sums to 100 with every module on). mod = only used when that module is in scope.
  cats: [
    { id: "dq", name: "Data collection and quality", w: 13,
      why: "The report sits downstream of a data problem. Most of the effort goes into getting numbers from people who do not use the platform every day.",
      strong: ["Occasional contributors can submit without training or a full licence", "Automatic variance and range checks you can tune yourself", "Estimates and gaps are flagged and stay visible through to the report"],
      flags: ["Bulk spreadsheet upload is the main route in", "Each new data source needs paid vendor work", "No answer on mid-year acquisitions or ownership changes"] },
    { id: "au", name: "Audit trail, controls and assurance", w: 13,
      why: "Three in four of the largest companies had at least some sustainability disclosures assured in 2024 (IFAC, AICPA and CIMA). Auditors expect the traceability they get for financial data.",
      strong: ["Any figure opens to its source, evidence, method, owner and approvals", "Change log that nobody, including the vendor, can edit", "Named assurance engagements completed on data held in the platform"],
      flags: ["Audit trail shown on slides, not in the product", "Approvals can be skipped by an administrator", "Auditor access costs extra or needs an export"] },
    { id: "fw", name: "Framework coverage and upkeep", w: 9,
      why: "Standards keep changing. What matters is who updates the mappings, how fast, and whether you pay for it.",
      strong: ["Dated record of recent standard updates and how long each took", "One data point feeds several frameworks without re-entry", "You can add your own questionnaire without vendor work"],
      flags: ["A long logo list with no version numbers", "Framework updates billed as projects", "Templates still on a superseded version"] },
    { id: "ca", name: "Carbon accounting", w: 8, mod: "carbon",
      why: "Emissions figures draw the most scrutiny and are the most often restated.",
      strong: ["Full calculation visible behind every figure, including factor source and version", "Location-based and market-based Scope 2", "Supplier-specific data can replace spend-based estimates over time"],
      flags: ["Calculations done by the vendor's team outside the platform", "Factor library with no update dates", "No way to recalculate prior years when a method changes"] },
    { id: "ma", name: "Materiality and risk", w: 5, mod: "dma",
      why: "Running the assessment and merely storing its result are different capabilities. Ask which one you are buying.",
      strong: ["Assessment runs in the platform with scoring, thresholds and stakeholder input", "Each scoring decision is recorded with who made it", "Material topics link to the disclosures they trigger"],
      flags: ["Imports a finished assessment only", "A template you fill in by hand", "No route to refresh next year without starting again"] },
    { id: "rp", name: "Reporting and disclosure output", w: 7,
      why: "Figures that are copied into a document by hand are where errors and version problems start.",
      strong: ["Figures in the text stay linked to the data", "Review, comments and sign-off inside the platform", "Clear answer on digital tagging: native, named partner or not offered"],
      flags: ["Report writing happens in exported files", "Tagging described as 'on the roadmap'", "Custom templates need vendor services"] },
    { id: "an", name: "Targets, analytics and benchmarking", w: 4, mod: "bench",
      why: "Compliance is the floor. Leadership will ask whether targets are on track, using the same numbers you disclose.",
      strong: ["Targets tracked on the disclosure dataset, not a copy", "Non-specialists can build a dashboard", "Benchmark sources and dates are stated"],
      flags: ["Analytics is a separate product or licence", "Benchmark data of unknown origin or age"] },
    { id: "cf", name: "Configurability and ease of use", w: 7,
      why: "A platform your team cannot change becomes a consulting contract. One contributors avoid becomes shelfware.",
      strong: ["Your admins add a metric, a site or a role without a statement of work", "A new contributor submits data in minutes", "Permissions by entity, topic and data point"],
      flags: ["Every change is scoped and billed", "The demo is always driven by the vendor's specialist", "Heavy training needed for occasional users"] },
    { id: "in", name: "Integrations and data architecture", w: 5,
      why: "The data outlasts the tool. You need it to flow in from source systems and out again on the day you leave.",
      strong: ["Documented API for reading and writing", "Full export of data, evidence and logs at any time, at no charge", "One data model across modules"],
      flags: ["Modules that came from acquisitions and do not share data", "Connectors priced per integration with no list", "Export only on request through support"] },
    { id: "se", name: "Security and privacy", w: 5,
      why: "Information security, data residency and legal review are what delay timelines. Bring them in early.",
      strong: ["Current SOC 2 Type II report or ISO/IEC 27001 certificate that covers this product", "Choice of hosting region with a published sub-processor list", "Single sign-on and multi-factor authentication included in the price"],
      flags: ["Certificate covers the cloud host, not the vendor", "Security documents only after signature", "Single sign-on sold as an add-on"] },
    { id: "im", name: "Implementation, support and expertise", w: 7,
      why: "Implementation and advisory work can cost more than the licence. Ask who does it, how long it takes and what your team must give.",
      strong: ["A dated plan with your team's hours stated", "References live for a full reporting cycle", "Access to people who have done sustainability reporting themselves"],
      flags: ["Timeline quoted without seeing your data", "Delivery handed to a partner you have not met", "Methodology questions go to a general help desk"] },
    { id: "vv", name: "Vendor stability and roadmap", w: 4,
      why: "This market is consolidating. If your platform is bought or retired, you migrate on someone else's timetable.",
      strong: ["Open about ownership, funding and customer numbers", "A dated roadmap and a record of what shipped on time", "Written terms for what happens to your data after a sale or wind-down"],
      flags: ["Recent or pending acquisition with no product plan", "Roadmap with no dates", "Analyst badges without the report behind them"] },
    { id: "ai", name: "AI features and safeguards", w: 3, mod: "ai",
      why: "AI can speed up drafting and gap analysis. In a disclosure you sign, every AI output needs a source and a person approving it.",
      strong: ["AI outputs cite their sources", "A person approves before anything reaches a disclosure", "Clear statement that your data does not train models"],
      flags: ["AI features that exist only in a demo environment", "No log of AI-generated content", "Vague answer on where data is processed"] },
    { id: "co", name: "Cost over three years", w: 10,
      why: "Compare the full three-year cost: subscription, implementation, services and the work your own team still does.",
      strong: ["Complete three-year price table", "Stated cap on renewal increases", "A list of what customers usually pay for beyond the quote"],
      flags: ["First-year discount with no renewal terms", "Services 'to be scoped later'", "Price rises with every entity, user or framework added"] }
  ],

  // ---------- RFP question library ----------
  // c:1 = included in the short version. mod = only when that module is in scope.
  reqs: [
    // Data collection and quality
    { id: "DQ1", cat: "dq", c: 1, t: "List every way data can enter the platform (manual entry, file upload, API, pre-built connectors, surveys). For each, state whether your services team is needed to set it up." },
    { id: "DQ2", cat: "dq", c: 1, t: "How do occasional contributors, such as site managers or HR and procurement staff, submit data? Do they need a paid licence or training?" },
    { id: "DQ3", cat: "dq", c: 1, t: "Which automatic checks run on submitted data (change against prior periods, units, ranges, missing values)? Can we set the thresholds ourselves?" },
    { id: "DQ4", cat: "dq", t: "How are reminders, escalations and overdue requests handled, and what can a coordinator see about progress across the organisation?" },
    { id: "DQ5", cat: "dq", c: 1, t: "How does the platform model our structure: entities, sites, ownership percentages and consolidation approach? What happens when we acquire or sell a business mid-year?" },
    { id: "DQ6", cat: "dq", t: "How is historical data imported, how many prior years can be loaded, and can supporting evidence be loaded with it?" },
    { id: "DQ7", cat: "dq", t: "How are estimates, proxies and data gaps recorded so that they stay visible in reports?" },
    { id: "DQ8", cat: "dq", t: "How are narrative disclosures collected, reviewed and versioned alongside the numbers?" },
    { id: "DQ9", cat: "dq", mod: "sup", c: 1, t: "How is data requested from suppliers, validated and tracked? What does a supplier need in order to respond, and what does it cost them?" },
    // Audit trail
    { id: "AU1", cat: "au", c: 1, t: "For any reported figure, show the full trail: source, attached evidence, method, factors applied, who entered it, who changed it, who approved it, and when." },
    { id: "AU2", cat: "au", c: 1, t: "Describe the approval workflow options (number of levels, separation of duties, delegation). Can anyone bypass an approval?" },
    { id: "AU3", cat: "au", c: 1, t: "Can the change log be edited or deleted by an administrator or by your own staff?" },
    { id: "AU4", cat: "au", t: "How is a reporting period locked? How are corrections to locked data made and disclosed?" },
    { id: "AU5", cat: "au", c: 1, t: "What access do external assurance providers get (read-only role, sampling, evidence export), and is there a charge?" },
    { id: "AU6", cat: "au", t: "Which internal control features are included (control library, control testing, sign-off attestations)? How do they relate to COSO's guidance on internal control over sustainability reporting?" },
    { id: "AU7", cat: "au", t: "Name assurance providers that have completed limited or reasonable assurance engagements on data held in your platform, with examples we can verify." },
    // Frameworks
    { id: "FW1", cat: "fw", c: 1, t: "For each framework listed in the scope section, state whether it is supported today and which version is live." },
    { id: "FW2", cat: "fw", c: 1, t: "When a standard changes, who updates the content and mappings, how soon after publication, and is this included in the subscription? Give the dates of your last three updates." },
    { id: "FW3", cat: "fw", c: 1, t: "Show how one data point maps to several frameworks so that it is collected once and reused." },
    { id: "FW4", cat: "fw", t: "How do you handle differences between frameworks on the same topic, such as boundaries, units and definitions?" },
    { id: "FW5", cat: "fw", t: "How are customer and ratings questionnaires (for example CDP, EcoVadis, S&P Global CSA and investor requests) answered from data already in the platform?" },
    { id: "FW6", cat: "fw", t: "Can we add our own framework or custom questionnaire without your services team?" },
    // Carbon
    { id: "CA1", cat: "ca", c: 1, t: "Which Scope 1, 2 and 3 categories can be calculated in the platform, and by which methods (spend-based, activity-based, supplier-specific, hybrid)?" },
    { id: "CA2", cat: "ca", c: 1, t: "Which emission factor libraries are included and how often are they updated? Can we add or override a factor, with a record of the reason?" },
    { id: "CA3", cat: "ca", t: "Does Scope 2 cover both location-based and market-based methods, including contractual instruments?" },
    { id: "CA4", cat: "ca", c: 1, t: "Can a user see the full calculation behind any emissions figure, including the factor, its source and its version?" },
    { id: "CA5", cat: "ca", t: "When factors or methods change, how are prior years recalculated? How is a base-year recalculation policy supported?" },
    { id: "CA6", cat: "ca", mod: "sup", t: "How is supplier-specific emissions data requested, validated and used in place of estimates?" },
    { id: "CA7", cat: "ca", t: "Has the calculation engine been independently reviewed against the GHG Protocol? By whom, and when?" },
    { id: "CA8", cat: "ca", t: "What target-setting and reduction-planning features exist (pathways, scenario modelling, tracking of initiatives)?" },
    // Materiality
    { id: "MA1", cat: "ma", c: 1, t: "Can a double materiality assessment be run inside the platform (impact and financial scoring, thresholds, stakeholder input), or does the platform only import results produced elsewhere?" },
    { id: "MA2", cat: "ma", c: 1, t: "How are impacts, risks and opportunities documented, scored and linked to the disclosures they trigger?" },
    { id: "MA3", cat: "ma", t: "How is stakeholder input collected and evidenced?" },
    { id: "MA4", cat: "ma", c: 1, t: "Is every scoring decision recorded with who made it and why, in a form an assurance provider can review?" },
    { id: "MA5", cat: "ma", t: "How is the assessment refreshed in later years without starting again?" },
    { id: "MA6", cat: "ma", t: "How do sustainability risks connect to an enterprise risk register or climate risk analysis?" },
    // Reporting
    { id: "RP1", cat: "rp", c: 1, t: "How are reports produced: written in the platform, exported to Word, Excel or PDF, or both? Do figures in the text stay linked to the underlying data?" },
    { id: "RP2", cat: "rp", mod: "xbrl", c: 1, t: "Is digital tagging (XBRL or inline XBRL) built in, delivered through a named partner, or not available? State any extra cost." },
    { id: "RP3", cat: "rp", c: 1, t: "How are review comments, versions and sign-off handled on a draft report?" },
    { id: "RP4", cat: "rp", t: "Can we build our own report and questionnaire templates?" },
    { id: "RP5", cat: "rp", t: "Which languages are supported for the interface and for report output?" },
    { id: "RP6", cat: "rp", t: "How can we share selected data with customers, investors or lenders in a controlled way?" },
    // Analytics
    { id: "AN1", cat: "an", c: 1, t: "How are targets set and tracked, and do they use the same data as our disclosures?" },
    { id: "AN2", cat: "an", t: "Which dashboards are included, and can non-specialists build their own?" },
    { id: "AN3", cat: "an", c: 1, t: "Is peer or sector benchmarking available? Where does the benchmark data come from and how current is it?" },
    { id: "AN4", cat: "an", t: "Can data be sent to our business intelligence tools?" },
    // Configurability
    { id: "CF1", cat: "cf", c: 1, t: "Which of these can our own administrators do without a statement of work: add a metric, change a data entry form, add a site, restructure the entity hierarchy, add a user role, build a report?" },
    { id: "CF2", cat: "cf", c: 1, t: "When your services team is needed for a configuration change, what does a typical change cost and how long does it take?" },
    { id: "CF3", cat: "cf", c: 1, t: "How long does it take a new contributor to submit their first data, and what training do they need?" },
    { id: "CF4", cat: "cf", t: "How are roles and permissions defined (by entity, topic, data point)?" },
    { id: "CF5", cat: "cf", t: "Describe accessibility conformance (for example the WCAG level met) and use on mobile devices." },
    { id: "CF6", cat: "cf", t: "What do your customers' administrators find hardest to do without your help?" },
    // Integrations
    { id: "IN1", cat: "in", c: 1, t: "Which pre-built connectors exist for the systems listed in the scope section, and which are included in the price?" },
    { id: "IN2", cat: "in", t: "Describe your API: what can be read and written, documentation, rate limits and authentication." },
    { id: "IN3", cat: "in", c: 1, t: "Can we export all our data, evidence and audit logs at any time, in an open format, at no charge?" },
    { id: "IN4", cat: "in", c: 1, t: "Is the product one platform or several acquired products? Which modules share a single data model?" },
    { id: "IN5", cat: "in", t: "Is the service multi-tenant on a single version? Describe your release cycle, which upgrades are mandatory and how much notice customers get." },
    { id: "IN6", cat: "in", t: "How are failed releases detected and rolled back, and what recovery time should we expect?" },
    // Security
    { id: "SE1", cat: "se", c: 1, t: "Provide your current SOC 2 Type II report or ISO/IEC 27001 certificate, with its scope and date." },
    { id: "SE2", cat: "se", c: 1, t: "Where is our data hosted and processed, including backups and sub-processors? Can we choose the region?" },
    { id: "SE3", cat: "se", t: "Describe encryption in transit and at rest, and how keys are managed." },
    { id: "SE4", cat: "se", c: 1, t: "Do you support single sign-on, multi-factor authentication and automated user provisioning? Are they included in the price?" },
    { id: "SE5", cat: "se", t: "How often is penetration testing done? Share the latest summary." },
    { id: "SE6", cat: "se", t: "State your recovery time and recovery point objectives, and when disaster recovery was last tested." },
    { id: "SE7", cat: "se", c: 1, t: "How do you meet the data protection law that applies to us: data processing agreement, sub-processor list and breach notification times?" },
    // Implementation
    { id: "IM1", cat: "im", c: 1, t: "Provide an implementation plan for our scope: phases, duration, the hours needed from our team, and the roles on yours." },
    { id: "IM2", cat: "im", c: 1, t: "Who delivers implementation: your own staff or a partner? If a partner, name them and state how many of their staff are certified on your product." },
    { id: "IM3", cat: "im", c: 1, t: "What subject expertise (reporting standards, carbon accounting, assurance) can we call on, and is it included or billed?" },
    { id: "IM4", cat: "im", t: "Describe support: hours, languages, channels, response targets, and whether we get a named contact." },
    { id: "IM5", cat: "im", t: "How is existing data migrated, validated and reconciled against our last published report?" },
    { id: "IM6", cat: "im", t: "What training do administrators and contributors receive, and what does later training cost?" },
    { id: "IM7", cat: "im", c: 1, t: "Provide three customer references of similar size or sector that have been live for at least one full reporting cycle." },
    { id: "IM8", cat: "im", t: "What is the median time from contract to first report for customers like us, and how do you measure it?" },
    // Vendor
    { id: "VV1", cat: "vv", c: 1, t: "Summarise ownership, funding, headcount and the number of live customers for this product." },
    { id: "VV2", cat: "vv", c: 1, t: "Has the company or product been acquired or merged in the past three years, or is a transaction pending? What changed for customers?" },
    { id: "VV3", cat: "vv", c: 1, t: "Share your roadmap for the next 12 months with dates. What share of last year's roadmap shipped on time?" },
    { id: "VV4", cat: "vv", t: "What happens to our data and service if you are acquired or stop offering the product?" },
    { id: "VV5", cat: "vv", t: "Which independent analyst evaluations include the product? Provide the report, not only the badge." },
    { id: "VV6", cat: "vv", t: "What is your annual customer retention rate, and how is it calculated?" },
    // AI
    { id: "AI1", cat: "ai", c: 1, t: "List the AI features available to customers today, excluding roadmap items, and what each one does." },
    { id: "AI2", cat: "ai", c: 1, t: "For AI-generated text or figures, can users see the sources? Is approval by a person enforced before the output is used in a disclosure?" },
    { id: "AI3", cat: "ai", c: 1, t: "Which models and providers are used, where is data processed, and is our data used to train models?" },
    { id: "AI4", cat: "ai", t: "How are AI outputs logged for audit?" },
    { id: "AI5", cat: "ai", t: "Can an administrator switch AI features off?" },
    // Cost
    { id: "CO1", cat: "co", c: 1, t: "Complete a three-year price table: subscription by module, users and entities; implementation; training; support; connectors; digital tagging; auditor access." },
    { id: "CO2", cat: "co", c: 1, t: "What triggers a price increase (users, entities, data volume, frameworks, modules)? What is the cap on renewal increases?" },
    { id: "CO3", cat: "co", c: 1, t: "List what customers like us commonly pay for that is not in this quote." },
    { id: "CO4", cat: "co", t: "Describe contract length options, termination rights and help with exit." },
    { id: "CO5", cat: "co", t: "For customers like us, what is the typical first-year ratio of services to subscription?" }
  ],

  // ---------- Must-haves (pass or fail) ----------
  gates: [
    { id: "g-sec", t: "Current SOC 2 Type II report or ISO/IEC 27001 certificate covering this product", on: true },
    { id: "g-trail", t: "Complete audit trail on every data point", on: true },
    { id: "g-exit", t: "Full export of our data, evidence and logs on exit at no extra charge", on: true },
    { id: "g-fw", t: "Supports the current version of every framework marked as required in our scope", on: true },
    { id: "g-region", t: "Data hosted in our required region" },
    { id: "g-sso", t: "Single sign-on and multi-factor authentication" },
    { id: "g-dpa", t: "Meets the data protection law that applies to us and signs a data processing agreement" },
    { id: "g-refs", t: "Three references live for at least one full reporting cycle" },
    { id: "g-ai", t: "Our data is not used to train AI models without our written consent", mod: "ai" },
    { id: "g-carbon", t: "Scope 1, 2 and 3 calculations run inside the platform", mod: "carbon" }
  ],

  // ---------- Scoring scale ----------
  scale: [
    [0, "Not offered", "No capability, or the question was not answered."],
    [1, "Roadmap or custom build", "Promised for later, or possible only as paid custom work."],
    [2, "Partly met", "Works for some of the requirement, with a manual step or workaround."],
    [3, "Met on paper", "Described in the proposal. Not yet shown to you."],
    [4, "Met and shown", "Demonstrated live in the product."],
    [5, "Proven", "Shown with your own data, or confirmed by a customer reference."]
  ],

  // ---------- Timeline (weeks after the RFP is issued) ----------
  timeline: [
    [0, "RFP issued to shortlisted vendors"],
    [1, "Vendor questions due"],
    [2, "Answers sent to all vendors at once"],
    [4, "Proposals due"],
    [5, "Mandatory requirements checked and proposals scored; shortlist confirmed"],
    [7, "Vendor demos completed"],
    [9, "Reference calls and any proof of concept completed"],
    [10, "Final scoring, consensus meeting and decision"],
    [13, "Contract signed"]
  ],

  // ---------- Demo scenarios ----------
  demos: [
    { id: "d-trail", min: 10, on: true, t: "Trace one reported number to its source", ask: "Pick a figure from a published report. Open it and show source, evidence, method, who entered it, who changed it and who approved it.", watch: "Is this in the product or in a slide? How many clicks?" },
    { id: "d-contrib", min: 10, on: true, t: "Submit data as an occasional contributor", ask: "Log in as a site manager who has never used the platform. Receive a request, enter a value that looks wrong, attach evidence and submit.", watch: "Does the platform catch the odd value? Would your HR lead manage this alone?" },
    { id: "d-change", min: 10, on: true, t: "Make a change without the vendor", ask: "As our administrator, add a new metric, add a site and move a business unit in the hierarchy.", watch: "Who is driving: an administrator view, or the vendor's engineer?" },
    { id: "d-fw", min: 8, on: true, t: "Reuse one data point across frameworks", ask: "Show one data point feeding two or more of our frameworks. Then show what happened in the platform the last time a standard changed.", watch: "Do they show a real past update with dates?" },
    { id: "d-auditor", min: 8, on: true, t: "Log in as the auditor", ask: "Show exactly what an external assurance provider sees: sampling, evidence, approvals and locked periods.", watch: "Read-only role in the product, or an export?" },
    { id: "d-restate", min: 7, t: "Correct a locked prior-year figure", ask: "Change a figure in a closed period and show how the correction is recorded and flagged.", watch: "Is the original value kept?" },
    { id: "d-carbon", min: 12, mod: "carbon", on: true, t: "Calculate and recalculate emissions", ask: "Calculate a Scope 3 purchased goods figure. Open the calculation. Swap the emission factor and show the recalculation and its history.", watch: "Can you see the factor source and version? Is the old result kept?" },
    { id: "d-supplier", min: 8, mod: "sup", on: true, t: "Collect data from a supplier", ask: "Send a request to a supplier, respond as the supplier and show how the answer is checked and used.", watch: "What does the supplier need to sign up to?" },
    { id: "d-dma", min: 10, mod: "dma", on: true, t: "Score a material topic", ask: "Score one impact and one financial risk, record the reasoning and show the disclosures this triggers.", watch: "Is the assessment run here or imported?" },
    { id: "d-quest", min: 8, t: "Answer a customer questionnaire from data you hold", ask: "Start a CDP or EcoVadis response and show how much is filled from existing data.", watch: "What share is pre-filled, and what share is retyped?" },
    { id: "d-report", min: 8, on: true, t: "Draft, review and sign off a disclosure", ask: "Write a paragraph with a live figure in it, change the figure, and take the draft through review and approval.", watch: "Does the number in the text update?" },
    { id: "d-xbrl", min: 6, mod: "xbrl", on: true, t: "Produce tagged output", ask: "Show how a disclosure is tagged and what file we, or a filing partner, receive.", watch: "Built in, or passed to a partner? At what cost?" },
    { id: "d-access", min: 5, t: "Restrict access by business unit", ask: "Create a user who can see and edit one business unit only.", watch: "How fine can permissions go?" },
    { id: "d-ai", min: 6, mod: "ai", on: true, t: "Show the source behind an AI answer", ask: "Generate a draft answer with AI. Show its sources, the approval step and the log entry.", watch: "Can the output reach a report without a person approving it?" },
    { id: "d-exit", min: 5, on: true, t: "Export everything", ask: "Export all data, evidence and audit logs for one reporting year.", watch: "Self-service, or a support ticket?" },
    { id: "d-lastyear", min: 0, t: "Proof of concept: reproduce last year's disclosure", ask: "After the demo, load a sample of our last published disclosure and reproduce the figures. Report any differences.", watch: "If the numbers match, the switch carries less risk. Run this with finalists only." }
  ],
  demoRules: [
    "Send the same list to every vendor at least a week ahead.",
    "Ask for the live product. Slides are limited to the first five minutes.",
    "Give vendors a small sample of your own data and structure to use.",
    "Have one of your own team drive at least one item.",
    "Score each item straight after the session, before you discuss it as a group."
  ],

  // ---------- Reference call questions ----------
  refs: [
    { id: "r1", on: true, g: "Context", t: "What do you use the platform for, and how long have you been live?" },
    { id: "r2", on: true, g: "Context", t: "How many entities and contributors use it?" },
    { id: "r3", on: true, g: "Implementation", t: "How long did implementation take compared with the plan you were sold?" },
    { id: "r4", on: true, g: "Implementation", t: "How much of your own team's time did it need?" },
    { id: "r5", on: true, g: "Implementation", t: "What did you pay for that was not in the original quote?" },
    { id: "r6", g: "Implementation", t: "Who did the work: the vendor or a partner? Would you use them again?" },
    { id: "r7", on: true, g: "Daily use", t: "What can your administrators change themselves, and what needs the vendor?" },
    { id: "r8", on: true, g: "Daily use", t: "How do occasional contributors find it? What share submit on time?" },
    { id: "r9", g: "Daily use", t: "What still happens in spreadsheets?" },
    { id: "r10", on: true, g: "Assurance", t: "Has your data been through external assurance on the platform? What did the auditor ask for that was hard to provide?" },
    { id: "r11", g: "Assurance", t: "Have you had to restate a figure? How did the platform handle it?" },
    { id: "r12", on: true, g: "Change", t: "When a standard last changed, how quickly was the platform updated, and did you pay for it?" },
    { id: "r13", g: "Change", t: "How has the product changed since you bought it? Did promised roadmap items arrive?" },
    { id: "r14", on: true, g: "Support", t: "When you have a methodology question, who answers and how fast?" },
    { id: "r15", g: "Support", t: "Has your account team changed? How was the handover?" },
    { id: "r16", on: true, g: "Commercial", t: "What happened to the price at renewal?" },
    { id: "r17", on: true, g: "Verdict", t: "Knowing what you know now, would you choose it again? What would you do differently?" },
    { id: "r18", on: true, g: "Verdict", t: "Which other vendors did you consider, and why did they lose?" }
  ],
  refRules: [
    "Ask each vendor for references that match your size, sector and frameworks, and that have been live for a full reporting cycle.",
    "Speak to the person who runs the platform day to day, not only the sponsor.",
    "Ask the same questions of every reference and note answers as you go.",
    "Find one customer the vendor did not suggest, through your network or an industry group."
  ],

  // ---------- Keep or replace check (from Novisto's guide "Score your sustainability platform") ----------
  keep: {
    qs: [
      ["Lineage", "Can you open any number you have reported and see its source, method, emission factor, owner and approval history?"],
      ["Coverage", "Do your ESG, carbon, risk and materiality data sit in one place, so the same figure appears in every disclosure without an export?"],
      ["Framework upkeep", "When a standard changes, does your vendor update the mapping, or do you?"],
      ["Configurability", "Can your team add a metric or restructure an entity hierarchy without a statement of work?"],
      ["Access", "Can contributors across the business get in and submit data without you chasing them?"],
      ["Questionnaires", "Are your CDP, EcoVadis and ratings responses built from data you already hold, or answered from scratch each year?"],
      ["Expertise", "When you hit a methodology or boundary question, can you reach someone who has done sustainability reporting?"],
      ["Continuity", "Will this vendor, this roadmap and this support team still be yours in three years?"]
    ],
    opts: [[0, "No"], [1, "Partly"], [2, "Yes"]],
    bands: [
      { min: 13, max: 16, title: "Keep what you have", text: "Your platform is doing its job. Spend your energy on your programme, not your software. You do not need an RFP.", next: "No RFP needed. Re-run this check before your next renewal." },
      { min: 10, max: 12, title: "You have one real gap", text: "It is usually coverage or configurability. Scope an add-on or a fix with your current vendor before you consider replacing anything.", next: "Raise the lost rows with your vendor first. If the answer is a statement of work each time, start an RFP." },
      { min: 6, max: 9, title: "You are the integration layer", text: "The platform works, but only because you are holding it together. Most teams sit here, and the cost stays hidden until someone leaves.", next: "Build an RFP now so you can compare options well before renewal." },
      { min: 0, max: 5, title: "You have a disclosure risk", text: "This is a disclosure risk more than a software problem. Start your evaluation now, not at renewal.", next: "Start the RFP now. Weight audit trail and data quality heavily." }
    ],
    timing: [
      "Do not move in the middle of an assurance engagement. Finish the cycle first.",
      "Start six to nine months before your renewal date.",
      "If your platform is being acquired or retired, start now so the timetable stays yours.",
      "Ask your next vendor to reproduce last year's disclosure from your data before you commit."
    ]
  },

  // ---------- Tools (pages) ----------
  tools: [
    { id: "keep", slug: "keep-or-replace", step: "Decide", name: "Keep or replace check", time: "2 minutes",
      h1: "Should you keep or replace your sustainability platform?",
      title: "Score your sustainability platform: keep, fix or replace? | Novisto",
      desc: "Eight questions, sixteen points. Find out whether your current ESG platform needs replacing before you spend time on an RFP. Free, no sign-up.",
      tagline: "Find out whether you need an RFP at all.",
      intro: "Eight questions, sixteen points. Score the platform you have before you spend three months on an RFP you may not need.",
      faq: [
        ["When should we start looking at a new ESG platform?", "Six to nine months before your renewal date gives you time to run a fair process and keeps your options open. Avoid switching in the middle of an assurance engagement."],
        ["What score means we should replace our platform?", "Under 10 out of 16 suggests the platform costs you more in workarounds than it saves. From 10 to 12 there is usually one gap you can close without replacing it. This is a rule of thumb from Novisto's guide, not a standard."],
        ["Where do these eight questions come from?", "They come from Novisto's guide 'Score your sustainability platform'. They cover the areas where teams most often outgrow a platform: lineage, coverage, framework upkeep, configurability, access, questionnaires, expertise and continuity."]
      ],
      sources: ["nv-score", "ifac", "deloitte"] },
    { id: "rfp", slug: "rfp-builder", step: "Write", name: "RFP builder", time: "10 minutes",
      h1: "Build an ESG software RFP in ten minutes",
      title: "ESG software RFP template: build yours free in 10 minutes | Novisto",
      desc: "Free ESG and sustainability software RFP template. Pick your scope and frameworks and get a full RFP with up to {N} vendor questions, must-haves, weights and a timeline. No sign-up.",
      tagline: "A complete RFP built around your scope.",
      intro: "Choose your scope, frameworks and priorities. Get a full RFP with vendor questions, must-haves, evaluation weights and a timeline, ready to edit in Word.",
      faq: [
        ["What should an ESG software RFP include?", "At minimum: your background and objectives, scope, timeline, instructions for responding, mandatory requirements, a question list by category, demo requirements, a price table and how you will evaluate proposals. The builder produces all of these."],
        ["How many questions should we ask vendors?", "Enough to tell vendors apart and no more. The short version has {S} questions and suits most shortlists. The full version has up to {N} and suits formal procurement. Long RFPs get copied answers."],
        ["Should we tell vendors the evaluation weights?", "Public-sector procurement guidance generally says yes, and it tends to produce more relevant proposals. Some private buyers keep weights internal. The builder lets you include or leave them out."],
        ["RFP vs RFI: do we need an RFP, or is an RFI enough?", "An RFI is a short request to learn what exists and narrow a long list. An RFP asks a shortlist for a full proposal and price. If you already know three to five vendors that could fit, go straight to an RFP."]
      ],
      sources: ["nasdaq", "sweep", "deloitte", "nv-guide", "nv-score", "vita", "coso", "issa", "ghg", "soc2", "iso27001", "verdantix", "gartner"] },
    { id: "demo", slug: "demo-script", step: "Test", name: "Demo questions builder", time: "5 minutes",
      h1: "Ask every vendor the same tough demo questions",
      title: "ESG software demo questions: what to ask every vendor | Novisto",
      desc: "Build one list of demo questions for every ESG software vendor. Sixteen tough asks, from tracing a number to its source to exporting your data. Free, no sign-up.",
      tagline: "The same tough questions for every vendor demo.",
      intro: "A vendor-led demo shows what the vendor is good at. Your own questions show whether the product does your job. Pick what to ask and give every vendor the same list.",
      faq: [
        ["Why give every vendor the same demo questions?", "Without a shared list each vendor shows its strengths and you end up comparing three different presentations. With one list, every vendor is asked to show the same things and you can score them side by side."],
        ["How long should an ESG software demo be?", "Sixty to ninety minutes covers the core questions for most teams. Leave fifteen minutes for questions. Run deeper sessions only with finalists."],
        ["What is the most revealing thing to ask for?", "Ask the vendor to open one reported number and show where it came from, who changed it and who approved it. Then ask your own administrator, not the vendor, to add a metric."]
      ],
      sources: ["nv-score", "nv-guide", "deloitte", "hks"] },
    { id: "refs", slug: "reference-check", step: "Verify", name: "Reference call sheet", time: "3 minutes",
      h1: "Questions to ask an ESG software vendor's customers",
      title: "ESG software reference check questions | Novisto",
      desc: "Eighteen questions to ask an ESG software vendor's reference customers about implementation, hidden costs, assurance and renewal. Free call sheet, no sign-up.",
      tagline: "What to ask a vendor's customers.",
      intro: "References are chosen by the vendor, so ask questions that are hard to answer with praise alone. Pick your questions and print a call sheet.",
      faq: [
        ["How many references should we ask for?", "Three per finalist is common. Ask that they match your size, sector and frameworks and have been live for at least one full reporting cycle."],
        ["What should we ask a software reference?", "Ask about the gap between the plan and what happened: time, cost, your team's effort, what the vendor's staff still do for them and what happened to the price at renewal."],
        ["Can we trust references a vendor picks?", "Treat them as the best case. Find one more customer through your own network or an industry group, and ask every reference the same questions."]
      ],
      sources: ["sweep", "nv-score", "hks"] },
    { id: "score", slug: "vendor-scorecard", step: "Score", name: "Vendor scorecard", time: "15 minutes",
      h1: "Score ESG software vendors on one weighted scorecard",
      title: "Vendor scorecard template: ESG software RFP scoring matrix | Novisto",
      desc: "Free weighted scorecard for comparing ESG and sustainability software vendors. Set weights, add pass or fail must-haves, score up to six vendors and combine several evaluators. No sign-up.",
      tagline: "Compare vendors on weighted criteria.",
      intro: "Set your weights before proposals arrive. Check the must-haves, score each vendor from 0 to 5 on evidence, and see where the gap between them comes from.",
      faq: [
        ["How do you score software vendors fairly?", "Agree the criteria, weights and scoring scale before you open any proposal. Check pass or fail requirements first. Have each evaluator score alone, then meet to discuss the rows where you disagree."],
        ["How is the weighted score calculated?", "Each category score from 0 to 5 is divided by 5 and multiplied by the category weight. The results are added up to give a total out of 100. A category you have not scored counts as zero and the vendor is marked incomplete."],
        ["How should cost be scored?", "A common method gives the lowest three-year cost the full 5 points and scores the others in proportion: 5 multiplied by the lowest cost, divided by that vendor's cost. Enter costs here and the scorecard does this for you."],
        ["What weights should we use?", "There is no standard set. The suggested weights are a starting point based on the sources below. Change them to fit your priorities, and fix them before scoring starts."],
        ["What if two vendors are within a few points?", "Treat it as a tie. A weighted score is only as precise as the judgments behind it. Use reference calls and a proof of concept on your own data to decide."]
      ],
      sources: ["hks", "vita", "hawaii", "gep", "nv-score", "nv-guide", "ifac", "nasdaq", "sweep", "deloitte"] }
  ],

  hubFaq: [["Do we need to use all five tools?", "No. Each tool works on its own and gives you its own document. Use the RFP builder alone if you only need an RFP, or work through all five in order for a full selection."], ["What does an ESG software RFP template include?", "Background and objectives, scope, timeline, instructions for responding, must-have requirements, vendor questions by category, demo requirements, a price table and how proposals will be scored. The RFP builder writes all of these around your scope and frameworks."], ["RFP vs RFI: which do we need?", "An RFI is a short request to learn what exists and narrow a long list. An RFP asks a shortlist for a full proposal and price. If you already know three to five vendors that could fit, go straight to an RFP."], ["What is a vendor scorecard?", "A table that scores every vendor against the same weighted criteria, so each one is judged on the same evidence. This one adds pass or fail must-haves, a 0 to 5 evidence scale and scoring by several evaluators."], ["Can several people score vendors together?", "Yes. Each evaluator scores in their own browser and shares a link. One person pastes the links into the scorecard to see the average and the rows where scores differ."], ["Can we edit the RFP afterwards?", "Yes. Download it as a Word file or copy the text. Add your own procurement terms; the builder does not write legal terms."], ["Why did Novisto build this?", "Novisto is on a mission to help enterprises with their sustainability ambitions, and choosing the right platform is a big part of that. Novisto sells sustainability software and may be one of the vendors you assess. The criteria come from public sources and every weight can be changed."]],

  // ---------- Sources ----------
  sources: {
    "nv-score": { n: "Novisto, Score your sustainability platform: a self-assessment for enterprise sustainability teams (2026)", u: "https://novisto.com?utm_source=app-center&utm_medium=tool&utm_campaign=esg-rfp-builder&utm_content=source" },
    "nv-guide": { n: "Novisto, CSRD Software Solutions: A Buyer's Guide (November 2026)", u: "https://novisto.com?utm_source=app-center&utm_medium=tool&utm_campaign=esg-rfp-builder&utm_content=source" },
    "deloitte": { n: "Deloitte, How to select the right sustainability technology solution", u: "https://www.deloitte.com/uk/en/Industries/power-utilities-renewables/blogs/how-to-select-the-right-sustainability-technology-solution.html" },
    "nasdaq": { n: "Nasdaq, Sustainability software RFP best practices", u: "https://www.nasdaq.com/solutions/sustainability/resources/blog/sustainability-software-rfp-guide" },
    "sweep": { n: "Sweep, Writing an impactful RFP for an ESG management software", u: "https://www.sweep.net/guides/writing-an-impactful-rfp-for-an-esg-management-software1/" },
    "ifac": { n: "IFAC, AICPA and CIMA, The State of Play: Sustainability Disclosure and Assurance, 2019 to 2024 (June 2026)", u: "https://www.ifac.org/knowledge-gateway/audit-assurance/publications/state-play-sustainability-disclosure-and-assurance-2026" },
    "issa": { n: "IAASB, International Standard on Sustainability Assurance (ISSA) 5000", u: "https://www.iaasb.org/publications/international-standard-sustainability-assurance-5000-general-requirements-sustainability-assurance" },
    "coso": { n: "COSO, Achieving Effective Internal Control over Sustainability Reporting (2023)", u: "https://www.coso.org/_files/ugd/3059fc_c45bb9e3a23448529a65cec6e2bc5419.pdf" },
    "hks": { n: "Harvard Kennedy School Government Performance Lab, Evaluation Scorecards", u: "https://gplpen.hks.harvard.edu/wp-content/uploads/2023/05/Evaluation-Scorecards.pdf" },
    "vita": { n: "Virginia IT Agency, IT Procurement Manual, 24.5.5 Preparing the evaluation criteria and evaluation process", u: "https://www.vita.virginia.gov/procurement/buy-it-manual/chapter-24---requests-for-proposals-and-competitive-negotiations/2455-preparing-the-evaluation-criteria-and-evaluation-process.html" },
    "hawaii": { n: "Hawaii State Procurement Office, Develop proposal evaluation strategy", u: "https://spo.hawaii.gov/procurement-wizard/?p=371" },
    "gep": { n: "GEP, Building an RFP evaluation matrix for complex enterprise sourcing (November 2026)", u: "https://www.gep.com/blogs/strategy/building-rfp-evaluation-matrix-for-complex-enterprise-sourcing" },
    "ghg": { n: "GHG Protocol, Corporate Accounting and Reporting Standard", u: "https://ghgprotocol.org/corporate-standard" },
    "soc2": { n: "AICPA, 2017 Trust Services Criteria (with revised points of focus, 2022), used for SOC 2", u: "https://www.aicpa.org/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022" },
    "iso27001": { n: "ISO/IEC 27001, Information security management systems", u: "https://www.iso.org/standard/27001" },
    "verdantix": { n: "Verdantix, Best Practices: Creating an RFP for ESG Reporting and Data Management Software (subscription; further reading, not used for content)", u: "https://www.verdantix.com/report/best-practices-creating-an-rfp-for-esg-reporting-and-data-management-software" },
    "gartner": { n: "Gartner, Toolkit: RFP Template for ESG Reporting and Management Software (subscription; further reading, not used for content)", u: "https://www.gartner.com/en/documents/5679355" }
  },

  // ---------- Other Novisto apps (cross-discovery) ----------
  apps: [
    { id: "reporting-checker", name: "Reporting checker", url: "https://mattmonsees.com/work/novisto-apps/reporting-checker/", line: "Which reporting rules and frameworks apply to you." },
    { id: "maturity-check", name: "Maturity check", url: "https://mattmonsees.com/work/novisto-apps/maturity-check/", line: "Where your sustainability programme stands, in ten questions." },
    { id: "champions-kit", name: "Champion’s kit builder", url: "https://mattmonsees.com/work/novisto-apps/champions-kit/", line: "Build the internal case for sustainability data software." },
    { id: "disclosure-defenders", name: "Disclosure Defenders", url: "https://mattmonsees.com/work/disclosure-defenders/", line: "The arcade game for sustainability teams." }
  ]
};
if (typeof module !== "undefined") module.exports = RFPD;

// Pure logic shared by the browser app and the build (no DOM here).
var RFPL = (function (D) {
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var byId = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };

  // Fill {N} (all questions) and {S} (short version) placeholders in copy.
  var N = D.reqs.length, SHORT = D.reqs.filter(function (r) { return r.c; }).length;
  var fill = function (s) { return String(s).replace(/\{N\}/g, N).replace(/\{S\}/g, SHORT); };

  function defaults() {
    return {
      profile: { org: "", driver: "law", mods: D.modules.filter(function (m) { return m.fixed || m.on; }).map(function (m) { return m.id; }), fws: [], fwOther: "", entities: "6-25", contributors: "25-100", assurance: "limited", region: "No requirement", systems: "", issue: "", preset: "balanced", publish: "yes", detail: "short" },
      weights: null,
      gates: D.gates.filter(function (g) { return g.on; }).map(function (g) { return g.id; }),
      customGates: [],
      built: false,
      vendors: ["", "", ""], scores: {}, gateRes: {}, costs: {}, evaluator: "", others: "",
      demo: { sel: null },
      refs: { sel: null },
      keep: { a: [null, null, null, null, null, null, null, null] },
      done: {}
    };
  }

  var hasMod = function (S, m) { return !m || S.profile.mods.indexOf(m) >= 0; };
  var activeCats = function (S) { return D.cats.filter(function (c) { return hasMod(S, c.mod); }); };

  // Scale a set of raw numbers to whole numbers that sum to 100 (largest remainder).
  function to100(raw) {
    var ids = Object.keys(raw), tot = ids.reduce(function (a, k) { return a + raw[k]; }, 0) || 1, out = {}, rem = [], sum = 0;
    ids.forEach(function (k) { var v = raw[k] * 100 / tot, f = Math.floor(v); out[k] = f; sum += f; rem.push([k, v - f]); });
    rem.sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0; sum < 100 && i < rem.length; i++, sum++) out[rem[i][0]]++;
    return out;
  }
  function suggested(S) {
    var p = byId(D.presets, S.profile.preset) || D.presets[0], raw = {};
    activeCats(S).forEach(function (c) { raw[c.id] = c.w * (p.m[c.id] || 1); });
    return to100(raw);
  }
  // Weights in use: the user's own where set, otherwise the suggestion. Only active categories.
  function weights(S) {
    var sug = suggested(S), out = {};
    activeCats(S).forEach(function (c) { var v = S.weights && S.weights[c.id]; out[c.id] = (v == null || isNaN(v)) ? sug[c.id] : Math.max(0, +v); });
    return out;
  }
  var wTotal = function (w) { return Object.keys(w).reduce(function (a, k) { return a + w[k]; }, 0); };

  function activeReqs(S) {
    return D.reqs.filter(function (r) {
      var c = byId(D.cats, r.cat);
      return hasMod(S, c.mod) && hasMod(S, r.mod) && (S.profile.detail === "full" || r.c);
    });
  }
  function activeGates(S) {
    var g = D.gates.filter(function (x) { return S.gates.indexOf(x.id) >= 0 && hasMod(S, x.mod); }).map(function (x) { return { id: x.id, t: x.t }; });
    (S.customGates || []).forEach(function (t, i) { if (t && t.trim()) g.push({ id: "c" + i, t: t.trim() }); });
    return g;
  }

  function fmtDate(d) { return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); }
  function timeline(S) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(S.profile.issue || ""), base = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    return D.timeline.map(function (t) {
      var when = "Week " + t[0];
      if (base) { var d = new Date(base.getTime()); d.setDate(d.getDate() + t[0] * 7); when = fmtDate(d); }
      return [when, t[1]];
    });
  }

  // ---------- RFP document (structured, then rendered to HTML or text) ----------
  function rfpDoc(S) {
    var P = S.profile, org = (P.org || "").trim() || "[Organisation name]", w = weights(S), tot = wTotal(w) || 1;
    var drv = D.drivers.filter(function (d) { return d[0] === P.driver; })[0] || D.drivers[0];
    var mods = D.modules.filter(function (m) { return P.mods.indexOf(m.id) >= 0; }).map(function (m) { return m.name; });
    var out = D.modules.filter(function (m) { return P.mods.indexOf(m.id) < 0; }).map(function (m) { return m.name; });
    var fws = P.fws.slice(); if ((P.fwOther || "").trim()) fws = fws.concat(P.fwOther.split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean));
    var lab = function (list, v) { var x = list.filter(function (e) { return e[0] === v; })[0]; return x ? x[1] : v; };
    var asr = D.assurance.filter(function (a) { return a[0] === P.assurance; })[0] || D.assurance[0];
    var reqs = activeReqs(S), gates = activeGates(S), cats = activeCats(S);
    var doc = { title: "Request for proposal: ESG and sustainability software", org: org, sections: [] };
    var sec = function (h, blocks) { doc.sections.push({ h: h, b: blocks }); };

    sec("1. Purpose", [
      { p: org + " invites proposals for software to manage sustainability (ESG) data and reporting. Our main aim is to " + drv[2] + "." },
      { p: "This document sets out our scope, what we need vendors to answer, how proposals will be evaluated and the timeline. [Add a short description of your organisation: sector, size, locations and current tools.]" }
    ]);
    sec("2. Scope", [
      { p: "In scope:" }, { ul: mods },
      out.length ? { p: "Not in scope for this RFP: " + out.join("; ") + ". Vendors may describe these briefly but they will not be scored." } : null,
      { p: "Frameworks and questionnaires we report to, or expect to:" },
      { ul: fws.length ? fws : ["[List the frameworks and questionnaires you need supported]"] },
      { p: "Scale: " + lab(D.entities, P.entities) + " reporting entities; " + lab(D.contributors, P.contributors).toLowerCase() + " data contributors." },
      { p: "Assurance: " + asr[2] },
      { p: "Data hosting: " + (P.region === "No requirement" ? "no specific region is required." : "data must be hosted in: " + P.region + ".") },
      { p: "Systems we expect to connect: " + ((P.systems || "").trim() || "[List ERP, HR, EHS, utilities, travel and procurement systems]") + "." }
    ].filter(Boolean));
    sec("3. Timeline", [
      { table: { head: ["When", "Step"], rows: timeline(S) } },
      { p: "Dates may change. All vendors will be told of any change at the same time." }
    ]);
    sec("4. How to respond", [
      { ul: [
        "Answer every question in section 6 using the response sheet. For each one choose: Yes (available today), Partly, No, or Roadmap (with a date).",
        "Give evidence for each Yes: a screenshot, a document or a customer example. Claims without evidence will score lower.",
        "Keep each answer under 150 words. Do not paste marketing material.",
        "Send questions in writing by the date in section 3. Answers go to every vendor.",
        "State clearly where a requirement is met by a partner or a separately priced product."
      ] }
    ]);
    sec("5. Mandatory requirements (pass or fail)", [
      { p: "A proposal that does not meet every requirement below will not be scored." },
      { ul: gates.length ? gates.map(function (g) { return g.t; }) : ["[None set]"] }
    ]);
    var qb = [{ p: reqs.length + " questions in " + cats.length + " categories." }];
    cats.forEach(function (c) {
      var rs = reqs.filter(function (r) { return r.cat === c.id; }); if (!rs.length) return;
      qb.push({ h3: c.name }); qb.push({ q: rs.map(function (r) { return [r.id, r.t]; }) });
    });
    sec("6. Questions for vendors", qb);
    sec("7. Demonstration", [
      { p: "Shortlisted vendors will be asked to run a demonstration in the live product against our list of demo questions, using a small sample of our data. The list will be sent at least one week ahead. Finalists may be asked to reproduce a sample of our last published disclosure as a proof of concept." }
    ]);
    sec("8. Price proposal", [
      { p: "Provide prices for three years in the table below, in [currency], and answer the cost questions in section 6." },
      { table: { head: ["Item", "Year 1", "Year 2", "Year 3"], rows: [["Subscription (by module, users, entities)", "", "", ""], ["Implementation and data migration", "", "", ""], ["Training", "", "", ""], ["Support and advisory services", "", "", ""], ["Connectors and integrations", "", "", ""], ["Other (list each item)", "", "", ""], ["Total", "", "", ""]] } }
    ]);
    var ev = [{ p: "Proposals that pass section 5 are scored from 0 to 5 in each category, on evidence:" },
      { ul: D.scale.map(function (s) { return s[0] + " = " + s[1] + ". " + s[2]; }) }];
    if (P.publish === "yes") {
      ev.push({ p: "Category weights:" });
      ev.push({ table: { head: ["Category", "Weight"], rows: cats.map(function (c) { return [c.name, Math.round(w[c.id] * 1000 / tot) / 10 + "%"]; }) } });
    } else ev.push({ p: "Categories: " + cats.map(function (c) { return c.name; }).join("; ") + ". Weights are set before proposals are opened and are not published." });
    ev.push({ p: "Cost is scored by formula: 5 x (lowest three-year cost / this vendor's three-year cost). Each evaluator scores alone before a consensus meeting." });
    sec("9. How proposals will be evaluated", ev);
    sec("10. Terms", [
      { p: "[Insert your organisation's procurement terms: confidentiality, conflicts of interest, costs of responding, right not to award, contract form and contact details. This template does not provide legal terms.]" }
    ]);
    doc.note = "Template built with the Novisto " + D.meta.short + " (" + D.meta.baseUrl + "). " + D.legal.short;
    return doc;
  }

  function docToText(doc) {
    var L = [doc.title.toUpperCase(), doc.org, ""];
    doc.sections.forEach(function (s) {
      L.push(s.h.toUpperCase());
      s.b.forEach(function (b) {
        if (b.p) L.push(b.p);
        if (b.h3) L.push("", b.h3);
        if (b.ul) b.ul.forEach(function (x) { L.push("- " + x); });
        if (b.q) b.q.forEach(function (x) { L.push(x[0] + "  " + x[1]); });
        if (b.table) { L.push(b.table.head.join(" | ")); b.table.rows.forEach(function (r) { L.push(r.join(" | ")); }); }
      });
      L.push("");
    });
    L.push(doc.note);
    return L.join("\n");
  }
  function docToHtml(doc) {
    var h = "<h1>" + esc(doc.title) + "</h1><p class=\"org\">" + esc(doc.org) + "</p>";
    doc.sections.forEach(function (s) {
      h += "<h2>" + esc(s.h) + "</h2>";
      s.b.forEach(function (b) {
        if (b.p) h += "<p>" + esc(b.p) + "</p>";
        if (b.h3) h += "<h3>" + esc(b.h3) + "</h3>";
        if (b.ul) h += "<ul>" + b.ul.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
        if (b.q) h += "<table class=\"qt\"><tbody>" + b.q.map(function (x) { return "<tr><th scope=\"row\">" + esc(x[0]) + "</th><td>" + esc(x[1]) + "</td></tr>"; }).join("") + "</tbody></table>";
        if (b.table) h += "<table><thead><tr>" + b.table.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + b.table.rows.map(function (r) { return "<tr>" + r.map(function (x) { return "<td>" + esc(x) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
      });
    });
    return h + "<p class=\"note\">" + esc(doc.note) + "</p>";
  }

  // ---------- Scorecard ----------
  var vendorList = function (S) { var v = []; S.vendors.forEach(function (n, i) { if ((n || "").trim()) v.push({ i: i, name: n.trim() }); }); return v; };

  // Decode other evaluators' links (text with one link per line) into score sets.
  function decode(str) { try { var b = str.replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(decodeURIComponent(escape(atobSafe(b)))); } catch (e) { return null; } }
  function encode(obj) { return btoaSafe(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function atobSafe(s) { return typeof atob === "function" ? atob(s) : Buffer.from(s, "base64").toString("binary"); }
  function btoaSafe(s) { return typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64"); }
  function otherEvaluators(S) {
    var out = [];
    String(S.others || "").split(/\s+/).forEach(function (line) {
      var m = /[#&]s=([A-Za-z0-9_-]+)/.exec(line); if (!m) return;
      var o = decode(m[1]); if (!o || o.t !== "score" || !o.d || !o.d.vendors) return;
      out.push({ name: o.d.evaluator || "Evaluator " + (out.length + 2), vendors: o.d.vendors, scores: o.d.scores || {} });
    });
    return out;
  }

  function costScores(S) {
    var vs = vendorList(S), vals = vs.map(function (v) { var c = parseFloat(S.costs[v.i]); return c > 0 ? c : null; });
    if (vs.length < 2 || vals.some(function (c) { return c == null; })) return null;
    var min = Math.min.apply(null, vals), out = {};
    vs.forEach(function (v, k) { out[v.i] = Math.round(500 * min / vals[k]) / 100; });
    return out;
  }

  function scorecard(S) {
    var vs = vendorList(S), cats = activeCats(S), w = weights(S), tot = wTotal(w) || 1, gates = activeGates(S), cs = costScores(S), others = otherEvaluators(S);
    var rows = vs.map(function (v) {
      var per = {}, total = 0, scored = 0, spread = [];
      cats.forEach(function (c) {
        var mine = (S.scores[v.i] || {})[c.id], list = [];
        if (c.id === "co" && cs) list.push(cs[v.i]);
        else {
          if (mine != null && mine !== "") list.push(+mine);
          others.forEach(function (o) {
            var idx = -1; o.vendors.forEach(function (n, j) { if ((n || "").trim().toLowerCase() === v.name.toLowerCase()) idx = j; });
            var x = idx >= 0 ? (o.scores[idx] || {})[c.id] : null;
            if (x != null && x !== "") list.push(+x);
          });
        }
        if (list.length) {
          var avg = list.reduce(function (a, b) { return a + b; }, 0) / list.length;
          per[c.id] = Math.round(avg * 10) / 10; scored++; total += w[c.id] * avg / 5;
          if (list.length > 1 && Math.max.apply(null, list) - Math.min.apply(null, list) >= 2) spread.push(c.name);
        } else per[c.id] = null;
      });
      var gr = S.gateRes[v.i] || {}, failed = gates.filter(function (g) { return gr[g.id] === "f"; }), unknown = gates.filter(function (g) { return !gr[g.id]; });
      return { i: v.i, name: v.name, per: per, total: Math.round(total * 1000 / tot) / 10, scored: scored, of: cats.length, failed: failed, unknown: unknown, spread: spread, cost: parseFloat(S.costs[v.i]) || null };
    });
    var ranked = rows.slice().sort(function (a, b) { return (a.failed.length ? 1 : 0) - (b.failed.length ? 1 : 0) || b.total - a.total; });
    var q = ranked.filter(function (r) { return !r.failed.length; }), notes = [];
    if (q.length >= 2) {
      var a = q[0], b = q[1], gap = Math.round((a.total - b.total) * 10) / 10, best = null;
      cats.forEach(function (c) {
        if (a.per[c.id] == null || b.per[c.id] == null) return;
        var d = w[c.id] * (a.per[c.id] - b.per[c.id]) / 5 * 100 / tot;
        if (!best || Math.abs(d) > Math.abs(best.d)) best = { c: c, d: d };
      });
      if (gap < 5) notes.push(a.name + " and " + b.name + " are " + gap + " points apart. Treat this as a tie and decide on references and a proof of concept.");
      else notes.push(a.name + " leads " + b.name + " by " + gap + " points.");
      if (best && Math.abs(best.d) >= 0.5 && a.scored === a.of && b.scored === b.of) notes.push("The biggest single difference between them is " + best.c.name + " (" + (best.d > 0 ? a.name : b.name) + " ahead by " + Math.abs(Math.round(best.d * 10) / 10) + " weighted points).");
    }
    rows.forEach(function (r) { if (r.scored < r.of) notes.push(r.name + ": " + r.scored + " of " + r.of + " categories scored. Unscored categories count as zero."); });
    rows.forEach(function (r) { if (r.spread.length) notes.push(r.name + ": evaluators differ by 2 or more points on " + r.spread.join(", ") + ". Discuss before deciding."); });
    return { rows: rows, ranked: ranked, cats: cats, w: w, tot: tot, gates: gates, costAuto: !!cs, evaluators: others.length + 1, notes: notes };
  }

  // ---------- Demo and references ----------
  function demoSel(S) {
    var all = D.demos.filter(function (d) { return hasMod(S, d.mod); });
    var sel = S.demo.sel ? all.filter(function (d) { return S.demo.sel.indexOf(d.id) >= 0; }) : all.filter(function (d) { return d.on; });
    return { all: all, sel: sel, minutes: sel.reduce(function (a, d) { return a + d.min; }, 0) };
  }
  function refSel(S) { return S.refs.sel ? D.refs.filter(function (r) { return S.refs.sel.indexOf(r.id) >= 0; }) : D.refs.filter(function (r) { return r.on; }); }

  // ---------- Keep or replace ----------
  function keepResult(S) {
    var a = S.keep.a, done = a.every(function (x) { return x != null; });
    if (!done) return { done: false, answered: a.filter(function (x) { return x != null; }).length };
    var total = a.reduce(function (s, x) { return s + x; }, 0), band = D.keep.bands.filter(function (b) { return total >= b.min && total <= b.max; })[0];
    var lost = []; a.forEach(function (x, i) { if (x < 2) lost.push({ name: D.keep.qs[i][0], pts: 2 - x }); });
    return { done: true, total: total, band: band, lost: lost };
  }

  // ---------- Plain-text summaries (for copy, email and the combined pack) ----------
  function summary(tool, S) {
    var L = [], t = byId(D.tools, tool);
    if (tool === "keep") {
      var k = keepResult(S); if (!k.done) return "";
      L.push("KEEP OR REPLACE CHECK", "Score: " + k.total + " out of 16. " + k.band.title + ".", k.band.text);
      if (k.lost.length) L.push("Points lost on: " + k.lost.map(function (x) { return x.name + " (" + x.pts + ")"; }).join(", ") + ".");
      L.push("Next: " + k.band.next);
    }
    if (tool === "rfp") {
      if (!S.built) return "";
      var reqs = activeReqs(S), w = weights(S), tot = wTotal(w) || 1, cats = activeCats(S);
      L.push("RFP", (S.profile.org.trim() || "Our organisation") + ": " + reqs.length + " questions in " + cats.length + " categories, " + activeGates(S).length + " mandatory requirements.");
      L.push("Weights: " + cats.map(function (c) { return c.name + " " + Math.round(w[c.id] * 1000 / tot) / 10 + "%"; }).join("; ") + ".");
    }
    if (tool === "demo") {
      if (!S.done.demo) return "";
      var d = demoSel(S); L.push("DEMO QUESTIONS", d.sel.length + " questions, about " + d.minutes + " minutes plus time for discussion.");
      d.sel.forEach(function (x, i) { L.push((i + 1) + ". " + x.t + (x.min ? " (" + x.min + " min)" : "") + ": " + x.ask); });
    }
    if (tool === "refs") {
      if (!S.done.refs) return "";
      var r = refSel(S); L.push("REFERENCE CALL SHEET", r.length + " questions.");
      r.forEach(function (x, i) { L.push((i + 1) + ". " + x.t); });
    }
    if (tool === "score") {
      var sc = scorecard(S); if (!sc.rows.length || !sc.rows.some(function (x) { return x.scored; })) return "";
      L.push("VENDOR SCORECARD" + (S.evaluator.trim() ? " (" + S.evaluator.trim() + ")" : ""), "Scores out of 100" + (sc.evaluators > 1 ? ", averaged across " + sc.evaluators + " evaluators" : "") + ":");
      sc.ranked.forEach(function (x, i) { L.push((i + 1) + ". " + x.name + ": " + x.total + (x.failed.length ? "  DOES NOT QUALIFY (failed: " + x.failed.map(function (g) { return g.t; }).join("; ") + ")" : "") + (x.scored < x.of ? "  [incomplete: " + x.scored + "/" + x.of + "]" : "")); });
      sc.notes.forEach(function (n) { L.push("- " + n); });
      L.push("Weights: " + sc.cats.map(function (c) { return c.name + " " + Math.round(sc.w[c.id] * 1000 / sc.tot) / 10 + "%"; }).join("; ") + ".");
    }
    return L.join("\n");
  }

  return { esc: esc, byId: byId, fill: fill, N: N, SHORT: SHORT, defaults: defaults, hasMod: hasMod, activeCats: activeCats, suggested: suggested, weights: weights, wTotal: wTotal, to100: to100, activeReqs: activeReqs, activeGates: activeGates, timeline: timeline, rfpDoc: rfpDoc, docToText: docToText, docToHtml: docToHtml, vendorList: vendorList, encode: encode, decode: decode, costScores: costScores, scorecard: scorecard, demoSel: demoSel, refSel: refSel, keepResult: keepResult, summary: summary };
})(typeof RFPD !== "undefined" ? RFPD : require("./data.js"));
if (typeof module !== "undefined") module.exports = RFPL;

// Browser app. No network calls: state lives in memory and in this browser's localStorage only.
(function () {
  "use strict";
  var D = RFPD, L = RFPL, esc = L.esc, app = document.getElementById("app");
  if (!app) return;
  var PREVIEW = app.hasAttribute("data-preview"), ROOT = app.getAttribute("data-root") || "./", KEY = "nv-rfp-v1";
  var params = new URLSearchParams(location.search), EMBED = params.get("embed") === "1";
  if (EMBED) document.documentElement.classList.add("embed");
  var tool = app.getAttribute("data-tool") || "hub", toastMsg = "";

  // ---------- state ----------
  function load() {
    var s = L.defaults();
    try { var raw = localStorage.getItem(KEY); if (raw) { var o = JSON.parse(raw); Object.keys(o).forEach(function (k) { s[k] = o[k]; }); s.profile = Object.assign(L.defaults().profile, o.profile || {}); } } catch (e) {}
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var S = load();

  var SLICE = {
    keep: ["keep"], rfp: ["profile", "weights", "gates", "customGates"], demo: ["demo", "profile"], refs: ["refs"],
    score: ["vendors", "scores", "gateRes", "costs", "evaluator", "weights", "gates", "customGates", "profile"]
  };
  function sliceOf(t) { var d = {}; SLICE[t].forEach(function (k) { d[k] = S[k]; }); if (t === "score") d.profile = { mods: S.profile.mods, preset: S.profile.preset }; if (t === "demo") d.profile = { mods: S.profile.mods }; return d; }
  function shareUrl(t) {
    var enc = L.encode({ t: t, d: sliceOf(t) });
    if (PREVIEW) return location.href.split("#")[0] + "#" + t + "&s=" + enc;
    return D.meta.baseUrl + "/" + L.byId(D.tools, t).slug + "/#s=" + enc;
  }
  function readHash() {
    var h = location.hash.slice(1), m = /(?:^|&)s=([A-Za-z0-9_-]+)/.exec(h);
    if (PREVIEW) { var t = h.split("&")[0]; tool = (t === "hub" || L.byId(D.tools, t)) ? t : "hub"; }
    if (!m) return;
    var o = L.decode(m[1]);
    if (!o || !SLICE[o.t] || o.t !== tool || !o.d) return;
    Object.keys(o.d).forEach(function (k) { if (k === "profile") Object.assign(S.profile, o.d.profile); else S[k] = o.d[k]; });
    if (o.t === "rfp") S.built = true;
    if (o.t === "demo" || o.t === "refs") S.done[o.t] = 1;
    save(); toastMsg = "Opened from a shared link. It is now saved in this browser.";
    try { history.replaceState(null, "", PREVIEW ? "#" + tool : location.pathname + location.search); } catch (e) {}
  }

  // ---------- helpers ----------
  function href(t) { if (PREVIEW) return "#" + t; var e = EMBED ? "?embed=1" : ""; return t === "hub" ? ROOT + e : ROOT + L.byId(D.tools, t).slug + "/" + e; }
  function utm(u, c) { if (!/^https?:\/\/([a-z0-9-]+\.)*novisto\.com/i.test(u)) return u; return u + (u.indexOf("?") < 0 ? "?" : "&") + "utm_source=app-center&utm_medium=tool&utm_campaign=esg-rfp-builder&utm_content=" + (c === "hub" ? "home" : c); }
  function get(path) { return path.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, S); }
  function set(path, v) { var ks = path.split("."), o = S; for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = v; }
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? " selected" : "") + ">" + esc(label) + "</option>"; }
  function sel(id, path, options, label) { var cur = get(path); return '<label class="fld" for="' + id + '"><span>' + esc(label) + '</span><select id="' + id + '" data-b="' + path + '">' + options.map(function (o) { return opt(o[0], o[1], cur); }).join("") + "</select></label>"; }
  function txt(id, path, label, ph, type) { return '<label class="fld" for="' + id + '"><span>' + esc(label) + '</span><input id="' + id + '" type="' + (type || "text") + '" data-b="' + path + '" value="' + esc(get(path) || "") + '" placeholder="' + esc(ph || "") + '" autocomplete="off"></label>'; }
  function chk(id, list, v, label, on, dis) { return '<label class="tick" for="' + id + '"><input type="checkbox" id="' + id + '" data-list="' + list + '" value="' + esc(v) + '"' + (on ? " checked" : "") + (dis ? " disabled" : "") + "><span>" + esc(label) + "</span></label>"; }
  function pct(w, tot, id) { return Math.round(w[id] * 1000 / (tot || 1)) / 10; }

  function download(name, mime, content) {
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([content], { type: mime }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function csv(rows) { return "﻿" + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n"); }
  function copy(text, msg) {
    var ok = function () { toast(msg); }, fb = function () { var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { toast("Copy did not work in this browser. Select the text and copy it by hand."); } t.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
  }
  var toastT; function toast(m) { var t = document.getElementById("toast"); if (!t) return; t.textContent = ""; clearTimeout(toastT); setTimeout(function () { t.textContent = m; }, 30); toastT = setTimeout(function () { var x = document.getElementById("toast"); if (x) x.textContent = ""; }, 6000); }
  function footText(t) { return "\n\n" + (t ? "Open this result: " + shareUrl(t) + "\n\n" : "") + D.legal.short + "\n" + D.meta.name + ": " + D.meta.baseUrl; }
  function mail(subject, body, t) {
    var tail = footText(t), max = 1700 - tail.length;
    if (body.length > max) body = body.slice(0, Math.max(200, max)).replace(/\s+\S*$/, "") + "\n[Shortened for email. Open the link for the full result.]";
    location.href = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body + tail);
  }

  function actions(t, extra) {
    return '<div class="actions" role="group" aria-label="Result actions">' +
      '' +
      '<button class="btn" data-act="copy">Copy results</button>' +
      '<button class="btn" data-act="link">Copy link to this result</button>' + (extra || "") +
      '<button class="btn" data-act="print">Print or save as PDF</button>' +
      '<button class="btn ghost" data-act="reset">Start over</button></div>' +
      '<p class="fine">Email opens your own mail app with a summary. Nothing is sent to Novisto. A copied link carries your answers inside the link itself, so share it only with people who should see them.</p>';
  }
  function legalBox() { return '<aside class="disclaimer out-legal"><strong>Check before you rely on this.</strong> ' + esc(D.legal.short) + "</aside>"; }
  function nextLink(t) { var i = D.tools.findIndex(function (x) { return x.id === t; }), n = D.tools[i + 1]; return n ? '<p class="next">Next step: <a href="' + href(n.id) + '">' + esc(n.name) + "</a>. " + esc(n.tagline) + "</p>" : '<p class="next">That is the full process. <a href="' + href("hub") + '">Back to all five tools</a>.</p>'; }
  function cta(c) {
    return '<div class="cta"><p><strong>Want Novisto on your shortlist?</strong> ' + esc(D.meta.line) + ' Bring your scorecard to a demo and we will tell you which rows we lose.</p><a class="btn primary" href="' + utm(D.meta.demo, c) + '" target="_blank" rel="noopener">Book a demo</a> <a class="btn" href="' + utm(D.meta.novisto, c) + '" target="_blank" rel="noopener">About Novisto</a></div>';
  }

  // ---------- shared: weights editor ----------
  function weightsEditor() {
    var cats = L.activeCats(S), w = L.weights(S), sug = L.suggested(S), tot = L.wTotal(w);
    var h = '<div class="row2">' + sel("preset", "profile.preset", D.presets.map(function (p) { return [p.id, p.name + ": " + p.note]; }), "Starting point") + "</div>";
    h += '<table class="wt"><thead><tr><th scope="col">Category</th><th scope="col">Weight</th><th scope="col">Suggested</th></tr></thead><tbody>';
    cats.forEach(function (c) { h += '<tr><th scope="row"><label for="w-' + c.id + '">' + esc(c.name) + '</label></th><td><input id="w-' + c.id + '" class="num" type="number" min="0" max="100" step="1" data-w="' + c.id + '" value="' + w[c.id] + '"></td><td class="mut">' + sug[c.id] + "</td></tr>"; });
    h += '</tbody><tfoot><tr><th scope="row">Total</th><td><strong class="' + (tot === 100 ? "ok" : "warn") + '">' + tot + '</strong></td><td class="mut">100</td></tr></tfoot></table>';
    if (tot !== 100) h += '<p class="fine warn">Weights add up to ' + tot + ". Scores are still calculated in proportion, but a total of 100 is easier to explain.</p>";
    h += '<div class="mini"><button class="btn sm" data-act="w-scale">Scale to 100</button><button class="btn sm" data-act="w-reset">Use suggested weights</button></div>';
    h += '<p class="fine">Suggested weights are a starting point, not a standard. Agree yours before any proposal arrives, and do not change them after you have seen scores.</p>';
    return h;
  }
  function gatesEditor() {
    var h = '<div class="ticks">';
    D.gates.forEach(function (g) { if (L.hasMod(S, g.mod)) h += chk("gate-" + g.id, "gates", g.id, g.t, S.gates.indexOf(g.id) >= 0); });
    h += "</div>";
    S.customGates.filter(function (x) { return x && x.trim(); }).slice(0, 4).concat([""]).forEach(function (t, i) {
      h += '<label class="fld" for="cg' + i + '"><span>' + (i ? "Another must-have" : "Add your own must-have") + '</span><input id="cg' + i + '" type="text" data-b="customGates.' + i + '" value="' + esc(t) + '" placeholder="For example: user interface available in French"></label>';
    });
    return h + '<p class="fine">Keep this list short. Each must-have can remove an otherwise strong vendor, so use it only for true deal-breakers.</p>';
  }
  function modsEditor() {
    return '<div class="ticks">' + D.modules.map(function (m) { return chk("mod-" + m.id, "profile.mods", m.id, m.name, S.profile.mods.indexOf(m.id) >= 0, m.fixed); }).join("") + "</div>";
  }

  // ---------- tool: keep or replace ----------
  function viewKeep() {
    var k = L.keepResult(S), h = '<form class="card"><h2>Score your current platform</h2><p class="mut">0 = no, 1 = partly, 2 = yes.</p>';
    D.keep.qs.forEach(function (q, i) {
      h += '<fieldset class="q"><legend><span class="qn">' + (i + 1) + "</span> <strong>" + esc(q[0]) + ".</strong> " + esc(q[1]) + '</legend><div class="seg">';
      D.keep.opts.forEach(function (o) { h += '<label><input type="radio" name="k' + i + '" data-keep="' + i + '" value="' + o[0] + '"' + (S.keep.a[i] === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>"; });
      h += "</div></fieldset>";
    });
    h += "</form>";
    h += '<section class="card result" id="out" aria-live="polite">';
    if (!k.done) h += '<h2>Your result</h2><p class="mut">' + k.answered + " of 8 answered. Your score appears here when you have answered all eight. Nothing is sent or stored on a server.</p>";
    else {
      h += '<p class="eyebrow">Your result</p><h2 class="res-title">' + k.total + " out of 16. " + esc(k.band.title) + '.</h2><div class="meter" role="img" aria-label="' + k.total + ' out of 16"><i style="width:' + (k.total * 100 / 16) + '%"></i></div><p>' + esc(k.band.text) + "</p>";
      if (k.lost.length) h += "<h3>Where you lost points</h3><ul>" + k.lost.map(function (x) { return "<li><strong>" + esc(x.name) + "</strong>: " + x.pts + (x.pts === 1 ? " point" : " points") + " lost</li>"; }).join("") + "</ul>";
      h += "<h3>What to do next</h3><p>" + esc(k.band.next) + "</p><h3>Timing</h3><ul>" + D.keep.timing.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
      h += actions("keep") + legalBox() + nextLink("keep");
    }
    return h + "</section>";
  }

  // ---------- tool: RFP builder ----------
  function viewRfp() {
    var P = S.profile, h = '<form class="card">';
    h += '<fieldset><legend><span class="qn">1</span> About you</legend><div class="row2">' + txt("org", "profile.org", "Organisation name (optional)", "Acme Group") + sel("driver", "profile.driver", D.drivers, "Main reason for buying") + sel("entities", "profile.entities", D.entities, "Reporting entities") + sel("contributors", "profile.contributors", D.contributors, "People who will submit data") + sel("assurance", "profile.assurance", D.assurance, "External assurance") + sel("region", "profile.region", D.regions.map(function (r) { return [r, r]; }), "Where data must be hosted") + "</div>" + txt("systems", "profile.systems", "Systems to connect (optional)", "For example: SAP S/4HANA, Workday, utility bill provider") + "</fieldset>";
    h += '<fieldset><legend><span class="qn">2</span> Scope</legend><p class="lab">What the software must cover</p>' + modsEditor() + '<p class="lab">Frameworks and questionnaires</p><div class="ticks cols">' + D.frameworks.map(function (f, i) { return chk("fw" + i, "profile.fws", f, f, P.fws.indexOf(f) >= 0); }).join("") + "</div>" + txt("fwo", "profile.fwOther", "Others, separated by commas", "For example: SFDR, GRESB") + "</fieldset>";
    h += '<fieldset><legend><span class="qn">3</span> Priorities</legend>' + weightsEditor() + "</fieldset>";
    h += '<fieldset><legend><span class="qn">4</span> Must-haves</legend>' + gatesEditor() + "</fieldset>";
    h += '<fieldset><legend><span class="qn">5</span> Format</legend><div class="row2">' + sel("detail", "profile.detail", [["short", "Short: about " + L.SHORT + " key questions"], ["full", "Full: up to " + L.N + " questions"]], "Length") + sel("publish", "profile.publish", [["yes", "Yes, show weights in the RFP"], ["no", "No, keep weights internal"]], "Tell vendors the weights?") + txt("issue", "profile.issue", "Date you plan to issue it (optional)", "", "date") + "</div></fieldset>";
    h += '<div class="nav"><button class="btn primary big" data-act="build">' + (S.built ? "Update my RFP" : "Build my RFP") + "</button></div></form>";
    h += '<section class="card result" id="out" aria-live="polite">';
    if (!S.built) h += '<h2>Your RFP</h2><p class="mut">Choose your scope and select Build my RFP. The full document appears here. Nothing is sent or stored on a server.</p>';
    else {
      var doc = L.rfpDoc(S), n = L.activeReqs(S).length;
      h += '<p class="eyebrow">Your RFP</p><h2 class="res-title">' + n + " questions, " + L.activeCats(S).length + " categories, " + L.activeGates(S).length + " must-haves</h2>";
      h += actions("rfp", '<button class="btn" data-act="doc">Download as Word</button><button class="btn" data-act="sheet">Download vendor response sheet (CSV)</button>');
      h += '<div class="paper" id="paper">' + L.docToHtml(doc) + "</div>" + legalBox() + cta("rfp") + nextLink("rfp");
    }
    return h + "</section>";
  }

  // ---------- tool: demo script ----------
  function viewDemo() {
    var d = L.demoSel(S), ids = d.sel.map(function (x) { return x.id; }), h = '<form class="card"><fieldset><legend><span class="qn">1</span> Scope</legend>' + modsEditor() + '</fieldset><fieldset><legend><span class="qn">2</span> What to ask</legend><div class="ticks">';
    d.all.forEach(function (x) { h += chk("dm-" + x.id, "demo.sel", x.id, x.t + (x.min ? " (" + x.min + " min)" : " (after the demo)"), ids.indexOf(x.id) >= 0); });
    h += '</div><p class="fine"><strong>' + d.sel.length + " questions, about " + d.minutes + " minutes</strong> plus time for discussion.</p></fieldset>";
    h += '<div class="nav"><button class="btn primary big" data-act="done-demo">' + (S.done.demo ? "Update my questions" : "Build my questions") + "</button></div></form>";
    h += '<section class="card result" id="out" aria-live="polite">';
    if (!S.done.demo) h += '<h2>Your demo questions</h2><p class="mut">Pick what to ask and select Build my questions. Nothing is sent or stored on a server.</p>';
    else {
      h += '<p class="eyebrow">Your demo questions</p><h2 class="res-title">' + d.sel.length + " questions, about " + d.minutes + " minutes</h2>" + actions("demo");
      h += '<div class="paper"><h3>Ground rules</h3><ul>' + D.demoRules.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + '</ul><table class="demo"><thead><tr><th>#</th><th>Ask the vendor to</th><th>Watch for</th><th>Score 0 to 5</th></tr></thead><tbody>';
      d.sel.forEach(function (x, i) { h += "<tr><td>" + (i + 1) + "</td><td><strong>" + esc(x.t) + "</strong>" + (x.min ? ' <span class="mut">' + x.min + " min</span>" : "") + "<br>" + esc(x.ask) + "</td><td>" + esc(x.watch) + '</td><td class="box"></td></tr>'; });
      h += "</tbody></table><p class=\"fine\">Scoring: " + D.scale.map(function (s) { return s[0] + " " + s[1].toLowerCase(); }).join("; ") + ".</p></div>" + legalBox() + nextLink("demo");
    }
    return h + "</section>";
  }

  // ---------- tool: reference call sheet ----------
  function viewRefs() {
    var r = L.refSel(S), ids = r.map(function (x) { return x.id; }), h = '<form class="card"><fieldset><legend><span class="qn">1</span> Questions</legend>', g = "";
    D.refs.forEach(function (x) { if (x.g !== g) { h += (g ? "</div>" : "") + '<p class="lab">' + esc(x.g) + '</p><div class="ticks">'; g = x.g; } h += chk("rf-" + x.id, "refs.sel", x.id, x.t, ids.indexOf(x.id) >= 0); });
    h += '</div><p class="fine"><strong>' + r.length + " questions.</strong> Twelve or so fits a 30-minute call.</p></fieldset><div class=\"nav\"><button class=\"btn primary big\" data-act=\"done-refs\">" + (S.done.refs ? "Update my call sheet" : "Build my call sheet") + "</button></div></form>";
    h += '<section class="card result" id="out" aria-live="polite">';
    if (!S.done.refs) h += '<h2>Your call sheet</h2><p class="mut">Pick your questions and select Build my call sheet. Nothing is sent or stored on a server.</p>';
    else {
      h += '<p class="eyebrow">Your call sheet</p><h2 class="res-title">' + r.length + " questions for each reference</h2>" + actions("refs");
      h += '<div class="paper"><p>Vendor: ________________ &nbsp; Customer: ________________ &nbsp; Date: __________</p><h3>Before you call</h3><ul>' + D.refRules.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul><table class="demo"><thead><tr><th>#</th><th>Question</th><th>Notes</th></tr></thead><tbody>';
      r.forEach(function (x, i) { h += "<tr><td>" + (i + 1) + "</td><td>" + esc(x.t) + '</td><td class="box wide"></td></tr>'; });
      h += "</tbody></table></div>" + legalBox() + nextLink("refs");
    }
    return h + "</section>";
  }

  // ---------- tool: scorecard ----------
  function scoreSel(v, c, cur) { var o = '<option value="">-</option>'; for (var i = 0; i <= 5; i++) o += opt(i, i, cur == null ? "" : cur); return '<select class="sc" id="s-' + v + "-" + c + '" data-b="scores.' + v + "." + c + '" data-num="1" aria-label="Score">' + o + "</select>"; }
  function viewScore() {
    var vs = L.vendorList(S), cats = L.activeCats(S), sc = L.scorecard(S), h = '<form class="card">';
    h += '<fieldset><legend><span class="qn">1</span> Vendors</legend><div class="row2">';
    S.vendors.forEach(function (n, i) { h += '<label class="fld" for="v' + i + '"><span>Vendor ' + (i + 1) + '</span><span class="with"><input id="v' + i + '" type="text" data-b="vendors.' + i + '" value="' + esc(n) + '" placeholder="Vendor name" autocomplete="off">' + (S.vendors.length > 2 ? '<button class="x" data-act="v-del" data-i="' + i + '" aria-label="Remove vendor ' + (i + 1) + '">&times;</button>' : "") + "</span></label>"; });
    h += '</div><div class="mini">' + (S.vendors.length < 6 ? '<button class="btn sm" data-act="v-add">Add a vendor</button>' : "") + "</div>" + txt("evaluator", "evaluator", "Your name (optional, shown on shared links)", "For example: Sam, Finance") + "</fieldset>";
    h += '<fieldset><legend><span class="qn">2</span> Scope and weights</legend><details' + (S.weights ? " open" : "") + '><summary>Change scope or weights</summary><p class="lab">In scope</p>' + modsEditor() + weightsEditor() + '</details><p class="fine">Using ' + cats.length + " categories. Weights: " + cats.map(function (c) { return esc(c.name) + " " + pct(sc.w, sc.tot, c.id) + "%"; }).join("; ") + ".</p></fieldset>";
    h += '<fieldset><legend><span class="qn">3</span> Must-haves</legend><details><summary>Choose must-haves (' + sc.gates.length + " set)</summary>" + gatesEditor() + "</details>";
    if (!vs.length) h += '<p class="mut">Name at least one vendor to start.</p>';
    else if (sc.gates.length) {
      h += '<div class="scroll"><table class="grid"><thead><tr><th scope="col">Pass or fail</th>' + vs.map(function (v) { return '<th scope="col">' + esc(v.name) + "</th>"; }).join("") + "</tr></thead><tbody>";
      sc.gates.forEach(function (g) { h += '<tr><th scope="row">' + esc(g.t) + "</th>" + vs.map(function (v) { var cur = (S.gateRes[v.i] || {})[g.id] || ""; return '<td data-v="' + esc(v.name) + '"><select class="sc g' + cur + '" id="g-' + v.i + "-" + g.id + '" data-b="gateRes.' + v.i + "." + g.id + '" aria-label="' + esc(v.name) + '">' + opt("", "-", cur) + opt("p", "Pass", cur) + opt("f", "Fail", cur) + "</select></td>"; }).join("") + "</tr>"; });
      h += "</tbody></table></div>";
    }
    h += "</fieldset>";
    h += '<fieldset><legend><span class="qn">4</span> Scores</legend>';
    if (vs.length) {
      h += '<details class="scale"><summary>How to score 0 to 5</summary><ul>' + D.scale.map(function (s) { return "<li><strong>" + s[0] + " " + esc(s[1]) + ".</strong> " + esc(s[2]) + "</li>"; }).join("") + "</ul></details>";
      h += '<div class="scroll"><table class="grid"><thead><tr><th scope="col">Category</th>' + vs.map(function (v) { return '<th scope="col">' + esc(v.name) + "</th>"; }).join("") + "</tr></thead><tbody>";
      cats.forEach(function (c) {
        h += '<tr><th scope="row">' + esc(c.name) + ' <span class="mut">' + pct(sc.w, sc.tot, c.id) + '%</span><details class="look"><summary>What to look for</summary><p>' + esc(c.why) + '</p><p class="lab">Strong answers</p><ul>' + c.strong.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul><p class="lab">Warning signs</p><ul>' + c.flags.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></details></th>";
        vs.forEach(function (v) {
          if (c.id === "co") h += '<td data-v="' + esc(v.name) + '"><input class="num cost" id="c-' + v.i + '" type="number" min="0" step="1000" data-b="costs.' + v.i + '" value="' + esc(S.costs[v.i] || "") + '" placeholder="3-yr cost" aria-label="Three-year cost, ' + esc(v.name) + '">' + (sc.costAuto ? '<span class="auto">' + L.costScores(S)[v.i] + "</span>" : scoreSel(v.i, c.id, (S.scores[v.i] || {})[c.id])) + "</td>";
          else h += '<td data-v="' + esc(v.name) + '">' + scoreSel(v.i, c.id, (S.scores[v.i] || {})[c.id]) + "</td>";
        });
        h += "</tr>";
      });
      h += '</tbody></table></div><p class="fine">Cost: enter each vendor’s total three-year cost in one currency and the score is calculated as 5 × lowest cost ÷ that vendor’s cost. Leave costs blank to score cost by hand.</p>';
    }
    h += "</fieldset>";
    h += '<fieldset><legend><span class="qn">5</span> More than one evaluator?</legend><details' + (S.others ? " open" : "") + '><summary>Combine scores from colleagues</summary><p class="mut">Each person scores in their own browser and selects Copy link to this result. Paste their links here, one per line. Vendor names must match. Scores are averaged, and rows where people differ by 2 or more points are flagged.</p><label class="fld" for="others"><span>Colleagues’ links</span><textarea id="others" rows="3" data-b="others" placeholder="Paste one link per line">' + esc(S.others) + '</textarea></label><p class="oth-status" role="status">' + (sc.evaluators > 1 ? "<strong>" + (sc.evaluators - 1) + (sc.evaluators > 2 ? " colleagues’ links read." : " colleague’s link read.") + "</strong> The scores below are now the average of " + sc.evaluators + " evaluators." : (String(S.others || "").trim() ? "No scorecard link found in that text yet. Paste the full link your colleague copied with Copy link to this result." : "")) + "</p></details></fieldset></form>";

    h += '<section class="card result" id="out" aria-live="polite">';
    if (!sc.rows.some(function (r) { return r.scored; })) h += '<h2>Your scorecard</h2><p class="mut">Name your vendors and enter a first score. The ranking appears here. Nothing is sent or stored on a server.</p>';
    else {
      h += '<p class="eyebrow">Your scorecard' + (sc.evaluators > 1 ? " · average of " + sc.evaluators + " evaluators" : "") + '</p><h2 class="res-title">' + (sc.ranked[0].failed.length ? "No vendor passes every must-have yet" : esc(sc.ranked[0].name) + " leads on " + sc.ranked[0].total + " out of 100") + "</h2>";
      sc.ranked.forEach(function (r, i) {
        var pill = r.failed.length ? '<span class="pill bad">Does not qualify</span>' : r.unknown.length ? '<span class="pill mid">' + r.unknown.length + " must-have" + (r.unknown.length > 1 ? "s" : "") + " not checked</span>" : sc.gates.length ? '<span class="pill good">Passes all must-haves</span>' : "";
        h += '<div class="vrow' + (r.failed.length ? " out" : "") + '"><div class="vhead"><span class="rank">' + (i + 1) + '</span><strong class="vname">' + esc(r.name) + '</strong><span class="vtot">' + r.total + "</span></div>" + '<div class="meter" role="img" aria-label="' + r.total + ' out of 100"><i style="width:' + r.total + '%"></i></div><p class="vmeta">' + pill + (r.scored < r.of ? ' <span class="pill mid">' + r.scored + " of " + r.of + " scored</span>" : "") + (r.cost ? ' <span class="mut">Three-year cost: ' + r.cost.toLocaleString("en-GB") + "</span>" : "") + "</p>";
        if (r.failed.length) h += '<p class="fine">Failed: ' + r.failed.map(function (g) { return esc(g.t); }).join("; ") + ".</p>";
        h += '<details><summary>Category detail</summary><table class="det"><thead><tr><th>Category</th><th>Weight</th><th>Score</th><th>Points</th></tr></thead><tbody>' + sc.cats.map(function (c) { var s = r.per[c.id]; return "<tr><td>" + esc(c.name) + "</td><td>" + pct(sc.w, sc.tot, c.id) + "%</td><td>" + (s == null ? "-" : s) + "</td><td>" + (s == null ? "0" : Math.round(sc.w[c.id] * s / 5 * 1000 / sc.tot) / 10) + "</td></tr>"; }).join("") + "</tbody></table></details></div>";
      });
      if (sc.notes.length) h += '<h3>Reading the result</h3><ul class="notes">' + sc.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
      h += '<p class="fine">A weighted score organises judgment; it does not replace it. Small gaps are not meaningful. Check references and run a proof of concept on your own data before you decide.</p>';
      h += actions("score", '<button class="btn" data-act="score-csv">Download scorecard (CSV)</button>') + legalBox() + cta("scorecard") + nextLink("score");
    }
    return h + "</section>";
  }

  // ---------- hub ----------
  var GET = {"keep": "A score out of 16 and a keep, fix or replace verdict", "rfp": "An RFP to edit in Word, plus a vendor response sheet", "demo": "A timed list of what to ask every vendor to show", "refs": "A call sheet of questions for reference customers", "score": "A weighted ranking of your vendors, with a CSV export"};
  function viewHub() {
    var h = "<p class=\"pathnote\"><strong>Use one tool or all five.</strong> Each works on its own and gives you its own document. Running a full selection? Work through them in order. Only need an RFP? Go straight to step 2.</p>" + '<ol class="path">';
    D.tools.forEach(function (t, i) { var done = !!L.summary(t.id, S); h += '<li class="' + (done ? "done" : "") + '"><a href="' + href(t.id) + '"><span class="step">' + (i + 1) + ". " + esc(t.step) + "</span><strong>" + esc(t.name) + "</strong><span>" + esc(t.tagline) + '</span><span class="get"><b>You get</b>' + esc(GET[t.id]) + '</span><span class="meta">' + esc(t.time) + (done ? " · saved in this browser" : "") + "</span></a></li>"; });
    return h + "</ol>";
  }

  // ---------- combined pack ----------
  function packText() { return D.tools.map(function (t) { return L.summary(t.id, S); }).filter(Boolean).join("\n\n----------\n\n"); }
  function pack() {
    var done = D.tools.filter(function (t) { return L.summary(t.id, S); });
    if (!done.length) return tool === "hub" ? '<section class="card pack"><h2>Your selection pack</h2><p class="mut">Nothing saved yet. Each tool you finish is listed here, in this browser only, so you can reopen it or send everything to yourself in one go.</p></section>' : "";
    var h = '<section class="card pack"><h2>Your selection pack</h2>';
    if (tool === "hub") {
      h += '<p class="mut">' + done.length + " of " + D.tools.length + " tools done. Saved in this browser only.</p>";
      h += '<ul class="packlist">' + D.tools.map(function (t, i) { var s = L.summary(t.id, S), line = s ? (s.split("\n")[1] || "Done") : "Not started. You get: " + GET[t.id].charAt(0).toLowerCase() + GET[t.id].slice(1) + "."; return '<li class="' + (s ? "done" : "todo") + '"><span class="pn">' + (i + 1) + "</span><div><strong>" + esc(t.name) + "</strong><span>" + esc(line) + '</span></div><a class="btn' + (s ? "" : " ghost") + '" href="' + href(t.id) + '">' + (s ? "Open" : "Start") + "</a></li>"; }).join("") + "</ul>";
      h += '<details class="packraw"><summary>Preview the text summary that gets emailed or copied</summary><pre class="packtext">' + esc(packText()) + "</pre></details>";
      h += '<p class="fine">The buttons below send a short text summary of each result. The full documents, such as the Word RFP and the scorecard CSV, are downloaded inside each tool.</p>';
    } else h += '<p class="mut">Saved in this browser only: ' + done.map(function (t) { return '<a href="' + href(t.id) + '">' + esc(t.name) + "</a>"; }).join(", ") + ".</p>";
    return h + '<div class="actions"><button class="btn primary" data-act="copy-all">Copy all results</button><button class="btn ghost" data-act="clear-all">Clear everything</button></div><p class="fine">' + esc(D.legal.short) + "</p></section>";
  }

  // ---------- render ----------
  // Update the page in place so focus, caret position, open panels and scroll survive every change.
  function same(a, b) { return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.tagName === b.tagName && (a.id || "") === (b.id || ""))); }
  function morph(from, to) {
    var i, fa = from.attributes, ta = to.attributes;
    for (i = fa.length - 1; i >= 0; i--) if (!to.hasAttribute(fa[i].name) && !(from.tagName === "DETAILS" && fa[i].name === "open")) from.removeAttribute(fa[i].name);
    for (i = 0; i < ta.length; i++) if (from.getAttribute(ta[i].name) !== ta[i].value) from.setAttribute(ta[i].name, ta[i].value);
    if (from.tagName === "INPUT") { if (from.type === "checkbox" || from.type === "radio") from.checked = to.hasAttribute("checked"); else if (from !== document.activeElement) from.value = to.getAttribute("value") || ""; return; }
    if (from.tagName === "TEXTAREA") { if (from !== document.activeElement) from.value = to.value; return; }
    kids(from, to);
    if (from.tagName === "SELECT") from.value = to.value;
  }
  function kids(from, to) {
    var fc = from.firstChild, tc = to.firstChild, next, m, n;
    while (tc) {
      next = tc.nextSibling;
      if (fc && same(fc, tc)) { if (fc.nodeType === 1) morph(fc, tc); else if (fc.nodeValue !== tc.nodeValue) fc.nodeValue = tc.nodeValue; fc = fc.nextSibling; }
      else {
        m = null;
        if (fc && tc.nodeType === 1 && tc.id) for (n = fc.nextSibling; n; n = n.nextSibling) if (n.nodeType === 1 && n.id === tc.id && n.tagName === tc.tagName) { m = n; break; }
        if (m) { from.insertBefore(m, fc); morph(m, tc); } else from.insertBefore(tc, fc);
      }
      tc = next;
    }
    while (fc) { n = fc.nextSibling; from.removeChild(fc); fc = n; }
  }
  var VIEWS = { hub: viewHub, keep: viewKeep, rfp: viewRfp, demo: viewDemo, refs: viewRefs, score: viewScore }, lastTool = null;
  function render() {
    app.setAttribute("data-tool", tool);
    var head = "";
    if (PREVIEW) {
      var t = L.byId(D.tools, tool);
      head = '<nav class="pv-nav" aria-label="Tools"><a href="#hub"' + (tool === "hub" ? ' aria-current="page"' : "") + ">All tools</a>" + D.tools.map(function (x) { return '<a href="#' + x.id + '"' + (x.id === tool ? ' aria-current="page"' : "") + ">" + esc(x.name) + "</a>"; }).join("") + "</nav>" +
        '<header class="pv-head"><p class="eyebrow">' + (t ? "Step " + (D.tools.indexOf(t) + 1) + " of 5 · " + esc(t.step) + " · " + esc(t.time) : "Free · No sign-up · Sources last checked " + D.meta.checkedText) + "</p><h1>" + esc(t ? t.h1 : "Run a fair ESG software selection, from RFP to scorecard") + '</h1><p class="lede">' + esc(t ? t.intro : "Five free tools that take you from deciding whether to switch through to a scored decision.") + "</p></header>";
    }
    var html = head + VIEWS[tool]() + pack() + '<p class="toast" id="toast" role="status" aria-live="polite"></p>';
    if (lastTool !== tool) { app.innerHTML = html; lastTool = tool; }
    else { var tpl = document.createElement("div"); tpl.innerHTML = html; var keepToast = (document.getElementById("toast") || {}).textContent; kids(app, tpl); if (keepToast) document.getElementById("toast").textContent = keepToast; }
    if (toastMsg) { toast(toastMsg); toastMsg = ""; }
  }
  function toOut() { var o = document.getElementById("out"); if (o) o.scrollIntoView({ behavior: "smooth", block: "start" }); }

  // ---------- events ----------
  function listToggle(path, v, on) {
    var arr = get(path);
    if (arr == null) { arr = (path === "demo.sel" ? L.demoSel(S).sel : L.refSel(S)).map(function (x) { return x.id; }); }
    arr = arr.filter(function (x) { return x !== v; }); if (on) arr.push(v); set(path, arr);
  }
  app.addEventListener("input", function (e) {
    var t = e.target, b = t.getAttribute("data-b");
    if (b && (t.type === "text" || t.tagName === "TEXTAREA")) { set(b, t.value); save(); if (b === "others") render(); }
  });
  app.addEventListener("change", function (e) {
    var t = e.target, b = t.getAttribute("data-b");
    if (t.hasAttribute("data-list")) listToggle(t.getAttribute("data-list"), t.value, t.checked);
    else if (t.hasAttribute("data-keep")) S.keep.a[+t.getAttribute("data-keep")] = +t.value;
    else if (t.hasAttribute("data-w")) { var w = L.weights(S); w[t.getAttribute("data-w")] = Math.max(0, parseFloat(t.value) || 0); S.weights = w; }
    else if (b) {
      var v = t.value;
      if (t.hasAttribute("data-num")) v = v === "" ? null : +v;
      if (t.type === "number") v = v === "" ? "" : Math.max(0, parseFloat(v) || 0);
      set(b, v);
      if (b === "profile.preset") S.weights = null;
      if (b.indexOf("customGates") === 0) S.customGates = Array.prototype.slice.call(S.customGates).map(function (x) { return x || ""; }).filter(function (x) { return x.trim(); });
    } else return;
    save(); render();
  });
  app.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var a = b.getAttribute("data-act"), T = L.byId(D.tools, tool), name = T ? T.name : "";
    if (a === "build") { S.built = true; save(); render(); toOut(); }
    if (a === "done-demo" || a === "done-refs") { S.done[a.slice(5)] = 1; save(); render(); toOut(); }
    if (a === "w-scale") { S.weights = L.to100(L.weights(S)); save(); render(); }
    if (a === "w-reset") { S.weights = null; save(); render(); }
    if (a === "v-add") { S.vendors.push(""); save(); render(); var n = document.getElementById("v" + (S.vendors.length - 1)); if (n) n.focus(); }
    if (a === "v-del") {
      var i = +b.getAttribute("data-i"), shift = function (o) { var r = {}; Object.keys(o || {}).forEach(function (k) { if (+k < i) r[k] = o[k]; if (+k > i) r[+k - 1] = o[k]; }); return r; };
      S.vendors.splice(i, 1); S.scores = shift(S.scores); S.gateRes = shift(S.gateRes); S.costs = shift(S.costs); save(); render();
    }
    if (a === "email") mail("My " + name.toLowerCase() + " (Novisto " + D.meta.short + ")", L.summary(tool, S), tool);
    if (a === "copy") copy((tool === "rfp" ? L.docToText(L.rfpDoc(S)) : L.summary(tool, S) + footText(tool)), "Copied.");
    if (a === "link") copy(shareUrl(tool), "Link copied. Anyone with it sees these answers and this result.");
    if (a === "print") window.print();
    if (a === "reset") {
      var d = L.defaults(); SLICE[tool].forEach(function (k) { if (k !== "profile" || tool === "rfp") S[k] = d[k]; });
      if (tool === "rfp") S.built = false; if (tool === "score") S.others = ""; delete S.done[tool]; save(); render(); window.scrollTo({ top: app.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
    }
    if (a === "doc") {
      var doc = L.rfpDoc(S), html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' + esc(doc.title) + "</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.4}h1{font-size:20pt}h2{font-size:14pt;margin-top:18pt}h3{font-size:12pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4pt 6pt;text-align:left;vertical-align:top}.note{font-size:9pt;color:#555;margin-top:18pt}</style></head><body>" + L.docToHtml(doc) + "</body></html>";
      download("ESG-software-RFP.doc", "application/msword", "﻿" + html); toast("Word file downloaded. Edit it and add your procurement terms.");
    }
    if (a === "sheet") {
      var rows = [["ID", "Category", "Type", "Question", "Response (Yes / Partly / No / Roadmap with date)", "Evidence", "Comments"]];
      L.activeGates(S).forEach(function (g, k) { rows.push(["M" + (k + 1), "Mandatory", "Pass or fail", g.t, "", "", ""]); });
      L.activeReqs(S).forEach(function (r) { rows.push([r.id, L.byId(D.cats, r.cat).name, "Scored", r.t, "", "", ""]); });
      rows.push([], [D.legal.short]);
      download("ESG-software-RFP-response-sheet.csv", "text/csv;charset=utf-8", csv(rows)); toast("Response sheet downloaded. Send it to vendors with the RFP.");
    }
    if (a === "score-csv") {
      var sc = L.scorecard(S), R = [["Category", "Weight %"].concat(sc.rows.reduce(function (x, r) { return x.concat([r.name + " score (0-5)", r.name + " points"]); }, []))];
      sc.cats.forEach(function (c) { R.push([c.name, pct(sc.w, sc.tot, c.id)].concat(sc.rows.reduce(function (x, r) { var s = r.per[c.id]; return x.concat([s == null ? "" : s, s == null ? 0 : Math.round(sc.w[c.id] * s / 5 * 1000 / sc.tot) / 10]); }, []))); });
      R.push(["Total out of 100", 100].concat(sc.rows.reduce(function (x, r) { return x.concat(["", r.total]); }, [])));
      R.push(["Three-year cost", ""].concat(sc.rows.reduce(function (x, r) { return x.concat([r.cost || "", ""]); }, [])));
      sc.gates.forEach(function (g) { R.push(["Must-have: " + g.t, ""].concat(sc.rows.reduce(function (x, r) { var v = (S.gateRes[r.i] || {})[g.id]; return x.concat([v === "p" ? "Pass" : v === "f" ? "Fail" : "Not checked", ""]); }, []))); });
      R.push([], [D.legal.short]);
      download("ESG-vendor-scorecard.csv", "text/csv;charset=utf-8", csv(R)); toast("Scorecard downloaded.");
    }
    if (a === "email-all") mail("My ESG software selection pack (Novisto " + D.meta.short + ")", packText(), null);
    if (a === "copy-all") copy(packText() + footText(null), "All results copied.");
    if (a === "clear-all") { S = L.defaults(); save(); lastTool = null; render(); }
  });
  app.addEventListener("submit", function (e) { e.preventDefault(); });
  if (EMBED) Array.prototype.forEach.call(document.querySelectorAll("a[data-int]"), function (a) { a.setAttribute("href", a.getAttribute("href") + "?embed=1"); });
  window.addEventListener("hashchange", function () { if (PREVIEW || /s=/.test(location.hash)) { readHash(); render(); if (PREVIEW) window.scrollTo(0, 0); } });

  readHash(); render();
})();
