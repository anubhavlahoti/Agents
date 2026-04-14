# PRD Drafter

An AI-powered Product Requirements Document (PRD) generator built with Next.js and Claude (Anthropic). Paste a problem statement, get a structured, execution-ready PRD in seconds — then iteratively refine it with feedback.

---

## What It Does

PRD Drafter takes a rough problem brief and uses Claude to produce a structured 10-section PRD in Markdown format:

1. **Problem** — what is broken and why it matters
2. **Goals** — revenue / cost / CX impact + success metrics
3. **Users** — who is impacted and how
4. **User Flow** — step-by-step numbered journey
5. **Solution** — approach and key features
6. **Requirements** — numbered, testable, "System shall…" format
7. **Edge Cases** — failures, exceptions, abuse scenarios
8. **Risks** — business / ops / tech risks with mitigations
9. **Rollout** — MVP scope first, then scale phases
10. **Metrics** — how success or failure will be measured

### Key features

- **Streaming output** — the draft appears word-by-word as Claude writes it
- **Refinement loop** — after the first draft, provide feedback (e.g. "tighten MVP scope, add edge cases") and get an updated PRD with a changes summary at the top
- **Domain-aware** — the AI draws on experience in supply chain, fraud prevention, service ops, allocation systems, and customer experience
- **Clarification guard** — if the problem statement is too short, Claude asks clarifying questions instead of fabricating a PRD
- **Honest placeholders** — metrics that need validation are marked `[VALIDATE: X%]` instead of being made up

---

## Prerequisites

- **Node.js** 18 or later
- **npm** (comes with Node.js)
- An **Anthropic API key** — get one at [console.anthropic.com](https://console.anthropic.com)

---

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/prd-drafter.git
cd prd-drafter
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure your API key

Create a file called `.env.local` in the project root:

```bash
cp .env.example .env.local   # if an example file is provided, or create it manually
```

Open `.env.local` and add your Anthropic API key:

```env
ANTHROPIC_API_KEY=sk-ant-...your-key-here...
```

> **Never commit `.env.local` to git.** It is already listed in `.gitignore`.

Optionally, override the Claude model (defaults to `claude-sonnet-4-6`):

```env
ANTHROPIC_MODEL=claude-sonnet-4-6
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How to Use

1. **Fill in the Problem field** (required) — describe what is broken or missing and why it matters now. Aim for at least 2–3 sentences for best results.
2. **Add optional context** (recommended):
   - **Domain** — e.g. `Fintech`, `B2B SaaS`, `Healthcare`
   - **Target users** — e.g. `PMs at startups`, `warehouse operators`
   - **Success metric** — e.g. `+15% activation`, `-30% time-to-complete`
   - **Raw notes** — links, constraints, research snippets, anything relevant
3. Click **Draft PRD** — the document streams in real time.
4. Read the draft, then use the **Refine** box at the bottom to give feedback (e.g. `"tighten MVP scope"`, `"rewrite for exec audience"`). Click **Refine** to regenerate with your changes highlighted.
5. Click **Reset** to start over with a new problem.

---

## Build for Production

```bash
npm run build
npm run start
```

The app listens on port 3000 by default.

---

## Deploy to Vercel (one-click)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/<your-username>/prd-drafter)

1. Click the button above (update the URL with your GitHub username first).
2. In the Vercel dashboard, add the environment variable `ANTHROPIC_API_KEY` with your key.
3. Deploy — Vercel handles the build automatically.

---

## Project Structure

```
prd-drafter/
├── src/
│   └── app/
│       ├── page.tsx              # Main UI — form, streaming display, refine loop
│       ├── layout.tsx            # Root layout with fonts and metadata
│       ├── globals.css           # Tailwind base styles
│       └── api/
│           └── draft-prd/
│               └── route.ts     # API route — calls Anthropic, streams response
├── public/                       # Static assets
├── .env.local                    # Your secrets — NOT committed to git
├── .gitignore
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | — | Your Anthropic API key |
| `ANTHROPIC_MODEL` | No | `claude-sonnet-4-6` | Claude model to use |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| AI | Anthropic Claude via `@anthropic-ai/sdk` |
| Markdown rendering | `react-markdown` + `remark-gfm` |

---

## License

MIT
