# Rocket League Professional Master Engine - Windows 11 Standalone EXE Builder
# Pure PowerShell packager (all 6 lines unified, MSVC auto-bootstrap, Tauri v2 target path fix, Logitech LED SDK DLL staging)

[CmdletBinding()]
param(
    [string]$ProjectPath = "",
    [string]$LogitechSdkPath = "",
    [switch]$Quiet = $false,
    [switch]$SkipCleanupBat = $false,
    [switch]$SkipNpmInstall = $false,
    [switch]$LaunchExe = $false
)

$script:QuietMode = [bool]$Quiet
$ErrorActionPreference = "Stop"

function Log-Message {
    param(
        [Parameter(Mandatory = $true, Position = 0)]
        [ValidateSet("INFO", "WARN", "ERROR")]
        [string]$Level,
        [Parameter(Mandatory = $true, Position = 1)]
        [AllowEmptyString()]
        [AllowNull()]
        [string]$Message
    )

    $normalizedLevel = if ($Level) { $Level.ToUpperInvariant() } else { "INFO" }
    if ($script:QuietMode -and $normalizedLevel -eq "INFO") {
        return
    }

    $safeMessage = if ([string]::IsNullOrWhiteSpace($Message)) {
        if ($normalizedLevel -eq "ERROR") { "An unspecified build error occurred." } else { return }
    } else {
        $Message.TrimEnd()
    }

    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $formatted = "[$timestamp] [$normalizedLevel] $safeMessage"
    $color = switch ($normalizedLevel) {
        "INFO"  { "Cyan" }
        "WARN"  { "Yellow" }
        "ERROR" { "Red" }
    }

    try {
        Write-Host $formatted -ForegroundColor $color
    } catch {
        [Console]::WriteLine($formatted)
    }
}

function Remove-ObsoleteBatchScripts([string[]]$SearchDirs) {
    foreach ($dir in ($SearchDirs | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique)) {
        $staleBats = Get-ChildItem -LiteralPath $dir -Filter "build_windows_exe*.bat" -File -ErrorAction SilentlyContinue
        foreach ($bat in $staleBats) {
            try {
                Remove-Item -LiteralPath $bat.FullName -Force -ErrorAction Stop
                Log-Message "INFO" "Removed obsolete batch script: $($bat.FullName)"
            } catch {
                Log-Message "WARN" "Could not delete obsolete batch file $($bat.FullName)"
            }
        }
    }
}

function Refresh-ToolchainPath([string]$RootDir) {
    $candidates = @(
        "$env:USERPROFILE\.cargo\bin",
        "$env:ProgramFiles\nodejs",
        "$env:LOCALAPPDATA\Programs\nodejs",
        "$env:LOCALAPPDATA\Rocket-engine",
        "D:\Program Files\nodejs",
        "D:\nodejs",
        (Join-Path $RootDir ".tools\nodejs")
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }

    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $merged = @($candidates + ($userPath -split ';') + ($machinePath -split ';') + ($env:Path -split ';')) |
        Where-Object { $_ -and $_.Trim() -ne "" } |
        Select-Object -Unique
    $env:Path = ($merged -join ';')
}

function Initialize-MsvcToolchain {
    if ((Get-Command "cl.exe" -ErrorAction SilentlyContinue) -and (Get-Command "link.exe" -ErrorAction SilentlyContinue)) {
        Log-Message "INFO" "MSVC toolchain already active in PATH."
        return
    }

    $pf86 = [Environment]::GetFolderPath("ProgramFilesX86")
    $vswhere = Join-Path $pf86 "Microsoft Visual Studio\Installer\vswhere.exe"
    if (-not (Test-Path -LiteralPath $vswhere)) {
        Log-Message "WARN" "vswhere.exe not found; continuing with existing system linker environment."
        return
    }

    $vcPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if (-not $vcPath) {
        throw "Visual Studio C++ Build Tools (x64) were not detected. Install 'Desktop development with C++' workload first."
    }

    $vcvars = Join-Path $vcPath "VC\Auxiliary\Build\vcvars64.bat"
    if (Test-Path -LiteralPath $vcvars) {
        Log-Message "INFO" "Loading Visual Studio x64 MSVC environment from $vcvars..."
        $q = [char]34
        $cmdLine = $q + $vcvars + $q + " >nul && set"
        $envLines = & cmd.exe /d /s /c $cmdLine
        foreach ($line in $envLines) {
            $eqIdx = $line.IndexOf('=')
            if ($eqIdx -gt 0) {
                $name = $line.Substring(0, $eqIdx)
                $val  = $line.Substring($eqIdx + 1)
                if ($name -and -not $name.StartsWith('=')) {
                    [Environment]::SetEnvironmentVariable($name, $val, "Process")
                }
            }
        }
    }
}

