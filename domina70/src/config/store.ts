/**
 * Versão para a loja de aplicativos (`VITE_LOJA=1`, feita por `npm run loja`). Não tem anúncio, nem de demonstração, nem
 * tela de conta: nela só aparece o que já funciona. O `?.` deixa os scripts lerem este arquivo fora do Vite.
 */
export const STORE = !!import.meta.env?.VITE_LOJA;
/** Contato e endereço da política de privacidade, de `loja/identidade.json`. Vazios até a pessoa dona preencher. */
export const STORE_MAIL: string = import.meta.env?.VITE_LOJA_CONTATO ?? '';
export const STORE_POLICY: string = import.meta.env?.VITE_LOJA_POLITICA ?? '';
