import argparse
import json
import math
import os
import time

KBM_PRO_DEFAULTS = {
    "profile_name": "FN_KBM_COMPETITIVE_005",
    "input_device": "KBM_DIGITAL_PRECISION",
    "inner_deadzone": 0.05,
    "outer_deadzone": 0.98,
    "dodge_deadzone": 0.05,
    "stall_yaw_tolerance": 0.085,
    "stall_flip_reset_lock": 0.96,
    "lightness_micro_gain": 1.26,
    "weight_momentum_retention": 0.95,
    "fast_aerial_pitch_bias": 1.14,
    "air_drag_compensation": 1.09,
    "angular_damping_floor": 0.14,
    "last_stick_vector": [0.22, -0.84],
}


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(v)))


def resolve_base_dir(cli_root: str | None = None) -> str:
    if cli_root and cli_root.strip():
        return os.path.abspath(cli_root.strip())
    env_home = os.environ.get("FNPRO_ENGINE_HOME", "").strip()
    if env_home:
        return os.path.abspath(env_home)
    script_dir = os.path.dirname(os.path.abspath(__file__))
    parent = os.path.abspath(os.path.join(script_dir, ".."))
    if os.path.exists(os.path.join(parent, "package.json")):
        return parent
    return os.getcwd()


def compute_lut_checksum(lut: list[float]) -> str:
    h = 0x811C9DC5
    for val in lut:
        q = int(round(clamp(val, 0.0, 1.0) * 1_000_000))
        h = ((h ^ (q & 0xFF)) * 0x01000193) & 0xFFFFFFFF
        h = ((h ^ ((q >> 8) & 0xFF)) * 0x01000193) & 0xFFFFFFFF
        h = ((h ^ ((q >> 16) & 0xFF)) * 0x01000193) & 0xFFFFFFFF
    return f"LUT256-{h:08X}"


def compute_pro_zone_curve(
    raw_mag: float,
    d_in: float,
    d_out: float,
    light_gain: float,
    weight_retention: float,
    air_comp: float,
) -> float:
    safe_raw = clamp(raw_mag, 0.0, 1.0)
    safe_in = clamp(d_in, 0.0, 0.85)
    safe_out = clamp(d_out, safe_in + 0.05, 1.0)
    if safe_raw <= safe_in:
        return 0.0
    span = max(safe_out - safe_in, 1e-5)
    norm = clamp((safe_raw - safe_in) / span, 0.0, 1.0)
    safe_gain = max(float(light_gain), 0.1)
    safe_ret = clamp(weight_retention, 0.0, 1.0)

    if norm < 0.45:
        stage_val = math.pow(norm / 0.45, 1.0 / safe_gain) * 0.45
    else:
        upper_t = (norm - 0.45) / 0.55
        blended = math.pow(upper_t, 1.08) * safe_ret + upper_t * (1.0 - safe_ret)
        stage_val = 0.45 + blended * 0.55

    compensated = stage_val * (1.0 + (air_comp - 1.0) * (1.0 - norm * 0.35))
    return round(clamp(compensated, 0.0, 1.0), 6)


