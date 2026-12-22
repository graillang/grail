use std::{
    fs::File,
    io::{self, Read, Write},
};

fn copy_chunks(src_path: &str, dst_path: &str, chunk_size: usize) -> io::Result<usize> {
    let mut src = File::open(src_path)?;
    let mut dst = File::create(dst_path)?;
    let mut buf = vec![0u8; chunk_size];
    let mut total = 0usize;
    loop {
        let n = src.read(&mut buf)?;
        if n == 0 {
            break;
        }
        dst.write_all(&buf[..n])?;
        total += n;
    }
    dst.flush()?;
    Ok(total)
}

fn main() {
    let copied = copy_chunks("input.txt", "output.txt", 4).expect("copy succeeded");
    println!("copied {} bytes", copied);
}
