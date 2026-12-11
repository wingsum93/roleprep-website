import { useEffect, useRef, useState } from "react";
export function useResource<T>(
  key: string,
  loader: (signal: AbortSignal) => Promise<T>,
) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const current = useRef(loader);
  current.current = loader;
  const previousKey = useRef(key);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    if (previousKey.current !== key) setData(undefined);
    previousKey.current = key;
    current
      .current(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Could not load this page.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [key, revision]);
  return { data, loading, error, reload: () => setRevision((v) => v + 1) };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  async function run(task: () => Promise<void>) {
    if (active.current) return false;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
      return false;
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError("") };
}
