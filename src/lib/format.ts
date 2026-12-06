export function formatRand(value: number | string | null | undefined): string {
    const n = Number(value);
    if (!Number.isFinite(n)) return 'R 0.00';
    return `R ${n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(iso: string | null | undefined): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Triggers a browser download from a URL without opening a new tab, so it is not
// affected by pop-up blockers (which can block window.open after an await).
export function triggerDownload(url: string, filename?: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener';
    if (filename) link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
}
