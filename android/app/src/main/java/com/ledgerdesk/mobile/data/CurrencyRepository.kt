package com.ledgerdesk.mobile.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class CurrencyMeta(val name: String, val symbol: String, val decimals: Int = 2)

data class LiveRatesResult(
    val base: String,
    val rates: Map<String, Double>,
    val source: String
)

object CurrencyRepository {
    private val META = mapOf(
        "AED" to CurrencyMeta("UAE Dirham", "د.إ", 2),
        "AFN" to CurrencyMeta("Afghan Afghani", "؋", 2),
        "ALL" to CurrencyMeta("Albanian Lek", "L", 2),
        "AMD" to CurrencyMeta("Armenian Dram", "֏", 2),
        "ANG" to CurrencyMeta("Netherlands Antillean Guilder", "ƒ", 2),
        "AOA" to CurrencyMeta("Angolan Kwanza", "Kz", 2),
        "ARS" to CurrencyMeta("Argentine Peso", "AR$", 2),
        "AUD" to CurrencyMeta("Australian Dollar", "A$", 2),
        "AWG" to CurrencyMeta("Aruban Florin", "ƒ", 2),
        "AZN" to CurrencyMeta("Azerbaijani Manat", "₼", 2),
        "BAM" to CurrencyMeta("Bosnia-Herzegovina Mark", "KM", 2),
        "BBD" to CurrencyMeta("Barbadian Dollar", "Bds$", 2),
        "BDT" to CurrencyMeta("Bangladeshi Taka", "৳", 2),
        "BGN" to CurrencyMeta("Bulgarian Lev", "лв", 2),
        "BHD" to CurrencyMeta("Bahraini Dinar", ".د.ب", 3),
        "BIF" to CurrencyMeta("Burundian Franc", "FBu", 0),
        "BMD" to CurrencyMeta("Bermudian Dollar", "BD$", 2),
        "BND" to CurrencyMeta("Brunei Dollar", "B$", 2),
        "BOB" to CurrencyMeta("Bolivian Boliviano", "Bs.", 2),
        "BRL" to CurrencyMeta("Brazilian Real", "R$", 2),
        "BSD" to CurrencyMeta("Bahamian Dollar", "B$", 2),
        "BTN" to CurrencyMeta("Bhutanese Ngultrum", "Nu.", 2),
        "BWP" to CurrencyMeta("Botswanan Pula", "P", 2),
        "BYN" to CurrencyMeta("Belarusian Ruble", "Br", 2),
        "BZD" to CurrencyMeta("Belize Dollar", "BZ$", 2),
        "CAD" to CurrencyMeta("Canadian Dollar", "C$", 2),
        "CDF" to CurrencyMeta("Congolese Franc", "FC", 2),
        "CHF" to CurrencyMeta("Swiss Franc", "CHF", 2),
        "CLP" to CurrencyMeta("Chilean Peso", "CL$", 0),
        "CNY" to CurrencyMeta("Chinese Yuan", "¥", 2),
        "COP" to CurrencyMeta("Colombian Peso", "CO$", 2),
        "CRC" to CurrencyMeta("Costa Rican Colón", "₡", 2),
        "CUP" to CurrencyMeta("Cuban Peso", "₱", 2),
        "CVE" to CurrencyMeta("Cape Verdean Escudo", "$", 2),
        "CZK" to CurrencyMeta("Czech Koruna", "Kč", 2),
        "DJF" to CurrencyMeta("Djiboutian Franc", "Fdj", 0),
        "DKK" to CurrencyMeta("Danish Krone", "kr", 2),
        "DOP" to CurrencyMeta("Dominican Peso", "RD$", 2),
        "DZD" to CurrencyMeta("Algerian Dinar", "دج", 2),
        "EGP" to CurrencyMeta("Egyptian Pound", "E£", 2),
        "ERN" to CurrencyMeta("Eritrean Nakfa", "Nfk", 2),
        "ETB" to CurrencyMeta("Ethiopian Birr", "Br", 2),
        "EUR" to CurrencyMeta("Euro", "€", 2),
        "FJD" to CurrencyMeta("Fijian Dollar", "FJ$", 2),
        "FKP" to CurrencyMeta("Falkland Islands Pound", "£", 2),
        "GBP" to CurrencyMeta("British Pound Sterling", "£", 2),
        "GEL" to CurrencyMeta("Georgian Lari", "₾", 2),
        "GHS" to CurrencyMeta("Ghanaian Cedi", "₵", 2),
        "GIP" to CurrencyMeta("Gibraltar Pound", "£", 2),
        "GMD" to CurrencyMeta("Gambian Dalasi", "D", 2),
        "GNF" to CurrencyMeta("Guinean Franc", "FG", 0),
        "GTQ" to CurrencyMeta("Guatemalan Quetzal", "Q", 2),
        "GYD" to CurrencyMeta("Guyanese Dollar", "G$", 2),
        "HKD" to CurrencyMeta("Hong Kong Dollar", "HK$", 2),
        "HNL" to CurrencyMeta("Honduran Lempira", "L", 2),
        "HRK" to CurrencyMeta("Croatian Kuna", "kn", 2),
        "HTG" to CurrencyMeta("Haitian Gourde", "G", 2),
        "HUF" to CurrencyMeta("Hungarian Forint", "Ft", 2),
        "IDR" to CurrencyMeta("Indonesian Rupiah", "Rp", 2),
        "ILS" to CurrencyMeta("Israeli New Shekel", "₪", 2),
        "INR" to CurrencyMeta("Indian Rupee", "₹", 2),
        "IQD" to CurrencyMeta("Iraqi Dinar", "ع.د", 3),
        "IRR" to CurrencyMeta("Iranian Rial", "﷼", 2),
        "ISK" to CurrencyMeta("Icelandic Króna", "kr", 0),
        "JMD" to CurrencyMeta("Jamaican Dollar", "J$", 2),
        "JOD" to CurrencyMeta("Jordanian Dinar", "JD", 3),
        "JPY" to CurrencyMeta("Japanese Yen", "¥", 0),
        "KES" to CurrencyMeta("Kenyan Shilling", "KSh", 2),
        "KGS" to CurrencyMeta("Kyrgystani Som", "сом", 2),
        "KHR" to CurrencyMeta("Cambodian Riel", "៛", 2),
        "KMF" to CurrencyMeta("Comorian Franc", "CF", 0),
        "KRW" to CurrencyMeta("South Korean Won", "₩", 0),
        "KWD" to CurrencyMeta("Kuwaiti Dinar", "د.ك", 3),
        "KYD" to CurrencyMeta("Cayman Islands Dollar", "CI$", 2),
        "KZT" to CurrencyMeta("Kazakhstani Tenge", "₸", 2),
        "LAK" to CurrencyMeta("Laotian Kip", "₭", 2),
        "LBP" to CurrencyMeta("Lebanese Pound", "ل.ل", 2),
        "LKR" to CurrencyMeta("Sri Lankan Rupee", "Rs", 2),
        "LRD" to CurrencyMeta("Liberian Dollar", "L$", 2),
        "LSL" to CurrencyMeta("Lesotho Loti", "L", 2),
        "LYD" to CurrencyMeta("Libyan Dinar", "ل.د", 3),
        "MAD" to CurrencyMeta("Moroccan Dirham", "د.م.", 2),
        "MDL" to CurrencyMeta("Moldovan Leu", "L", 2),
        "MGA" to CurrencyMeta("Malagasy Ariary", "Ar", 2),
        "MKD" to CurrencyMeta("Macedonian Denar", "ден", 2),
        "MMK" to CurrencyMeta("Myanmar Kyat", "K", 2),
        "MNT" to CurrencyMeta("Mongolian Tugrik", "₮", 2),
        "MOP" to CurrencyMeta("Macanese Pataca", "MOP$", 2),
        "MRU" to CurrencyMeta("Mauritanian Ouguiya", "UM", 2),
        "MUR" to CurrencyMeta("Mauritian Rupee", "₨", 2),
        "MVR" to CurrencyMeta("Maldivian Rufiyaa", "Rf", 2),
        "MWK" to CurrencyMeta("Malawian Kwacha", "MK", 2),
        "MXN" to CurrencyMeta("Mexican Peso", "MX$", 2),
        "MYR" to CurrencyMeta("Malaysian Ringgit", "RM", 2),
        "MZN" to CurrencyMeta("Mozambican Metical", "MT", 2),
        "NAD" to CurrencyMeta("Namibian Dollar", "N$", 2),
        "NGN" to CurrencyMeta("Nigerian Naira", "₦", 2),
        "NIO" to CurrencyMeta("Nicaraguan Córdoba", "C$", 2),
        "NOK" to CurrencyMeta("Norwegian Krone", "kr", 2),
        "NPR" to CurrencyMeta("Nepalese Rupee", "₨", 2),
        "NZD" to CurrencyMeta("New Zealand Dollar", "NZ$", 2),
        "OMR" to CurrencyMeta("Omani Rial", "ر.ع.", 3),
        "PAB" to CurrencyMeta("Panamanian Balboa", "B/.", 2),
        "PEN" to CurrencyMeta("Peruvian Sol", "S/", 2),
        "PGK" to CurrencyMeta("Papua New Guinean Kina", "K", 2),
        "PHP" to CurrencyMeta("Philippine Peso", "₱", 2),
        "PKR" to CurrencyMeta("Pakistani Rupee", "₨", 2),
        "PLN" to CurrencyMeta("Polish Złoty", "zł", 2),
        "PYG" to CurrencyMeta("Paraguayan Guarani", "₲", 0),
        "QAR" to CurrencyMeta("Qatari Rial", "ر.ق", 2),
        "RON" to CurrencyMeta("Romanian Leu", "lei", 2),
        "RSD" to CurrencyMeta("Serbian Dinar", "дин", 2),
        "RUB" to CurrencyMeta("Russian Ruble", "₽", 2),
        "RWF" to CurrencyMeta("Rwandan Franc", "FRw", 0),
        "SAR" to CurrencyMeta("Saudi Riyal", "﷼", 2),
        "SBD" to CurrencyMeta("Solomon Islands Dollar", "SI$", 2),
        "SCR" to CurrencyMeta("Seychellois Rupee", "₨", 2),
        "SDG" to CurrencyMeta("Sudanese Pound", "ج.س.", 2),
        "SEK" to CurrencyMeta("Swedish Krona", "kr", 2),
        "SGD" to CurrencyMeta("Singapore Dollar", "S$", 2),
        "SHP" to CurrencyMeta("Saint Helena Pound", "£", 2),
        "SLE" to CurrencyMeta("Sierra Leonean Leone", "Le", 2),
        "SOS" to CurrencyMeta("Somali Shilling", "Sh", 2),
        "SRD" to CurrencyMeta("Surinamese Dollar", "$", 2),
        "SSP" to CurrencyMeta("South Sudanese Pound", "£", 2),
        "STN" to CurrencyMeta("São Tomé & Príncipe Dobra", "Db", 2),
        "SYP" to CurrencyMeta("Syrian Pound", "£S", 2),
        "SZL" to CurrencyMeta("Swazi Lilangeni", "E", 2),
        "THB" to CurrencyMeta("Thai Baht", "฿", 2),
        "TJS" to CurrencyMeta("Tajikistani Somoni", "SM", 2),
        "TMT" to CurrencyMeta("Turkmenistani Manat", "T", 2),
        "TND" to CurrencyMeta("Tunisian Dinar", "د.ت", 3),
        "TOP" to CurrencyMeta("Tongan Paʻanga", "T$", 2),
        "TRY" to CurrencyMeta("Turkish Lira", "₺", 2),
        "TTD" to CurrencyMeta("Trinidad & Tobago Dollar", "TT$", 2),
        "TWD" to CurrencyMeta("New Taiwan Dollar", "NT$", 2),
        "TZS" to CurrencyMeta("Tanzanian Shilling", "TSh", 2),
        "UAH" to CurrencyMeta("Ukrainian Hryvnia", "₴", 2),
        "UGX" to CurrencyMeta("Ugandan Shilling", "USh", 0),
        "USD" to CurrencyMeta("US Dollar", "$", 2),
        "UYU" to CurrencyMeta("Uruguayan Peso", "${'$'}U", 2),
        "UZS" to CurrencyMeta("Uzbekistani Som", "сўм", 2),
        "VES" to CurrencyMeta("Venezuelan Bolívar", "Bs.S", 2),
        "VND" to CurrencyMeta("Vietnamese Dong", "₫", 0),
        "VUV" to CurrencyMeta("Vanuatu Vatu", "VT", 0),
        "WST" to CurrencyMeta("Samoan Tala", "WS$", 2),
        "XAF" to CurrencyMeta("Central African CFA Franc", "FCFA", 0),
        "XCD" to CurrencyMeta("East Caribbean Dollar", "EC$", 2),
        "XOF" to CurrencyMeta("West African CFA Franc", "CFA", 0),
        "XPF" to CurrencyMeta("CFP Franc", "₣", 0),
        "YER" to CurrencyMeta("Yemeni Rial", "﷼", 2),
        "ZAR" to CurrencyMeta("South African Rand", "R", 2),
        "ZMW" to CurrencyMeta("Zambian Kwacha", "ZK", 2),
        "ZWL" to CurrencyMeta("Zimbabwean Dollar", "Z$", 2)
    )

