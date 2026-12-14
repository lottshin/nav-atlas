"use client";

import { useEffect, useState, type FocusEvent, type KeyboardEvent } from "react";

export function useSecretVisibility() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    const timer = window.setTimeout(hide, 20000);
    window.addEventListener("blur", hide);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("blur", hide);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [visible]);

  const guard = {
    onBlur(event: FocusEvent<HTMLDivElement>) {
      if (!event.currentTarget.contains(event.relatedTarget)) setVisible(false);
    },
    onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
      if (visible && event.key === "Escape" && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        setVisible(false);
      }
    }
  };
  return { visible, setVisible, guard };
}
