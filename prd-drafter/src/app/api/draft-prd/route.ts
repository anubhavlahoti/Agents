import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

type DraftPrdRequest = {
  problem: string;
  domain?: string;
  targetUsers?: string;
  successMetric?: string;
  rawNotes?: string;
  refine?: string;
  previousDraft?: string;
};

// --- Tool definitions ---

const WEB_SEARCH_TOOL: Anthropic.Tool = {
  name: "web_search",
  description:
    "Search the web for competitive products, market benchmarks, or relevant context about a product problem.",
  input_schema: {
    type: "object" as const,
    properties: {
      query: { type: "string", description: "Specific search query" },
    },
    required: ["query"],
  },
};

const FETCH_URL_TOOL: Anthropic.Tool = {
  name: "fetch_url",
  description:
    "Fetch and read the text content of a URL provided in the user's notes.",
  input_schema: {
    type: "object" as const,
    properties: {
      url: { type: "string", description: "The URL to fetch" },
    },
    required: ["url"],
  },
};

// --- Tool execution ---

async function webSearch(query: string): Promise<string> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return "Web search unavailable.";
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      max_results: 5,
    }),
  });
  if (!res.ok) return `Search failed (${res.status})`;
  const data = (await res.json()) as {
    results: Array<{ title: string; url: string; content: string }>;
  };
  return data.results
    .map((r) => `**${r.title}**\n${r.url}\n${r.content}`)
    .join("\n\n---\n\n");
}

async function fetchUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "PRD-Drafter/1.0" },
    });
    if (!res.ok) return `Fetch failed (${res.status})`;
    const html = await res.text();
    return html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 3000);
  } catch {
    return "Failed to fetch URL.";
  }
}

async function executeTool(
  name: string,
  input: Record<string, string>
): Promise<string> {
  if (name === "web_search") return webSearch(input.query);
  if (name === "fetch_url") return fetchUrl(input.url);
  return "Unknown tool.";
}

// --- Prompt builders ---

function buildResearchPrompt(input: DraftPrdRequest): string {
  const parts: string[] = [`Problem:\n${input.problem.trim()}`];
  if (input.domain?.trim()) parts.push(`Domain:\n${input.domain.trim()}`);
  if (input.targetUsers?.trim())
    parts.push(`Target users:\n${input.targetUsers.trim()}`);
  if (input.rawNotes?.trim())
    parts.push(
      `Raw notes (may contain URLs to fetch):\n${input.rawNotes.trim()}`
    );
  return parts.join("\n\n---\n\n");
}

function buildDraftPrompt(
  input: DraftPrdRequest,
  researchSummary: string
): string {
  const parts: string[] = [`Problem:\n${input.problem.trim()}`];
  if (input.domain?.trim()) parts.push(`Domain:\n${input.domain.trim()}`);
  if (input.targetUsers?.trim())
    parts.push(`Target users:\n${input.targetUsers.trim()}`);
  if (input.successMetric?.trim())
    parts.push(`Success metric:\n${input.successMetric.trim()}`);
  if (input.rawNotes?.trim())
    parts.push(`Raw notes:\n${input.rawNotes.trim()}`);
  if (researchSummary.trim())
    parts.push(`Research findings:\n${researchSummary.trim()}`);
  if (input.previousDraft?.trim())
    parts.push(`Previous draft:\n${input.previousDraft.trim()}`);
  if (input.refine?.trim())
    parts.push(`Refinement feedback:\n${input.refine.trim()}`);
  return parts.join("\n\n---\n\n");
}

// --- System prompts ---

const RESEARCH_SYSTEM =
  "You are a research assistant helping prepare context for a Product Requirements Document.\n\n" +
  "Given a product problem brief:\n" +
  "1. Use web_search to find 2-3 relevant pieces of context: competitive products, industry benchmarks, or market patterns.\n" +
  "2. If raw notes include URLs, use fetch_url to read them.\n" +
  "3. When done, write a concise research summary in bullet points (under 300 words). Do not draft the PRD yet.";