function Ensure-TauriBuildPrereqs([string]$RootDir) {
    $tauriDir = Join-Path $RootDir "src-tauri"
    $buildRs = Join-Path $tauriDir "build.rs"
    if (-not (Test-Path -LiteralPath $buildRs)) {
        Log-Message "WARN" "src-tauri\build.rs was missing; regenerating standard Tauri v2 build script."
        @("fn main() {", "    tauri_build::build()", "}") | Set-Content -LiteralPath $buildRs -Encoding UTF8
    }

    $iconPath = Join-Path $tauriDir "icons\icon.ico"
    if (-not (Test-Path -LiteralPath $iconPath)) {
        Log-Message "WARN" "src-tauri\icons\icon.ico missing; verify icon assets before MSI/NSIS signing."
    } else {
        $bytes = [System.IO.File]::ReadAllBytes($iconPath)
        if ($bytes.Length -lt 4 -or $bytes[0] -ne 0 -or $bytes[1] -ne 0 -or $bytes[2] -ne 1 -or $bytes[3] -ne 0) {
            Log-Message "WARN" "icon.ico had non-binary/corrupt header; decoding base64 payload if applicable."
            try {
                $rawText = ([System.Text.Encoding]::UTF8.GetString($bytes)).Trim()
                $decoded = [Convert]::FromBase64String($rawText)
                if ($decoded.Length -ge 4 -and $decoded[0] -eq 0 -and $decoded[2] -eq 1) {
                    [System.IO.File]::WriteAllBytes($iconPath, $decoded)
                    Log-Message "INFO" "Repaired binary src-tauri\icons\icon.ico header automatically."
                }
            } catch {
                Log-Message "WARN" "Could not auto-decode icon.ico; continuing."
            }
        }
    }

    $wv2Key = "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    $wv2UserKey = "HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    if (-not (Test-Path -LiteralPath $wv2Key) -and -not (Test-Path -LiteralPath $wv2UserKey)) {
        Log-Message "WARN" "Microsoft Edge WebView2 Runtime not detected in registry. Install Evergreen WebView2 Runtime to run the EXE on Windows 11."
    }
}

