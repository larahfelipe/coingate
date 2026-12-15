'use client';

import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

export const useDebouncedState = <T>(
  initialValue: T,
  delay = 500,
): readonly [T, T, Dispatch<SetStateAction<T>>] => {
  const [value, setValue] = useState<T>(initialValue);
  const [debouncedValue, setDebouncedValue] = useState<T>(initialValue);

  useEffect(() => {
    if (Object.is(value, debouncedValue)) return;
    const timer = setTimeout(() => setDebouncedValue(value), delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, debouncedValue, delay]);

  return [value, debouncedValue, setValue] as const;
};
