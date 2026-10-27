param(
    [Parameter(Mandatory)][string]$Serie,   # e.g. "01"
    [int]$Count = 39
)
# Downloads the audio (and images, if any) of one CO série, one file every few seconds.
$base = "https://tcfmentor.com/wp-content/uploads/2026/06"
$out = "D:\Francais\CO\serie-$Serie\audio"
New-Item -ItemType Directory -Force $out | Out-Null

for ($i = 1; $i -le $Count; $i++) {
    $n = "{0:D2}" -f $i
    $name = "tcf-canada-comprehension-orale-serie-$Serie-question-$n"
    $mp3 = Join-Path $out "q$n.mp3"
    if (-not (Test-Path $mp3)) {
        Invoke-WebRequest "$base/$name.mp3" -OutFile $mp3 -UseBasicParsing
        Write-Output "q$n.mp3 $((Get-Item $mp3).Length) bytes"
        Start-Sleep -Seconds (Get-Random -Minimum 3 -Maximum 6)
    }
}
