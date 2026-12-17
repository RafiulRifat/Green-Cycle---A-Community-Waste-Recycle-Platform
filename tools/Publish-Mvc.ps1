param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
$path = [IO.Path]::GetFullPath($Destination)
if (Test-Path -LiteralPath $path) { throw "Choose a new output folder" }
$project = Join-Path $PSScriptRoot '../Green Cycle/Green Cycle.csproj'
& msbuild $project /p:Configuration=Release /p:DeployOnBuild=true /p:DeployDefaultTarget=WebPublish /p:WebPublishMethod=FileSystem "/p:PublishUrl=$path" /verbosity:minimal
if ($LASTEXITCODE) { throw 'MVC publishing failed' }
foreach ($file in 'Web.config','bin/Green Cycle.dll','Views/Cycle/Index.cshtml','Views/Account/Staff.cshtml','Content/cycle/cycle.js','Content/cycle/cycle.css','Content/cycle/truck.svg','Global.asax') {
    if (!(Test-Path -LiteralPath (Join-Path $path $file))) { throw "Missing $file" }
}
$configPath = Join-Path $path 'Web.config'
[xml]$config = Get-Content $configPath -Raw
foreach ($entry in $config.configuration.appSettings.add) {
    if ($entry.key -like 'GoogleClient*') { $entry.value = '' }
}
foreach ($db in $config.configuration.connectionStrings.add) {
    if ($db.connectionString -notmatch 'LocalDb' -or $db.connectionString -match 'Password=|PWD=') { throw 'Expected local development connections only' }
}
$config.configuration.'system.web'.compilation.SetAttribute('debug','false')
$config.Save($configPath)
Write-Output "MVC package ready at $path"
