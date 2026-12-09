//! Prints "accept" or "reject" for each theme file given, so `src/schema/parity.test.ts` can compare
//! this checker's verdicts with the TypeScript one's.
fn main() {
    let mut failed = false;
    for path in std::env::args().skip(1) {
        match std::fs::read(&path) {
            Ok(bytes) => match crackedui_theme::check_bytes(&bytes) {
                Ok(_) => println!("accept\t{path}"),
                Err(_) => println!("reject\t{path}"), // no messages: a decoded key could contain a newline and break the format
            },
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
