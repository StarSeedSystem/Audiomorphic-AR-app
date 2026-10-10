// Pruebas con `node --test` sin dependencias nuevas (2026-10-10): resuelve las importaciones
// relativas sin extensión a `.ts`/`.tsx`, como hace Vite, para poder importar el código de la app.
import { register } from 'node:module';

register('./resolver-ts-ganchos.mjs', import.meta.url);
