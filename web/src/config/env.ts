// Sem valor padrão: um endereço fixo faria este front falar, sem aviso, com a API de outra cópia.
export const API_URL: string = import.meta.env.VITE_API_URL

if (!API_URL) throw new Error('VITE_API_URL não definida: suba com npm run up na raiz')
