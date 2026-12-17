// Il Capro Espiatorio: regole pure (punti e conteggi), senza grafica.

export const DURATA = 20; // secondi di voto
export const NEBBIA = 5; // ultimi secondi: la TV non si aggiorna più
export const P_CAPRO = -3;
export const P_BRANCO = 1;
export const P_FANTASMA = 2;

// voti: { votante: bersaglio } (quelli che non hanno votato mancano). ids: tutti i giocatori.
// Restituisce i voti ricevuti, i capri (più votati, tutti i parimerito) e i punti di ognuno.
export function esitoRound(voti, ids) {
  const ricevuti = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const [da, a] of Object.entries(voti)) if (da !== a && a in ricevuti) ricevuti[a]++;
  const max = Math.max(0, ...Object.values(ricevuti));
  const capri = max > 0 ? ids.filter((id) => ricevuti[id] === max) : [];
  const punti = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const id of ids) {
    if (capri.includes(id)) punti[id] += P_CAPRO;
    if (ricevuti[id] === 0) punti[id] += P_FANTASMA;
    if (capri.includes(voti[id]) && voti[id] !== id) punti[id] += P_BRANCO;
  }
  return { ricevuti, capri, punti };
}
