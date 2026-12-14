export const CATEGORY_ICON_OPTIONS = [
  "search",
  "spark",
  "palette",
  "film",
  "terminal",
  "check",
  "grid",
  "layers",
  "ticket",
  "clapper",
  "code",
  "book",
  "rocket",
  "note",
  "compass",
  "globe",
  "star", "home", "map", "pin", "flag", "shuffle",
  "library", "graduate", "lab", "atom", "microscope", "language", "scroll", "bookmark", "pen", "newspaper",
  "image", "camera", "brush", "font", "vector", "crop", "template", "ruler", "cube", "bulb",
  "gamepad", "dice", "puzzle", "tv", "play", "music", "headphones", "mic", "radio",
  "bot", "chip", "database", "cloud", "server", "branch", "api", "bug", "shield", "lock",
  "tools", "calendar", "clock", "calculator", "briefcase", "chart", "folder", "archive", "download", "link", "mail",
  "chat", "users", "user", "send", "heart", "bell", "phone", "rss", "store", "card", "wallet", "bag",
  "coffee", "food", "plane", "mountain", "leaf", "pet", "health", "sport", "weather", "car", "tent", "gift"
] as const;

export type CategoryIconName = (typeof CATEGORY_ICON_OPTIONS)[number];

const DEFAULT_CATEGORY_ICON_BY_SLUG: Record<string, CategoryIconName> = {
  "search-discovery": "search",
  "ai-tools": "spark",
  "design-inspiration": "palette",
  "video-entertainment": "film",
  "developer-tools": "terminal",
  productivity: "check"
};

export function resolveBuiltinIcon(value?: string | null, fallback: CategoryIconName = "grid"): CategoryIconName {
  if (value && CATEGORY_ICON_OPTIONS.includes(value as CategoryIconName)) {
    return value as CategoryIconName;
  }

  return fallback;
}

export function resolveCategoryIcon(value?: string | null, slug?: string): CategoryIconName {
  if (value && CATEGORY_ICON_OPTIONS.includes(value as CategoryIconName)) {
    return value as CategoryIconName;
  }

  if (slug && Object.hasOwn(DEFAULT_CATEGORY_ICON_BY_SLUG, slug)) {
    return DEFAULT_CATEGORY_ICON_BY_SLUG[slug];
  }

  return "grid";
}
