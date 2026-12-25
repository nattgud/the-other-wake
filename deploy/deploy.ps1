# Tests, builds and publishes the game and its co-op relay to the VPS:  .\deploy\deploy.ps1
# Settings are in deploy\deploy.json (not in git), see deploy.example.json.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$cfg = Get-Content (Join-Path $PSScriptRoot 'deploy.json') -Raw | ConvertFrom-Json
$target = "$($cfg.user)@$($cfg.server)"
$sshOpts = @('-i', ($cfg.key -replace '^~', $HOME), '-o', 'BatchMode=yes')

npm test
if ($LASTEXITCODE) { throw 'The tests failed' }
npm run build
if ($LASTEXITCODE) { throw 'The build failed' }

$stage = Join-Path ([IO.Path]::GetTempPath()) ('the-other-wake-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $stage | Out-Null
tar -czf (Join-Path $stage 'app.tar.gz') dist server package.json package-lock.json
if ($LASTEXITCODE) { throw 'Packing failed' }
foreach ($f in 'compose.yaml', 'nginx.conf_the_other_wake', 'remote.sh') {
  $text = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $f)) -replace "`r`n", "`n"
  [IO.File]::WriteAllText((Join-Path $stage $f), $text)
}

$up = '/tmp/the-other-wake-deploy'
ssh @sshOpts $target "rm -rf $up && mkdir $up"
if ($LASTEXITCODE) { throw 'ssh failed' }
scp @sshOpts (Get-ChildItem $stage).FullName "${target}:$up/"
if ($LASTEXITCODE) { throw 'scp failed' }
ssh @sshOpts $target "sh $up/remote.sh $up $($cfg.nginxConf) $($cfg.webroot) $($cfg.owner); rc=`$?; rm -rf $up; exit `$rc"
$code = $LASTEXITCODE
Remove-Item $stage -Recurse -Force
if ($code) { throw "The remote script failed ($code)" }
Write-Host "Published: https://$($cfg.domain)/the-other-wake/"
