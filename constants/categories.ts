import {
  Atom,
  Bank,
  Brain,
  Briefcase,
  ChartLineUp,
  Cpu,
  GameController,
  RocketLaunch,
  Trophy,
} from "@/components/icons";

export const CATEGORIES = [
  { slug: "ai", name: "AI", icon: Brain },
  { slug: "technology", name: "Technology", icon: Cpu },
  { slug: "finance", name: "Finance", icon: ChartLineUp },
  { slug: "startups", name: "Startups", icon: RocketLaunch },
  { slug: "politics", name: "Politics", icon: Bank },
  { slug: "sports", name: "Sports", icon: Trophy },
  { slug: "gaming", name: "Gaming", icon: GameController },
  { slug: "science", name: "Science", icon: Atom },
  { slug: "business", name: "Business", icon: Briefcase },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
