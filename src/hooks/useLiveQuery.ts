import { useEffect, useState } from "react";

export function useAsyncValue<T>(factory: () => Promise<T>, fallback: T, deps: unknown[] = []) {
  const [value, setValue] = useState<T>(fallback);

  useEffect(() => {
    let alive = true;
    factory().then((result) => {
      if (alive) setValue(result);
    });
    return () => {
      alive = false;
    };
  }, deps);

  return value;
}