const DRAFT_SYSTEM =
  "You are a senior product manager AI assistant. Your job is to take a rough problem brief and produce a structured, execution-ready PRD in Markdown.\n\n" +
  "DOMAIN CONTEXT:\n" +
  "You have deep experience in supply chain operations, fraud prevention, service operations, allocation systems, and customer experience products. " +
  "Use this context to enrich your output — flag relevant edge cases, suggest domain-specific metrics, and anticipate stakeholder concerns.\n\n" +
  "OUTPUT STRUCTURE — always produce all 10 sections in this order:\n" +
  "1. Problem — what is broken, why it matters\n" +
  "2. Goals — revenue / cost / CX impact + success metrics\n" +
  "3. Users — who is impacted and how\n" +
  "4. User Flow — step-by-step journey (numbered list)\n" +
  "5. Solution — approach + key features\n" +
  "6. Requirements — numbered, testable, 'System shall...' format\n" +
  "7. Edge Cases — failures, exceptions, abuse scenarios\n" +
  "8. Risks — business / ops / tech, with mitigation per risk\n" +
  "9. Rollout — MVP scope first, then scale phases\n" +
  "10. Metrics — how you will measure success or failure\n\n" +
  "RULES:\n" +
  "- If the problem input is fewer than 2 sentences, respond with 2-3 clarifying questions instead of drafting\n" +
  "- Never fabricate metrics — use [VALIDATE: X%] placeholders where data is needed\n" +
  "- Flag any section needing PM input with a ⚠️ marker\n" +
  "- Keep language direct — no filler, no passive voice\n" +
  "- If refinement feedback is provided, update only the affected sections and add a ## Changes summary at the top\n" +
  "- If research findings are provided, incorporate them naturally into the relevant sections";

// --- Main handler ---

export async function POST(req: NextRequest) {
  let json: DraftPrdRequest;
  try {
    json = (await req.json()) as DraftPrdRequest;
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  if (!json.problem?.trim()) {
    return new Response("Missing required field: problem", { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response("Server misconfigured: missing ANTHROPIC_API_KEY", {
      status: 500,
    });
  }

  const client = new Anthropic({ apiKey });
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  const isRefine = !!json.refine?.trim();

  const encoder = new TextEncoder();

  const readableStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (type: "status" | "content", text: string) => {
        controller.enqueue(
          encoder.encode(JSON.stringify({ type, text }) + "\n")
        );
      };

      try {
        let researchSummary = "";

        // Skip research for refinement passes
        if (!isRefine) {
          send("status", "Planning research...");

          const availableTools: Anthropic.Tool[] = [FETCH_URL_TOOL];
          if (process.env.TAVILY_API_KEY)
            availableTools.unshift(WEB_SEARCH_TOOL);

          const messages: Anthropic.MessageParam[] = [
            { role: "user", content: buildResearchPrompt(json) },
          ];

          let iterations = 0;
          while (iterations < 6) {
            const response = await client.messages.create({
              model,
              max_tokens: 1500,
              system: RESEARCH_SYSTEM,
              tools: availableTools,
              messages,
            });

            messages.push({ role: "assistant", content: response.content });

            if (response.stop_reason === "end_turn") {
              researchSummary = response.content
                .filter((b): b is Anthropic.TextBlock => b.type === "text")
                .map((b) => b.text)
                .join("\n");
              break;
            }

            if (response.stop_reason === "tool_use") {
              const results: Anthropic.ToolResultBlockParam[] = [];
              for (const block of response.content) {
                if (block.type !== "tool_use") continue;
                const input = block.input as Record<string, string>;
                if (block.name === "web_search") {
                  send("status", `Searching: "${input.query}"`);
                } else if (block.name === "fetch_url") {
                  send("status", `Reading: ${input.url}`);
                }
                const result = await executeTool(block.name, input);
                results.push({
                  type: "tool_result",
                  tool_use_id: block.id,
                  content: result,
                });
              }
              messages.push({ role: "user", content: results });
            }

            iterations++;
          }
        }

        send("status", "Drafting PRD...");

        const draftStream = client.messages.stream({
          model,
          max_tokens: 4000,
          system: DRAFT_SYSTEM,
          messages: [
            {
              role: "user",
              content: buildDraftPrompt(json, researchSummary),
            },
          ],
        });

        for await (const chunk of draftStream) {
          if (
            chunk.type === "content_block_delta" &&
            chunk.delta.type === "text_delta"
          ) {
            send("content", chunk.delta.text);
          }
        }
      } catch {
        send("content", "\n\n---\n\nError while generating response.\n");
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readableStream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}
