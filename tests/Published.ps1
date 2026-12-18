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
    $landingPage=Invoke-WebRequest "$url/" -SkipHttpErrorCheck
    if ($landingPage.StatusCode -ne 200 -or $landingPage.Content -notmatch 'Less waste' -or $landingPage.Content -notmatch 'data-item="Paper"') {
        $detail = [Net.WebUtility]::HtmlDecode(($landingPage.Content -replace '(?s)<style.*?</style>|<[^>]+>',' ' -replace '\s+',' '))
        throw "Homepage failed $($landingPage.StatusCode) $($detail.Substring(0,[Math]::Min(550,$detail.Length)))"
    }
    Invoke-WebRequest "$url/Content/cycle/dhaka.svg" | Out-Null
    $recovery = Invoke-WebRequest "$url/Account/ForgotPassword"
    if (!$env:GITHUB_ACTIONS -or !$env:CYCLE_TEST_SQL) { throw 'Use the disposable CI instance' }
    $email = "$([guid]::NewGuid().ToString('N'))@example.test"
    $password = 'Gc9!' + [guid]::NewGuid().ToString('N')
    foreach ($page in 'Register','Login') {
        $handler = [Net.Http.HttpClientHandler]::new()
        $handler.AllowAutoRedirect = $false
        $client = [Net.Http.HttpClient]::new($handler)
        try {
            $uri = "$url/Account/$page"
            $html = $client.GetStringAsync($uri).GetAwaiter().GetResult()
            $token = [regex]::Match($html,'name="__RequestVerificationToken"[^>]*value="([^"]+)"').Groups[1].Value
            if (!$token -or $html -notmatch 'name="Password"') { throw "Missing $page form" }
            $fields = [Collections.Generic.Dictionary[string,string]]::new()
            $fields.Add('__RequestVerificationToken',$token)
            $fields.Add('Email',$email)
            $fields.Add('Password',$password)
            if ($page -eq 'Register') {
                $fields.Add('FullName','Windows Test Resident')
                $fields.Add('ConfirmPassword',$password)
            }
            $data = [Net.Http.FormUrlEncodedContent]::new($fields)
            $result = $client.PostAsync($uri,$data).GetAwaiter().GetResult()
            if ([int]$result.StatusCode -ne 302 -or !$result.Headers.Contains('Set-Cookie')) {
                throw "$page failed to establish a session ($([int]$result.StatusCode))"
            }
            $cookies = $result.Headers.GetValues('Set-Cookie')
            if (!($cookies -match 'ApplicationCookie=.*secure.*httponly|ApplicationCookie=.*httponly.*secure')) { throw "Missing secure Identity cookie after $page" }
            Write-Output "$page returned a secure Identity cookie"
        } finally { $client.Dispose() }
    }
    $operations = Invoke-WebRequest "$url/Content/cycle/operations.js"
    if ($operations.Content -notmatch 'function operations') { throw 'Missing dispatch controls' }
    if ($recovery.Content -notmatch 'name="Code"' -or $recovery.Content -notmatch '__RequestVerificationToken') { throw 'Missing recovery form' }
    $asset=Invoke-WebRequest "$url/Content/cycle/cycle.js"
    if ($asset.StatusCode -ne 200) { throw 'Missing browser script' }
    Write-Output 'IIS Express served the MVC staff form, anti-forgery field and pickup script'
} finally {
    if (!$process.HasExited) { $process.Kill() }
}
