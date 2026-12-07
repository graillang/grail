// A Rust string literal is a borrowed `&'static str` too; `to_string()` and `format!` allocate.
fn kind(command: &str) -> &'static str {
    match command {
        "quit" | "exit" => "leave",
        "help" => "explain",
        _ => "unknown",
    }
}

fn main() {
    let name: &str = "Grail";
    let mut owned = name.to_string();
    owned.push_str(" 0.4");
    let count = owned.len();
    println!("{}", format!("{owned} is {count} bytes; braces are {{literal}}"));
    let view: &str = &owned;
    println!("{}", view.len());
    let raw = b"GET /";
    println!("{}", raw.len());
    println!("{}", kind("exit"));
    println!("{}", kind("help"));
    println!("{}", kind("run"));
}
