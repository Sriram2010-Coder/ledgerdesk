/// Integer minor-unit (paise) accounting math for LedgerDesk.
/// Guarantees zero floating-point drift across Trading A/c, P&L, Balance Sheet,
/// Trial Balance, and GST calculations.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AccountBalance {
    pub id: String,
    pub name: String,
    pub group_name: String,
    pub net_debit_minor: i64, // positive = Dr, negative = Cr
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StatementLine {
    pub id: String,
    pub name: String,
    pub group_name: String,
    pub amount_minor: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TradingAndPlResult {
    pub trading_expenses: Vec<StatementLine>,
    pub trading_income: Vec<StatementLine>,
    pub trading_expense_total_minor: i64,
    pub trading_income_total_minor: i64,
    pub gross_profit_minor: i64,
    pub indirect_expenses: Vec<StatementLine>,
    pub indirect_income: Vec<StatementLine>,
    pub indirect_expense_total_minor: i64,
    pub indirect_income_total_minor: i64,
    pub net_profit_minor: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BalanceSheetResult {
    pub assets: Vec<StatementLine>,
    pub liabilities: Vec<StatementLine>,
    pub asset_total_minor: i64,
    pub liability_total_minor: i64,
    pub difference_minor: i64,
    pub balanced: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GstSplit {
    pub taxable_minor: i64,
    pub gst_rate_bp: i64,
    pub total_gst_minor: i64,
    pub cgst_minor: i64,
    pub sgst_minor: i64,
    pub igst_minor: i64,
    pub invoice_total_minor: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrialBalanceTotals {
    pub debit_total_minor: i64,
    pub credit_total_minor: i64,
    pub difference_minor: i64,
    pub balanced: bool,
}

/// Parse an INR/decimal money string into integer minor units (paise = 1/100).
/// Supports `₹`, `INR`, commas, parentheses `(100.50)`, and trailing `DR`/`CR`.
pub fn parse_money_minor(input: &str) -> Result<i64, String> {
    let mut text = input.trim().to_string();
    if text.is_empty() {
        return Ok(0);
    }

    let mut sign: i64 = 1;
    if text.starts_with('(') && text.ends_with(')') {
        sign = -1;
        text = text[1..text.len() - 1].to_string();
    }

    let upper = text.to_uppercase();
    if upper.ends_with("CR") {
        sign = -1;
        text = text[..text.len() - 2].to_string();
    } else if upper.ends_with("DR") {
        text = text[..text.len() - 2].to_string();
    }

    let cleaned: String = text
        .replace("INR", "")
        .replace("inr", "")
        .replace('₹', "")
        .replace(',', "")
        .chars()
        .filter(|c| !c.is_whitespace())
        .collect();
    let cleaned = cleaned.strip_prefix('+').unwrap_or(&cleaned);

    let (num_sign, mag) = if let Some(rest) = cleaned.strip_prefix('-') {
        (-1i64, rest)
    } else {
        (1i64, cleaned)
    };
    let final_sign = sign * num_sign;

    if mag.is_empty() {
        return Err(format!("Invalid monetary amount: {}", input));
    }

    let parts: Vec<&str> = mag.split('.').collect();
    if parts.len() > 2 {
        return Err(format!("Invalid monetary amount: {}", input));
    }
    let whole: i64 = if parts[0].is_empty() {
        0
    } else {
        parts[0]
            .parse::<i64>()
            .map_err(|_| format!("Invalid monetary amount: {}", input))?
    };

    let frac: i64 = if parts.len() == 2 {
        let f = parts[1];
        if !f.chars().all(|c| c.is_ascii_digit()) {
            return Err(format!("Invalid monetary amount: {}", input));
        }
        let mut padded = f.to_string();
        if padded.len() == 0 {
            0
        } else if padded.len() == 1 {
            padded.push('0');
            padded.parse::<i64>().unwrap_or(0)
        } else {
            let base: i64 = padded[..2].parse::<i64>().unwrap_or(0);
            let round_up = padded.as_bytes().get(2).map(|b| *b >= b'5').unwrap_or(false);
            if round_up {
                base + 1
            } else {
                base
            }
        }
    } else {
        0
    };

    let minor = whole
        .checked_mul(100)
        .and_then(|w| w.checked_add(frac))
        .ok_or_else(|| "Monetary amount overflow.".to_string())?;
    Ok(final_sign * minor)
}

/// Compute Trial Balance totals from signed ledger balances (`+` = Dr, `-` = Cr).
pub fn compute_trial_balance_totals(rows: &[AccountBalance]) -> TrialBalanceTotals {
    let mut debit_total_minor: i64 = 0;
    let mut credit_total_minor: i64 = 0;
    for r in rows {
        if r.net_debit_minor >= 0 {
            debit_total_minor += r.net_debit_minor;
        } else {
            credit_total_minor += -r.net_debit_minor;
        }
    }
    let difference_minor = debit_total_minor - credit_total_minor;
    TrialBalanceTotals {
        debit_total_minor,
        credit_total_minor,
        difference_minor,
        balanced: difference_minor == 0,
    }
}

/// Compute separated Trading Account and Profit & Loss Account from ledger balances.
pub fn compute_trading_and_pl(rows: &[AccountBalance]) -> TradingAndPlResult {
    let mut trading_expenses = Vec::new();
    let mut trading_income = Vec::new();
    let mut indirect_expenses = Vec::new();
    let mut indirect_income = Vec::new();

    for r in rows {
        let g = r.group_name.as_str();
        let is_direct_expense = g == "Purchase Accounts" || g == "Direct Expenses";
        let is_direct_income = g == "Sales Accounts" || g == "Direct Incomes";
        let is_indirect_expense = g == "Indirect Expenses";
        let is_indirect_income = g == "Indirect Incomes";

        if is_direct_expense && r.net_debit_minor != 0 {
            trading_expenses.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: r.net_debit_minor,
            });
        } else if is_direct_income && r.net_debit_minor != 0 {
            trading_income.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: -r.net_debit_minor,
            });
        } else if is_indirect_expense && r.net_debit_minor != 0 {
            indirect_expenses.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: r.net_debit_minor,
            });
        } else if is_indirect_income && r.net_debit_minor != 0 {
            indirect_income.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: -r.net_debit_minor,
            });
        }
    }

    let trading_expense_total_minor: i64 = trading_expenses.iter().map(|l| l.amount_minor).sum();
    let trading_income_total_minor: i64 = trading_income.iter().map(|l| l.amount_minor).sum();
    let gross_profit_minor = trading_income_total_minor - trading_expense_total_minor;

    let indirect_expense_total_minor: i64 = indirect_expenses.iter().map(|l| l.amount_minor).sum();
    let indirect_income_total_minor: i64 = indirect_income.iter().map(|l| l.amount_minor).sum();
    let net_profit_minor =
        gross_profit_minor + indirect_income_total_minor - indirect_expense_total_minor;

    TradingAndPlResult {
        trading_expenses,
        trading_income,
        trading_expense_total_minor,
        trading_income_total_minor,
        gross_profit_minor,
        indirect_expenses,
        indirect_income,
        indirect_expense_total_minor,
        indirect_income_total_minor,
        net_profit_minor,
    }
}

