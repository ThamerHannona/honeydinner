/** US ⇄ metric conversion for ingredient amounts. "original" shows the recipe as written. */
export type UnitSystem = 'original' | 'us' | 'metric';

type Amount = { qty: number | null; unit: string };

const VOL_ML: Record<string, number> = {
  tsp: 4.93, teaspoon: 4.93, teaspoons: 4.93,
  tbsp: 14.79, tablespoon: 14.79, tablespoons: 14.79,
  cup: 236.6, cups: 236.6, c: 236.6,
  'fl oz': 29.57, floz: 29.57, 'fl. oz': 29.57,
  pint: 473.2, pints: 473.2, pt: 473.2,
  quart: 946.4, quarts: 946.4, qt: 946.4,
  gallon: 3785, gallons: 3785, gal: 3785,
};
const MASS_G: Record<string, number> = { oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6 };
const METRIC_VOL: Record<string, number> = { ml: 1, milliliter: 1, milliliters: 1, l: 1000, liter: 1000, liters: 1000, litre: 1000, litres: 1000, cl: 10, dl: 100 };
const METRIC_MASS: Record<string, number> = { g: 1, gram: 1, grams: 1, kg: 1000, kilogram: 1000, kilograms: 1000, mg: 0.001 };

const round = (n: number, step: number) => Math.round(n / step) * step;
const nice = (n: number) => (n >= 100 ? round(n, 5) : n >= 20 ? round(n, 1) : Math.round(n * 4) / 4);

function toMetric(qty: number, u: string): Amount | null {
  if (VOL_ML[u]) {
    const ml = qty * VOL_ML[u]!;
    return ml >= 1000 ? { qty: Math.round((ml / 1000) * 100) / 100, unit: 'l' } : { qty: ml < 20 ? Math.round(ml) : nice(ml), unit: 'ml' };
  }
  if (MASS_G[u]) {
    const g = qty * MASS_G[u]!;
    return g >= 1000 ? { qty: Math.round((g / 1000) * 100) / 100, unit: 'kg' } : { qty: nice(g), unit: 'g' };
  }
  return null;
}

function toUS(qty: number, u: string): Amount | null {
  if (METRIC_VOL[u]) {
    const ml = qty * METRIC_VOL[u]!;
    if (ml < 14) return { qty: Math.round((ml / 4.93) * 4) / 4, unit: 'tsp' };
    if (ml < 59) return { qty: Math.round((ml / 14.79) * 2) / 2, unit: 'tbsp' };
    return { qty: Math.round((ml / 236.6) * 4) / 4, unit: 'cup' };
  }
  if (METRIC_MASS[u]) {
    const g = qty * METRIC_MASS[u]!;
    if (g >= 454) return { qty: Math.round((g / 453.6) * 4) / 4, unit: 'lb' };
    return { qty: Math.max(0.25, Math.round((g / 28.35) * 4) / 4), unit: 'oz' };
  }
  return null;
}

/** Convert one amount; leaves counts ("2 eggs"), pinches and unknown units as they are. */
export function convertAmount(qty: number | null, unit: string, system: UnitSystem): Amount {
  if (system === 'original' || qty == null || !unit) return { qty, unit };
  const u = unit.trim().toLowerCase().replace(/\.$/, '');
  const out = system === 'metric' ? toMetric(qty, u) : toUS(qty, u);
  return out ?? { qty, unit };
}
