export const eur = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);

export const fmtDate = (d) => {
  if (!d) return '';
  const dt = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }).format(dt);
};

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const monthOf = (d) => (typeof d === 'string' ? d.slice(0, 7) : d.toISOString().slice(0, 7));
