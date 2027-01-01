import type { ReactNode } from 'react';

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 p-3">
      <h2 className="mb-1 text-sm font-semibold text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

