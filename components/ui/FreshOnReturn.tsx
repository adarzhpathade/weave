"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type ReactNode,
} from "react";

/** The server time in `now` differs on every request and is not a change of the form's data. */
function contentOf(data: unknown): string | undefined {
  return JSON.stringify(data, (key, value: unknown) => (key === "now" ? undefined : value));
}

/**
 * Starts a form page again when the user comes back to it. Next keeps a page alive after it is left
 * and shows the same one again, so discarded text would return, and an edit form could show (and
 * save) values from before the last change.
 *
 * `data` is what the server sent for the form. After a return the old data is shown first; when the
 * new data arrives and differs, the form starts once more from it, but never after the user has
 * touched the page: restarting then would throw away what they just did.
 */
export function FreshOnReturn({
  data,
  children,
}: {
  data?: unknown;
  children: ReactNode;
}): JSX.Element {
  const [round, setRound] = useState(0);
  const leftRef = useRef(false);
  const oldDataRef = useRef<{ value: unknown } | null>(null);
  const dataRef = useRef(data);

  useLayoutEffect(() => {
    if (leftRef.current) {
      oldDataRef.current = { value: dataRef.current };
      setRound((current) => current + 1);
    }
    const keepForm = () => {
      oldDataRef.current = null;
    };
    const events = ["pointerdown", "keydown", "input"] as const;
    events.forEach((name) => document.addEventListener(name, keepForm, true));
    return () => {
      leftRef.current = true;
      events.forEach((name) => document.removeEventListener(name, keepForm, true));
    };
  }, []);

  useEffect(() => {
    dataRef.current = data;
    const old = oldDataRef.current;
    if (!old || old.value === data) return;
    oldDataRef.current = null;
    if (contentOf(old.value) !== contentOf(data)) setRound((current) => current + 1);
  }, [data]);

  return <Fragment key={round}>{children}</Fragment>;
}