    fun metaFor(code: String): CurrencyMeta {
        val upper = code.trim().uppercase()
        return META[upper] ?: CurrencyMeta("$upper Currency", upper, 2)
    }

    suspend fun fetchLiveRates(baseCode: String = "INR"): LiveRatesResult = withContext(Dispatchers.IO) {
        val base = baseCode.trim().uppercase().ifBlank { "INR" }
        val endpoints = listOf(
            "https://open.er-api.com/v6/latest/$base" to "open.er-api.com",
            "https://api.frankfurter.app/latest?from=$base" to "api.frankfurter.app"
        )
        var lastError: Throwable? = null
        for ((urlStr, sourceName) in endpoints) {
            try {
                val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10000
                    readTimeout = 10000
                    requestMethod = "GET"
                }
                val code = conn.responseCode
                if (code !in 200..299) error("HTTP $code")
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(body)
                val ratesObj = json.getJSONObject("rates")
                val rates = mutableMapOf<String, Double>()
                rates[base] = 1.0
                val keys = ratesObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next().uppercase()
                    val v = ratesObj.optDouble(k, -1.0)
                    if (v > 0.0) rates[k] = v
                }
                if (rates.size > 5) {
                    return@withContext LiveRatesResult(base = base, rates = rates, source = sourceName)
                }
            } catch (t: Throwable) {
                lastError = t
            }
        }
        throw IllegalStateException("Could not fetch live rates from internet (${lastError?.message ?: "network error"})")
    }
}
