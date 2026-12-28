import { ChartBar, HandWaving, Scales, SunHorizon, Target } from "@/components/icons";

/** `lumi` is how Lumi looks while talking in that tone. */
export const TONES = [
  {
    key: "neutral",
    name: "Neutral Briefing",
    icon: Scales,
    lumi: "calm",
    description: "The facts, explained clearly and without taking sides.",
    sample: "Markets fell 2% amid Fed uncertainty, affecting tech and energy sectors most.",
    isPremium: false,
  },
  {
    key: "casual",
    name: "Friendly Companion",
    icon: HandWaving,
    lumi: "hello",
    description: "Conversational and warm, like a smart friend catching you up.",
    sample: "So the Fed spooked markets again, and tech took the hardest hit today.",
    isPremium: false,
  },
  {
    key: "professional",
    name: "Analytical",
    icon: ChartBar,
    lumi: "reading",
    description: "Precise and structured. Good for work and longer reading.",
    sample: "Q2 equity drawdowns reflect persistent macro headwinds in rate-sensitive sectors.",
    isPremium: true,
  },
  {
    key: "witty",
    name: "Optimistic",
    icon: SunHorizon,
    lumi: "happy",
    description: "Looks for what's working and where there's progress.",
    sample: "Markets were jumpy, but three sectors hit record highs. Here's what's driving it.",
    isPremium: true,
  },
  {
    key: "empathetic",
    name: "Direct & Concise",
    icon: Target,
    lumi: "idea",
    description: "Short and to the point.",
    sample: "Fed held rates. Markets dropped. Watch tech earnings next week.",
    isPremium: true,
  },
] as const;

export type ToneKey = (typeof TONES)[number]["key"];
