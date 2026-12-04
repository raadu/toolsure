# EU rules the report is grounded in

The AI report may only make legal statements based on a short, curated list
of rules in `data/regulations.json`. Each entry has a plain-language summary
in Swedish and English, the article, the date it applies from and a link to
the official text. It is **guidance, not legal advice**.

Last checked: **2026-12-04**.

## What is covered

| ID | Rule | Applies from | Included when |
|---|---|---|---|
| GDPR-5 | GDPR Art. 5, principles | 2018-05-25 | always |
| GDPR-6 | GDPR Art. 6, lawful basis | 2018-05-25 | always |
| GDPR-9 | GDPR Art. 9, sensitive data | 2018-05-25 | HR or sensitive-data use |
| GDPR-22 | GDPR Art. 22, automated decisions | 2018-05-25 | HR use |
| GDPR-28 | GDPR Art. 28, processor agreement (DPA) | 2018-05-25 | always |
| GDPR-32 | GDPR Art. 32, security | 2018-05-25 | always |
| GDPR-35 | GDPR Art. 35, DPIA | 2018-05-25 | HR or sensitive-data use |
| GDPR-44 | GDPR Art. 44–49, transfers outside the EU/EEA | 2018-05-25 | always |
| GDPR-45-DPF | EU-US Data Privacy Framework | 2023-07-10 | a US tool is chosen |
| AIA-4 | AI Act Art. 4, AI literacy (as amended) | 2025-02-02 | always |
| AIA-5 | AI Act Art. 5, prohibited practices | 2025-02-02 | always |
| AIA-ANNEX-III-4 | AI Act, high-risk AI in employment/HR | 2027-12-02 | HR use |
| AIA-26 | AI Act Art. 26, duties of companies using high-risk AI | 2027-12-02 | HR use |
| AIA-50 | AI Act Art. 50, transparency | 2026-08-02 | always |
| AIA-53 | AI Act Art. 53, general-purpose AI model providers | 2025-08-02 | always |
| CN-NIL-7 | PRC National Intelligence Law Art. 7 | 2017-06-28 | a Chinese tool is chosen |
| NIS2-21 | NIS2 Art. 21 / Cybersäkerhetslag (2025:1506) | 2026-01-15 | always (only if in scope) |
| GDPR-83 | GDPR fines | 2018-05-25 | always |
| AIA-99 | AI Act fines | 2025-08-02 | always |

"HR use" and "sensitive-data use" are found by Swedish and English keywords in
the intended use of a tool or in the redacted policy (`USAGE_KEYWORDS` in
`lib/knowledge/regulations.ts`). The tool's country comes from `data/tools.ts`.

## Verified facts behind the dates

- **AI Act amended by the Digital Omnibus on AI:** Regulation (EU) 2026/1744 of
  8 July 2026, published in the Official Journal on 24 July 2026, in force on
  27 July 2026 ([official text](https://eur-lex.europa.eu/eli/reg/2026/1744/oj)).
  It moved the high-risk rules for Annex III systems (including employment) to
  **2 December 2027** and for Annex I products to 2 August 2028. It softened
  Art. 4 to "take measures to support the development of AI literacy", with no
  required level. It added a ban on AI-generated sexual imagery of identifiable
  people without consent and on child sexual abuse material, from 2 December
  2026. Art. 50 (transparency) still applies from 2 August 2026, and Art. 26
  was not changed.
- **EU-US Data Privacy Framework:** the adequacy decision (EU) 2023/1795 was
  upheld by the EU General Court in September 2025. An appeal is pending at
  the Court of Justice, so the summary recommends a fallback.
- **Sweden's NIS2 law:** Cybersäkerhetslag (2025:1506), in force since
  15 January 2026.
- **PRC National Intelligence Law Art. 7:** the English text is an unofficial
  translation (China Law Translate). The summary notes that its reach is
  debated.

## How the AI route uses it

```ts
import { buildRegulationContext, REGULATION_PROMPT_RULES, verifyAssessmentRegulations } from "@/lib/knowledge/regulations";

const regs = buildRegulationContext({ tools: [{ tool: "deepseek", usage: "Sålla CV:n" }], policyText });
// system prompt += REGULATION_PROMPT_RULES
// context      += regs.block (≤8000 chars ≈ 2k tokens; the fines are cut first)
const { assessment } = verifyAssessmentRegulations(llmJson, regs.allowedIds);
// The UI shows each cited rule with resolveRegulations(ids): title, summary and source link.
```

Each line in the block says whether the rule **applies** now or applies
**from** a later date, so the report can say "from December 2027" rather than
calling something a breach today.

Try it: `npm run demo:regulations -- sv deepseek,qwen "Sålla CV:n vid rekrytering"`.

## Keeping it current

Check the dates when the AI Act changes again: implementing acts, guidelines
and the Court of Justice ruling on the Data Privacy Framework. Update
`checkedOn` in the JSON when you do.
