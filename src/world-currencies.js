const WORLD_CURRENCY_META = {
  AED: { name: 'UAE Dirham', symbol: 'د.إ', decimals: 2 },
  AFN: { name: 'Afghan Afghani', symbol: '؋', decimals: 2 },
  ALL: { name: 'Albanian Lek', symbol: 'L', decimals: 2 },
  AMD: { name: 'Armenian Dram', symbol: '֏', decimals: 2 },
  ANG: { name: 'Netherlands Antillean Guilder', symbol: 'ƒ', decimals: 2 },
  AOA: { name: 'Angolan Kwanza', symbol: 'Kz', decimals: 2 },
  ARS: { name: 'Argentine Peso', symbol: 'AR$', decimals: 2 },
  AUD: { name: 'Australian Dollar', symbol: 'A$', decimals: 2 },
  AWG: { name: 'Aruban Florin', symbol: 'ƒ', decimals: 2 },
  AZN: { name: 'Azerbaijani Manat', symbol: '₼', decimals: 2 },
  BAM: { name: 'Bosnia-Herzegovina Mark', symbol: 'KM', decimals: 2 },
  BBD: { name: 'Barbadian Dollar', symbol: 'Bds$', decimals: 2 },
  BDT: { name: 'Bangladeshi Taka', symbol: '৳', decimals: 2 },
  BGN: { name: 'Bulgarian Lev', symbol: 'лв', decimals: 2 },
  BHD: { name: 'Bahraini Dinar', symbol: '.د.ب', decimals: 3 },
  BIF: { name: 'Burundian Franc', symbol: 'FBu', decimals: 0 },
  BMD: { name: 'Bermudian Dollar', symbol: 'BD$', decimals: 2 },
  BND: { name: 'Brunei Dollar', symbol: 'B$', decimals: 2 },
  BOB: { name: 'Bolivian Boliviano', symbol: 'Bs.', decimals: 2 },
  BRL: { name: 'Brazilian Real', symbol: 'R$', decimals: 2 },
  BSD: { name: 'Bahamian Dollar', symbol: 'B$', decimals: 2 },
  BTN: { name: 'Bhutanese Ngultrum', symbol: 'Nu.', decimals: 2 },
  BWP: { name: 'Botswanan Pula', symbol: 'P', decimals: 2 },
  BYN: { name: 'Belarusian Ruble', symbol: 'Br', decimals: 2 },
  BZD: { name: 'Belize Dollar', symbol: 'BZ$', decimals: 2 },
  CAD: { name: 'Canadian Dollar', symbol: 'C$', decimals: 2 },
  CDF: { name: 'Congolese Franc', symbol: 'FC', decimals: 2 },
  CHF: { name: 'Swiss Franc', symbol: 'CHF', decimals: 2 },
  CLP: { name: 'Chilean Peso', symbol: 'CL$', decimals: 0 },
  CNY: { name: 'Chinese Yuan', symbol: '¥', decimals: 2 },
  COP: { name: 'Colombian Peso', symbol: 'CO$', decimals: 2 },
  CRC: { name: 'Costa Rican Colón', symbol: '₡', decimals: 2 },
  CUP: { name: 'Cuban Peso', symbol: '₱', decimals: 2 },
  CVE: { name: 'Cape Verdean Escudo', symbol: '$', decimals: 2 },
  CZK: { name: 'Czech Koruna', symbol: 'Kč', decimals: 2 },
  DJF: { name: 'Djiboutian Franc', symbol: 'Fdj', decimals: 0 },
  DKK: { name: 'Danish Krone', symbol: 'kr', decimals: 2 },
  DOP: { name: 'Dominican Peso', symbol: 'RD$', decimals: 2 },
  DZD: { name: 'Algerian Dinar', symbol: 'دج', decimals: 2 },
  EGP: { name: 'Egyptian Pound', symbol: 'E£', decimals: 2 },
  ERN: { name: 'Eritrean Nakfa', symbol: 'Nfk', decimals: 2 },
  ETB: { name: 'Ethiopian Birr', symbol: 'Br', decimals: 2 },
  EUR: { name: 'Euro', symbol: '€', decimals: 2 },
  FJD: { name: 'Fijian Dollar', symbol: 'FJ$', decimals: 2 },
  FKP: { name: 'Falkland Islands Pound', symbol: '£', decimals: 2 },
  GBP: { name: 'British Pound Sterling', symbol: '£', decimals: 2 },
  GEL: { name: 'Georgian Lari', symbol: '₾', decimals: 2 },
  GHS: { name: 'Ghanaian Cedi', symbol: '₵', decimals: 2 },
  GIP: { name: 'Gibraltar Pound', symbol: '£', decimals: 2 },
  GMD: { name: 'Gambian Dalasi', symbol: 'D', decimals: 2 },
  GNF: { name: 'Guinean Franc', symbol: 'FG', decimals: 0 },
  GTQ: { name: 'Guatemalan Quetzal', symbol: 'Q', decimals: 2 },
  GYD: { name: 'Guyanese Dollar', symbol: 'G$', decimals: 2 },
  HKD: { name: 'Hong Kong Dollar', symbol: 'HK$', decimals: 2 },
  HNL: { name: 'Honduran Lempira', symbol: 'L', decimals: 2 },
  HRK: { name: 'Croatian Kuna', symbol: 'kn', decimals: 2 },
  HTG: { name: 'Haitian Gourde', symbol: 'G', decimals: 2 },
  HUF: { name: 'Hungarian Forint', symbol: 'Ft', decimals: 2 },
  IDR: { name: 'Indonesian Rupiah', symbol: 'Rp', decimals: 2 },
  ILS: { name: 'Israeli New Shekel', symbol: '₪', decimals: 2 },
  INR: { name: 'Indian Rupee', symbol: '₹', decimals: 2 },
  IQD: { name: 'Iraqi Dinar', symbol: 'ع.د', decimals: 3 },
  IRR: { name: 'Iranian Rial', symbol: '﷼', decimals: 2 },
  ISK: { name: 'Icelandic Króna', symbol: 'kr', decimals: 0 },
  JMD: { name: 'Jamaican Dollar', symbol: 'J$', decimals: 2 },
  JOD: { name: 'Jordanian Dinar', symbol: 'JD', decimals: 3 },
  JPY: { name: 'Japanese Yen', symbol: '¥', decimals: 0 },
  KES: { name: 'Kenyan Shilling', symbol: 'KSh', decimals: 2 },
  KGS: { name: 'Kyrgystani Som', symbol: 'сом', decimals: 2 },
  KHR: { name: 'Cambodian Riel', symbol: '៛', decimals: 2 },
  KMF: { name: 'Comorian Franc', symbol: 'CF', decimals: 0 },
  KRW: { name: 'South Korean Won', symbol: '₩', decimals: 0 },
  KWD: { name: 'Kuwaiti Dinar', symbol: 'د.ك', decimals: 3 },
  KYD: { name: 'Cayman Islands Dollar', symbol: 'CI$', decimals: 2 },
  KZT: { name: 'Kazakhstani Tenge', symbol: '₸', decimals: 2 },
  LAK: { name: 'Laotian Kip', symbol: '₭', decimals: 2 },
  LBP: { name: 'Lebanese Pound', symbol: 'ل.ل', decimals: 2 },
  LKR: { name: 'Sri Lankan Rupee', symbol: 'Rs', decimals: 2 },
  LRD: { name: 'Liberian Dollar', symbol: 'L$', decimals: 2 },
  LSL: { name: 'Lesotho Loti', symbol: 'L', decimals: 2 },
  LYD: { name: 'Libyan Dinar', symbol: 'ل.د', decimals: 3 },
  MAD: { name: 'Moroccan Dirham', symbol: 'د.م.', decimals: 2 },
  MDL: { name: 'Moldovan Leu', symbol: 'L', decimals: 2 },
  MGA: { name: 'Malagasy Ariary', symbol: 'Ar', decimals: 2 },
  MKD: { name: 'Macedonian Denar', symbol: 'ден', decimals: 2 },
  MMK: { name: 'Myanmar Kyat', symbol: 'K', decimals: 2 },
  MNT: { name: 'Mongolian Tugrik', symbol: '₮', decimals: 2 },
  MOP: { name: 'Macanese Pataca', symbol: 'MOP$', decimals: 2 },
  MRU: { name: 'Mauritanian Ouguiya', symbol: 'UM', decimals: 2 },
  MUR: { name: 'Mauritian Rupee', symbol: '₨', decimals: 2 },
  MVR: { name: 'Maldivian Rufiyaa', symbol: 'Rf', decimals: 2 },
  MWK: { name: 'Malawian Kwacha', symbol: 'MK', decimals: 2 },
  MXN: { name: 'Mexican Peso', symbol: 'MX$', decimals: 2 },
  MYR: { name: 'Malaysian Ringgit', symbol: 'RM', decimals: 2 },
  MZN: { name: 'Mozambican Metical', symbol: 'MT', decimals: 2 },
  NAD: { name: 'Namibian Dollar', symbol: 'N$', decimals: 2 },
  NGN: { name: 'Nigerian Naira', symbol: '₦', decimals: 2 },
  NIO: { name: 'Nicaraguan Córdoba', symbol: 'C$', decimals: 2 },
  NOK: { name: 'Norwegian Krone', symbol: 'kr', decimals: 2 },
  NPR: { name: 'Nepalese Rupee', symbol: '₨', decimals: 2 },
  NZD: { name: 'New Zealand Dollar', symbol: 'NZ$', decimals: 2 },
  OMR: { name: 'Omani Rial', symbol: 'ر.ع.', decimals: 3 },
  PAB: { name: 'Panamanian Balboa', symbol: 'B/.', decimals: 2 },
  PEN: { name: 'Peruvian Sol', symbol: 'S/', decimals: 2 },
  PGK: { name: 'Papua New Guinean Kina', symbol: 'K', decimals: 2 },
  PHP: { name: 'Philippine Peso', symbol: '₱', decimals: 2 },
  PKR: { name: 'Pakistani Rupee', symbol: '₨', decimals: 2 },
  PLN: { name: 'Polish Złoty', symbol: 'zł', decimals: 2 },
  PYG: { name: 'Paraguayan Guarani', symbol: '₲', decimals: 0 },
  QAR: { name: 'Qatari Rial', symbol: 'ر.ق', decimals: 2 },
  RON: { name: 'Romanian Leu', symbol: 'lei', decimals: 2 },
  RSD: { name: 'Serbian Dinar', symbol: 'дин', decimals: 2 },
  RUB: { name: 'Russian Ruble', symbol: '₽', decimals: 2 },
  RWF: { name: 'Rwandan Franc', symbol: 'FRw', decimals: 0 },
  SAR: { name: 'Saudi Riyal', symbol: '﷼', decimals: 2 },
  SBD: { name: 'Solomon Islands Dollar', symbol: 'SI$', decimals: 2 },
  SCR: { name: 'Seychellois Rupee', symbol: '₨', decimals: 2 },
  SDG: { name: 'Sudanese Pound', symbol: 'ج.س.', decimals: 2 },
  SEK: { name: 'Swedish Krona', symbol: 'kr', decimals: 2 },
  SGD: { name: 'Singapore Dollar', symbol: 'S$', decimals: 2 },
  SHP: { name: 'Saint Helena Pound', symbol: '£', decimals: 2 },
  SLE: { name: 'Sierra Leonean Leone', symbol: 'Le', decimals: 2 },
  SOS: { name: 'Somali Shilling', symbol: 'Sh', decimals: 2 },
  SRD: { name: 'Surinamese Dollar', symbol: '$', decimals: 2 },
  SSP: { name: 'South Sudanese Pound', symbol: '£', decimals: 2 },
  STN: { name: 'São Tomé & Príncipe Dobra', symbol: 'Db', decimals: 2 },
  SYP: { name: 'Syrian Pound', symbol: '£S', decimals: 2 },
  SZL: { name: 'Swazi Lilangeni', symbol: 'E', decimals: 2 },
  THB: { name: 'Thai Baht', symbol: '฿', decimals: 2 },
  TJS: { name: 'Tajikistani Somoni', symbol: 'SM', decimals: 2 },
  TMT: { name: 'Turkmenistani Manat', symbol: 'T', decimals: 2 },
  TND: { name: 'Tunisian Dinar', symbol: 'د.ت', decimals: 3 },
  TOP: { name: 'Tongan Paʻanga', symbol: 'T$', decimals: 2 },
  TRY: { name: 'Turkish Lira', symbol: '₺', decimals: 2 },
  TTD: { name: 'Trinidad & Tobago Dollar', symbol: 'TT$', decimals: 2 },
  TWD: { name: 'New Taiwan Dollar', symbol: 'NT$', decimals: 2 },
  TZS: { name: 'Tanzanian Shilling', symbol: 'TSh', decimals: 2 },
  UAH: { name: 'Ukrainian Hryvnia', symbol: '₴', decimals: 2 },
  UGX: { name: 'Ugandan Shilling', symbol: 'USh', decimals: 0 },
  USD: { name: 'US Dollar', symbol: '$', decimals: 2 },
  UYU: { name: 'Uruguayan Peso', symbol: '$U', decimals: 2 },
  UZS: { name: 'Uzbekistani Som', symbol: 'сўм', decimals: 2 },
  VES: { name: 'Venezuelan Bolívar', symbol: 'Bs.S', decimals: 2 },
  VND: { name: 'Vietnamese Dong', symbol: '₫', decimals: 0 },
  VUV: { name: 'Vanuatu Vatu', symbol: 'VT', decimals: 0 },
  WST: { name: 'Samoan Tala', symbol: 'WS$', decimals: 2 },
  XAF: { name: 'Central African CFA Franc', symbol: 'FCFA', decimals: 0 },
  XCD: { name: 'East Caribbean Dollar', symbol: 'EC$', decimals: 2 },
  XOF: { name: 'West African CFA Franc', symbol: 'CFA', decimals: 0 },
  XPF: { name: 'CFP Franc', symbol: '₣', decimals: 0 },
  YER: { name: 'Yemeni Rial', symbol: '﷼', decimals: 2 },
  ZAR: { name: 'South African Rand', symbol: 'R', decimals: 2 },
  ZMW: { name: 'Zambian Kwacha', symbol: 'ZK', decimals: 2 },
  ZWL: { name: 'Zimbabwean Dollar', symbol: 'Z$', decimals: 2 }
};

