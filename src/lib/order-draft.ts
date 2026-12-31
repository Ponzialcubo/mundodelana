/** What was chosen in «Elígelo a tu gusto», on its way to the order form (a photo cannot travel in the address). */
export type OrderDraft = { text: string; photo: File | null };
let draft: OrderDraft | null = null;
export const keepDraft = (d: OrderDraft) => { draft = d; };
export const readDraft = () => draft;
export const clearDraft = () => { draft = null; };
