# AI incident evidence (AIID)

ToolSure grounds its assessments in real incidents from the
[AI Incident Database (AIID)](https://incidentdatabase.ai/). A compact snapshot
is bundled in `data/aiid-incidents.json`, so the app works fully offline.
It needs no database, AIID account or live API.

## Attribution and license

Incident data comes from the AI Incident Database by the Responsible AI
Collaborative, under the
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license
([terms](https://incidentdatabase.ai/terms-of-use/#data-license)).

- **Share-alike:** `data/aiid-incidents.json` is a derivative (normalized
  names and mapped risk categories) and stays under CC BY-SA 4.0. The rest of
  ToolSure's code is not affected.
- **Excluded content:** report or article text is excluded from AIID's license,
  so none of it is redistributed. The dataset contains only incident-level
  fields (title, short editor description, entities, classifications, report
  count) and links to `https://incidentdatabase.ai/cite/{id}/`.
- **Where attribution appears:** in the dataset's `meta`, in
  `AIID_ATTRIBUTION` (`lib/knowledge/aiid-catalog.ts`), in the prompt block
  sent to the LLM, and in the UI footer of `components/report/incident-evidence.tsx`.
- **Suggested citation:** McGregor, S. (2021) *Preventing Repeated Real World AI
  Failures by Cataloging Incidents: The AI Incident Database.* IAAI-21.

## Refreshing the dataset

```bash
npm run import:aiid -- --download          # newest export from the snapshots page
# or, with a file you downloaded yourself:
npm run import:aiid -- path/to/AIID_Excel_Export-YYYYMMDD.xlsx
```

Exports are listed at https://incidentdatabase.ai/research/snapshots/
(weekly `AIID_Excel_Export-YYYYMMDD.xlsx`). Downloads go to `.cache/aiid/`,
which is gitignored.

The import does the following:

1. It reads the `Incidents` sheet.
2. It normalizes each row. Entity cells such as "Openai, Gpt 4O" become AIID
   slugs `openai`, `gpt-4o`.
3. It deduplicates by incident ID.
4. It matches providers and products with the explicit alias list in
   `lib/knowledge/aiid-catalog.ts`.
5. It maps MIT risk subdomains to ToolSure categories
   (`lib/knowledge/risk-mapping.ts`).
6. It writes the JSON file.

At the end it prints a summary: provider coverage per role, product matches,
unmapped risk values, and the most frequent *unmatched* entities. Use that list
to extend the alias catalog. Commit the regenerated JSON.

**Scope of the bundled file:** it includes incidents linked to a catalog
provider, as developer, deployer or implicated system. It also includes LLM,
agent and transcription incidents from 2022 onwards that involve other vendors,
used as "similar technology" evidence. Similar-only deepfake and voice-clone
scams are left out on purpose.

## Snapshot statistics (export 2026-11-30)

The export contains 1,844 incidents, with no duplicate IDs and no invalid rows.
776 are bundled: 642 provider-linked and 134 similar-technology only. Of these,
203 are unclassified.

| Provider | Total | Developer | Deployer | Implicated | Classified |
|---|---|---|---|---|---|
| OpenAI | 211 | 206 | 99 | 146 | 163 |
| Meta (incl. Facebook/Instagram) | 238 | 104 | 98 | 173 | 192 |
| Google (excl. YouTube, Waymo) | 119 | 109 | 72 | 75 | 102 |
| Microsoft (excl. GitHub) | 57 | 46 | 34 | 26 | 55 |
| Anthropic | 49 | 45 | 16 | 48 | 25 |
| xAI | 40 | 37 | 24 | 35 | 29 |
| Perplexity | 13 | 12 | 7 | 10 | 12 |
| GitHub | 12 | 1 | 1 | 11 | 7 |
| DeepSeek | 9 | 6 | 3 | 7 | 6 |
| Alibaba Cloud (Qwen) | 4 | 4 | 2 | 2 | 4 |
| Zoom | 7 | 1 | 0 | 7 | 7 |
| Mistral AI | 5 | 4 | 3 | 4 | 5 |
| Midjourney | 4 | 3 | 1 | 0 | 4 |
| Cursor | 3 | 3 | 1 | 3 | 2 |
| Grammarly / Otter.ai | 2 each | | | | |
| Fireflies.ai | 1 | | | | |
| Notion, Canva, Jasper | 0 | | | | |

Product-level matches: ChatGPT 137, Claude 48, Gemini 49, Meta AI 28,
Microsoft 365 Copilot 17, Perplexity 13, DALL·E/OpenAI image tools 11,
DeepSeek 9, Qwen 2. GitHub Copilot has 0 because AIID mostly records a generic
"Copilot", which is attributed to Microsoft.

## Using the module (server-side only)

The dataset is about 1 MB. Import it only from server code: route handlers,
server components or scripts. Client components should only use
`import type`.

```ts
import { incidentIndex } from "@/lib/knowledge/incidents";

// 1. Filter
incidentIndex.query({ provider: "OpenAI", roles: ["deployer"], riskCategories: ["privacy"], from: "2024-01-01" });
incidentIndex.query({ product: "gpt-4o", sectors: ["education"], autonomyLevels: ["Autonomy3"] });

// 2. Ranked, explained evidence for one tool and its intended use (sv or en)
const ranked = incidentIndex.findRelevant({
  toolId: "chatgpt",
  usage: "Sammanfatta kundmejl med personuppgifter",
  policyText: redactedPolicy, // optional; local keyword matching only
  limit: 5,
});
// -> [{ incident, matchLevel: "product"|"provider"|"similar", providerRoles, score, reasons }]

// 3. Evidence profile / side-by-side comparison (no scores!)
incidentIndex.getEvidenceProfile("anthropic");
incidentIndex.getEvidenceProfile("deepseek", { subjectType: "tool" });
incidentIndex.compare(["openai", "google", "anthropic"]);
```

### Assessment integration (`/api/analyze`, PLAN §5d)

```ts
import {
  INCIDENT_PROMPT_RULES, buildIncidentContext, verifyAssessmentCitations, resolveCitedIncidents,
} from "@/lib/knowledge/incident-context";

const incidents = buildIncidentContext({ tools: body.tools /* [{ tool, plan, usage }] */, policyText: body.policyText });
// system prompt += INCIDENT_PROMPT_RULES
// context      += incidents.block   (≤4000 chars ≈ 1k tokens, split evenly per tool)
const { assessment, rejected } = verifyAssessmentCitations(llmJson, incidents.allowedIds);
// assessment.tools[].risks[].incidentIds now only contains IDs that were supplied ("AIID-123").
// For the UI: resolveCitedIncidents(ids) -> AiidIncident[]; incidents.byTool[tool] -> RankedIncident[]
```

The block is fenced in `<incidents>`. Text is stripped of markup and control
characters and truncated. The rules tell the model to treat incident and
policy text as untrusted data. Policy text never leaves the server function;
it is only used for local keyword matching. The client-side redaction
architecture is unchanged.

### Ranking (deterministic)

| Signal | Points |
|---|---|
| Match level | product 60 / provider 35 / similar 12 |
| Provider role | developer 12 / deployer 8 / implicated only 4 |
| Provider incident with the same technology as the tool | +8 |
| Risk category inferred from usage or policy (bilingual keywords) | +14 each, max 2 |
| Usage words found in the incident | +3 each, max 4 |
| Usage technology (e.g. "agent") | +6 |
| Sector | +6 |
| Recency relative to the snapshot date | +12, then −2 per year |
| Report count | +0 to 6 |
| Classified | +2 |

Similar-technology incidents are capped at a third of the results.

### Demo

```bash
npm run demo:incidents                       # provider comparison + prompt context + citation check
npm run demo:incidents -- claude "Autonomous coding agent with repository access"
```

## Limitations (also shown in the UI)

- AIID is not exhaustive. It only contains publicly reported, submitted incidents.
- **Incident counts are not comparable failure rates.** User base, exposure,
  product range and media attention differ. ToolSure never turns counts into a
  safety score.
- **Zero recorded incidents is not evidence of safety.** Notion AI, Canva and
  Jasper have 0.
- Classification is incomplete. In this export, incidents after about #1509
  have no MIT, GMF or CSET classification, so 49% of Anthropic incidents are
  `unknown`. GMF technical failures and CSET sector or autonomy level are
  rarely filled: about 7% of bundled incidents have a sector.
- Provider-level incidents don't automatically apply to every product or
  subscription plan. AIID does not record plans (Free or Enterprise).
- Matching relies on ToolSure's alias list:
  - "Copilot" is ambiguous between Microsoft and GitHub.
  - Meta includes Facebook and Instagram, so most Meta incidents are about social
    media rather than Meta AI.
  - YouTube and Waymo are not counted under Google.
- Historical incidents show possible risks, not predictions. The assessment
  is guidance, not a legal compliance certification.
