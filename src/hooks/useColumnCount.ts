import { useEffect, useState } from 'react';

/** Same breakpoints the business pages already use: 3 columns wide, 2 on laptops/tablets, 1 on phones. */
const BREAKPOINTS = [
  { maxWidth: 720, columns: 1 },
  { maxWidth: 1280, columns: 2 },
];
const DEFAULT_COLUMNS = 3;

function currentColumns(): number {
  for (const { maxWidth, columns } of BREAKPOINTS) {
    if (window.matchMedia(`(max-width: ${maxWidth}px)`).matches) return columns;
  }
  return DEFAULT_COLUMNS;
}

/** How many card columns fit the current window width; updates when the window crosses a breakpoint. */
export function useColumnCount(): number {
  const [columns, setColumns] = useState(currentColumns);

  useEffect(() => {
    const lists = BREAKPOINTS.map(({ maxWidth }) => window.matchMedia(`(max-width: ${maxWidth}px)`));
    const update = () => setColumns(currentColumns());
    lists.forEach((l) => l.addEventListener('change', update));
    return () => lists.forEach((l) => l.removeEventListener('change', update));
  }, []);

  return columns;
}
