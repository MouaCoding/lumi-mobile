export const CATEGORIES = [
  { slug: "ai", name: "AI", emoji: "✨" },
  { slug: "technology", name: "Technology", emoji: "⚡" },
  { slug: "finance", name: "Finance", emoji: "🪙" },
  { slug: "startups", name: "Startups", emoji: "🌱" },
  { slug: "politics", name: "Politics", emoji: "⚖️" },
  { slug: "sports", name: "Sports", emoji: "🏅" },
  { slug: "gaming", name: "Gaming", emoji: "♟️" },
  { slug: "science", name: "Science", emoji: "⚛️" },
  { slug: "business", name: "Business", emoji: "🌐" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
