export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function toSafeHttpUrl(value: string): string | null {
  const trimmed = value.trim();
  return isHttpUrl(trimmed) ? trimmed : null;
}

export function toSafeHref(value: string): string {
  return toSafeHttpUrl(value) ?? "#";
}

export function isSafeIconInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !/[\\\s]/.test(trimmed);
  }

  if (/^data:/i.test(trimmed)) {
    return /^data:image\/(png|jpeg|jpg|gif|webp|avif|x-icon|vnd\.microsoft\.icon);base64,/i.test(trimmed);
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return isHttpUrl(trimmed);
  }

  return true;
}