/// Compute Balance Sheet totals including Profit & Loss transfer to Liabilities/Capital.
pub fn compute_balance_sheet(
    rows: &[AccountBalance],
    net_profit_minor: i64,
) -> BalanceSheetResult {
    let mut assets = Vec::new();
    let mut liabilities = Vec::new();

    for r in rows {
        let is_asset = matches!(
            r.group_name.as_str(),
            "Fixed Assets"
                | "Current Assets"
                | "Bank Accounts"
                | "Cash-in-Hand"
                | "Sundry Debtors"
                | "Stock-in-Hand"
                | "Deposits (Asset)"
                | "Loans & Advances (Asset)"
                | "Investments"
        );
        let is_liability = matches!(
            r.group_name.as_str(),
            "Capital Account"
                | "Reserves & Surplus"
                | "Loans (Liability)"
                | "Bank OD A/c"
                | "Current Liabilities"
                | "Sundry Creditors"
                | "Duties & Taxes"
                | "Provisions"
        );

        if is_asset && r.net_debit_minor != 0 {
            assets.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: r.net_debit_minor,
            });
        } else if is_liability && r.net_debit_minor != 0 {
            liabilities.push(StatementLine {
                id: r.id.clone(),
                name: r.name.clone(),
                group_name: r.group_name.clone(),
                amount_minor: -r.net_debit_minor,
            });
        }
    }

    if net_profit_minor != 0 {
        liabilities.push(StatementLine {
            id: "pl-transfer".to_string(),
            name: if net_profit_minor >= 0 {
                "Profit & Loss A/c (Net Profit)".to_string()
            } else {
                "Profit & Loss A/c (Net Loss)".to_string()
            },
            group_name: "Reserves & Surplus".to_string(),
            amount_minor: net_profit_minor,
        });
    }

    let asset_total_minor: i64 = assets.iter().map(|l| l.amount_minor).sum();
    let liability_total_minor: i64 = liabilities.iter().map(|l| l.amount_minor).sum();
    let difference_minor = asset_total_minor - liability_total_minor;

    BalanceSheetResult {
        assets,
        liabilities,
        asset_total_minor,
        liability_total_minor,
        difference_minor,
        balanced: difference_minor == 0,
    }
}

