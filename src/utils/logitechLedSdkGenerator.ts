// Logitech Gaming LED SDK Integration Generators
// Implements both Epic Games UDK DLLBind (UnrealScript) and C# P/Invoke wrappers
// targeting LogitechLedEnginesWrapper.dll (x86 / x64) for standalone Windows EXE deployment.

export interface LogitechLedSdkBundle {
  udkGameInfoUc: string;
  udkPlayerControllerUc: string;
  udkDefaultEngineSnippetIni: string;
  csharpWrapperCs: string;
  deployReadmeTxt: string;
}

export function generateLogitechLedSdkBundle(): LogitechLedSdkBundle {
  const udkGameInfoUc = `// Epic Games UDK - Logitech Gaming LED SDK DLLBind GameInfo
// Copy to: UDK\\Development\\Src\\MyMod\\Classes\\TestDLLGameInfo.uc
class TestDLLGameInfo extends GameInfo;

defaultproperties
{
    PlayerControllerClass=class'TestDLLPlayerController'
}
`;

  const udkPlayerControllerUc = `// Epic Games UDK - Logitech Gaming LED SDK DLLBind PlayerController
// Copy to: UDK\\Development\\Src\\MyMod\\Classes\\TestDLLPlayerController.uc
// Deploy x86 DLL to: UDK\\Binaries\\Win32\\UserCode\\LogitechLedEnginesWrapper.dll
// Deploy x64 DLL to: UDK\\Binaries\\Win64\\UserCode\\LogitechLedEnginesWrapper.dll
class TestDLLPlayerController extends PlayerController
    DLLBind(LogitechLedEnginesWrapper);

dllimport final function bool LogiLedInit();
dllimport final function bool LogiLedSaveCurrentLighting();
dllimport final function bool LogiLedSetLighting(
    int redPercentage,
    int greenPercentage,
    int bluePercentage,
    int brightnessPercentage
);
dllimport final function bool LogiLedFlashLighting(
    int redPercentage,
    int greenPercentage,
    int bluePercentage,
    int millisecondsDuration,
    int millisecondsInterval
);
dllimport final function bool LogiLedPulseLighting(
    int redPercentage,
    int greenPercentage,
    int bluePercentage,
    int millisecondsDuration,
    int millisecondsInterval
);
dllimport final function bool LogiLedStopEffects();
dllimport final function bool LogiLedRestoreLighting();
dllimport final function bool LogiLedShutdown();

exec function LogiInit()
{
    local bool ret;
    ret = LogiLedInit();
    say("LogiLedInit return is: " $ ret);
}

exec function LogiSaveCurrentLighting()
{
    local bool ret;
    ret = LogiLedSaveCurrentLighting();
    say("LogiLedSaveCurrentLighting return is: " $ ret);
}

exec function LogiSetLighting(int redPercentage, int greenPercentage, int bluePercentage, int brightnessPercentage)
{
    local bool ret;
    ret = LogiLedSetLighting(redPercentage, greenPercentage, bluePercentage, brightnessPercentage);
    say("LogiLedSetLighting return is: " $ ret);
}

exec function LogiFlashLighting(
    int redPercentage,
    int greenPercentage,
    int bluePercentage,
    int millisecondsDuration,
    int millisecondsInterval
)
{
    local bool ret;
    ret = LogiLedFlashLighting(
        redPercentage,
        greenPercentage,
        bluePercentage,
        millisecondsDuration,
        millisecondsInterval
    );
    say("LogiLedFlashLighting return is: " $ ret);
}

exec function LogiPulseLighting(
    int redPercentage,
    int greenPercentage,
    int bluePercentage,
    int millisecondsDuration,
    int millisecondsInterval
)
{
    local bool ret;
    ret = LogiLedPulseLighting(
        redPercentage,
        greenPercentage,
        bluePercentage,
        millisecondsDuration,
        millisecondsInterval
    );
    say("LogiLedPulseLighting return is: " $ ret);
}

exec function LogiRestoreLighting()
{
    local bool ret;
    ret = LogiLedRestoreLighting();
    say("LogiLedRestoreLighting return is: " $ ret);
}

exec function LogiStopEffects()
{
    local bool ret;
    ret = LogiLedStopEffects();
    say("LogiLedStopEffects return is: " $ ret);
}

exec function LogiShutdown()
{
    LogiLedShutdown();
    say("LogiLedShutdown done");
}
`;

  const udkDefaultEngineSnippetIni = `; Add or uncomment in UDKGame\\Config\\DefaultEngineUDK.ini
[UnrealEd.EditorEngine]
ModEditPackages=MyMod

; Launch command after Script -> Full recompile in UnrealFrontend.exe:
; Binaries\\Win64\\UDK.exe dm-deck?game=MyMod.TestDLLGameInfo
; Console (~): LogiInit
`;

  const csharpWrapperCs = `// Logitech Gaming LED SDK - C# P/Invoke Wrapper (x64 / x86)
// Place Lib\\GameEnginesWrapper\\x64\\LogitechLedEnginesWrapper.dll next to your 64-bit .exe
// Place Lib\\GameEnginesWrapper\\x86\\LogitechLedEnginesWrapper.dll next to your 32-bit .exe
using System.Runtime.InteropServices;

namespace FNPro.LogitechSdk
{
    public static class LogitechGSDK
    {
        private const string DllName = "LogitechLedEnginesWrapper.dll";

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedInit();

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedSaveCurrentLighting();

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedSetLighting(
            int redPercentage,
            int greenPercentage,
            int bluePercentage
        );

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedFlashLighting(
            int redPercentage,
            int greenPercentage,
            int bluePercentage,
            int millisecondsDuration,
            int millisecondsInterval
        );

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedPulseLighting(
            int redPercentage,
            int greenPercentage,
            int bluePercentage,
            int millisecondsDuration,
            int millisecondsInterval
        );

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedStopEffects();

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedRestoreLighting();

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        [return: MarshalAs(UnmanagedType.I1)]
        public static extern bool LogiLedSetLightingForKeyWithScanCode(
            int keyCode,
            int redPercentage,
            int greenPercentage,
            int bluePercentage
        );

        [DllImport(DllName, CallingConvention = CallingConvention.Cdecl)]
        public static extern void LogiLedShutdown();

        /// <summary>
        /// Sample lifecycle matching FNPro Master Engine supersonic telemetry flash.
        /// </summary>
        public static void ApplySupersonicPreset()
        {
            if (!LogiLedInit()) return;
            LogiLedSaveCurrentLighting();
            LogiLedSetLighting(0, 85, 100);
            // ScanCode 0x04 ('A') / key highlight example
            LogiLedSetLightingForKeyWithScanCode(0x04, 100, 0, 0);
            LogiLedRestoreLighting();
            LogiLedShutdown();
        }
    }
}
`;

  const deployReadmeTxt = `Rocket-engine - Logitech Gaming LED SDK Deployment Guide
==============================================================
1. Windows 11 Standalone EXE (64-bit Tauri v2):
   - Place Logitech SDK's Lib\\GameEnginesWrapper\\x64\\LogitechLedEnginesWrapper.dll
     into .\\sdk\\LogitechLED\\x64\\ (or pass -LogitechSdkPath to ClassicPro.ps1).
   - ClassicPro.ps1 automatically stages LogitechLedEnginesWrapper.dll right next
     to dist-exe\\Rocket-engine.exe!

2. C# Projects:
   - Include logitech-led-sdk\\CSharp\\LogitechGSDK.cs in your project.
   - Copy x86\\LogitechLedEnginesWrapper.dll for 32-bit targets and x64\\ for 64-bit targets.

3. Epic Games UDK (DLLBind):
   - Copy TestDLLGameInfo.uc and TestDLLPlayerController.uc to UDK\\Development\\Src\\MyMod\\Classes\\
   - Copy x86\\LogitechLedEnginesWrapper.dll -> UDK\\Binaries\\Win32\\UserCode\\
   - Copy x64\\LogitechLedEnginesWrapper.dll -> UDK\\Binaries\\Win64\\UserCode\\
   - Uncomment ModEditPackages=MyMod in UDKGame\\Config\\DefaultEngineUDK.ini and recompile.
`;

  return {
    udkGameInfoUc,
    udkPlayerControllerUc,
    udkDefaultEngineSnippetIni,
    csharpWrapperCs,
    deployReadmeTxt,
  };
}
