use ledgerdesk_core::accounting::{compute_gst_split, parse_money_minor};
use ledgerdesk_core::csv_parser::{bank_row_fingerprint, escape_csv_cell, parse_csv};
use ledgerdesk_core::json::{json_string, rows_to_json};
use ledgerdesk_core::sync::{run_lan_sync_server, sha256_hex};
use std::env;
use std::io::{self, Read};

fn read_stdin() -> String {
    let mut s = String::new();
    let _ = io::stdin().read_to_string(&mut s);
    s
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let cmd = args.get(1).map(|s| s.as_str()).unwrap_or("help");

    match cmd {
        "parse-csv" => {
            let input = read_stdin();
            match parse_csv(&input) {
                Ok(rows) => println!("{}", rows_to_json(&rows)),
                Err(err) => {
                    eprintln!("{}", err);
                    std::process::exit(1);
                }
            }
        }
        "escape-csv" => {
            let input = read_stdin();
            println!("{}", escape_csv_cell(&input));
        }
        "parse-money" => {
            let raw = args.get(2).cloned().unwrap_or_else(read_stdin);
            match parse_money_minor(&raw) {
                Ok(minor) => println!("{}", minor),
                Err(err) => {
                    eprintln!("{}", err);
                    std::process::exit(1);
                }
            }
        }
        "gst-split" => {
            let taxable: i64 = args.get(2).and_then(|v| v.parse().ok()).unwrap_or(0);
            let rate_bp: i64 = args.get(3).and_then(|v| v.parse().ok()).unwrap_or(0);
            let intra = args
                .get(4)
                .map(|v| v == "true" || v == "1")
                .unwrap_or(true);
            let s = compute_gst_split(taxable, rate_bp, intra);
            println!(
                "{{\"taxableMinor\":{},\"gstRateBp\":{},\"totalGstMinor\":{},\"cgstMinor\":{},\"sgstMinor\":{},\"igstMinor\":{},\"invoiceTotalMinor\":{}}}",
                s.taxable_minor,
                s.gst_rate_bp,
                s.total_gst_minor,
                s.cgst_minor,
                s.sgst_minor,
                s.igst_minor,
                s.invoice_total_minor
            );
        }
        "fingerprint" => {
            let date = args.get(2).map(|s| s.as_str()).unwrap_or("");
            let desc = args.get(3).map(|s| s.as_str()).unwrap_or("");
            let reference = args.get(4).map(|s| s.as_str()).unwrap_or("");
            let amount: i64 = args.get(5).and_then(|v| v.parse().ok()).unwrap_or(0);
            println!("{}", json_string(&bank_row_fingerprint(date, desc, reference, amount)));
        }
        "sha256" => {
            let mut bytes = Vec::new();
            let _ = io::stdin().read_to_end(&mut bytes);
            println!("{}", sha256_hex(&bytes));
        }
        "sync-server" => {
            let port: u16 = args.get(2).and_then(|v| v.parse().ok()).unwrap_or(4789);
            let db_path = args
                .get(3)
                .map(|s| s.as_str())
                .unwrap_or("ledgerdesk.sqlite");
            if let Err(err) = run_lan_sync_server(port, db_path) {
                eprintln!("{}", err);
                std::process::exit(1);
            }
        }
        _ => {
            println!("ledgerdesk-core v1.3.0 (commands: parse-csv, escape-csv, parse-money, gst-split, fingerprint, sha256, sync-server)");
        }
    }
}
