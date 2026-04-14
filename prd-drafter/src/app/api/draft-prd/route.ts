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

function buildUserPrompt(input: DraftPrdRequest) {
  const sections: string[] = [];

  sections.push(`Problem:\n${input.problem.trim()}`);

  if (input.domain?.trim()) sections.push(`Domain:\n${input.domain.trim()}`);
  if (input.targetUsers?.trim())
    sections.push(`Target users:\n${input.targetUsers.trim()}`);
  if (input.successMetric?.trim())
    sections.push(`Success metric:\n${input.successMetric.trim()}`);
  if (input.rawNotes?.trim()) sections.push(`Raw notes:\n${input.rawNotes.trim()}`);

  if (input.previousDraft?.trim()) {
    sections.push(`Previous draft (for reference):\n${input.previousDraft.trim()}`);
  }
  if (input.refine?.trim()) {
    sections.push(`Refinement feedback:\n${input.refine.trim()}`);
  }

  return sections.join("\n\n---\n\n");
}

export async function POST(req: NextRequest) {
  let json: DraftPrdRequest;
  try {
    json = (await req.json()) as DraftPrdRequest;
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  if (!json.problem || typeof json.problem !== "string" || !json.problem.trim()) {
    return new Response("Missing required field: problem", { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response("Server misconfigured: missing ANTHROPIC_API_KEY", {
      status: 500,
    });
  }

  const client = new Anthropic({ apiKey });
  //const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

  const stream = await client.messages.stream({
    model,
    max_tokens: 4000,
    // Replace the entire system: "..." string with this:
    system:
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
    "- If refinement feedback is provided, update only the affected sections and add a ## Changes summary at the top",
    messages: [{ role: "user", content: buildUserPrompt(json) }],
  });

  const encoder = new TextEncoder();
  const readableStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          if (
            chunk.type === "content_block_delta" &&
            chunk.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(chunk.delta.text));
          }
        }
      } catch (err) {
        controller.enqueue(
          encoder.encode("\n\n---\n\nError while streaming response.\n"),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readableStream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

