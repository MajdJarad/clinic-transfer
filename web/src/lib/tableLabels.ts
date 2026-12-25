/**
 * Phones draw a table's rows as cards (see .table-cards in index.css): the name of each column is shown before
 * its value. The names come from the table's own header, so no table needs to repeat them by hand.
 */
export function labelTables(root: ParentNode = document) {
  root.querySelectorAll('table.table-cards').forEach((table) => {
    const heads = Array.from(table.querySelectorAll('thead th')).map((th) => (th.textContent ?? '').trim());
    table.querySelectorAll('tbody tr').forEach((row) => {
      Array.from(row.children).forEach((cell, i) => {
        if (cell.tagName !== 'TD' || (cell as HTMLTableCellElement).colSpan > 1) return;
        const label = heads[i] ?? '';
        if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
      });
    });
  });
}

/** Keeps every table labelled as screens load, rows arrive and languages change. Returns the cleanup. */
export function watchTables(): () => void {
  let frame = 0;
  const run = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => labelTables());
  };
  run();
  const observer = new MutationObserver(run);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
