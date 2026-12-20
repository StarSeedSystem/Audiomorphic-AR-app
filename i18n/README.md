# Idiomas de Audiomorphic

La interfaz está escrita en español. `lib/i18n/translator.ts` traduce en vivo todos
los textos visibles (y `title`, `placeholder`, `aria-label`, `alt`) al idioma elegido
en el botón de idioma de la barra superior del menú, sin reiniciar ni reinstalar.

- `source.es.json`: todos los textos de la interfaz (se genera, no editar a mano).
- `locales/<idioma>.json`: diccionarios incluidos en la app (funcionan sin internet).
  Cada uno se descarga como un fragmento aparte solo cuando se elige ese idioma.
- `overrides/en.json`: correcciones manuales en inglés. Los demás idiomas traducen
  esas etiquetas desde el inglés corregido, porque las palabras cortas en español
  son ambiguas ("Detener" no es "Arrestar").
- `overrides/_pivot.json`: frase inglesa con contexto solo para traducir ("Estación" → "Radio station").
- `overrides/_keep.json`: nombres propios y notas musicales que nunca se traducen.
- Idiomas no incluidos: se traducen una vez al elegirlos (necesita internet) y quedan
  guardados en el dispositivo.

## Después de cambiar textos de la interfaz

```
npm run i18n
```

Extrae los textos nuevos y traduce solo lo que falte. Los textos con marcadores
(`{0}`) cubren las plantillas dinámicas como `` `${n} neurona(s) en línea` ``.

Para que un elemento no se traduzca nunca (nombres de usuario, chat, etc.), añade
`translate="no"`. Los campos de texto y lo que escribe el usuario no se tocan.