def load_live_parameters(base_dir: str, output_file: str) -> dict:
    tel = dict(KBM_PRO_DEFAULTS)

    # 1. Prefer unified_master_profile.json if exported alongside the build
    unified_path = os.path.join(base_dir, "unified_master_profile.json")
    if os.path.exists(unified_path):
        try:
            with open(unified_path, "r", encoding="utf-8") as f:
                arm = json.load(f)
            phys = arm.get("physicsConfig") or {}
            overrides = arm.get("proZoneOverrides") or {}
            if "internalDeadzone" in phys:
                tel["inner_deadzone"] = float(phys["internalDeadzone"])
            if "dodgeDeadzone" in phys:
                tel["dodge_deadzone"] = float(phys["dodgeDeadzone"])
            if "groundSense" in phys:
                tel["lightness_micro_gain"] = round(clamp(float(phys["groundSense"]) * 0.97, 0.9, 1.65), 3)
            if "aerialSense" in phys:
                tel["fast_aerial_pitch_bias"] = round(clamp(float(phys["aerialSense"]) * 0.76, 0.9, 1.5), 3)

            override_map = {
                "profileName": "profile_name",
                "inputDevice": "input_device",
                "innerDeadzone": "inner_deadzone",
                "outerDeadzone": "outer_deadzone",
                "dodgeDeadzone": "dodge_deadzone",
                "stallYawTolerance": "stall_yaw_tolerance",
                "stallFlipResetLock": "stall_flip_reset_lock",
                "lightnessMicroGain": "lightness_micro_gain",
                "weightMomentumRetention": "weight_momentum_retention",
                "fastAerialPitchBias": "fast_aerial_pitch_bias",
                "airDragCompensation": "air_drag_compensation",
                "angularDampingFloor": "angular_damping_floor",
            }
            for src_key, dst_key in override_map.items():
                if src_key in overrides and overrides[src_key] is not None:
                    tel[dst_key] = overrides[src_key]
        except Exception:
            pass

    # 2. Merge existing telemetry_out.json if present
    if os.path.exists(output_file):
        try:
            with open(output_file, "r", encoding="utf-8") as f:
                existing = json.load(f)
            if isinstance(existing, dict):
                for k, v in existing.items():
                    if k not in tel or v is not None:
                        tel.setdefault(k, v)
        except Exception:
            pass

    return tel


