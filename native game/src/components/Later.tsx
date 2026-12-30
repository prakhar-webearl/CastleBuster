import React, { startTransition, useEffect, useState } from 'react';

/**
 * Draws its children a moment after the page around them, so the page itself shows at once after a
 * tap instead of waiting for its longest list. Touches still get through while they are being made.
 * `step`: parts with a higher number come later.
 */
export function Later({ step = 1, children }: { step?: number; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setOn(true)), 16 * step);
    return () => clearTimeout(t);
  }, [step]);
  return on ? <>{children}</> : null;
}
