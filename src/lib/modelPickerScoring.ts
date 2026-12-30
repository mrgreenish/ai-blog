// ---------------------------------------------------------------------------
// Pure scoring logic for ModelPicker 2.0 — extracted for testability.
// Returns a top-3 ranked list with per-dimension breakdowns and caution states.
// ---------------------------------------------------------------------------

export interface Question {
  id: string;
  text: string;
  options: { id: string; label: string; description?: string }[];
}

export type Answers = Record<string, string>;
export type Confidence = "strong" | "good" | "close";

export const QUESTIONS: Question[] = [
  {
    id: "task",
    text: "What are you working on?",
    options: [
      { id: "coding", label: "Coding", description: "Writing or editing code" },
      {
        id: "analysis",
        label: "Analysis",
        description: "Researching or reviewing",
      },
      {
        id: "writing",
        label: "Writing / Docs",
        description: "Documentation or prose",
      },
      {
        id: "reasoning",
        label: "Reasoning",
        description: "Complex logic, debugging, tradeoffs",
      },
      {
        id: "vision",
        label: "Vision",
        description: "Images, screenshots, diagrams",
      },
    ],
  },
  {
    id: "scope",
    text: "What's the scope?",
    options: [
      {
        id: "targeted",
        label: "Quick targeted edit",
        description: "One file, one function",
      },
      {
        id: "multifile",
        label: "Multi-file feature",
        description: "Coordinated changes across files",
      },
      {
        id: "architecture",
        label: "Architecture decision",
        description: "Design, tradeoffs, structure",
      },
      {
        id: "autonomous",
        label: "Full autonomous task",
        description: "Run it, verify it, ship it",
      },
    ],
  },
  {
    id: "stakes",
    text: "How high are the stakes?",
    options: [
      { id: "prototype", label: "Prototype", description: "Exploring an idea" },
      {
        id: "internal",
        label: "Internal tool",
        description: "Low-risk, team-facing",
      },
      {
        id: "production",
        label: "Production code",
        description: "User-facing, needs to be right",
      },
      {
        id: "critical",
        label: "Critical system",
        description: "High consequence if wrong",
      },
    ],
  },
  {
    id: "priority",
    text: "What matters more right now?",
    options: [
      {
        id: "speed",
        label: "Speed",
        description: "Ship it fast, iterate later",
      },
      {
        id: "balance",
        label: "Balance",
        description: "Good enough, reasonably fast",
      },
      {
        id: "accuracy",
        label: "Accuracy",
        description: "Get it right, take the time",
      },
    ],
  },
  {
    id: "autonomy",
    text: "How much should the model drive?",
    options: [
      {
        id: "targeted",
        label: "Edit what I point at",
        description: "Precise, no wandering",
      },
      {
        id: "gaps",
        label: "Fill in reasonable gaps",
        description: "Some initiative is fine",
      },
      {
        id: "drive",
        label: "Drive the whole task",
        description: "Run it end-to-end",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Dimension-level scoring — each dimension returns a named score so we can
// show breakdowns in the UI.
// ---------------------------------------------------------------------------

export interface DimensionScore {
  dimension: string;
  points: number;
  reason: string;
}

export interface ModelScore {
  modelId: string;
  total: number;
  dimensions: DimensionScore[];
}

export function scoreDimensions(modelId: string, answers: Answers): ModelScore {
  const dims: DimensionScore[] = [];

  const task = answers.task;
  const scope = answers.scope;
  const stakes = answers.stakes;
  const priority = answers.priority;
  const autonomy = answers.autonomy;

  function dim(dimension: string, points: number, reason: string) {
    if (points !== 0) dims.push({ dimension, points, reason });
  }

  // Editorial suitability scores, not measured benchmark results.
  if (modelId === "gpt-6.3-astra" || modelId === "claude-fable-5.2") {
    const astra = modelId === "gpt-6.3-astra";
    dim("task", task === "reasoning" ? 7 : task === "coding" ? 6 : task === "analysis" ? 6 : task === "vision" && astra ? 4 : 2,
      "Provider positions this model for difficult reasoning and sustained work; verify on your own task");
    dim("scope", scope === "autonomous" ? (astra ? 8 : 7) : scope === "architecture" ? (astra ? 6 : 8) : scope === "multifile" ? 6 : -5,
      "Large context and tool support suit work spanning several stages");
    dim("stakes", stakes === "critical" ? 7 : stakes === "production" ? 4 : -4,
      "Use explicit acceptance checks before trusting a consequential result");
    dim("priority", priority === "accuracy" ? 7 : priority === "speed" ? -6 : -3,
      "Premium rates only make sense when a lighter model falls short");
    dim("autonomy", autonomy === "drive" ? 7 : autonomy === "gaps" ? 4 : -4,
      "A candidate for sustained execution with review checkpoints");
  }

  if (modelId === "opus-5.6") {
    dim("task", task === "reasoning" ? 5 : task === "coding" ? 5 : task === "analysis" ? 4 : task === "writing" ? 3 : 0,
      "Anthropic's recommended starting point for demanding coding and knowledge work; verify on your own task");
    dim("scope", scope === "architecture" ? 5 : scope === "multifile" ? 4 : scope === "autonomous" ? 4 : 0,
      "Positioned for long-running agentic coding with a million-token context");
    dim("stakes", stakes === "critical" ? 6 : stakes === "production" ? 3 : stakes === "prototype" ? -3 : 0,
      "Use explicit acceptance checks before trusting a consequential result");
    dim("priority", priority === "accuracy" ? 6 : priority === "balance" ? 2 : priority === "speed" ? -3 : 0,
      priority === "speed" ? "Thinking is always on; a lighter model answers sooner" : "Lower token rates than Opus 5 for review-grade work");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "drive" ? 3 : autonomy === "targeted" ? -1 : 0,
      "A candidate for sustained execution with review checkpoints");
  }

  if (modelId === "sonnet-5.6") {
    dim("task", task === "coding" ? 3 : task === "reasoning" ? 2 : task === "writing" ? 3 : task === "analysis" ? 3 : 0,
      "Anthropic positions Sonnet 5.6 for well-scoped coding, agent work, and documents");
    dim("scope", scope === "multifile" ? 3 : scope === "architecture" ? 3 : scope === "autonomous" ? 1 : 0,
      "Million-token context at Sonnet 5's list price");
    dim("stakes", stakes === "production" ? 2 : stakes === "internal" ? 2 : 0,
      "A reasonable default for production work with normal review");
    dim("priority", priority === "balance" ? 3 : priority === "accuracy" ? 2 : 0,
      "The balanced tier in the current Claude lineup");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "drive" ? 2 : 0,
      "Provider-reported agentic gains over Sonnet 5.5; not yet tested locally");
  }

  if (modelId === "gpt-6.2-sol") {
    dim("task", task === "coding" ? 5 : task === "reasoning" ? 5 : task === "analysis" ? 4 : task === "vision" ? 3 : 0,
      "OpenAI calls GPT-6.2 Sol its go-to model for everyday coding and agents, below Astra pricing");
    dim("scope", scope === "autonomous" ? 7 : scope === "multifile" ? 5 : scope === "architecture" ? 5 : scope === "targeted" ? -2 : 0,
      scope === "targeted" ? "A pointed edit rarely needs this tier" : "Computer use and a 1.05M-token context for multi-stage work");
    dim("stakes", stakes === "production" ? 4 : stakes === "critical" ? 4 : stakes === "prototype" ? -3 : 0,
      "Keep success checks external until you have local results");
    dim("priority", priority === "accuracy" ? 5 : priority === "balance" ? 2 : priority === "speed" ? -2 : 0,
      priority === "balance" ? "Well under half the standard token rates of GPT-5.6 Sol" : "");
    dim("autonomy", autonomy === "drive" ? 7 : autonomy === "gaps" ? 4 : autonomy === "targeted" ? -2 : 0,
      "A candidate for long tool-use loops with review checkpoints");
  }

  if (modelId === "gpt-6-luna") {
    dim("task", task === "coding" ? 3 : task === "analysis" ? 2 : task === "writing" ? 2 : task === "vision" ? 2 : 0,
      "OpenAI's most efficient current model for focused work");
    dim("scope", scope === "targeted" ? 5 : scope === "autonomous" ? -3 : scope === "architecture" ? -3 : 0,
      scope === "targeted" ? "Aimed at narrow tasks with an objective success check" : "Too light for strategy-heavy work");
    dim("stakes", stakes === "prototype" ? 3 : stakes === "internal" ? 3 : stakes === "critical" ? -3 : 0,
      "Low cost suits repeatable, low-risk steps");
    dim("priority", priority === "speed" ? 6 : priority === "balance" ? 3 : priority === "accuracy" ? -2 : 0,
      priority === "accuracy" ? "Use a heavier tier when accuracy dominates" : "Half the token rate of GPT-5.6 Luna");
    dim("autonomy", autonomy === "targeted" ? 5 : autonomy === "drive" ? -3 : 0,
      autonomy === "targeted" ? "Suited to pointed edits with a cheap check" : "Escalate long autonomous loops to GPT-6.2 Sol");
  }

  if (modelId === "gpt-6.1-terra") {
    dim("task", task === "vision" ? 5 : task === "coding" ? 4 : task === "writing" ? 3 : task === "analysis" ? 3 : task === "reasoning" ? 2 : 0,
      task === "vision" ? "OpenAI positions it for technical drawings, photos, and application screens"
      : task === "writing" ? "Pitched for clear, natural drafting and revision"
      : "A fast, balanced option below GPT-6.2 Sol; verify on your own task");
    dim("scope", scope === "multifile" ? 4 : scope === "targeted" ? 2 : scope === "architecture" ? 1 : scope === "autonomous" ? 1 : 0,
      "A 1.05M-token context covers normal implementation work");
    dim("stakes", stakes === "production" ? 2 : stakes === "internal" ? 3 : stakes === "critical" ? -2 : 0,
      stakes === "critical" ? "Escalate consequential decisions to a heavier tier" : "A reasonable everyday default with normal review");
    dim("priority", priority === "balance" ? 5 : priority === "speed" ? 3 : 0,
      "Half or less of GPT-5.6 Terra's token rates");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "targeted" ? 2 : autonomy === "drive" ? 1 : 0,
      "Supports computer use and tool loops through the Responses API");
  }

  if (modelId === "kimi-k3.2-flash") {
    dim("task", task === "coding" ? 3 : task === "analysis" ? 4 : task === "vision" ? 3 : task === "writing" ? 1 : 0,
      "Moonshot positions K3.2 Flash for high-volume everyday work next to K3.1 Pro");
    dim("scope", scope === "multifile" ? 2 : scope === "targeted" ? 1 : scope === "architecture" ? -3 : 0,
      scope === "architecture" ? "Moonshot leaves complex planning to K3.1 Pro" : "Flat pricing across a 1M-token context");
    dim("stakes", stakes === "prototype" ? 3 : stakes === "internal" ? 3 : stakes === "critical" ? -4 : 0,
      stakes === "critical" ? "Moonshot leaves careful review to K3.1 Pro" : "Low cost suits work you can check cheaply");
    dim("priority", priority === "balance" ? 4 : priority === "speed" ? 2 : priority === "accuracy" ? -2 : 0,
      priority === "speed" ? "Set a lower effort; the default is max" : "Low token rates, with thinking always on");
    dim("autonomy", autonomy === "gaps" ? 2 : autonomy === "targeted" ? -1 : autonomy === "drive" ? 1 : 0,
      autonomy === "targeted" ? "Moonshot warns it may look at files outside its scope" : "Set explicit file boundaries before a long run");
  }

  if (modelId === "glm-5.4") {
    dim("task", task === "coding" ? 4 : task === "reasoning" ? 3 : task === "analysis" ? 2 : task === "vision" ? 3 : 0,
      task === "vision" ? "Accepts images, video, and files, unlike the text-only GLM-5.3" : "Z.ai's flagship for software engineering and agent work");
    dim("scope", scope === "multifile" ? 4 : scope === "autonomous" ? 4 : scope === "architecture" ? 2 : scope === "targeted" ? -1 : 0,
      "Million-token context with always-on reasoning");
    dim("stakes", stakes === "internal" ? 3 : stakes === "prototype" ? 2 : stakes === "production" ? 2 : stakes === "critical" ? -2 : 0,
      "Start with tasks whose output you can check cheaply");
    dim("priority", priority === "balance" ? 4 : priority === "accuracy" ? 1 : priority === "speed" ? -1 : 0,
      "Low token rates for a model that always reasons");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "drive" ? 3 : 0,
      "Built for agent harnesses; verify tool behavior before a long run");
  }

  if (modelId === "gemini-helium" || modelId === "deepseek-v4.1-flash") {
    const gemini = modelId === "gemini-helium";
    dim("task", task === "vision" ? (gemini ? 7 : 5) : task === "coding" ? 4 : task === "analysis" ? 4 : 2,
      gemini ? "Supports images, audio, video, documents, and text as input" : "Native vision with tool calls and JSON output");
    dim("scope", scope === "targeted" ? 4 : scope === "multifile" ? 4 : scope === "autonomous" ? 3 : 1,
      "Million-token capacity for broad input; keep the working context relevant");
    dim("stakes", stakes === "internal" ? 4 : stakes === "prototype" ? 3 : stakes === "production" ? 2 : -2,
      "Start with tasks whose output you can check cheaply");
    dim("priority", priority === "balance" ? 5 : priority === "speed" ? (gemini ? 4 : 3) : 1,
      "Lower token rates than flagship reasoning models; task latency still needs testing");
    dim("autonomy", autonomy === "targeted" ? 3 : autonomy === "gaps" ? 3 : 2,
      "Tool support enables an agent loop when the surrounding harness provides it");
  }

  if (modelId === "gemini-flash") {
    dim("task", task === "coding" ? 2 : task === "reasoning" ? 1 : task === "vision" ? 3 : 0,
      task === "vision" ? "Literal-minded — describes what's there, not what it thinks should be there"
      : task === "coding" ? "Executes exactly what you ask, no scope creep"
      : "");
    dim("scope", scope === "targeted" ? 3 : 0,
      "Precise with targeted edits — won't wander outside the scope you defined");
    dim("stakes", stakes === "production" ? 3 : stakes === "prototype" ? -1 : 0,
      stakes === "production" ? "Risk-averse defaults shine in production contexts" : "");
    dim("priority", priority === "accuracy" ? 3 : priority === "speed" ? -1 : 0,
      priority === "accuracy" ? "Does exactly what you said and nothing more" : "");
    dim("autonomy", autonomy === "targeted" ? 3 : autonomy === "drive" ? -3 : 0,
      autonomy === "targeted" ? "Won't wander — edits exactly what you point at"
      : autonomy === "drive" ? "Not built for autonomous tasks — needs explicit direction" : "");
  }

  if (modelId === "gemini-3.1-pro") {
    dim("task", task === "coding" ? 3 : task === "reasoning" ? 3 : task === "vision" ? 3 : task === "analysis" ? 2 : 0,
      "Stronger reasoning than Flash with the same large-context multimodal range");
    dim("scope", scope === "multifile" ? 3 : scope === "architecture" ? 2 : scope === "targeted" ? 1 : 0,
      "Good fit for medium-complexity work that needs broad context and judgment");
    dim("stakes", stakes === "production" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -1 : 0,
      "Capable production model without the cost of the heaviest reasoning tier");
    dim("priority", priority === "balance" ? 3 : priority === "accuracy" ? 2 : 0,
      "Balanced price and capability for substantial work");
    dim("autonomy", autonomy === "gaps" ? 2 : autonomy === "drive" ? 1 : 0,
      "Can fill reasonable gaps while staying more measured than autonomous coding models");
  }

  // Editorial suitability scores from provider positioning; none of these has local results yet.
  if (modelId === "gemini-4-neon") {
    dim("task", task === "coding" ? 4 : task === "reasoning" ? 3 : task === "vision" ? 3 : task === "analysis" ? 3 : task === "writing" ? 2 : 0,
      "Google positions Neon for complex, interactive software engineering and dense knowledge work; verify on your own task");
    dim("scope", scope === "multifile" ? 4 : scope === "architecture" ? 3 : scope === "autonomous" ? 2 : scope === "targeted" ? 1 : 0,
      "A 1M shared input-and-output context leaves room for broad repository work");
    dim("stakes", stakes === "production" ? 3 : stakes === "internal" ? 2 : stakes === "critical" ? 0 : 0,
      "A reasonable everyday default with normal review");
    dim("priority", priority === "balance" ? 3 : priority === "accuracy" ? 3 : priority === "speed" ? -1 : 0,
      priority === "speed" ? "Helium answers sooner for mechanical work" : "Fewer output tokens than Carbon at a lower rate");
    dim("autonomy", autonomy === "gaps" ? 2 : autonomy === "drive" ? 2 : 0,
      "Supports tool use for agent loops with explicit checks");
  }

  if (modelId === "gemini-4-carbon") {
    dim("task", task === "reasoning" ? 5 : task === "coding" ? 5 : task === "analysis" ? 4 : task === "vision" ? 3 : 0,
      "Google's strongest Gemini model, positioned for complex coding, debugging, and research");
    dim("scope", scope === "architecture" ? 5 : scope === "autonomous" ? 5 : scope === "multifile" ? 4 : scope === "targeted" ? -3 : 0,
      scope === "targeted" ? "Spends more tokens than Neon; heavy for a pointed edit" : "Built for long-horizon, multi-step agent work");
    dim("stakes", stakes === "critical" ? 5 : stakes === "production" ? 3 : stakes === "prototype" ? -3 : 0,
      "Use explicit acceptance checks before trusting a consequential result");
    dim("priority", priority === "accuracy" ? 6 : priority === "balance" ? 0 : priority === "speed" ? -4 : 0,
      priority === "speed" ? "Reasons longer and uses more tokens per task than Neon" : "A higher rate than Neon, and more tokens per task");
    dim("autonomy", autonomy === "drive" ? 4 : autonomy === "gaps" ? 3 : autonomy === "targeted" ? -1 : 0,
      "A candidate for sustained execution with review checkpoints");
  }

  if (modelId === "haiku-5.5") {
    dim("task", task === "analysis" ? 3 : task === "coding" ? 2 : task === "writing" ? 2 : task === "reasoning" ? -2 : 0,
      task === "reasoning" ? "Anthropic points complex reasoning to its Sonnet and Opus models"
      : "Positioned for summaries, extraction, classification, and subagent work");
    dim("scope", scope === "targeted" ? 3 : scope === "autonomous" ? -2 : scope === "architecture" ? -2 : 0,
      scope === "targeted" ? "Fastest current Claude model for short, well-defined tasks" : "");
    dim("stakes", stakes === "prototype" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -2 : 0,
      "Cost-effective for high-volume pipelines");
    dim("priority", priority === "speed" ? 5 : priority === "balance" ? 2 : priority === "accuracy" ? -1 : 0,
      priority === "speed" ? "Fastest current Claude model; latency compounds at scale" : "Prompts over 100K tokens cost five times as much");
    dim("autonomy", autonomy === "targeted" ? 3 : autonomy === "drive" ? -3 : 0,
      autonomy === "targeted" ? "Best for quick structured tasks in a loop" : "");
  }

  if (modelId === "haiku-4.5") {
    dim("task", task === "coding" ? 2 : 0,
      "Retains Claude's instruction-following quality at high speed");
    dim("scope", scope === "targeted" ? 3 : scope === "autonomous" ? -2 : 0,
      scope === "targeted" ? "Fastest for quick structured tasks" : "");
    dim("stakes", stakes === "prototype" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -2 : 0,
      "Cost-effective for high-volume pipelines");
    dim("priority", priority === "speed" ? 4 : priority === "balance" ? 1 : priority === "accuracy" ? -1 : 0,
      priority === "speed" ? "Fastest Anthropic model — latency compounds at scale" : "");
    dim("autonomy", autonomy === "targeted" ? 3 : autonomy === "drive" ? -3 : 0,
      autonomy === "targeted" ? "Best for quick structured tasks in a loop" : "");
  }

  if (modelId === "deepseek-v4-flash") {
    dim("task", task === "coding" ? 2 : task === "reasoning" ? 2 : 0,
      "Strong reasoning at low cost — open-source weights");
    dim("scope", scope === "targeted" ? 1 : scope === "multifile" ? 1 : 0, "");
    dim("stakes", stakes === "prototype" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -2 : 0,
      "Best for cost-sensitive pipelines where open weights matter");
    dim("priority", priority === "speed" ? 1 : priority === "balance" ? 2 : 0,
      "Good cost-to-capability ratio for well-defined tasks");
    dim("autonomy", autonomy === "gaps" ? 1 : 0, "");
  }

  if (modelId === "sonnet-5") {
    dim("task", task === "coding" ? 2 : task === "reasoning" ? 2 : task === "writing" ? 3 : task === "analysis" ? 3 : 0,
      task === "writing" ? "Clearest, most useful explanations of any model"
      : task === "analysis" ? "Notices connections and implications that weren't in your original question"
      : task === "coding" ? "Genuine thought partner — suggests better APIs, spots issues in your data model"
      : "");
    dim("scope", scope === "multifile" ? 3 : scope === "architecture" ? 3 : 0,
      scope === "multifile" ? "Understands how changes ripple across a codebase"
      : scope === "architecture" ? "Thinks beyond the immediate task — strong for architecture exploration" : "");
    dim("stakes", stakes === "production" ? 2 : stakes === "internal" ? 2 : 0,
      "Reliable for production work when you set explicit constraints");
    dim("priority", priority === "balance" ? 2 : priority === "accuracy" ? 2 : 0,
      "Strong across the middle — good enough and fast enough");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "drive" ? 1 : 0,
      autonomy === "gaps" ? "Fills in reasonable gaps and notices things you didn't ask about" : "");
  }

  if (modelId === "opus-4.8") {
    dim("task", task === "coding" ? 3 : task === "reasoning" ? 4 : task === "analysis" ? 3 : task === "writing" ? 2 : 0,
      task === "reasoning" ? "Doesn't pattern-match — actually reasons through the problem"
      : task === "coding" ? "Traces actual logic, catches bugs three levels of indirection deep"
      : task === "analysis" ? "Thorough analysis — considers more options and explores more edge cases" : "");
    dim("scope", scope === "architecture" ? 4 : scope === "multifile" ? 2 : scope === "autonomous" ? 1 : 0,
      scope === "architecture" ? "Thinks in systems and abstractions — identifies problems two features from now" : "");
    dim("stakes", stakes === "critical" ? 5 : stakes === "production" ? 2 : stakes === "prototype" ? -2 : 0,
      stakes === "critical" ? "For critical systems where a subtle bug has real consequences, this depth is worth the cost" : "");
    dim("priority", priority === "accuracy" ? 4 : priority === "speed" ? -3 : 0,
      priority === "accuracy" ? "Thoroughness means it considers more options and explores more edge cases" : "");
    dim("autonomy", autonomy === "gaps" ? 2 : autonomy === "drive" ? 2 : 0,
      "Proactive with high-signal observations");
  }

  if (modelId === "opus-5") {
    dim("task", task === "reasoning" ? 5 : task === "coding" ? 4 : task === "analysis" ? 4 : task === "writing" ? 2 : 0,
      task === "reasoning" ? "Rigorous review-grade reasoning for ambiguous, consequential decisions"
      : task === "coding" ? "Traces control flow and pressure-tests implementation assumptions" : "");
    dim("scope", scope === "architecture" ? 5 : scope === "multifile" ? 4 : scope === "autonomous" ? 2 : 0,
      scope === "architecture" ? "Pressure-tests system design, tradeoffs, and hidden coupling"
      : scope === "multifile" ? "Keeps cross-module consequences in view" : "");
    dim("stakes", stakes === "critical" ? 6 : stakes === "production" ? 3 : stakes === "prototype" ? -3 : 0,
      stakes === "critical" ? "Deliberate verification is worth the time when a subtle mistake is expensive" : "");
    dim("priority", priority === "accuracy" ? 6 : priority === "balance" ? 1 : priority === "speed" ? -4 : 0,
      priority === "accuracy" ? "Best when a careful, evidence-seeking review matters more than response speed" : "");
    dim("autonomy", autonomy === "gaps" ? 3 : autonomy === "drive" ? 2 : autonomy === "targeted" ? -1 : 0,
      "Strong for reviewing and refining a plan; use Fable or Sol for long autonomous execution");
  }

  if (modelId === "mistral-large-4") {
    dim("task", task === "coding" || task === "reasoning" || task === "analysis" ? 5 : task === "vision" ? 4 : task === "writing" ? 2 : 0,
      "Multimodal input, function calling, and structured output make this open-weight model worth evaluating on your own task");
    dim("scope", scope === "autonomous" || scope === "multifile" ? 6 : scope === "architecture" ? 4 : scope === "targeted" ? -2 : 0,
      "A million-token context can hold broad inputs; verify coordinated changes with external checks");
    dim("stakes", stakes === "production" || stakes === "critical" ? -3 : stakes === "prototype" || stakes === "internal" ? 3 : 0,
      "No local results yet: evaluate against an established baseline before production use");
    dim("priority", priority === "accuracy" ? 4 : priority === "balance" ? 3 : priority === "speed" ? -4 : 0,
      "Compare total task cost and latency; lower token rates do not establish output quality");
    dim("autonomy", autonomy === "drive" ? 6 : autonomy === "gaps" ? 4 : autonomy === "targeted" ? -2 : 0,
      "Tool support enables a harness-driven loop with explicit scope and acceptance checks");
  }

  if (modelId === "kimi-k3" || modelId === "kimi-k3.1-pro") {
    dim("task", task === "coding" ? 5 : task === "reasoning" ? 5 : task === "analysis" ? 5 : task === "vision" ? 4 : task === "writing" ? 2 : 0,
      task === "coding" ? "Built for long-horizon coding with tools and structured outputs"
      : task === "analysis" ? "A 1M context window and always-on reasoning suit large research and knowledge-work inputs"
      : task === "vision" ? "Native visual understanding keeps screenshots and diagrams in the same reasoning workflow" : "");
    dim("scope", scope === "autonomous" ? 6 : scope === "multifile" ? 6 : scope === "architecture" ? 4 : scope === "targeted" ? -2 : 0,
      scope === "autonomous" ? "Moonshot positions the K3 family for long-horizon, end-to-end work"
      : scope === "multifile" ? "Its 1M context can hold broad codebase context for coordinated changes" : "");
    dim("stakes", stakes === "production" ? 3 : stakes === "critical" ? 3 : stakes === "prototype" ? -3 : 0,
      stakes === "production" ? "Strong context and tool support fit production workflows with external verification" : "");
    dim("priority", priority === "accuracy" ? 4 : priority === "balance" ? 3 : priority === "speed" ? -4 : 0,
      priority === "balance" ? "Flat rates across the full context window avoid a long-context surcharge"
      : priority === "speed" ? "Always-on reasoning is a poor fit when raw latency is the priority" : "");
    dim("autonomy", autonomy === "drive" ? 6 : autonomy === "gaps" ? 4 : autonomy === "targeted" ? -2 : 0,
      autonomy === "drive" ? "Designed for long-horizon coding and end-to-end knowledge work" : "");
  }

  if (modelId === "gpt-5.4") {
    dim("task", task === "coding" ? 3 : task === "reasoning" ? 3 : task === "analysis" ? 2 : task === "vision" ? 2 : 0,
      task === "reasoning" ? "Reasoning effort levels (low → xhigh) let you dial in exactly how much thinking the model does"
      : task === "coding" ? "Token-efficient reasoning — uses fewer tokens than earlier models to reach the same answer on hard problems"
      : "");
    dim("scope", scope === "autonomous" ? 4 : scope === "multifile" ? 3 : scope === "architecture" ? 3 : 0,
      scope === "autonomous" ? "Native computer-use and tool search built in — supports agentic workflows"
      : scope === "architecture" ? "1M token context window holds an entire large codebase while reasoning about architectural decisions"
      : scope === "multifile" ? "1M context + strong tool use — can coordinate changes across a large codebase in a single pass" : "");
    dim("stakes", stakes === "production" ? 2 : stakes === "critical" ? 3 : stakes === "prototype" ? -1 : 0,
      stakes === "critical" ? "Frontier reasoning catches subtle bugs and edge cases — worth the cost when correctness matters" : "");
    dim("priority", priority === "accuracy" ? 3 : priority === "balance" ? 2 : priority === "speed" ? -1 : 0,
      priority === "accuracy" ? "Set reasoning effort to high or xhigh for maximum accuracy on hard problems" : "");
    dim("autonomy", autonomy === "drive" ? 3 : autonomy === "gaps" ? 2 : 0,
      autonomy === "drive" ? "Built-in computer-use and tool search make it useful for end-to-end agentic tasks" : "");
  }

  if (modelId === "gpt-5.5") {
    dim("task", task === "coding" ? 4 : task === "reasoning" ? 3 : task === "analysis" ? 2 : task === "vision" ? 2 : 0,
      task === "coding" ? "Supports sustained coding loops — better persistence and less hand-holding than earlier GPT-5.x models"
      : task === "reasoning" ? "Highest reasoning effort plus stronger agentic follow-through for multi-step problems"
      : "");
    dim("scope", scope === "autonomous" ? 5 : scope === "multifile" ? 4 : scope === "architecture" ? 3 : 0,
      scope === "autonomous" ? "Built for long tool-use loops — keeps working until the task is verified"
      : scope === "multifile" ? "1M context plus stronger tool use for coordinating changes across a large codebase"
      : scope === "architecture" ? "Large context and high reasoning effort make it strong for broad technical decisions" : "");
    dim("stakes", stakes === "production" ? 3 : stakes === "critical" ? 3 : stakes === "prototype" ? -2 : 0,
      stakes === "production" ? "Improved persistence helps it self-check production changes before handing them back"
      : stakes === "critical" ? "Frontier agentic capability, but review-grade reasoning may still belong to Opus" : "");
    dim("priority", priority === "accuracy" ? 3 : priority === "balance" ? 1 : priority === "speed" ? -2 : 0,
      priority === "accuracy" ? "Worth the spend when a finished, verified artifact matters more than raw token cost" : "");
    dim("autonomy", autonomy === "drive" ? 5 : autonomy === "gaps" ? 3 : autonomy === "targeted" ? -1 : 0,
      autonomy === "drive" ? "Best fit when you want the model to run the loop, inspect output, edit, and verify"
      : autonomy === "targeted" ? "Overkill for pointed edits — use a cheaper, more controlled model" : "");
  }

  if (modelId === "gpt-5.6-luna") {
    dim("task", task === "coding" ? 3 : task === "analysis" ? 2 : task === "writing" ? 2 : 0,
      "Fast GPT-5.6 execution for well-defined work");
    dim("scope", scope === "targeted" ? 5 : scope === "autonomous" ? -3 : scope === "architecture" ? -3 : 0,
      scope === "targeted" ? "Optimized for narrow tasks with an objective success check" : "Luna is too light for strategy-heavy work");
    dim("stakes", stakes === "prototype" ? 3 : stakes === "internal" ? 3 : stakes === "critical" ? -3 : 0,
      "Low cost makes Luna ideal for repeatable, low-risk steps");
    dim("priority", priority === "speed" ? 6 : priority === "balance" ? 2 : priority === "accuracy" ? -2 : 0,
      priority === "speed" ? "Fastest and lowest-cost GPT-5.6 tier" : "Use a heavier tier when accuracy dominates");
    dim("autonomy", autonomy === "targeted" ? 5 : autonomy === "drive" ? -3 : 0,
      autonomy === "targeted" ? "Strong scope discipline for pointed edits" : "Escalate long autonomous loops to Terra or Sol");
  }

  if (modelId === "gpt-5.6-terra") {
    dim("task", task === "coding" ? 4 : task === "analysis" ? 3 : task === "writing" ? 2 : task === "reasoning" ? 3 : 0,
      "Everyday GPT-5.6 capability at a balanced price");
    dim("scope", scope === "targeted" ? 3 : scope === "multifile" ? 5 : scope === "autonomous" ? 4 : scope === "architecture" ? 2 : 0,
      scope === "multifile" ? "Enough context and tool use for normal cross-file implementation"
      : scope === "autonomous" ? "Can execute and verify routine agent work end-to-end" : "");
    dim("stakes", stakes === "internal" ? 3 : stakes === "production" ? 4 : stakes === "critical" ? 1 : 0,
      "The daily-driver choice for production work with normal review");
    dim("priority", priority === "balance" ? 6 : priority === "speed" ? 2 : priority === "accuracy" ? 2 : 0,
      priority === "balance" ? "Lower input and output rates than GPT-5.5" : "");
    dim("autonomy", autonomy === "gaps" ? 4 : autonomy === "drive" ? 4 : autonomy === "targeted" ? 2 : 0,
      "Proactive enough to finish the loop without defaulting to flagship cost");
  }

  if (modelId === "gpt-5.6-sol") {
    dim("task", task === "coding" ? 5 : task === "reasoning" ? 5 : task === "analysis" ? 4 : task === "vision" ? 3 : 0,
      task === "coding" ? "A capable OpenAI coding model below Astra pricing"
      : task === "reasoning" ? "Max reasoning for difficult multi-step problems" : "");
    dim("scope", scope === "autonomous" ? 7 : scope === "multifile" ? 5 : scope === "architecture" ? 5 : scope === "targeted" ? -2 : 0,
      scope === "autonomous" ? "State-of-the-art on long command-line workflows and tool coordination"
      : scope === "targeted" ? "Flagship autonomy is unnecessary for a pointed edit" : "");
    dim("stakes", stakes === "production" ? 4 : stakes === "critical" ? 4 : stakes === "prototype" ? -3 : 0,
      "Strong implementation follow-through for consequential work; harden evals against reward hacking");
    dim("priority", priority === "accuracy" ? 5 : priority === "balance" ? 1 : priority === "speed" ? -2 : 0,
      priority === "accuracy" ? "Worth the premium when a finished, verified artifact matters most" : "");
    dim("autonomy", autonomy === "drive" ? 7 : autonomy === "gaps" ? 4 : autonomy === "targeted" ? -2 : 0,
      autonomy === "drive" ? "Built to plan, use tools, iterate, and verify until the task is done" : "");
  }

  if (modelId === "claude-fable-5") {
    dim("task", task === "reasoning" ? 7 : task === "coding" ? 5 : task === "analysis" ? 6 : task === "writing" ? 3 : 0,
      task === "reasoning" ? "The previous Fable release for demanding reasoning"
      : task === "coding" ? "Designed for ambitious implementations and large migrations" : "");
    dim("scope", scope === "architecture" ? 7 : scope === "multifile" ? 5 : scope === "autonomous" ? 6 : scope === "targeted" ? -4 : 0,
      scope === "architecture" ? "Plans across stages, challenges assumptions, and validates system-level decisions"
      : scope === "autonomous" ? "Can sustain complex agent workflows for days" : "");
    dim("stakes", stakes === "critical" ? 7 : stakes === "production" ? 4 : stakes === "prototype" ? -5 : 0,
      stakes === "critical" ? "Maximum rigor is worth the cost when missed issues have real consequences" : "");
    dim("priority", priority === "accuracy" ? 7 : priority === "speed" ? -5 : priority === "balance" ? -2 : 0,
      priority === "accuracy" ? "Thorough reasoning, delegation, and self-validation"
      : "Premium price and latency are poor fits when speed or balance matters more");
    dim("autonomy", autonomy === "drive" ? 6 : autonomy === "gaps" ? 4 : autonomy === "targeted" ? -3 : 0,
      autonomy === "drive" ? "Plans, delegates to subagents, writes tests, and checks its own work" : "");
  }

  if (modelId === "composer-2.5") {
    dim("task", task === "coding" ? 3 : 0,
      "Cursor's agentic model — frontier coding quality with tool use and terminal workflows");
    dim("scope", scope === "autonomous" ? 5 : scope === "targeted" ? 4 : scope === "multifile" ? 3 : 0,
      scope === "autonomous" ? "Runs terminal commands, reads output, loops until done — closest thing to a developer who can execute end-to-end"
      : scope === "targeted" ? "Still handles focused edits well when you keep the scope explicit"
      : scope === "multifile" ? "Navigates the project, finds relevant files, makes coordinated changes" : "");
    dim("stakes", stakes === "production" ? 2 : stakes === "prototype" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -3 : 0,
      stakes === "critical" ? "Autonomy has a cost — can go down wrong paths before you notice"
      : stakes === "production" ? "Can self-verify with compiler and test runs before you merge" : "");
    dim("priority", priority === "speed" ? 3 : priority === "accuracy" ? -1 : 0,
      "Fast on easy tasks, thorough on hard ones");
    dim("autonomy", autonomy === "drive" ? 5 : autonomy === "targeted" ? 4 : autonomy === "gaps" ? 2 : 0,
      autonomy === "drive" ? "Self-corrects — sees the TypeScript error, understands it, fixes it without copy-pasting back"
      : autonomy === "targeted" ? "Can stay on a pointed task when you give it explicit guardrails" : "");
  }

  if (modelId === "composer-2.5-fast") {
    dim("task", task === "coding" ? 3 : 0,
      "Low-latency Composer variant tuned for agentic coding");
    dim("scope", scope === "autonomous" ? 4 : scope === "multifile" ? 3 : scope === "targeted" ? 2 : 0,
      "Runs the same agentic loop as Composer 2.5 with faster output");
    dim("stakes", stakes === "prototype" ? 2 : stakes === "internal" ? 2 : stakes === "critical" ? -3 : 0,
      "Best when turnaround time matters more than premium token cost");
    dim("priority", priority === "speed" ? 5 : priority === "balance" ? -1 : priority === "accuracy" ? -2 : 0,
      priority === "speed" ? "Premium low-latency mode for urgent agentic runs" : "Standard Composer is usually the better value");
    dim("autonomy", autonomy === "drive" ? 4 : autonomy === "gaps" ? 2 : 0,
      "Executes and verifies multi-step coding work end-to-end");
  }

  if (modelId === "opus-fast") {
    dim("task", task === "reasoning" ? 4 : task === "coding" ? 3 : task === "analysis" ? 3 : 0,
      "Opus-quality reasoning with reduced latency");
    dim("scope", scope === "architecture" ? 4 : scope === "multifile" ? 2 : 0,
      "Designed for hard architecture and system-level reasoning");
    dim("stakes", stakes === "critical" ? 4 : stakes === "production" ? 2 : stakes === "prototype" ? -3 : 0,
      "Useful when both correctness and response time are consequential");
    dim("priority", priority === "speed" ? 3 : priority === "accuracy" ? 3 : priority === "balance" ? -3 : 0,
      "Premium pricing only makes sense when latency and reasoning quality both matter");
    dim("autonomy", autonomy === "gaps" ? 2 : autonomy === "drive" ? 1 : 0,
      "Proactive reasoning with the same review requirements as standard Opus");
  }

  // ── Interaction effects ──────────────────────────────────────────────────
  if (scope === "autonomous" && autonomy === "drive") {
    if (modelId === "composer-2.5") dims.push({ dimension: "interaction", points: -2, reason: "Dampen double-counting: autonomous scope + drive autonomy overlap" });
  }
  if (stakes === "critical" && scope === "autonomous") {
    if (modelId === "opus-4.8" || modelId === "opus-5" || modelId === "opus-5.6") dims.push({ dimension: "interaction", points: 2, reason: "Critical stakes + autonomous scope: frontier reasoning earns its cost" });
  }
  if (stakes === "critical" && priority === "accuracy") {
    if (modelId === "opus-4.8" || modelId === "opus-5" || modelId === "opus-5.6") dims.push({ dimension: "interaction", points: 2, reason: "Critical + accuracy: strongest quality signal — Opus is the right choice" });
    if (modelId === "composer-2.5") dims.push({ dimension: "interaction", points: -1, reason: "Critical + accuracy: autonomy risk outweighs speed benefit" });
  }

  const total = dims.reduce((s, d) => s + d.points, 0);
  return { modelId, total, dimensions: dims };
}