function Resolve-ProjectRoot([string]$Requested) {
    $candidates = New-Object System.Collections.Generic.List[string]
    if ($Requested -and $Requested.Trim() -ne "") { $candidates.Add($Requested.Trim().Trim('"')) }
    if ($PSScriptRoot) { $candidates.Add($PSScriptRoot) }
    $candidates.Add((Get-Location).Path)

    foreach ($scope in @("Process", "User", "Machine")) {
        foreach ($varName in @("ROCKET_ENGINE_HOME", "FNPRO_ENGINE_HOME")) {
            $envHome = [Environment]::GetEnvironmentVariable($varName, $scope)
            if ($envHome) { $candidates.Add($envHome.Trim().Trim('"')) }
        }
    }

    foreach ($dir in ($candidates | Select-Object -Unique)) {
        if ($dir -and (Test-Path -LiteralPath $dir)) {
            if ((Test-Path -LiteralPath (Join-Path $dir "package.json")) -and
                (Test-Path -LiteralPath (Join-Path $dir "src-tauri\tauri.conf.json"))) {
                return (Resolve-Path -LiteralPath $dir).Path
            }
        }
    }

    $scanRoots = @(
        $PSScriptRoot,
        "$env:USERPROFILE\Downloads",
        "$env:USERPROFILE\Desktop",
        "$env:USERPROFILE\Documents",
        "$env:USERPROFILE\source\repos"
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique

    foreach ($root in $scanRoots) {
        $dirs = Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue
        foreach ($d in $dirs) {
            $p = $d.FullName
            if ((Test-Path -LiteralPath (Join-Path $p "package.json")) -and
                (Test-Path -LiteralPath (Join-Path $p "src-tauri\tauri.conf.json"))) {
                return $p
            }
        }
    }

    if ($PSScriptRoot) {
        $zip = Get-ChildItem -LiteralPath $PSScriptRoot -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -like "*Master*Engine*.zip" -or $_.Name -like "*Rocket*engine*.zip" -or $_.Name -like "*FNPro*.zip" } |
            Select-Object -First 1
        if ($zip) {
            $extractDir = Join-Path $PSScriptRoot "Rocket-engine"
            Log-Message "INFO" "Extracting archive $($zip.FullName) into $extractDir..."
            Expand-Archive -LiteralPath $zip.FullName -DestinationPath $extractDir -Force
            if ((Test-Path -LiteralPath (Join-Path $extractDir "package.json")) -and
                (Test-Path -LiteralPath (Join-Path $extractDir "src-tauri\tauri.conf.json"))) {
                return $extractDir
            }
            $nested = Get-ChildItem -LiteralPath $extractDir -Directory -ErrorAction SilentlyContinue |
                Where-Object { (Test-Path -LiteralPath (Join-Path $_.FullName "package.json")) -and (Test-Path -LiteralPath (Join-Path $_.FullName "src-tauri\tauri.conf.json")) } |
                Select-Object -First 1
            if ($nested) { return $nested.FullName }
        }
    }

    throw "Could not locate package.json and src-tauri\tauri.conf.json. Extract the full ZIP kit or set ROCKET_ENGINE_HOME via install_dependencies.ps1."
}

function Resolve-BuiltExecutable([string]$RootDir) {
    $candidates = @(
        (Join-Path $RootDir "src-tauri\target\x86_64-pc-windows-msvc\release\Rocket-engine.exe"),
        (Join-Path $RootDir "src-tauri\target\release\Rocket-engine.exe"),
        (Join-Path $RootDir "src-tauri\target\x86_64-pc-windows-msvc\release\rl-pro-master-engine.exe"),
        (Join-Path $RootDir "src-tauri\target\release\rl-pro-master-engine.exe"),
        (Join-Path $RootDir "src-tauri\target\x86_64-pc-windows-msvc\release\Rocket League Professional Master Engine.exe"),
        (Join-Path $RootDir "src-tauri\target\release\Rocket League Professional Master Engine.exe")
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            return $candidate
        }
    }
    return $null
}

function Stage-LogitechLedSdk([string]$RootDir, [string]$StageDir, [string]$ExplicitSdkPath) {
    $dllCandidates = New-Object System.Collections.Generic.List[string]
    if ($ExplicitSdkPath) {
        $clean = $ExplicitSdkPath.Trim().Trim('"')
        $dllCandidates.Add($clean)
        $dllCandidates.Add((Join-Path $clean "Lib\GameEnginesWrapper\x64\LogitechLedEnginesWrapper.dll"))
        $dllCandidates.Add((Join-Path $clean "x64\LogitechLedEnginesWrapper.dll"))
        $dllCandidates.Add((Join-Path $clean "LogitechLedEnginesWrapper.dll"))
    }
    if ($env:FNPRO_LOGITECH_LED_SDK) {
        $sdkEnv = $env:FNPRO_LOGITECH_LED_SDK.Trim().Trim('"')
        $dllCandidates.Add((Join-Path $sdkEnv "Lib\GameEnginesWrapper\x64\LogitechLedEnginesWrapper.dll"))
        $dllCandidates.Add((Join-Path $sdkEnv "LogitechLedEnginesWrapper.dll"))
    }
    $dllCandidates.Add((Join-Path $RootDir "sdk\LogitechLED\x64\LogitechLedEnginesWrapper.dll"))
    $dllCandidates.Add((Join-Path $RootDir "logitech-led-sdk\x64\LogitechLedEnginesWrapper.dll"))
    $dllCandidates.Add("$env:ProgramFiles\Logitech Gaming Software\SDK\LED\Lib\GameEnginesWrapper\x64\LogitechLedEnginesWrapper.dll")
    $dllCandidates.Add("$env:ProgramFiles\LGHUB\sdk_legacy_led_x64.dll")

    $foundDll = $dllCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
    if ($foundDll) {
        $destDll = Join-Path $StageDir "LogitechLedEnginesWrapper.dll"
        Copy-Item -LiteralPath $foundDll -Destination $destDll -Force
        Log-Message "INFO" "Staged Logitech Gaming LED SDK x64 DLL next to EXE: $destDll"
    } else {
        Log-Message "INFO" "LogitechLedEnginesWrapper.dll not pre-installed locally (optional). Place x64 DLL next to dist-exe\Rocket-engine.exe for hardware LED hooks."
    }

    $sdkFolder = Join-Path $RootDir "logitech-led-sdk"
    if (Test-Path -LiteralPath $sdkFolder) {
        Copy-Item -LiteralPath $sdkFolder -Destination (Join-Path $StageDir "logitech-led-sdk") -Recurse -Force
    }
}

