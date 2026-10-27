param([string]$Manifest = "D:\Francais\CO\manifest.tsv")
# Each line: <url>\t<local path>. Skips files already on disk; pauses a few seconds between downloads.
foreach ($line in Get-Content $Manifest -Encoding UTF8) {
    if (-not $line.Trim()) { continue }
    $url, $path = $line -split "`t"
    if (Test-Path $path) { continue }
    New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
    try {
        Invoke-WebRequest $url -OutFile $path -UseBasicParsing
        Write-Output "ok   $path $((Get-Item $path).Length)"
    } catch {
        Write-Output "FAIL $url $($_.Exception.Message)"
    }
    Start-Sleep -Seconds (Get-Random -Minimum 3 -Maximum 6)
}
Write-Output "ALL DONE"
