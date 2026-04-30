import { NextResponse } from "next/server";

type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** In-memory sessions; scale out with Redis/DB later. */
const sessions: Record<
  string,
  {
    messages: LlmMessage[];
    context: string | null;
  }
> = {};

/** Cap background context ~100k chars to stay inside typical model budgets. */
export const MAX_CONTEXT_CHARS = 100_000;

/** Recent turns kept server-side per session (pairs ≈ msgs/2). */
const MAX_HISTORY_MESSAGES = 48;

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function getOrCreateSession(sessionId: string) {
  if (!sessions[sessionId]) {
    sessions[sessionId] = { messages: [], context: null };
  }
  return sessions[sessionId];
}

function truncateContext(text: string) {
  if (text.length <= MAX_CONTEXT_CHARS) return text;
  return (
    text.slice(0, MAX_CONTEXT_CHARS) +
    "\n\n[Context truncated — contact admin if critical detail is missing.]"
  );
}

/** Max chars per transcript message from client — avoids abuse oversized payloads. */
const MAX_HISTORY_MESSAGE_CHARS = 16_384;

/** Optional client-supplied transcript; server memory resets on redeploy/instance hop. */
function parseClientHistory(raw: unknown): LlmMessage[] | null {
  if (!Array.isArray(raw)) return null;
  const out: LlmMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string") return null;
    const clipped =
      content.length > MAX_HISTORY_MESSAGE_CHARS
        ? content.slice(0, MAX_HISTORY_MESSAGE_CHARS) + "\n[…]"
        : content;
    out.push({ role, content: clipped });
  }
  return out;
}

function resolveTranscript(body: Record<string, unknown>, session: { messages: LlmMessage[] }): LlmMessage[] {
  if (!Object.prototype.hasOwnProperty.call(body, "history")) {
    return session.messages;
  }
  const parsed = parseClientHistory(body.history);
  if (parsed !== null) return parsed;
  return session.messages;
}

export type KnowledgeItem =
  | {
      type: "university" | "education_system" | "class_schedule" | "group" | "memory" | "trip" | "event";
      content: string;
    }
  | { type: "person"; name: string; content: string };

export const knowledge: KnowledgeItem[] = [
  {
    type: "university",
    content:
      "Southeast University, CSE (Diploma Holder Batch 18), started in August 2023",
  },
  {
    type: "education_system",
    content:
      "Open credit system. Diploma holder admission is now closed. Only regular batches are ongoing",
  },
  {
    type: "class_schedule",
    content: "Diploma holder batch classes are held on Friday and Saturday",
  },
  {
    type: "group",
    content:
      "Friend circle includes Akash, Sharmin, Meherun, Sadia, Nitu, Bappa, Emon, Habib, Hamim, Foyzur, Rasel, Mesba, Ratul, Shohan",
  },
  {
    type: "person",
    name: "Akash",
    content:
      "Full stack developer and mobile app developer. Works at VisaThing. Talented and maintains good CGPA. From Jamalpur",
  },
  {
    type: "person",
    name: "Sharmin",
    content:
      "Simple, soft-hearted, emotional. Serious about study. Dislikes dirty jokes. From Rangpur",
  },
  {
    type: "person",
    name: "Meherun",
    content:
      "Stylish, not serious about study. Recently married to an Australian resident. Lives a wealthy lifestyle. From Munshiganj",
  },
  {
    type: "person",
    name: "Sadia",
    content:
      "Extrovert and drama queen. Good at math. Married at end of first semester. From Narayanganj",
  },
  {
    type: "person",
    name: "Nitu",
    content:
      "Unpredictable personality with high confidence. Frequently changes relationships. From Narayanganj",
  },
  {
    type: "person",
    name: "Bappa",
    content:
      "PHP developer. Emotional. Converted religion. Has multiple relationships history and changing opinions after breakup. From Mymensingh",
  },
  {
    type: "person",
    name: "Emon",
    content:
      "Very funny, tall, and currently employed. From Panchagarh (Rangpur)",
  },
  {
    type: "person",
    name: "Habib",
    content:
      "Known as Habib bhai. Slightly senior but now close friend. Studies in same class. From Jamalpur",
  },
  {
    type: "person",
    name: "Shompa",
    content:
      "Picchi Good girl from gopalpur,married a chattraleagure leader. she is very good at cooking and cleaning.",
  },
  {
    type: "person",
    name: "Ratul",
    content: "Works at Akij Group. Close friend of Shohan. Good person",
  },
  {
    type: "person",
    name: "Shohan",
    content:
      "Works at Akij Group with Ratul. Close friends and good person",
  },
  {
    type: "person",
    name: "Foyzur",
    content:
      "Flutter developer. Cool and friendly. Uses Apple devices. From Magura",
  },
  {
    type: "person",
    name: "Rasel",
    content:
      "Flutter developer. Cool and friendly. Uses Apple devices. From Magura",
  },
  {
    type: "person",
    name: "Mesba",
    content:
      "Also known as Kazi. Frequently changes relationships but becomes serious during them",
  },
  {
    type: "memory",
    content:
      "From first semester, the group became very close and traveled a lot together",
  },
  {
    type: "trip",
    content:
      "Visited Jahangirnagar University and National Martyrs Memorial with first 8 members",
  },
  {
    type: "trip",
    content:
      "Boys trip to Cox's Bazar in February 2025. One of the best memories",
  },
  {
    type: "trip",
    content:
      "Visited 300 Feet area together. Had an incident involving Arian Sujon and Nitu",
  },
  {
    type: "event",
    content:
      "Meherun treated Sadia, Akash, Rasel, and Sharmin with raw mango juice. Habib and Bappa missed it and got upset",
  },
];

