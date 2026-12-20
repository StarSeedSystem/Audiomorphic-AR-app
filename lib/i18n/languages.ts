/**
 * Idiomas disponibles en Audiomorphic.
 *
 * - `bundled: true`: el diccionario viaja dentro de la app (funciona offline).
 * - El resto se traduce una sola vez al elegirlo (requiere internet) y queda
 *   guardado en el dispositivo para las siguientes veces.
 *
 * El español es el idioma original de la interfaz.
 */
export interface LanguageInfo {
  code: string;
  /** Nombre en su propio idioma */
  native: string;
  /** Nombre en español, para buscar */
  es: string;
  bundled?: boolean;
}

export const SOURCE_LANGUAGE = 'es';

/** Debe coincidir con BUNDLED en scripts/i18n/translate.mjs */
export const BUNDLED_LANGUAGES = ['en', 'pt', 'fr', 'de', 'it', 'ca', 'nl', 'pl', 'ru', 'uk', 'tr', 'ar', 'hi', 'zh-CN', 'ja', 'ko', 'id'];

const ALL: LanguageInfo[] = [
  { code: 'es', native: 'Español', es: 'Español' },
  { code: 'en', native: 'English', es: 'Inglés' },
  { code: 'pt', native: 'Português', es: 'Portugués' },
  { code: 'fr', native: 'Français', es: 'Francés' },
  { code: 'de', native: 'Deutsch', es: 'Alemán' },
  { code: 'it', native: 'Italiano', es: 'Italiano' },
  { code: 'ca', native: 'Català', es: 'Catalán' },
  { code: 'nl', native: 'Nederlands', es: 'Neerlandés' },
  { code: 'pl', native: 'Polski', es: 'Polaco' },
  { code: 'ru', native: 'Русский', es: 'Ruso' },
  { code: 'uk', native: 'Українська', es: 'Ucraniano' },
  { code: 'tr', native: 'Türkçe', es: 'Turco' },
  { code: 'ar', native: 'العربية', es: 'Árabe' },
  { code: 'hi', native: 'हिन्दी', es: 'Hindi' },
  { code: 'zh-CN', native: '中文 (简体)', es: 'Chino simplificado' },
  { code: 'ja', native: '日本語', es: 'Japonés' },
  { code: 'ko', native: '한국어', es: 'Coreano' },
  { code: 'id', native: 'Bahasa Indonesia', es: 'Indonesio' },
  // Traducción bajo demanda (se descarga una vez y queda guardada)
  { code: 'af', native: 'Afrikaans', es: 'Afrikáans' },
  { code: 'sq', native: 'Shqip', es: 'Albanés' },
  { code: 'am', native: 'አማርኛ', es: 'Amárico' },
  { code: 'hy', native: 'Հայերեն', es: 'Armenio' },
  { code: 'az', native: 'Azərbaycan', es: 'Azerí' },
  { code: 'eu', native: 'Euskara', es: 'Euskera' },
  { code: 'be', native: 'Беларуская', es: 'Bielorruso' },
  { code: 'bn', native: 'বাংলা', es: 'Bengalí' },
  { code: 'bs', native: 'Bosanski', es: 'Bosnio' },
  { code: 'bg', native: 'Български', es: 'Búlgaro' },
  { code: 'my', native: 'မြန်မာ', es: 'Birmano' },
  { code: 'zh-TW', native: '中文 (繁體)', es: 'Chino tradicional' },
  { code: 'hr', native: 'Hrvatski', es: 'Croata' },
  { code: 'cs', native: 'Čeština', es: 'Checo' },
  { code: 'da', native: 'Dansk', es: 'Danés' },
  { code: 'eo', native: 'Esperanto', es: 'Esperanto' },
  { code: 'et', native: 'Eesti', es: 'Estonio' },
  { code: 'fil', native: 'Filipino', es: 'Filipino' },
  { code: 'fi', native: 'Suomi', es: 'Finés' },
  { code: 'gl', native: 'Galego', es: 'Gallego' },
  { code: 'ka', native: 'ქართული', es: 'Georgiano' },
  { code: 'el', native: 'Ελληνικά', es: 'Griego' },
  { code: 'gn', native: "Avañe'ẽ", es: 'Guaraní' },
  { code: 'gu', native: 'ગુજરાતી', es: 'Guyaratí' },
  { code: 'ht', native: 'Kreyòl ayisyen', es: 'Criollo haitiano' },
  { code: 'ha', native: 'Hausa', es: 'Hausa' },
  { code: 'haw', native: 'ʻŌlelo Hawaiʻi', es: 'Hawaiano' },
  { code: 'iw', native: 'עברית', es: 'Hebreo' },
  { code: 'hu', native: 'Magyar', es: 'Húngaro' },
  { code: 'is', native: 'Íslenska', es: 'Islandés' },
  { code: 'ga', native: 'Gaeilge', es: 'Irlandés' },
  { code: 'jv', native: 'Basa Jawa', es: 'Javanés' },
  { code: 'kn', native: 'ಕನ್ನಡ', es: 'Canarés' },
  { code: 'kk', native: 'Қазақ', es: 'Kazajo' },
  { code: 'km', native: 'ខ្មែរ', es: 'Jemer' },
  { code: 'rw', native: 'Kinyarwanda', es: 'Kinyarwanda' },
  { code: 'ku', native: 'Kurdî', es: 'Kurdo' },
  { code: 'ky', native: 'Кыргызча', es: 'Kirguís' },
  { code: 'lo', native: 'ລາວ', es: 'Lao' },
  { code: 'la', native: 'Latina', es: 'Latín' },
  { code: 'lv', native: 'Latviešu', es: 'Letón' },
  { code: 'lt', native: 'Lietuvių', es: 'Lituano' },
  { code: 'lb', native: 'Lëtzebuergesch', es: 'Luxemburgués' },
  { code: 'mk', native: 'Македонски', es: 'Macedonio' },
  { code: 'mg', native: 'Malagasy', es: 'Malgache' },
  { code: 'ms', native: 'Bahasa Melayu', es: 'Malayo' },
  { code: 'ml', native: 'മലയാളം', es: 'Malayalam' },
  { code: 'mt', native: 'Malti', es: 'Maltés' },
  { code: 'mi', native: 'Māori', es: 'Maorí' },
  { code: 'mr', native: 'मराठी', es: 'Maratí' },
  { code: 'mn', native: 'Монгол', es: 'Mongol' },
  { code: 'ne', native: 'नेपाली', es: 'Nepalí' },
  { code: 'no', native: 'Norsk', es: 'Noruego' },
  { code: 'fa', native: 'فارسی', es: 'Persa' },
  { code: 'pa', native: 'ਪੰਜਾਬੀ', es: 'Panyabí' },
  { code: 'qu', native: 'Runasimi', es: 'Quechua' },
  { code: 'ro', native: 'Română', es: 'Rumano' },
  { code: 'sm', native: 'Gagana Samoa', es: 'Samoano' },
  { code: 'sa', native: 'संस्कृतम्', es: 'Sánscrito' },
  { code: 'sr', native: 'Српски', es: 'Serbio' },
  { code: 'si', native: 'සිංහල', es: 'Cingalés' },
  { code: 'sk', native: 'Slovenčina', es: 'Eslovaco' },
  { code: 'sl', native: 'Slovenščina', es: 'Esloveno' },
  { code: 'so', native: 'Soomaali', es: 'Somalí' },
  { code: 'sw', native: 'Kiswahili', es: 'Suajili' },
  { code: 'sv', native: 'Svenska', es: 'Sueco' },
  { code: 'tg', native: 'Тоҷикӣ', es: 'Tayiko' },
  { code: 'ta', native: 'தமிழ்', es: 'Tamil' },
  { code: 'te', native: 'తెలుగు', es: 'Telugu' },
  { code: 'th', native: 'ไทย', es: 'Tailandés' },
  { code: 'ur', native: 'اردو', es: 'Urdu' },
  { code: 'uz', native: "O'zbek", es: 'Uzbeko' },
  { code: 'vi', native: 'Tiếng Việt', es: 'Vietnamita' },
  { code: 'cy', native: 'Cymraeg', es: 'Galés' },
  { code: 'xh', native: 'isiXhosa', es: 'Xhosa' },
  { code: 'yi', native: 'ייִדיש', es: 'Yidis' },
  { code: 'yo', native: 'Yorùbá', es: 'Yoruba' },
  { code: 'zu', native: 'isiZulu', es: 'Zulú' },
];

