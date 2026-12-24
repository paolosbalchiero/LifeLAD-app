// Gli occhi dicono solo il fuori posto (review del 24/12): normali senza stelle, gialli da 1, rossi da 3.
// La giornata non ancora attiva non conta più.
export const ladState = ({ stars }) =>
  stars >= 3 ? 'ricercato' : stars > 0 ? 'meta' : 'pronto';