function getCurrencyMeta(code) {
  const upper = String(code || '').trim().toUpperCase();
  return WORLD_CURRENCY_META[upper] || { name: upper + ' Currency', symbol: upper, decimals: 2 };
}

async function fetchLiveExchangeRates(baseCode = 'INR') {
  const base = String(baseCode || 'INR').trim().toUpperCase();
  const endpoints = [
    {
      url: `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
      parse: (json) => ({
        base: json.base_code || base,
        rates: json.rates || {},
        updatedAt: json.time_last_update_utc || new Date().toISOString(),
        source: 'open.er-api.com'
      })
    },
    {
      url: `https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}`,
      parse: (json) => ({
        base: json.base || base,
        rates: { [base]: 1, ...(json.rates || {}) },
        updatedAt: json.date || new Date().toISOString(),
        source: 'api.frankfurter.app'
      })
    }
  ];

  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(endpoint.url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const parsed = endpoint.parse(json);
      if (parsed.rates && Object.keys(parsed.rates).length > 5) {
        return parsed;
      }
      throw new Error('Empty exchange rate response');
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`Could not fetch live currency rates from the internet (${lastError?.message || 'network error'}).`);
}

module.exports = {
  WORLD_CURRENCY_META,
  getCurrencyMeta,
  fetchLiveExchangeRates
};