export const LANGUAGES: LanguageInfo[] = ALL.map((l) => ({
  ...l,
  bundled: l.code === SOURCE_LANGUAGE || BUNDLED_LANGUAGES.includes(l.code),
}));

export const getLanguage = (code: string): LanguageInfo | undefined =>
  LANGUAGES.find((l) => l.code.toLowerCase() === code.toLowerCase());

/** Etiqueta corta para el botón: "ES", "EN", "中文"… */
export const shortLabel = (code: string): string => {
  if (code === 'zh-CN' || code === 'zh-TW') return '中文';
  if (code === 'ja') return '日本';
  if (code === 'ko') return '한국';
  return code.split('-')[0].toUpperCase().slice(0, 3);
};

/**
 * Convierte una etiqueta de idioma del sistema ("pt-BR", "zh-Hant-TW", "he")
 * al código que usa la app, o null si no hay ninguno equivalente.
 */
export function matchLanguageTag(tag: string): string | null {
  if (!tag) return null;
  const t = tag.trim().replace('_', '-');
  const lower = t.toLowerCase();
  if (lower.startsWith('zh')) {
    return /hant|tw|hk|mo/.test(lower) ? 'zh-TW' : 'zh-CN';
  }
  const base = lower.split('-')[0];
  const alias: Record<string, string> = { he: 'iw', tl: 'fil', nb: 'no', nn: 'no', jw: 'jv', in: 'id' };
  const code = alias[base] || base;
  return getLanguage(code) ? getLanguage(code)!.code : null;
}

