import { z } from "zod";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export interface GroqCompletionOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxCompletionTokens?: number;
  reasoningEffort?: "low" | "medium";
}

export class GroqUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GroqUnavailableError";
  }
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 10);
}

/** Server-only typed client wrapping Groq Chat Completions API with Zod structured parsing. */
export async function callGroqStructured<T>(
  options: GroqCompletionOptions,
  schema: z.ZodType<T>
): Promise<{ data: T; model: string; tokensUsed: number }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new GroqUnavailableError("GROQ_API_KEY is not configured in server environment.");
  }
  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";

  const response = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: `${options.systemPrompt}\n\nRespond strictly with valid JSON matching the requested schema. Do not wrap in markdown fences.`,
        },
        { role: "user", content: options.userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: options.temperature ?? 0.3,
      reasoning_effort: options.reasoningEffort ?? "low",
      max_completion_tokens: options.maxCompletionTokens ?? 2048,
    }),
    signal: AbortSignal.timeout(45_000),
  });

  const rawJson = (await response.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: { total_tokens?: number };
    model?: string;
  };

  if (!response.ok) {
    throw new Error(rawJson.error?.message || `Groq API failed with status ${response.status}.`);
  }

  const content = rawJson.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(content);
  } catch {
    throw new Error("Groq returned invalid JSON.");
  }

  const validated = schema.safeParse(parsedRaw);
  if (!validated.success) {
    throw new Error(`AI response validation failed: ${validated.error.issues[0]?.message ?? "invalid shape"}`);
  }

  return {
    data: validated.data,
    model: rawJson.model ?? model,
    tokensUsed: rawJson.usage?.total_tokens ?? 0,
  };
}
