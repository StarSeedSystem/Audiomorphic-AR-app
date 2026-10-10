// Gancho de resolución para `tests/resolver-ts.mjs`.
const CON_EXTENSION = /\.(?:[cm]?[jt]sx?|json)$/;

export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    const relativo = especificador.startsWith('./') || especificador.startsWith('../');
    if (!relativo || CON_EXTENSION.test(especificador)) throw error;
    for (const fin of ['.ts', '.tsx', '/index.ts']) {
      try {
        return await siguiente(especificador + fin, contexto);
      } catch {
        /* probar la siguiente */
      }
    }
    throw error;
  }
}