function Invoke-ProZoneLutCompiler([string]$RootDir) {
    Log-Message "INFO" "Compiling Pro Zone 256-LUT curve tables (C++ HPP, Lua 5.4, Rust/Tauri, JSON)..."
    $compiledOk = $false
    $nodeScript = Join-Path $RootDir "scripts\compile_pro_zone_lut.ts"
    if (Test-Path -LiteralPath $nodeScript) {
        $global:LASTEXITCODE = 0
        & npm run compile:lut
        if ($LASTEXITCODE -eq 0) {
            $compiledOk = $true
        } else {
            Log-Message "WARN" "npm run compile:lut exited with code $LASTEXITCODE; attempting Python zone_compiler fallback..."
        }
    }
    if (-not $compiledOk) {
        $pyScript = Join-Path $RootDir "scripts\zone_compiler.py"
        if (-not (Test-Path -LiteralPath $pyScript)) {
            $pyScript = Join-Path $RootDir "public\assets\aistudio\zone_compiler_ddb97446.py"
        }
        if ((Test-Path -LiteralPath $pyScript) -and (Get-Command "python" -ErrorAction SilentlyContinue)) {
            $global:LASTEXITCODE = 0
            & python $pyScript --root $RootDir
            if ($LASTEXITCODE -eq 0) { $compiledOk = $true }
        }
    }
    if ($compiledOk) {
        Log-Message "INFO" "Pro Zone 256-LUT artifacts synced for Web/Vite, C++, Lua, Rust/Tauri, and Windows EXE."
    } else {
        Log-Message "WARN" "Pro Zone 256-LUT pre-compile skipped; using bundled compiled LUT assets."
    }
}

function Stage-ProZoneLutArtifacts([string]$RootDir, [string]$StageDir) {
    $lutStageDir = Join-Path $StageDir "pro-zone-256-lut"
    New-Item -ItemType Directory -Path $lutStageDir -Force | Out-Null
    $lutFiles = @(
        "io\compiled\zone_momentum.hpp",
        "io\compiled\zone_momentum.lua",
        "io\compiled\pro_zone_lut.rs",
        "io\input\active_zone_input.json"
    )
    $copiedCount = 0
    foreach ($rel in $lutFiles) {
        $src = Join-Path $RootDir $rel
        if (Test-Path -LiteralPath $src) {
            Copy-Item -LiteralPath $src -Destination (Join-Path $lutStageDir (Split-Path $src -Leaf)) -Force
            $copiedCount++
        }
    }
    if ($copiedCount -gt 0) {
        Log-Message "INFO" "Staged $copiedCount Pro Zone 256-LUT artifacts into $lutStageDir"
    }
}

