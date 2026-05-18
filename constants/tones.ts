export const TONES = [
  {
    key: "neutral",
    name: "Neutral Briefing",
    emoji: "⚖️",
    description: "Clear and balanced — just the facts, clearly explained.",
    sample: "Markets fell 2% amid Fed uncertainty, affecting tech and energy sectors most.",
    isPremium: false,
  },
  {
    key: "casual",
    name: "Friendly Companion",
    emoji: "😊",
    description: "Conversational and warm, like a smart friend catching you up.",
    sample: "So the Fed spooked markets again — tech took the hardest hit today.",
    isPremium: false,
  },
  {
    key: "professional",
    name: "Analytical",
    emoji: "📋",
    description: "Precise and structured — suited for work and deep reading.",
    sample: "Q2 equity drawdowns reflect persistent macro headwinds in rate-sensitive sectors.",
    isPremium: true,
  },
  {
    key: "witty",
    name: "Optimistic",
    emoji: "✨",
    description: "Focuses on what's working, the progress behind the headline.",
    sample: "Despite volatility, three sectors posted record highs — here's what's driving it.",
    isPremium: true,
  },
  {
    key: "empathetic",
    name: "Direct & Concise",
    emoji: "⚡",
    description: "Short, sharp, and to the point. Every word earns its place.",
    sample: "Fed held rates. Markets dropped. Watch tech earnings next week.",
    isPremium: true,
  },
] as const;

export type ToneKey = (typeof TONES)[number]["key"];
