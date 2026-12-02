use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    // Sync Pro Zone 256-LUT Rust module into OUT_DIR for every Cargo / Tauri v2 build
    println!("cargo:rerun-if-changed=../io/compiled/pro_zone_lut.rs");
    println!("cargo:rerun-if-changed=../unified_master_profile.json");

    if let Ok(out_dir) = env::var("OUT_DIR") {
        let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap_or_else(|_| ".".to_string()));
        let compiled_lut = manifest_dir.join("..").join("io").join("compiled").join("pro_zone_lut.rs");
        let dest_path = PathBuf::from(out_dir).join("pro_zone_lut.rs");

        if let Ok(contents) = fs::read_to_string(&compiled_lut) {
            let _ = fs::write(&dest_path, contents);
        } else {
            // Deterministic fallback 256-entry LUT (0.05 inner deadzone, 0.98 outer) so cold builds never fail
            let mut entries = Vec::with_capacity(256);
            for i in 0..256 {
                let raw = (i as f32) / 255.0;
                let val = if raw <= 0.05 {
                    0.0_f32
                } else {
                    ((raw - 0.05) / 0.93).clamp(0.0, 1.0)
                };
                entries.push(format!("{:.6}_f32", val));
            }
            let fallback = format!(
                "#[allow(dead_code)]\npub const PRO_ZONE_LUT_CHECKSUM: &str = \"LUT256-FALLBACK\";\n#[allow(dead_code)]\npub const PRO_RADIAL_LUT_256: [f32; 256] = [ {} ];\n#[allow(dead_code)]\npub fn sample_pro_zone_lut(norm_mag: f32) -> f32 {{\n    let idx = (norm_mag.clamp(0.0, 1.0) * 255.0).floor() as usize;\n    PRO_RADIAL_LUT_256[idx.min(255)]\n}}\n",
                entries.join(", ")
            );
            let _ = fs::write(&dest_path, fallback);
        }
    }

    tauri_build::build()
}
