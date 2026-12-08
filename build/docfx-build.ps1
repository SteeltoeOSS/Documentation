#!/usr/bin/env pwsh

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

# Get the script's directory
$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $baseDir

try {
    # Restore docfx tool
    dotnet tool restore

    $buildArgs = @('docfx', 'build', (Join-Path '..' 'docs' 'docfx.json'), '--warningsAsErrors', 'true')
    Write-Output "Running command: dotnet $buildArgs"
    dotnet $buildArgs
}
finally {
    Pop-Location
}