/**
 * Idioma sugerido por la región horaria del dispositivo. Se usa solo cuando el
 * sistema no informa un idioma que la app conozca (navegadores con idioma
 * genérico, kioscos, etc.). No pide permisos de ubicación.
 */
export function languageFromTimeZone(): string | null {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return null;
  }
  const map: Array<[RegExp, string]> = [
    [/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Maceio|Araguaina|Santarem|Noronha)/, 'pt'],
    [/^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana|Bogota|Lima|Santiago|Caracas|Guayaquil|La_Paz|Asuncion|Montevideo|Argentina|Buenos_Aires|Cordoba|Guatemala|Tegucigalpa|Managua|Costa_Rica|Panama|El_Salvador|Havana|Santo_Domingo|Puerto_Rico)/, 'es'],
    [/^America\/(Montreal|Quebec)/, 'fr'],
    [/^America\//, 'en'],
    [/^Europe\/Madrid|^Atlantic\/Canary|^Africa\/Ceuta/, 'es'],
    [/^Europe\/Lisbon|^Atlantic\/(Azores|Madeira)/, 'pt'],
    [/^Europe\/(Paris|Monaco|Brussels|Luxembourg)/, 'fr'],
    [/^Europe\/(Berlin|Vienna|Zurich|Busingen)/, 'de'],
    [/^Europe\/(Rome|Vatican|San_Marino)/, 'it'],
    [/^Europe\/Andorra/, 'ca'],
    [/^Europe\/Amsterdam/, 'nl'],
    [/^Europe\/Warsaw/, 'pl'],
    [/^Europe\/(Moscow|Samara|Volgograd|Kirov|Astrakhan|Saratov|Ulyanovsk|Kaliningrad)|^Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr)/, 'ru'],
    [/^Europe\/(Kiev|Kyiv|Uzhgorod|Zaporozhye)/, 'uk'],
    [/^Europe\/Istanbul|^Asia\/Istanbul/, 'tr'],
    [/^Europe\/(London|Dublin|Guernsey|Isle_of_Man|Jersey)/, 'en'],
    [/^Asia\/(Riyadh|Dubai|Qatar|Kuwait|Bahrain|Muscat|Baghdad|Amman|Beirut|Damascus|Aden|Gaza|Hebron)|^Africa\/(Cairo|Algiers|Tunis|Tripoli|Casablanca|Khartoum)/, 'ar'],
    [/^Asia\/(Kolkata|Calcutta)/, 'hi'],
    [/^Asia\/(Shanghai|Chongqing|Harbin|Urumqi)/, 'zh-CN'],
    [/^Asia\/(Taipei|Hong_Kong|Macau)/, 'zh-TW'],
    [/^Asia\/Tokyo/, 'ja'],
    [/^Asia\/Seoul/, 'ko'],
    [/^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)/, 'id'],
    [/^Australia\/|^Pacific\/Auckland/, 'en'],
  ];
  for (const [re, code] of map) if (re.test(tz)) return code;
  return null;
}

/** Idioma automático: preferencias del sistema, luego región horaria, luego español. */
export function detectLanguage(): string {
  const tags: string[] = [];
  if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages)) tags.push(...navigator.languages);
    if (navigator.language) tags.push(navigator.language);
  }
  for (const tag of tags) {
    const code = matchLanguageTag(tag);
    if (code) return code;
  }
  return languageFromTimeZone() || SOURCE_LANGUAGE;
}
