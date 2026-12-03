// Admin panel backend manzili. Dev: vite proxy (/api → BACKEND_URL). Prod: VITE_API_URL=https://api.../api/v1
export const API_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
export const IS_MOCK = import.meta.env.VITE_MOCK === '1';
