param([string]$Site)
$ErrorActionPreference='Stop'
$Site = (Get-Item -LiteralPath $Site).FullName
$exe = "$env:ProgramFiles/IIS Express/iisexpress.exe"
if (!(Test-Path $exe)) { throw 'IIS Express not installed' }
$process = Start-Process -FilePath $exe -ArgumentList "/path:`"$Site`" /port:51234" -WindowStyle Hidden -PassThru
try {
    Start-Sleep -Seconds 4
    $url='http://localhost:51234'
    $response=Invoke-WebRequest "$url/Account/Staff" -SkipHttpErrorCheck
    if ($response.StatusCode -ne 200 -or $response.Content -notmatch 'Create your staff account' -or $response.Content -notmatch '__RequestVerificationToken') {
        $title=[regex]::Match($response.Content,'<title>(.*?)</title>').Groups[1].Value
        $detail = [Net.WebUtility]::HtmlDecode(($response.Content -replace '(?s)<style.*?</style>|<[^>]+>',' ' -replace '\s+',' '))
        if ($detail -match '(?i)(Error Code 0x.{1,300}|Compiler Error Message:.{1,250}|Exception Details:.{1,250})') { Write-Output $Matches[1] }
        throw "Staff setup failed $($response.StatusCode) $title"
    }
    $recovery = Invoke-WebRequest "$url/Account/ForgotPassword"
    if ($recovery.Content -notmatch 'name="Code"' -or $recovery.Content -notmatch '__RequestVerificationToken') { throw 'Missing recovery form' }
    $asset=Invoke-WebRequest "$url/Content/cycle/cycle.js"
    if ($asset.StatusCode -ne 200) { throw 'Missing browser script' }
    Write-Output 'IIS Express served the MVC staff form, anti-forgery field and pickup script'
} finally {
    if (!$process.HasExited) { $process.Kill() }
}
