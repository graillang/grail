use std::{error::Error, fmt, io};

#[derive(Debug)]
enum Config {
    MissingKey,
    BadLine(u64),
}

impl fmt::Display for Config {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::MissingKey => write!(f, "Config::MissingKey"),
            Self::BadLine(_) => write!(f, "Config::BadLine"),
        }
    }
}

impl Error for Config {}

fn report(e: &impl Error) {
    println!("{e}");
}

fn main() {
    let config = Config::BadLine(7);
    assert!(matches!(config, Config::BadLine(7)));
    report(&config);
    report(&Config::MissingKey);
    let os = io::Error::new(io::ErrorKind::NotFound, "not found");
    report(&os);
    println!("{}", os.kind() == io::ErrorKind::NotFound);
}