/// Split GST accurately in integer basis points (`1800` bp = `18.00%`).
/// Intra-state splits evenly into CGST + SGST (remainder paise goes to SGST);
/// inter-state assigns full tax to IGST.
pub fn compute_gst_split(taxable_minor: i64, gst_rate_bp: i64, intra_state: bool) -> GstSplit {
    let total_gst_minor = ((taxable_minor as i128 * gst_rate_bp as i128) + 5_000) / 10_000;
    let total_gst_minor = total_gst_minor as i64;
    let (cgst_minor, sgst_minor, igst_minor) = if intra_state {
        let half = total_gst_minor / 2;
        (half, total_gst_minor - half, 0)
    } else {
        (0, 0, total_gst_minor)
    };
    GstSplit {
        taxable_minor,
        gst_rate_bp,
        total_gst_minor,
        cgst_minor,
        sgst_minor,
        igst_minor,
        invoice_total_minor: taxable_minor + total_gst_minor,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_formatted_inr_amounts() {
        assert_eq!(parse_money_minor("₹ 1,25,000.50").unwrap(), 12_500_050);
        assert_eq!(parse_money_minor("(450.25)").unwrap(), -45_025);
        assert_eq!(parse_money_minor("999.99 CR").unwrap(), -99_999);
        assert_eq!(parse_money_minor("100.005").unwrap(), 10_001);
    }

    #[test]
    fn separates_trading_and_pl_correctly() {
        let rows = vec![
            AccountBalance {
                id: "1".into(),
                name: "Sales".into(),
                group_name: "Sales Accounts".into(),
                net_debit_minor: -100_000,
            },
            AccountBalance {
                id: "2".into(),
                name: "Purchases".into(),
                group_name: "Purchase Accounts".into(),
                net_debit_minor: 60_000,
            },
            AccountBalance {
                id: "3".into(),
                name: "Rent".into(),
                group_name: "Indirect Expenses".into(),
                net_debit_minor: 15_000,
            },
        ];
        let res = compute_trading_and_pl(&rows);
        assert_eq!(res.gross_profit_minor, 40_000);
        assert_eq!(res.net_profit_minor, 25_000);
        assert_eq!(res.trading_expenses.len(), 1);
        assert_eq!(res.indirect_expenses.len(), 1);
    }

    #[test]
    fn splits_gst_intra_and_inter_state() {
        let intra = compute_gst_split(10_000, 1800, true);
        assert_eq!(intra.total_gst_minor, 1_800);
        assert_eq!(intra.cgst_minor, 900);
        assert_eq!(intra.sgst_minor, 900);
        assert_eq!(intra.igst_minor, 0);

        let inter = compute_gst_split(10_000, 1800, false);
        assert_eq!(inter.igst_minor, 1_800);
        assert_eq!(inter.cgst_minor, 0);
        assert_eq!(inter.sgst_minor, 0);
    }

    #[test]
    fn balances_balance_sheet_with_net_profit() {
        let rows = vec![
            AccountBalance {
                id: "a1".into(),
                name: "Cash".into(),
                group_name: "Cash-in-Hand".into(),
                net_debit_minor: 125_000,
            },
            AccountBalance {
                id: "l1".into(),
                name: "Capital".into(),
                group_name: "Capital Account".into(),
                net_debit_minor: -100_000,
            },
        ];
        let bs = compute_balance_sheet(&rows, 25_000);
        assert!(bs.balanced);
        assert_eq!(bs.difference_minor, 0);
    }
}
