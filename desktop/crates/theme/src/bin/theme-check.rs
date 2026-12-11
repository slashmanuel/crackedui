//! Prints "accept" or "reject" for each theme file given, so `src/schema/parity.test.ts` can compare
//! this checker's verdicts with the TypeScript one's. Given "-", it reads one JSON theme per line from stdin
//! instead and prints one verdict per line, so the test can try thousands of variants without writing files.
use std::io::BufRead;

fn verdict(bytes: &[u8]) -> &'static str {
    // no messages: a decoded key could contain a newline and break the format
    if crackedui_theme::check_bytes(bytes).is_ok() { "accept" } else { "reject" }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args == ["-"] {
        for line in std::io::stdin().lock().split(b'\n') {
            let line = line.expect("stdin");
            println!("{}", verdict(line.strip_suffix(b"\r").unwrap_or(&line)));
        }
        return;
    }
    let mut failed = false;
    for path in args {
        match std::fs::read(&path) {
            Ok(bytes) => println!("{}\t{path}", verdict(&bytes)),
            Err(e) => {
                eprintln!("{path}: {e}");
                failed = true;
            }
        }
    }
    if failed {
        std::process::exit(2);
    }
}