try {
    Log-Message "INFO" "Initializing Rocket League Professional Master Engine (All 6 Lines) Windows 11 EXE Packager..."

    if (-not $SkipCleanupBat) {
        Remove-ObsoleteBatchScripts @($PSScriptRoot, (Get-Location).Path, "$env:USERPROFILE\Downloads", "$env:USERPROFILE\Desktop")
    }

    $engineRoot = Resolve-ProjectRoot -Requested $ProjectPath
    Set-Location -LiteralPath $engineRoot
    $env:ROCKET_ENGINE_HOME = $engineRoot
    $env:FNPRO_ENGINE_HOME = $engineRoot
    [Environment]::SetEnvironmentVariable("ROCKET_ENGINE_HOME", $engineRoot, "User")
    [Environment]::SetEnvironmentVariable("FNPRO_ENGINE_HOME", $engineRoot, "User")
    Log-Message "INFO" "Project root locked: $engineRoot"

    Refresh-ToolchainPath -RootDir $engineRoot
    $env:NODE_ENV = $null

    Log-Message "INFO" "[1/6] Verifying Node.js, npm, Rust, WebView2, and MSVC toolchains..."
    if (-not (Get-Command "node" -ErrorAction SilentlyContinue)) {
        throw "Node.js is not in PATH. Run .\install_dependencies.ps1 first."
    }
    if (-not (Get-Command "npm" -ErrorAction SilentlyContinue)) {
        throw "npm is not available in PATH. Run .\install_dependencies.ps1 first."
    }
    if (-not (Get-Command "cargo" -ErrorAction SilentlyContinue)) {
        throw "Rust cargo toolchain is not in PATH. Run .\install_dependencies.ps1 or install from https://rustup.rs."
    }

    if (Get-Command "rustup" -ErrorAction SilentlyContinue) {
        $installedTargets = (& rustup target list --installed) -join [char]10
        if ($installedTargets -notmatch "x86_64-pc-windows-msvc") {
            Log-Message "INFO" "Adding Rust target x86_64-pc-windows-msvc..."
            & rustup target add x86_64-pc-windows-msvc
            if ($LASTEXITCODE -ne 0) { throw "Failed to add Rust target x86_64-pc-windows-msvc." }
        }
    }

    Initialize-MsvcToolchain
    Ensure-TauriBuildPrereqs -RootDir $engineRoot

    if (-not $SkipNpmInstall -or -not (Test-Path -LiteralPath (Join-Path $engineRoot "node_modules"))) {
        Log-Message "INFO" "[2/6] Installing Node dependencies (including Tauri v2 CLI and Vite)..."
        $global:LASTEXITCODE = 0
        & npm install --include=dev --no-audit --no-fund --loglevel=error
        if ($LASTEXITCODE -ne 0) {
            Log-Message "WARN" "Initial npm install failed; cleaning stale esbuild/lockfile and retrying..."
            $staleEsbuild = Join-Path $engineRoot "node_modules\esbuild"
            if (Test-Path -LiteralPath $staleEsbuild) {
                Remove-Item -LiteralPath $staleEsbuild -Recurse -Force -ErrorAction SilentlyContinue
            }
            $global:LASTEXITCODE = 0
            & npm install --include=dev --no-audit --no-fund --loglevel=error
            if ($LASTEXITCODE -ne 0) {
                Log-Message "WARN" "Retrying npm install with --legacy-peer-deps..."
                $global:LASTEXITCODE = 0
                & npm install --include=dev --legacy-peer-deps --no-audit --no-fund --loglevel=error
                if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
            }
        }
    } else {
        Log-Message "INFO" "[2/6] Skipping npm install (-SkipNpmInstall active)."
    }

    Log-Message "INFO" "[3/6] Compiling Pro Zone 256-LUT, TypeScript verification, and frontend Vite build..."
    Invoke-ProZoneLutCompiler -RootDir $engineRoot

    $global:LASTEXITCODE = 0
    & npm run lint
    if ($LASTEXITCODE -ne 0) { throw "TypeScript lint check failed." }

    $global:LASTEXITCODE = 0
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend Vite build failed." }

    Log-Message "INFO" "[4/6] Compiling native Tauri v2 Windows 11 EXE (x86_64-pc-windows-msvc)..."
    $localTauriCmd = Join-Path $engineRoot "node_modules\.bin\tauri.cmd"
    if (Test-Path -LiteralPath $localTauriCmd) {
        $global:LASTEXITCODE = 0
        & npx tauri build --target x86_64-pc-windows-msvc
        if ($LASTEXITCODE -ne 0) { throw "Tauri CLI build failed with exit code $LASTEXITCODE." }
    } else {
        $global:LASTEXITCODE = 0
        & cargo tauri --version *> $null
        if ($LASTEXITCODE -ne 0) {
            throw "Tauri CLI not found in node_modules or cargo. Run: npm install -D @tauri-apps/cli"
        }
        Push-Location (Join-Path $engineRoot "src-tauri")
        try {
            $global:LASTEXITCODE = 0
            & cargo tauri build --target x86_64-pc-windows-msvc
            if ($LASTEXITCODE -ne 0) { throw "cargo tauri build failed with exit code $LASTEXITCODE." }
        } finally {
            Pop-Location
        }
    }

    Log-Message "INFO" "[5/6] Resolving compiled Windows 11 executable and installers..."
    $builtExe = Resolve-BuiltExecutable -RootDir $engineRoot
    if (-not $builtExe) {
        throw "Expected executable not found under src-tauri\target\x86_64-pc-windows-msvc\release or src-tauri\target\release."
    }

    Log-Message "INFO" "[6/6] Staging portable EXE bundle into dist-exe\ (including Logitech LED SDK & profiles)..."
    $stageDir = Join-Path $engineRoot "dist-exe"
    New-Item -ItemType Directory -Path $stageDir -Force | Out-Null
    $stagedExe = Join-Path $stageDir "Rocket-engine.exe"
    Copy-Item -LiteralPath $builtExe -Destination $stagedExe -Force

    # Keep canonical src-tauri\target\release\Rocket-engine.exe mirrored for Rocket-engine.psm1 compatibility
    $canonicalReleaseDir = Join-Path $engineRoot "src-tauri\target\release"
    $canonicalReleaseExe = Join-Path $canonicalReleaseDir "Rocket-engine.exe"
    if ($builtExe -ne $canonicalReleaseExe) {
        New-Item -ItemType Directory -Path $canonicalReleaseDir -Force | Out-Null
        Copy-Item -LiteralPath $builtExe -Destination $canonicalReleaseExe -Force
    }

    foreach ($asset in @("unified_master_profile.json", "TAInput.ini", "RL_Master_Engine_Logitech_LGHUB.lua", "AppxManifest.xml")) {
        $srcAsset = Join-Path $engineRoot $asset
        if (Test-Path -LiteralPath $srcAsset) {
            Copy-Item -LiteralPath $srcAsset -Destination (Join-Path $stageDir $asset) -Force
        }
    }

    $installersDir = Join-Path $stageDir "installers"
    foreach ($bundleRoot in @(
        (Join-Path $engineRoot "src-tauri\target\x86_64-pc-windows-msvc\release\bundle"),
        (Join-Path $engineRoot "src-tauri\target\release\bundle")
    )) {
        if (Test-Path -LiteralPath $bundleRoot) {
            $installers = Get-ChildItem -LiteralPath $bundleRoot -Recurse -File -Include "*.exe", "*.msi" -ErrorAction SilentlyContinue
            foreach ($inst in $installers) {
                New-Item -ItemType Directory -Path $installersDir -Force | Out-Null
                Copy-Item -LiteralPath $inst.FullName -Destination (Join-Path $installersDir $inst.Name) -Force
            }
        }
    }

    Stage-LogitechLedSdk -RootDir $engineRoot -StageDir $stageDir -ExplicitSdkPath $LogitechSdkPath
    Stage-ProZoneLutArtifacts -RootDir $engineRoot -StageDir $stageDir

    Log-Message "INFO" "Windows 11 standalone EXE ready: $stagedExe"
    Log-Message "INFO" "Canonical Tauri binary mirrored: $canonicalReleaseExe"

    if ($LaunchExe) {
        Log-Message "INFO" "Launching compiled app: $stagedExe"
        Start-Process -FilePath $stagedExe -WorkingDirectory $stageDir
    }
} catch {
    Log-Message "ERROR" $_.Exception.Message
    exit 1
}
