/// Strict RFC 4180 CSV parser matching LedgerDesk's JS `parseCsv` contract.
/// Strips a leading UTF-8 BOM, supports CRLF/LF/CR line endings, escaped quotes (`""`),
/// rejects quotes inside unquoted fields and unclosed quoted fields, and drops blank rows.
pub fn parse_csv(text: &str) -> Result<Vec<Vec<String>>, String> {
    let source = text.strip_prefix('\u{FEFF}').unwrap_or(text);
    let chars: Vec<char> = source.chars().collect();
    let mut rows: Vec<Vec<String>> = Vec::new();
    let mut row: Vec<String> = Vec::new();
    let mut field = String::new();
    let mut quoted = false;
    let mut index = 0usize;

    while index < chars.len() {
        let ch = chars[index];
        if quoted {
            if ch == '"' && index + 1 < chars.len() && chars[index + 1] == '"' {
                field.push('"');
                index += 2;
                continue;
            }
            if ch == '"' {
                quoted = false;
            } else {
                field.push(ch);
            }
            index += 1;
            continue;
        }

        if ch == '"' {
            if !field.is_empty() {
                return Err("A quote appears in an unquoted CSV field.".to_string());
            }
            quoted = true;
        } else if ch == ',' {
            row.push(std::mem::take(&mut field));
        } else if ch == '\n' || ch == '\r' {
            row.push(std::mem::take(&mut field));
            if row.iter().any(|v| !v.trim().is_empty()) {
                rows.push(std::mem::take(&mut row));
            } else {
                row.clear();
            }
            if ch == '\r' && index + 1 < chars.len() && chars[index + 1] == '\n' {
                index += 1;
            }
        } else {
            field.push(ch);
        }
        index += 1;
    }

    if quoted {
        return Err("The CSV file has an unclosed quoted field.".to_string());
    }
    row.push(field);
    if row.iter().any(|v| !v.trim().is_empty()) {
        rows.push(row);
    }
    Ok(rows)
}

/// Escape a single CSV cell matching LedgerDesk's voucher CSV export rules.
pub fn escape_csv_cell(value: &str) -> String {
    let escaped = value.replace('"', "\"\"");
    format!("\"{}\"", escaped)
}

/// Build a canonical bank-statement row fingerprint key (matches `database.js`).
pub fn bank_row_fingerprint(
    date: &str,
    description: &str,
    reference: &str,
    amount_minor: i64,
) -> String {
    let norm_desc = description
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let norm_ref = reference
        .to_uppercase()
        .chars()
        .filter(|c| !c.is_whitespace())
        .collect::<String>();
    format!("{}|{}|{}|{}", date.trim(), norm_desc, norm_ref, amount_minor)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_quoted_and_crlf_csv() {
        let input = "\u{FEFF}Date,Description,Amount\r\n2026-04-01,\"NEFT, \"\"Rent\"\"\",-15000.00\r\n   ,   ,  \r\n";
        let rows = parse_csv(input).expect("should parse");
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0], vec!["Date", "Description", "Amount"]);
        assert_eq!(rows[1], vec!["2026-04-01", "NEFT, \"Rent\"", "-15000.00"]);
    }

    #[test]
    fn rejects_unclosed_quote() {
        let err = parse_csv("a,\"unclosed").unwrap_err();
        assert!(err.contains("unclosed"));
    }

    #[test]
    fn rejects_midfield_quote() {
        let err = parse_csv("a,foo\"bar,c").unwrap_err();
        assert!(err.contains("unquoted"));
    }

    #[test]
    fn normalizes_bank_fingerprint() {
        let fp = bank_row_fingerprint("2026-04-05", "  UPI   Rent  ", " utr 123 ", -50000);
        assert_eq!(fp, "2026-04-05|upi rent|UTR123|-50000");
    }
}
