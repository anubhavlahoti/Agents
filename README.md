# Agents

A collection of AI-powered tools and agents built with [Claude](https://anthropic.com) (Anthropic). Each agent lives in its own subdirectory with full setup instructions.

---

## Agents

| Agent | Description | Stack |
|---|---|---|
| [prd-drafter](./prd-drafter) | AI-powered PRD generator — paste a problem, get a structured 10-section PRD, then refine it | Next.js, Claude, TypeScript |

---

## Getting Started

Each agent is self-contained. Navigate into the agent's folder and follow the `README.md` inside it.

```bash
cd prd-drafter
# then follow prd-drafter/README.md
```

---

## Prerequisites

All agents require:
- **Node.js** 18 or later
- An **Anthropic API key** — get one at [console.anthropic.com](https://console.anthropic.com)

---

## Structure

```
Agents/
  README.md           ← you are here
  prd-drafter/        ← PRD Drafter agent
    README.md
    src/
    package.json
    ...
```

---

## License

MIT
