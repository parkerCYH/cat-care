import { useSearchParams } from 'react-router-dom';

export function useHistoryParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  function updateParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(changes)) {
      if (value === null) next.delete(name);
      else next.set(name, value);
    }
    setSearchParams(next, { replace: true, preventScrollReset: true });
  }

  return { searchParams, updateParams };
}