/** Backward-compatible single score function used by existing tests */
export function score(modelId: string, answers: Answers): number {
  return scoreDimensions(modelId, answers).total;
}

// ---------------------------------------------------------------------------
// Ranking
// ---------------------------------------------------------------------------

export interface RankedModel<T> {
  model: T;
  total: number;
  dimensions: DimensionScore[];
  /** Positive dimensions only, sorted by impact */
  topReasons: DimensionScore[];
  /** Negative dimensions only, sorted by impact */
  cautions: DimensionScore[];
  /** Primary reason text derived from model.why or dimension reason */
  reason: string;
  rank: 1 | 2 | 3;
}

export interface Ranking<T> {
  top3: RankedModel<T>[];
  /** Overall confidence based on gap between #1 and #2 */
  confidence: Confidence;
  /** True when the winning combination has known risk patterns */
  hasCaution: boolean;
  /** Caution message when hasCaution is true */
  cautionMessage?: string;
}

export function getRanking<
  T extends { id: string; name: string; why: Record<string, string> },
>(models: T[], answers: Answers): Ranking<T> {
  const scored = models
    .map((m) => ({ model: m, ...scoreDimensions(m.id, answers) }))
    .sort((a, b) => b.total - a.total);

  const top3 = scored.slice(0, 3).map((s, i) => {
    const positiveDims = s.dimensions.filter((d) => d.points > 0).sort((a, b) => b.points - a.points);
    const negativeDims = s.dimensions.filter((d) => d.points < 0).sort((a, b) => a.points - b.points);

    // Build reason: prefer model.why key match, fall back to top dimension reason
    const reasonKey = [answers.scope, answers.task, answers.stakes, answers.priority, answers.autonomy]
      .find((key) => key && s.model.why[key]);
    const reason = reasonKey
      ? s.model.why[reasonKey]
      : positiveDims[0]?.reason || `${s.model.name} is the right fit for this combination.`;

    return {
      model: s.model,
      total: s.total,
      dimensions: s.dimensions,
      topReasons: positiveDims.slice(0, 3),
      cautions: negativeDims,
      reason,
      rank: (i + 1) as 1 | 2 | 3,
    };
  });

  const margin = top3.length >= 2 ? top3[0].total - top3[1].total : 10;
  const confidence: Confidence = margin >= 6 ? "strong" : margin >= 3 ? "good" : "close";

  // Caution patterns
  let hasCaution = false;
  let cautionMessage: string | undefined;

  const winner = top3[0];
  if (winner) {
    if (answers.stakes === "critical" && winner.model.id === "composer-2.5") {
      hasCaution = true;
      cautionMessage =
        "Composer 2.5 is tighter than 2.0, but for critical systems still add explicit checkpoints and review every diff before merging.";
    }
    if (answers.stakes === "critical" && (winner.model.id === "sonnet-5" || winner.model.id === "sonnet-5.6")) {
      hasCaution = true;
      cautionMessage =
        "Sonnet's scope drift is risky in critical systems. Set explicit constraints: 'do not modify files outside X' and review the full diff carefully.";
    }
    if (confidence === "close") {
      hasCaution = true;
      cautionMessage =
        cautionMessage ||
        "This is a close call — the top models score similarly. Read the tradeoffs for #1 and #2 before deciding.";
    }
  }

  return { top3, confidence, hasCaution, cautionMessage };
}

// ---------------------------------------------------------------------------
// Legacy compat — used by existing tests and old ModelPicker component
// ---------------------------------------------------------------------------

export interface Recommendation<T> {
  model: T;
  runnerUp: T;
  reason: string;
  confidence: Confidence;
}

export function getRecommendation<
  T extends { id: string; name: string; why: Record<string, string> },
>(models: T[], answers: Answers): Recommendation<T> {
  const ranking = getRanking(models, answers);
  const [first, second] = ranking.top3;
  return {
    model: first.model,
    runnerUp: second.model,
    reason: first.reason,
    confidence: ranking.confidence,
  };
}
