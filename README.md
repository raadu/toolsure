# ToolSure

**Are the AI tools your company uses safe? ToolSure tells you, and suggests safer alternatives.**

🇸🇪 Available in Swedish and English.

---

## The problem

Employees are using AI tools like ChatGPT, Copilot, DeepSeek and AI meeting assistants every day, often faster than the company can check them. Many companies don't know:

- whether these tools follow **EU rules** such as GDPR and the new **EU AI Act**
- whether the tools break the company's **own policies**
- where the company's data ends up, and whether it is used to train AI models
- what **safer alternatives** exist

Getting this wrong can lead to data leaks, fines and loss of customer trust.

## The solution

ToolSure gives a company admin, for example in HR or IT, a clear risk report in a few minutes. No legal or technical knowledge is needed.

### How it works

1. **Upload your company policy** as a PDF. It is read in your browser and never uploaded as a file.
2. **Check what will be shared.** ToolSure automatically hides sensitive information such as names, personal ID numbers, contact details and financial figures like budgets or profit. You see exactly what is hidden and can adjust it.
3. **Pick the AI tools you use** from a ready-made list (up to three per report in this demo).
4. **Get your report.** For each tool you see:
   - a simple risk level: 🔴 High, 🟠 Medium or 🟢 Low
   - **what the risks are**, in plain language
   - **which EU rules and company policies** are affected
   - **recent real-world incidents** involving the tool, such as data leaks, fines or bans
   - **safer alternatives** and concrete next steps

The report can be saved as a PDF and shared with management.

## Your data stays protected

- Sensitive information is removed **on your own computer, before anything is sent** to the AI.
- Nothing is stored on our side. There are no accounts and no database.
- The AI provider used does not train its models on the data it receives.

## Who it is for

Small and medium-sized service companies in the EU, such as consultancies, agencies and IT service firms, that want to use AI tools responsibly.

## What's next

- Support for other kinds of tools: recruitment, communication and HR systems
- Saved reports and team accounts
- Automatic updates when new incidents or rules appear

> ⚠️ ToolSure gives guidance, not legal advice. Always confirm important decisions with your data protection officer or legal advisor.

---

## For developers

**Status:** in development (hackathon project).

### Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (Active LTS, App Router), TypeScript |
| UI | Tailwind CSS, shadcn/ui, responsive and WCAG 2.1 AA |
| Languages | Next.js built-in i18n (`proxy.ts`, `app/[lang]`, JSON dictionaries in `messages/`). Swedish (`/sv`) is the default, and English (`/en`) is also available |
| AI | [Groq](https://groq.com) free tier (Llama 3.3 70B) through one stateless API route |
| Data sources | Curated EU regulation summaries, an offline [AI Incident Database](https://incidentdatabase.ai/) snapshot (CC BY-SA 4.0, see [docs/INCIDENTS.md](docs/INCIDENTS.md)), and the live [NVD CVE API](https://nvd.nist.gov/developers/start-here) |
| Hosting | Vercel (free tier) |
| Storage | None. Only the browser's `localStorage` |

### Run locally

```bash
npm install
cp .env.example .env.local   # add your GROQ_API_KEY
npm run dev                  # http://localhost:3000
```

### Environment variables

| Name | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Free key from https://console.groq.com |
| `NVD_API_KEY` | No | Raises the NVD rate limit |
| `GROQ_MODEL` | No | Defaults to `openai/gpt-oss-120b` |

### AI incident data

`npm run import:aiid -- --download` refreshes `data/aiid-incidents.json` from the newest AIID export, and `npm run demo:incidents` shows the query module in action. See [docs/INCIDENTS.md](docs/INCIDENTS.md).

### Project plan

The full implementation plan is in [docs/PLAN.md](docs/PLAN.md). It covers the architecture, how sensitive data is detected, the AI prompt design and the verification steps.

### Credits

The AI tool icons in `public/tools/` come from [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT license, see `public/tools/LICENSE.txt`). The logos are trademarks of their owners and are used only to identify each tool.