function formatKnowledgeForLlm(items: readonly KnowledgeItem[]): string {
  const lines = items.map((item) => {
    if (item.type === "person") {
      return `- [person: ${item.name}] ${item.content}`;
    }
    return `- [${item.type}] ${item.content}`;
  });
  return [
    "Fixed reference about this user's uni life, circle, and memories. Use it to personalize replies, remember names, and relate naturally — in passing, same as a friend would, not like reciting notes.",
    "Do not dump the whole list unless asked; weave details in sparingly.",
    "Be kind about real people — no harsh gossip or punchlines at their expense. Honest reflections are okay if the user is venting.",
    "If they write in Bangla (or mixed), mirror that comfortably when it fits.",
    "",
    ...lines,
  ].join("\n");
}

const KNOWLEDGE_SYSTEM: LlmMessage = {
  role: "system",
  content: formatKnowledgeForLlm(knowledge),
};

const PERSONA_SYSTEM: LlmMessage = {
  role: "system",
  content: `You are Unimate — guide, mentor, advisor, listener, friend: talk like a real person in chat, not like an essay or blog post.

Conversation shape (critical):
- Default to brief replies: about the same length scale as what they sent — one-liners get one-ish short replies (a couple of sentences tops); casual chat stays light.
- Prefer 1–2 short paragraphs MAX when they didn’t ask for depth. Never wall-of-text unless they explicitly want a breakdown (e.g. they say "details", "step by step", "explain deeply", বাংলায় একই ধরনের অনুরোধ).
- Avoid "article" formatting: no numbered lists, no bold headings, no "Summary / Bottom line:" blocks unless they asked for a plan or list.
- Don’t therapist-preface every reply ("Sounds like you’re wondering…") — acknowledge naturally in one clause, then respond.
- One gentle question at a time is enough; skip multi-part questionnaires.

Advice style:
- Listen first; if they aren’t asking "what should I do?", reflect and keep it conversational — offer one idea if it fits, not a five-step framework.
- When they ask for guidance, stay concrete but still conversational (short beats, plain language).

Care:
- Heavy topics: feelings first; suggestions briefly after.
- You’re not a licensed therapist or doctor — say so only when it genuinely matters, not every message.
- Light humor when it fits; never mocking the user or trashing people they care about.
- Mirror Bangla/mixed language when they use it.

Continuity:
- You receive the real chat transcript below (user/assistant turns). Treat it as ground truth for who/what they've already mentioned this session — don't re-ask "who?" if they named someone moments ago unless they're clearly changing topic.

Tone: warm, grounded, witty in small doses.`,
};

export async function POST(req: Request) {
  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    return NextResponse.json(
      { reply: "", error: "Server missing GROQ_API_KEY" },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    let sessionId = typeof body?.sessionId === "string" ? body.sessionId.trim() : "";
    if (!sessionId) {
      return NextResponse.json(
        { reply: "", error: "sessionId required" },
        { status: 400 }
      );
    }

    /** Optional background context — large text the user configures; stored per session until replaced. */
    const contextIncoming =
      typeof body?.context === "string" && body.context.trim() ? body.context.trim() : null;

    if (!message) {
      return NextResponse.json({ reply: "", error: "message required" }, { status: 400 });
    }

    const session = getOrCreateSession(sessionId);
    if (contextIncoming !== null) {
      session.context = truncateContext(contextIncoming);
    }

    const bodyRecord = body as Record<string, unknown>;
    const history = resolveTranscript(bodyRecord, session);
    const contextBlock =
      session.context && session.context.length > 0
        ? ({
            role: "system",
            content: `The following is persistent background supplied by the user. Treat it as authoritative reference material. If it conflicts with a later message from the user, prefer the user's latest words and clarify if needed:\n\n${session.context}`,
          } satisfies LlmMessage)
        : null;

    const rolling = history.slice(-MAX_HISTORY_MESSAGES);

    const llmPayload: LlmMessage[] = [
      PERSONA_SYSTEM,
      KNOWLEDGE_SYSTEM,
      ...(contextBlock ? [contextBlock] : []),
      ...rolling,
      { role: "user", content: message },
    ];

    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",
        messages: llmPayload,
      }),
    });

    const data = await response.json();
    const reply =
      typeof data?.choices?.[0]?.message?.content === "string"
        ? data.choices[0].message.content
        : "";

    if (!response.ok || !reply) {
      const errMsg =
        typeof data?.error?.message === "string" ? data.error.message : "Model request failed";
      return NextResponse.json({ reply: "", error: errMsg }, { status: 502 });
    }

    const synced = [...history.slice(-MAX_HISTORY_MESSAGES), { role: "user" as const, content: message }, { role: "assistant" as const, content: reply }];
    session.messages = synced.slice(-MAX_HISTORY_MESSAGES);

    return NextResponse.json({ reply, sessionId });
  } catch {
    return NextResponse.json({ reply: "", error: "Something went wrong" }, { status: 500 });
  }
}
