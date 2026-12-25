// Countries, their currency, and the first guess of a visitor's country.
// Order: the country the visitor picked (cookie usam-region), then the browser time zone, then the
// default in the catalogue. No IP lookup, no location prompt, no outside service.
export const REGION_COOKIE = "usam-region";

/** currency -> countries. A country that is not listed shows USD. */
const BY_CURRENCY: Record<string, string> = {
  USD: "US EC SV PA PR TL ZW FM MH PW GU VI AS MP TC VG BQ IO",
  EUR: "AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK GP MQ GF RE YT",
  EGP: "EG", SAR: "SA", AED: "AE", KWD: "KW", QAR: "QA", BHD: "BH", OMR: "OM", JOD: "JO", IQD: "IQ", LBP: "LB", YER: "YE", ILS: "PS IL", SYP: "SY",
  MAD: "MA EH", TND: "TN", DZD: "DZ", LYD: "LY", SDG: "SD", MRU: "MR", SOS: "SO", DJF: "DJ", KMF: "KM",
  GBP: "GB JE GG IM", CHF: "CH LI", SEK: "SE", NOK: "NO", DKK: "DK FO GL", ISK: "IS", PLN: "PL", CZK: "CZ", HUF: "HU", RON: "RO", BGN: "BG", RSD: "RS", BAM: "BA", ALL: "AL", MKD: "MK", MDL: "MD", UAH: "UA", TRY: "TR", GEL: "GE", AMD: "AM", AZN: "AZ",
  INR: "IN BT", PKR: "PK", BDT: "BD", LKR: "LK", NPR: "NP", MVR: "MV", AFN: "AF", KZT: "KZ", UZS: "UZ", KGS: "KG", TJS: "TJ", TMT: "TM",
  CNY: "CN", JPY: "JP", KRW: "KR", HKD: "HK", TWD: "TW", MOP: "MO", MNT: "MN", IDR: "ID", MYR: "MY", SGD: "SG", THB: "TH", VND: "VN", PHP: "PH", KHR: "KH", LAK: "LA", MMK: "MM", BND: "BN",
  AUD: "AU KI NR TV", NZD: "NZ CK NU", FJD: "FJ", PGK: "PG",
  NGN: "NG", KES: "KE", GHS: "GH", ZAR: "ZA LS", ETB: "ET", TZS: "TZ", UGX: "UG", RWF: "RW", BIF: "BI", ZMW: "ZM", MWK: "MW", MZN: "MZ", AOA: "AO", BWP: "BW", NAD: "NA", SZL: "SZ", MUR: "MU", SCR: "SC", MGA: "MG", CDF: "CD", GMD: "GM", GNF: "GN", SLE: "SL", LRD: "LR", CVE: "CV",
  XOF: "BJ BF CI GW ML NE SN TG", XAF: "CM CF TD CG GQ GA",
  CAD: "CA", MXN: "MX", BRL: "BR", ARS: "AR", CLP: "CL", COP: "CO", PEN: "PE", UYU: "UY", PYG: "PY", BOB: "BO", CRC: "CR", GTQ: "GT", HNL: "HN", NIO: "NI", DOP: "DO", JMD: "JM", TTD: "TT", HTG: "HT", BSD: "BS", BBD: "BB", BZD: "BZ", GYD: "GY", SRD: "SR",
};
const COUNTRY_CURRENCY = new Map(Object.entries(BY_CURRENCY).flatMap(([c, list]) => list.split(" ").map((r) => [r, c] as const)));

export const COUNTRIES: readonly string[] = [...COUNTRY_CURRENCY.keys()].sort();
/** Every currency we may convert to. EGP is never one of them. */
export const CONVERTED_CURRENCIES: readonly string[] = Object.keys(BY_CURRENCY).filter((c) => c !== "USD" && c !== "EGP");
export const isCountry = (v: unknown): v is string => typeof v === "string" && COUNTRY_CURRENCY.has(v);
export const currencyOf = (country: string): string => COUNTRY_CURRENCY.get(country) ?? "USD";

const ZONES: Record<string, string> = {
  "Africa/Cairo": "EG", "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Asia/Kuwait": "KW", "Asia/Qatar": "QA", "Asia/Bahrain": "BH", "Asia/Muscat": "OM", "Asia/Amman": "JO", "Asia/Baghdad": "IQ", "Asia/Beirut": "LB", "Asia/Aden": "YE", "Asia/Gaza": "PS", "Asia/Hebron": "PS", "Asia/Damascus": "SY",
  "Africa/Casablanca": "MA", "Africa/Tunis": "TN", "Africa/Algiers": "DZ", "Africa/Tripoli": "LY", "Africa/Khartoum": "SD", "Africa/Lagos": "NG", "Africa/Nairobi": "KE", "Africa/Accra": "GH", "Africa/Johannesburg": "ZA", "Africa/Addis_Ababa": "ET",
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Colombo": "LK", "Asia/Jakarta": "ID", "Asia/Makassar": "ID", "Asia/Kuala_Lumpur": "MY", "Asia/Singapore": "SG", "Asia/Bangkok": "TH", "Asia/Manila": "PH", "Asia/Ho_Chi_Minh": "VN", "Asia/Saigon": "VN", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK", "Asia/Taipei": "TW",
  "Europe/Istanbul": "TR", "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Berlin": "DE", "Europe/Paris": "FR", "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Vienna": "AT", "Europe/Zurich": "CH", "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL", "Europe/Athens": "GR", "Europe/Lisbon": "PT", "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Bucharest": "RO",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US", "America/Phoenix": "US", "America/Toronto": "CA", "America/Vancouver": "CA", "America/Mexico_City": "MX", "America/Sao_Paulo": "BR", "America/Argentina/Buenos_Aires": "AR", "America/Bogota": "CO",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU", "Australia/Perth": "AU", "Pacific/Auckland": "NZ",
};
/** First guess only; the visitor can always change it. */
export const countryFromZone = (zone: string | undefined): string | null => (zone && Object.hasOwn(ZONES, zone) ? ZONES[zone] : null);
