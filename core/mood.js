export const ladState = ({ activeToday, stars }) =>
  stars >= 3 ? 'ricercato' : (!activeToday || stars > 0) ? 'meta' : 'pronto';
