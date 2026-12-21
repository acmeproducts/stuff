# Saves The SoCal Sound's public playlist as one JSON file per station day.
# Runs on GitHub Actions (pwsh) and on Windows PowerShell 5.1.
param(
    [string]$OutDir = 'projects/socal/data',
    [int]$Days = 3,        # today and the days before it, in station time
    [string]$Date = ''     # or one specific day, yyyy-MM-dd
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$source = 'https://www.thesocalsound.org/on-the-socal-sound/playlist/'

function Get-Text([string]$html, [string]$pattern) {
    $m = [regex]::Match($html, $pattern, 'Singleline')
    if (-not $m.Success) { return '' }
    $text = [regex]::Replace($m.Groups[1].Value, '<[^>]+>', ' ')
    return ([regex]::Replace([Net.WebUtility]::HtmlDecode($text), '\s+', ' ')).Trim()
}

function Get-Tracks([string]$day) {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri "$($source)?date=$day" -TimeoutSec 60
    $html = [Text.Encoding]::UTF8.GetString($reply.RawContentStream.ToArray())
    if ($html -notmatch 'jplist') { throw "Unexpected page for $day (blocked, or the site changed)." }
    foreach ($block in ($html -split 'class="list-item row"' | Select-Object -Skip 1)) {
        $artist = Get-Text $block 'class="artist">(.*?)</span>'
        $title = Get-Text $block 'class="pl-song">\s*<span>(.*?)</span>'
        $played = Get-Text $block 'class="filter-date">(.*?)</div>'
        if (-not $artist -or -not $title -or -not $played.StartsWith($day)) { continue }
        $album = (Get-Text $block 'class="pl-song">\s*<span>.*?</span>(.*?)</div>') -replace '^\|\s*', ''
        [ordered]@{ played = $played; artist = $artist; title = $title; album = $album }
    }
}

if ($Date) {
    if ($Date -notmatch '^\d{4}-\d{2}-\d{2}$') { throw "Date must look like 2026-12-20." }
    $wanted = @($Date)
}
else {
    $zone = try { [TimeZoneInfo]::FindSystemTimeZoneById('America/Los_Angeles') }
            catch { [TimeZoneInfo]::FindSystemTimeZoneById('Pacific Standard Time') }
    $today = [TimeZoneInfo]::ConvertTimeFromUtc([DateTime]::UtcNow, $zone).Date
    $wanted = 0..($Days - 1) | ForEach-Object { $today.AddDays(-$_).ToString('yyyy-MM-dd') }
}

New-Item -ItemType Directory -Force $OutDir | Out-Null
$utf8 = New-Object Text.UTF8Encoding($false)
$full = (Resolve-Path $OutDir).Path

foreach ($day in $wanted) {
    $tracks = @(Get-Tracks $day)
    Write-Host "$day : $($tracks.Count) tracks"
    if (-not $tracks.Count) { continue }   # never replace a saved day with nothing
    $json = ConvertTo-Json -InputObject $tracks -Depth 3 -Compress
    [IO.File]::WriteAllText((Join-Path $full "$day.json"), $json, $utf8)
}

$dates = @(Get-ChildItem $full -Filter '????-??-??.json' | Sort-Object Name -Descending | ForEach-Object { $_.BaseName })
[IO.File]::WriteAllText((Join-Path $full 'index.json'), (ConvertTo-Json -InputObject $dates -Compress), $utf8)