def compile_cycle(cli_root: str | None = None) -> dict:
    t0 = time.perf_counter()
    base_dir = resolve_base_dir(cli_root)

    output_dir = os.path.join(base_dir, "io", "output")
    input_dir = os.path.join(base_dir, "io", "input")
    compiled_dir = os.path.join(base_dir, "io", "compiled")
    public_compiled_dir = os.path.join(base_dir, "public", "compiled")

    for directory in (output_dir, input_dir, compiled_dir, public_compiled_dir):
        os.makedirs(directory, exist_ok=True)

    output_file = os.path.join(output_dir, "telemetry_out.json")
    input_file = os.path.join(input_dir, "active_zone_input.json")
    public_input_file = os.path.join(public_compiled_dir, "active_zone_input.json")
    cpp_header = os.path.join(compiled_dir, "zone_momentum.hpp")
    lua_profile = os.path.join(compiled_dir, "zone_momentum.lua")
    rust_module = os.path.join(compiled_dir, "pro_zone_lut.rs")

    tel = load_live_parameters(base_dir, output_file)

    profile_name = str(tel.get("profile_name", KBM_PRO_DEFAULTS["profile_name"]))
    input_device = str(tel.get("input_device", KBM_PRO_DEFAULTS["input_device"]))
    d_in = round(clamp(float(tel.get("inner_deadzone", 0.05)), 0.01, 0.35), 4)
    d_out = round(clamp(float(tel.get("outer_deadzone", 0.98)), max(d_in + 0.15, 0.5), 1.0), 4)
    d_dodge = round(clamp(float(tel.get("dodge_deadzone", 0.05)), 0.01, 0.95), 4)
    stall_tol = round(clamp(float(tel.get("stall_yaw_tolerance", 0.085)), 0.01, 0.35), 4)
    reset_lock = round(clamp(float(tel.get("stall_flip_reset_lock", 0.96)), 0.5, 1.0), 4)
    light_gain = round(clamp(float(tel.get("lightness_micro_gain", 1.26)), 0.5, 2.2), 3)
    weight_ret = round(clamp(float(tel.get("weight_momentum_retention", 0.95)), 0.0, 1.0), 3)
    fast_pitch = round(clamp(float(tel.get("fast_aerial_pitch_bias", 1.14)), 0.5, 2.0), 3)
    air_comp = round(clamp(float(tel.get("air_drag_compensation", 1.09)), 0.85, 1.35), 3)
    damp_floor = round(clamp(float(tel.get("angular_damping_floor", 0.14)), 0.01, 0.5), 3)

    tel.update(
        {
            "profile_name": profile_name,
            "input_device": input_device,
            "inner_deadzone": d_in,
            "outer_deadzone": d_out,
            "dodge_deadzone": d_dodge,
            "stall_yaw_tolerance": stall_tol,
            "stall_flip_reset_lock": reset_lock,
            "lightness_micro_gain": light_gain,
            "weight_momentum_retention": weight_ret,
            "fast_aerial_pitch_bias": fast_pitch,
            "air_drag_compensation": air_comp,
            "angular_damping_floor": damp_floor,
        }
    )

    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(tel, f, indent=2)

    lut: list[float] = []
    prev_val = 0.0
    for i in range(256):
        raw_val = compute_pro_zone_curve(i / 255.0, d_in, d_out, light_gain, weight_ret, air_comp)
        monotonic = 0.0 if i == 0 else max(prev_val, raw_val)
        prev_val = monotonic
        lut.append(round(clamp(monotonic, 0.0, 1.0), 6))

    checksum = compute_lut_checksum(lut)

    vx, vy = tel.get("last_stick_vector", [0.22, -0.84])
    if abs(vx) < stall_tol and abs(vy) > d_dodge:
        vx = 0.0
    vy_aerial = clamp(vy * fast_pitch, -1.0, 1.0)

    raw_r = math.hypot(vx, vy_aerial)
    if raw_r > 1e-6:
        idx = min(255, int(clamp(raw_r, 0.0, 1.0) * 255.0))
        scaled_r = lut[idx]
        ratio = scaled_r / raw_r
        out_vx = round(clamp(vx * ratio, -1.0, 1.0), 6)
        out_vy = round(clamp(vy_aerial * ratio, -1.0, 1.0), 6)
    else:
        out_vx, out_vy = 0.0, 0.0

    input_payload = {
        "engine": "FNEngine-Win64",
        "profile": profile_name,
        "input_device": input_device,
        "lut_checksum": checksum,
        "build_targets": [
            "web_vite",
            "node_server",
            "cpp_hpp",
            "lua_54",
            "logitech_lghub",
            "rust_tauri",
            "windows_exe",
        ],
        "timestamp": int(time.time()),
        "lua_dll_path": os.path.join(base_dir, "lua", "win64", "lua54.dll"),
        "mechanics": {
            "inner_deadzone": d_in,
            "outer_deadzone": d_out,
            "dodge_deadzone": d_dodge,
            "stall_yaw_tolerance": stall_tol,
            "stall_flip_reset_lock": reset_lock,
            "lightness_micro_gain": light_gain,
            "weight_momentum_retention": weight_ret,
            "fast_aerial_pitch_bias": fast_pitch,
            "air_drag_compensation": air_comp,
            "angular_damping_floor": damp_floor,
        },
        "calibrated_vector": [out_vx, out_vy],
        "radial_lut_256": lut,
    }

    for target_json in (input_file, public_input_file):
        with open(target_json, "w", encoding="utf-8") as f:
            json.dump(input_payload, f, indent=2)

    lut_cpp = ", ".join(f"{v:.6f}f" for v in lut)
    cpp_code = f"""#pragma once
#include <array>
#include <algorithm>
#include <cmath>

// Auto-generated by FN-Physics Pro Zone 256-LUT Compiler (Checksum: {checksum})
namespace fn::physics::zone {{
    constexpr const char* LUT_CHECKSUM        = "{checksum}";
    constexpr float INNER_DEADZONE            = {d_in:.6f}f;
    constexpr float OUTER_DEADZONE            = {d_out:.6f}f;
    constexpr float DODGE_DEADZONE            = {d_dodge:.6f}f;
    constexpr float STALL_YAW_TOLERANCE       = {stall_tol:.6f}f;
    constexpr float STALL_FLIP_RESET_LOCK     = {reset_lock:.6f}f;
    constexpr float LIGHTNESS_MICRO_GAIN      = {light_gain:.6f}f;
    constexpr float WEIGHT_MOMENTUM_RETENTION = {weight_ret:.6f}f;
    constexpr float FAST_AERIAL_PITCH_BIAS    = {fast_pitch:.6f}f;
    constexpr float AIR_DRAG_COMPENSATION     = {air_comp:.6f}f;
    constexpr float ANGULAR_DAMPING_FLOOR     = {damp_floor:.6f}f;

    constexpr std::array<float, 256> PRO_RADIAL_LUT = {{ {lut_cpp} }};

    inline float sample_lut(float norm_mag) noexcept {{
        const float clamped = std::clamp(norm_mag, 0.0f, 1.0f);
        const std::size_t idx = static_cast<std::size_t>(clamped * 255.0f);
        return PRO_RADIAL_LUT[idx];
    }}
}}
"""
    with open(cpp_header, "w", encoding="utf-8") as f:
        f.write(cpp_code)

    lua_lut = ", ".join(f"{v:.6f}" for v in lut)
    lua_code = f"""-- Auto-generated by FN-Physics Pro Zone 256-LUT Compiler (Checksum: {checksum})
local M = {{
    profile_name = "{profile_name}",
    lut_checksum = "{checksum}",
    inner_deadzone = {d_in:.6f},
    outer_deadzone = {d_out:.6f},
    dodge_deadzone = {d_dodge:.6f},
    stall_yaw_tolerance = {stall_tol:.6f},
    stall_flip_reset_lock = {reset_lock:.6f},
    lightness_micro_gain = {light_gain:.6f},
    weight_momentum_retention = {weight_ret:.6f},
    fast_aerial_pitch_bias = {fast_pitch:.6f},
    air_drag_compensation = {air_comp:.6f},
    angular_damping_floor = {damp_floor:.6f},
    radial_lut = {{ {lua_lut} }}
}}

function M.sample_lut(norm_mag)
    local idx = math.floor(math.max(0.0, math.min(1.0, norm_mag)) * 255.0) + 1
    return M.radial_lut[idx]
end

return M
"""
    with open(lua_profile, "w", encoding="utf-8") as f:
        f.write(lua_code)

    rust_lut = ", ".join(f"{v:.6f}_f32" for v in lut)
    rust_code = f"""// Auto-generated by FN-Physics Pro Zone 256-LUT Compiler (Checksum: {checksum})
#[allow(dead_code)]
pub const PRO_ZONE_LUT_CHECKSUM: &str = "{checksum}";
#[allow(dead_code)]
pub const INNER_DEADZONE: f32 = {d_in:.6f}_f32;
#[allow(dead_code)]
pub const OUTER_DEADZONE: f32 = {d_out:.6f}_f32;
#[allow(dead_code)]
pub const DODGE_DEADZONE: f32 = {d_dodge:.6f}_f32;
#[allow(dead_code)]
pub const LIGHTNESS_MICRO_GAIN: f32 = {light_gain:.6f}_f32;
#[allow(dead_code)]
pub const WEIGHT_MOMENTUM_RETENTION: f32 = {weight_ret:.6f}_f32;
#[allow(dead_code)]
pub const FAST_AERIAL_PITCH_BIAS: f32 = {fast_pitch:.6f}_f32;
#[allow(dead_code)]
pub const AIR_DRAG_COMPENSATION: f32 = {air_comp:.6f}_f32;

#[allow(dead_code)]
pub const PRO_RADIAL_LUT_256: [f32; 256] = [ {rust_lut} ];

#[allow(dead_code)]
pub fn sample_pro_zone_lut(norm_mag: f32) -> f32 {{
    let clamped = norm_mag.clamp(0.0, 1.0);
    let idx = (clamped * 255.0).floor() as usize;
    PRO_RADIAL_LUT_256[idx.min(255)]
}}
"""
    with open(rust_module, "w", encoding="utf-8") as f:
        f.write(rust_code)

    ms = round((time.perf_counter() - t0) * 1000.0, 2)
    print(f"[PRO-ZONE 256-LUT] Compiled {checksum} ({profile_name}) -> C++/Lua/Rust/JSON in {ms}ms")
    return input_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="FN-Physics Pro Zone 256-LUT Universal Compiler")
    parser.add_argument("--root", default="", help="Project root directory (defaults to FNPRO_ENGINE_HOME or cwd)")
    args = parser.parse_args()
    compile_cycle(args.root or None)
