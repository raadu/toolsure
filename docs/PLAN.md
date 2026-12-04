# ToolSure: Hackathon Plan (v1 demo)

## Context
Service companies are adopting AI tools (ChatGPT, Copilot, DeepSeek, meeting bots…) faster than they can vet them. ToolSure lets a company admin (e.g. HR) upload the company's own policy document, pick the AI tools the company uses, and get a clear report: **which tools are risky, why (GDPR, EU AI Act, the company's own policy), and what safer alternatives to use**. The policy text is cleaned of sensitive data **in the browser** before anything is sent to a third-party AI.

Hackathon constraints: built in one day with Next.js, no auth, no database, a free AI API and free hosting, Swedish by default with English as an option, and a simple responsive UI that is easy to use.


---

## 1. Key decisions (recommended)

| Topic | Recommendation | Why |
|---|---|---|
| Framework | **Next.js 16.5 (Active LTS, App Router, Cache Components) + TypeScript** | Your requirement. |
| Styling/UI | **Tailwind CSS v4 + shadcn/ui** (Base UI primitives) + lucide-react icons | Accessible components (focus, ARIA, keyboard) out of the box, fast to build. |
| AI provider | **Groq** (free tier), model `llama-3.3-70b-versatile` (fallback `openai/gpt-oss-120b`), JSON mode | Very fast (good for a live demo), free with no card, and Groq does not train on API data. That matters for a privacy product. Gemini's free tier *may use inputs for training*, which would undercut the pitch. |
| "No backend" | **No separate server and no DB.** One stateless Next.js Route Handler (`/api/analyze`) proxies to Groq. | The API key must not ship to the browser. A route handler is a single serverless function on the same deploy, not a backend to maintain. |
| Storage | `localStorage` only (last analysis plus the user's selections) | Data persists between visits without a DB. |
| Redaction | **Client-side** (in the browser) before any network call | Strong privacy story: raw policy never leaves the device. |
| i18n | **Next.js built-in i18n**: `proxy.ts` redirect, `app/[lang]` root layout, JSON dictionaries. Routes `/sv` (default) and `/en`. The chosen language is remembered in a cookie. | No extra dependency, and it is the pattern in the official Next.js 16 docs. |
| Deploy | **Vercel Hobby (free)**, `GROQ_API_KEY` as an env var | Zero-config for Next.js, gives a preview URL per push. |
| Repo | Public GitHub repo **`raadu/toolsure`** | Your request. |

---

## 2. User flow (4-step wizard, one screen per step)

```
[1 Policy] → [2 Review & redact] → [3 Select tools] → [4 Report]
```
A progress stepper sits at the top, with Back/Next at the bottom (sticky on mobile). Users can go back to any earlier step.

**Landing (`/sv`)**: a one-line value prop, a 3-step "how it works", a primary CTA **"Kom igång"** and a secondary CTA **"Testa med exempelpolicy"**. The secondary CTA loads a bundled sample policy so the demo never depends on having a file ready.

**Step 1: Upload policy**
- Drag-and-drop zone, plus a file picker and a "paste text" tab. Accepts **PDF, DOCX, TXT/MD**, max ~5 MB.
- Parsing in the browser: `pdfjs-dist` (PDF) and `mammoth` (DOCX). Plain text is read natively.
- Optional field: "Company name" (masked during redaction).
- Error states: unsupported type, scanned PDF with no text ("This PDF appears to be scanned…"), file too large.

**Step 2: Review & redact (the trust moment)**
- Shows the extracted text with **highlighted redactions**, each replaced by a typed token (`[EMAIL_1]`, `[PERSONNUMMER_1]`…).
- A summary chip row shows counts ("3 e-postadresser, 2 telefonnummer, 1 personnummer").
- Users can **toggle each redaction off** or **select any text and redact it manually**.
- Clear statement: "Only the redacted text below will be sent to the AI."
- Long documents are trimmed to the token budget (see §5), and the UI says so.

**Step 3: Select tools** (first demo: six tools as icon cards, see §8 step 4; the rest below comes later)
- A searchable grid of AI tool cards from a curated catalog (logo initial, name, vendor, category chip). Multi-select uses checkboxes, with a filter by category (Chat assistants, Coding, Meetings/Transcription, Writing, Image, Agents).
- For each selected tool, an optional "How do you use it?" field and a plan dropdown (Free / Pro / Team / Enterprise). Plan changes risk a lot: ChatGPT Free and ChatGPT Enterprise are very different.
- "+ Add a tool not on the list" for free-text entry.

**Step 4: Report**
- **Overall summary card**: an overall risk score, counts of High/Medium/Low tools, and the top 3 actions.
- **Per-tool cards**, sorted by risk:
  - A risk badge (High/Medium/Low) with a color plus an icon plus text, so the badge does not rely on color alone.
  - **Risks**: each risk has a category (Data privacy/GDPR, Data residency & transfers, Training on your data, EU AI Act, Security/certifications, Conflicts with your policy), a short explanation, and a **quote/reference to the relevant policy clause** when one applies.
  - **Safer alternatives**: 1–3 alternatives with the reason each is safer (e.g. EU hosting, no training, DPA available).
  - **Recommended actions** (e.g. "Switch to Team plan", "Disable chat history", "Sign DPA").
  - **Recent incidents**: a collapsible list with date, type badge (data leak / fine / ban / CVE), one-line summary and source link.
  - **Regulation references**: chips such as "AI Act Art. 26" or "GDPR Art. 44". Each opens a short plain-language explanation and links to EUR-Lex.
- Actions: **Print / Save as PDF** (print stylesheet), **Copy as Markdown**, **Start over**.
- Persistent disclaimer: "Not legal advice. Verify with your DPO/legal."
- The report language follows the selected UI language (the prompt instructs the model to answer in sv/en).

---

## 3. Sensitive-data filter (client-side, `lib/redact/`)

### How the app decides what is sensitive
No AI is used for this step, because sending the text to an AI to find secrets would defeat the purpose. Detection runs **fully in the browser** in four layers. Each layer outputs findings `{type, start, end, value, confidence}`, and the review screen merges them:

**Layer 1: Pattern detectors (exact formats, high confidence)**
Regular expressions, plus checksum validation where a format has one, so that random numbers are not flagged.
- Email addresses
- Phone numbers (Swedish `+46`/`07x` formats and international)
- **Swedish personnummer / samordningsnummer** (`YYMMDD-XXXX`, `YYYYMMDDXXXX`), with a valid date and a **Luhn check**
- **Organisationsnummer** (`NNNNNN-NNNN`, Luhn)
- IBAN, bankgiro / plusgiro, payment card numbers (Luhn)
- IP addresses, API keys/tokens (long random strings, `sk-…`, `ghp_…`), URLs with query strings
- Swedish postcodes (`NNN NN`) and street patterns (`…gatan 12`, `…vägen 3`)

**Layer 2: Financial and business data (context-based)**
Money figures are sensitive mainly because of what they describe, so this layer looks at the words around each number:
- **Money amounts in any form**: `1 250 000 kr`, `SEK 2,5 milj.`, `3 MSEK`, `€40k`, `$1.2M`, `12 tkr`, `2,5 miljoner kronor`. These are always redacted as `[BELOPP_n]` / `[AMOUNT_n]`.
- **Numbers or percentages near a financial keyword**, checked within a window of about 8 words. The keyword list is bilingual: *budget, omsättning, intäkter, vinst, förlust, resultat, rörelseresultat, EBITDA, marginal, lön, löner, bonus, prognos, kostnad, investering, värdering, revenue, profit, loss, margin, salary, forecast, valuation, turnover*. Example: "vinsten ökade med 14 %" → `vinsten ökade med [FINANS_1]`.
- **Confidentiality markers**: whole sentences or paragraphs that contain *konfidentiellt, sekretess, internt, får ej spridas, confidential, internal only, NDA* are **flagged for review** (highlighted, not auto-removed), so the admin decides.
- The keyword lists live in `lib/redact/keywords.ts`, so they are easy to extend (e.g. customer names, project codenames).

**Layer 3: Company-specific terms**
- The company name from step 1, plus a "Words to always hide" field (client names, product codenames, people's names). Matching is case-insensitive and also covers inflected forms such as Swedish genitive "-s".

**Layer 4: Human review (step 2)**
- Everything found is highlighted by type and color. The admin can switch off any false positive, or select any text to redact it manually.
- A **strictness switch** offers two levels. *Standard* is the default and applies layers 1–3. *Strict* additionally hides **all** numbers and all capitalized words in the middle of sentences, which catches most names.
- The redacted text is exactly what is sent. A "View what is sent" toggle shows the final payload.

**Known limits (stated in the UI):** person names are only caught through layer 3 or strict mode. Real name detection (NER) is a stretch goal: an in-browser model via `transformers.js`, ~100 MB, too heavy for the first demo.

All detectors are unit tested with Swedish and English fixtures, including negative cases: a random 10-digit number must not be flagged as a personnummer, and "2025" alone is not money.

---

## 4. Tool catalog (`data/tools.json`, static and curated)
About 20 AI tools with baseline facts, so the LLM is **grounded** and hallucinates less:
`id, name, vendor, vendorCountry, category, plans[], euDataResidency (yes/no/enterprise-only), trainsOnInputsByDefault (per plan), dpaAvailable, certifications (ISO 27001/SOC 2), notes, url`.

Initial list: ChatGPT, Microsoft 365 Copilot, Google Gemini, Claude, Mistral Le Chat, DeepSeek, Perplexity, GitHub Copilot, Cursor, Grammarly, Notion AI, Otter.ai, Fireflies.ai, Zoom AI Companion, Midjourney, DALL·E/Image tools, Canva AI, Jasper, Meta AI, Self-hosted open models (Llama/Mistral).
The facts are written once from public vendor docs, with a "last verified" date. The catalog is also the source for the alternatives list, which keeps suggestions realistic (e.g. Mistral as an EU-based option).

Future: add categories for recruitment, communication and other tools using the same schema.

---

## 5. Knowledge sources the AI is pointed to
The AI does not answer from memory alone. Each request is grounded in three sources, and the report cites them with links.

### 5a. EU rules and regulations (`data/regulations.json`, curated and static)
A short summary of each relevant provision (sv + en), with the article number and the official EUR-Lex link:
- **EU AI Act (Reg. 2024/1689)**: Art. 4 AI literacy, Art. 5 prohibited practices, Art. 6 + Annex III high-risk uses (e.g. **employment/recruitment**, worker monitoring), Art. 26 deployer obligations, Art. 50 transparency, GPAI provider obligations, and the application timeline.
- **GDPR (Reg. 2016/679)**: Art. 5 principles, Art. 6 lawful basis, Art. 28 processor agreement (DPA), Art. 32 security, Art. 35 DPIA, Ch. V (Art. 44–49) third-country transfers and the EU-US Data Privacy Framework.
- **NIS2** (security of the supply chain), at a high level only.
- National guidance: IMY (the Swedish Authority for Privacy Protection) and EDPB statements on generative AI.
- About 25–30 entries. The application dates are checked against official sources while curating, since the AI Act timeline has been subject to amendments.

> **Implemented:** 19 entries in `data/regulations.json`, checked 2026-12-04, see [REGULATIONS.md](REGULATIONS.md). The AI Act dates are as amended by Regulation (EU) 2026/1744 (high-risk Annex III from 2 December 2027). IMY and EDPB guidance are not included yet.

### 5b. Recent incidents database (security, risk, EU violations)
Findings:
- [AI Incident Database (AIID)](https://incidentdatabase.ai/research/snapshots/) is open and publishes full database snapshots (latest is from Aug 2026).
- Its GraphQL endpoint is [documented](https://github.com/glo26/aiid), but the project is [restructuring that API](https://github.com/responsible-ai-collaborative/aiid), and one source says it rejects requests that do not come from its own site. It is **not reliable for a live demo**.
- [OECD AI Incidents Monitor](https://oecd.ai/en/incidents-methodology) is browsable, but I found no public API.
- [NIST NVD CVE API 2.0](https://nvd.nist.gov/developers/start-here) is a real open API for **security vulnerabilities**. It is free, and without a key it allows 5 requests per 30 s. A free key allows 50.

> **Implemented (AIID part):** see [INCIDENTS.md](INCIDENTS.md). `data/aiid-incidents.json` is generated from the AIID weekly Excel export by `npm run import:aiid`. Querying, ranking and evidence profiles are in `lib/knowledge/incidents.ts`, and the prompt context and citation checks are in `lib/knowledge/incident-context.ts`. Incident IDs use the format `AIID-<n>`.

Recommended hybrid (still no DB):
1. **`data/incidents.json`**: a curated snapshot of ~40–60 incidents, built from an AIID snapshot export, OECD AIM and regulator decisions (e.g. Italian Garante actions against OpenAI and DeepSeek, company data leaks via chatbots). Each entry has `{id, date, tools[], vendor, type (data leak / GDPR fine / ban / security flaw / misuse), jurisdiction, summary_sv, summary_en, sourceUrl}`. A small script `scripts/import-aiid.ts` filters the AIID snapshot by the vendors in the catalog, so refreshing is one command. Every incident is checked against its source while curating.
2. **Live security lookup**: `/api/analyze` queries the **NVD CVE API** by tool/vendor keyword and keeps the 3 most recent high-severity CVEs per tool. Results are cached with Next.js `fetch(..., { next: { revalidate: 86400 } })`, which uses Vercel's built-in cache with no DB. The lookup has a 4 s timeout and silently falls back to the snapshot, so the demo never breaks.
3. **Stretch goal**: a live AIID query if the endpoint works from the server, merged with the snapshot.

### 5c. The company's policy (redacted, from step 2)

---

## 5d. AI integration (`app/api/analyze/route.ts`)
- Request: `{ locale, policyText (redacted, trimmed), tools: [{id|name, plan, usage}] }`, validated with **zod**.
- **Prompt assembly** (server side, in this order):
  1. **System**: "You are an EU AI-governance analyst. Use ONLY the facts, regulations and incidents provided. Cite regulation IDs and incident IDs. Never invent policy clauses. Answer in {sv|en}. Output strict JSON matching the schema."
  2. **Regulations context**: the relevant entries from `regulations.json`, selected by the tool categories and uses (e.g. recruitment use pulls in AI Act Annex III).
  3. **Incidents context**: incidents matching the selected tools/vendors (top 5 per tool, newest first), plus live NVD CVEs.
  4. **Tool facts**: catalog entries for the selected tools and their candidate alternatives.
  5. **Company policy**: the redacted text in a `<policy>` block.
  6. **Task**: for each tool, assess the risks against the policy and the regulations, cite incidents, and suggest safer alternatives from the catalog.
- The prompt is sent to Groq through the `groq-sdk` package with `response_format: { type: "json_object" }` and temperature 0.2.
- The response is validated with zod. If validation fails, the route retries once with a "fix your JSON" message, then returns a friendly error. The server then **verifies citations**: any regulation or incident ID not found in the provided context is dropped, which stops fabricated sources.
- **Token budget**: Groq free tier has tight tokens-per-minute limits. The budget is roughly: policy ≤ 12k characters (≈3–4k tokens), regulations ≈ 1.5k tokens, incidents ≈ 1k tokens, tool facts ≈ 1k tokens. If the policy is longer, a client-side keyword filter keeps the paragraphs about AI, data, confidentiality, IT, security or third parties, and the UI says so. v1 caps selection at **6 tools per analysis**. If more are selected, the route analyzes them in batches of 3, run one after another so the free rate limit is not hit, and the UI shows progress.
- Errors: 429 (rate limit) shows "Busy, try again in a minute". A missing key shows a clear dev message.
- Stateless: nothing is logged or stored server-side.
- `export const maxDuration = 60`.

Output schema (abridged):
```ts
{ summary: { overallRisk: "high"|"medium"|"low", headline: string, topActions: string[] },
  tools: [{ name, riskLevel,
            risks: [{ category, title, explanation, policyQuote?, regulationIds: string[], incidentIds: string[] }],
            alternatives: [{ name, why }], actions: string[] }] }
// The UI resolves regulationIds/incidentIds to titles + source links from the JSON files and NVD data.
```

---

## 6. UX & accessibility guidelines applied
- Mobile-first, and responsive at 360px, 768px and 1280px+. Tool grid columns: 1 → 2 → 3.
- One primary action per screen, with clear labels in plain language (no jargon like "PII", which the UI calls "känsliga uppgifter").
- WCAG 2.1 AA: contrast ≥ 4.5:1, visible focus rings, full keyboard operation, `aria-live` announcements for loading and results, labeled form controls, and touch targets ≥ 44px.
- Loading: skeleton report plus step text ("Analyserar ChatGPT…") so the wait feels short. Groq usually responds in under 5 s.
- Empty, error and success states designed for every step.
- `prefers-reduced-motion` respected. Light theme first, dark mode optional if time allows.
- Language switcher (SV | EN) in the header keeps the current step and state.
- Calm visual identity: neutral background, one trust-blue accent, and risk colors (red/amber/green) always paired with an icon and text.

---

## 7. Project structure
```
toolsure/
  app/
    [locale]/layout.tsx         # header (logo, SV/EN switch), footer disclaimer
    [locale]/page.tsx           # landing
    [locale]/analyze/page.tsx   # 4-step wizard (client component)
    api/analyze/route.ts        # builds grounded prompt, calls Groq (stateless)
  components/
    wizard/ Stepper, StepUpload, StepRedact, StepTools, StepReport
    report/ RiskBadge, ToolRiskCard, SummaryCard, IncidentList, RegulationChip
    ui/                         # shadcn components
    LanguageSwitcher.tsx
  lib/
    parse/ pdf.ts, docx.ts, text.ts
    redact/ patterns.ts, financial.ts, keywords.ts, luhn.ts, redact.ts (+ tests)
    knowledge/ regulations.ts, incidents.ts, nvd.ts   # select & fetch context
    ai/ prompt.ts, schema.ts (zod), verifyCitations.ts
    storage.ts                  # localStorage helpers
  data/ tools.json, regulations.json, incidents.json,
        sample-policy.sv.md, sample-policy.en.md      # sample includes fake budget/personnummer to show redaction
  scripts/ import-aiid.ts       # refresh incidents.json from an AIID snapshot
  messages/ sv.json, en.json    # translation dictionaries
  i18n/ config.ts, dictionaries.ts, provider.tsx; proxy.ts
  .env.example                  # GROQ_API_KEY=
  README.md                     # pitch, screenshots, run & deploy steps
```

---

## 8. Build order (one-day timeline)
1. **Setup (≈45 min)**: `create-next-app` (TS, Tailwind, App Router, ESLint), shadcn init, built-in i18n with sv/en, base layout and header. `git init`, `gh repo create toolsure --public --source . --push`. Connect Vercel to the repo and add `GROQ_API_KEY`.
2. **Landing page (≈1.5 h)**: a scrolling product page with a hero and a "Try it for free" button (links to `/free-trial`), who it is for and why, benefits and how it works, and the team. Fonts: Atkinson Hyperlegible Next for body text, Familjen Grotesk for headings. `/free-trial` is a placeholder until the trial flow is designed.
3. **Free trial: upload and review (PDF only) ✅**: a wide upload button, Next step, and a note on what comes next. The PDF is read in the browser with `unpdf` (pdf.js). The sensitive-data engine is in `lib/redact/` (layers 1–3 + strict mode). The review screen has clickable marks, select-to-hide, words to always hide, a strict switch, a "what will be sent" view and consent. State is kept in sessionStorage. It is tested against the demo policies in `/demo`. Word/TXT/paste come later.
3b. **Redaction**: done as part of step 3.
4. **Tool selection ✅**: six common AI tools in `data/tools.ts`, shown as selectable cards with icon and name: ChatGPT, Microsoft Copilot, Google Gemini and Claude (US), plus DeepSeek and Qwen (China). At least one must be picked. The choice is kept in sessionStorage, and step 4 of the wizard is a "coming soon" report placeholder that lists the chosen tools. Icons are from LobeHub Icons (MIT), see `public/tools/LICENSE.txt`. The search, categories, plan dropdown and "add your own tool" come later, together with the tool facts for the risk analysis.
5. **Knowledge base ✅**: incidents from the AI Incident Database (PR #5, see [INCIDENTS.md](INCIDENTS.md)), now also covering Alibaba/Qwen so all six tool cards get evidence. EU rules in `data/regulations.json` with selection, prompt block and citation checks in `lib/knowledge/regulations.ts` (see [REGULATIONS.md](REGULATIONS.md)); AI Act dates follow the Digital Omnibus, Regulation (EU) 2026/1744. The live NVD lookup moves to step 6, since it runs inside the AI route.
6. **AI route ✅**: `POST /api/analyze` (`app/api/analyze/route.ts`, logic in `lib/analyze/`). One Groq call with `openai/gpt-oss-120b` (the planned Llama 3.3 70B is no longer offered) in strict JSON-schema mode, grounded in the EU rules, AIID incidents and live NVD CVEs (vendor CPE plus product-name filter, cached for a day, 8 s timeout, report still works without it). One retry if the answer does not fit the schema. The server removes any rule, incident, CVE or policy quote the model was not given, and errors map to clear codes (`busy` with `retryAfter`, `timeout`, `not-configured`, `ai-error`). Groq's free tier allows 8,000 tokens a minute, so the demo has **three tools** (ChatGPT, Google Gemini, DeepSeek: the most incidents and risks) and the policy is trimmed to its AI, data, security and supplier parts when needed. A full analysis takes about 5–10 s.
7. **Report UI ✅**: step 4 of the trial calls `/api/analyze` and shows the report (`components/free-trial/report-step.tsx`, `components/report/report-view.tsx`): overall level and top actions, one card per tool with risks, policy quotes, source chips (EU rules, incidents, CVEs), actions and safer alternatives, the incident list from PR #5 and the known CVEs in collapsible sections, the rules behind the report, the disclaimer and the NVD notice. Loading messages, a "busy" countdown that retries by itself, print/save as PDF (header and buttons hidden in print) and copy as text. The report is kept in the tab, so a reload or going back does not ask the AI again.
8. **Polish ✅**: Swedish and English have the same keys, placeholders and punctuation (checked by script). Copy that still promised Word files or pasted text now says PDF only, and the README mentions the three-tool limit. An axe scan (WCAG 2.2 AA plus best practices) of every screen, from landing to the finished report plus the 404 page, in sv at 1280 px and en at 375 px, now shows no violations. Two fixes came from it: the hide/show marks in the review now include their visible token in the accessible name, and the 404 page has a `main` landmark. A keyboard-only pass of the tool cards works (Tab, Space, visible focus ring). Team photos are still placeholders.
8b. **UI refresh ✅**: a calmer, more minimal look built on one green scale (`--pine-*` in `app/globals.css`) from three brand colours: Dark `#082C25` (primary actions, links, stepper, codes, the closing band), Medium `#DCEDE0` (cards, panels, "Try it for free") and Light `#F2F7EF` (page background). Text pairs meet WCAG AA; the mid greens are only used for borders, focus and motion. A pointer cursor on everything clickable. Left-aligned headings with quiet labels, hairline dividers instead of icon cards, one blue for actions, and real product visuals (the report preview and the `[EMAIL_1]` codes) instead of decoration. A radiating wave on the landing page's try buttons (off when the visitor prefers reduced motion), and the header button and language switch share one height. High-risk report cards have a light red border. A finished report ends the check: the file, the filtered text and the choices are deleted from the tab, the steps can no longer be opened, and "Start a new check" begins again.
9. **Deploy and demo script ✅**: live at https://toolsure.vercel.app (Vercel Hobby, project `toolsure`, env vars for Production and Preview). The full flow was run against the live site in sv at 1280 px and en at 375 px: three tool cards, sources, incidents, CVEs, copy, print, and no new AI call after a reload. Groq's free tier allows about one analysis per minute; a second run in a row shows the busy countdown and recovers by itself. The demo script is in the README.

---

## 9. Verification
- `npm run build` and `npm run lint` pass. `npx vitest` passes the redaction tests: valid and invalid personnummer, emails, phones, IBAN, **money formats** (`3 MSEK`, `1 250 000 kr`, `€40k`), "vinsten ökade med 14 %" being redacted, and "år 2025" *not* being redacted.
- The report shows only incident and regulation IDs that exist in the provided context (citation check), and every incident has a working source link.
- NVD fallback: with the network call blocked (or a bad URL), the analysis still completes using the snapshot.
- Manual E2E on `npm run dev`: sample policy → redactions visible → select ChatGPT (Free), DeepSeek and Microsoft Copilot (Enterprise) → report shows DeepSeek high risk (CN data transfer), ChatGPT Free medium/high (training on inputs), and alternatives listed, in Swedish. Switch to EN and re-run.
- Upload a real PDF and a DOCX, and confirm the extracted text matches.
- Open the DevTools Network tab and confirm that the `/api/analyze` payload contains **only redacted text**.
- Responsive check at 375px, 768px and 1440px. Keyboard-only run of the whole wizard. Lighthouse accessibility score ≥ 95.
- Production check on the Vercel URL, including a 429 handling test (rapid repeated requests).

---

## 10. Out of scope for v1 (future)
Auth and multi-tenant accounts, saved history in a DB, other tool categories (recruitment, communication), NER-based name redaction, OCR for scanned PDFs, vendor-fact auto-refresh, shareable report links, and rate limiting (e.g. Upstash). For v1, rely on Groq's own limits.

## 11. Open points for you to confirm/edit
- Groq + `llama-3.3-70b-versatile` as the AI (alternative: Gemini 2.5 Flash, which has a larger context but its free tier may train on inputs).
- One serverless API route is acceptable as "no backend" (the alternative is users pasting their own Groq key in the browser, which needs no server code but makes for a worse demo).
- The initial ~20-tool list in §4.
- The incidents approach in §5b: a curated snapshot plus a live NVD lookup now, with a live AIID query as a stretch goal.
- Strictness default for redaction: *Standard* (recommended) or *Strict*.
- The app name/branding and whether you have a logo or colors.
