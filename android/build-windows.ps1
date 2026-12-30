# PowerShell 7 on Windows. Never put the signing folder inside the repository.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Vault,
    [Parameter(Mandatory)][string]$Out,
    [switch]$Initialize
)
$ErrorActionPreference='Stop'
if(-not $IsWindows) {throw 'Windows current-user DPAPI is required for this helper.'}
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dir=[IO.Path]::GetFullPath($Vault,$PWD.Path)
if($dir -eq $project -or $dir.StartsWith($project+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Use a private directory outside the project.'}
$store=Join-Path $dir 'qingzhou-release.p12'
$seal=Join-Path $dir 'windows-user.dpapi'
$pin=Join-Path $dir 'certificate.sha256'
$purpose=[Text.Encoding]::UTF8.GetBytes('cn.qingzhou.studyplanner/release')
$level=[Security.Cryptography.DataProtectionScope]::CurrentUser
$env:QZ_KEY_ALIAS='qingzhou'
$env:QZ_KEYSTORE=$store
$release=[IO.Path]::GetFullPath($Out,$PWD.Path)
if(Test-Path -LiteralPath $release){throw 'Provide a new APK path.'}
try {
    if($Initialize){
        if(Test-Path -LiteralPath $dir){throw 'Refusing to replace an existing signing directory.'}
        $keytool=Join-Path $env:JAVA_HOME 'bin/keytool.exe'
        if(!(Test-Path -LiteralPath $keytool)){throw 'Check JAVA_HOME.'}
        [void][IO.Directory]::CreateDirectory($dir)
        $noise=[Security.Cryptography.RandomNumberGenerator]::GetBytes(40)
        $password=[Convert]::ToHexString($noise)
        $protected=[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($password),$purpose,$level)
        [IO.File]::WriteAllBytes($seal,$protected)
        $env:QZ_STORE_PASSWORD=$password
        & $keytool -genkeypair -alias qingzhou -storetype PKCS12 -keyalg RSA -keysize 3072 -sigalg SHA256withRSA -validity 14500 -keystore $store -storepass:env QZ_STORE_PASSWORD -dname 'CN=Qingzhou Study Planner' -noprompt
        if($LASTEXITCODE -ne 0){throw 'Android key generation failed.'}
    }else{
        $protected=[IO.File]::ReadAllBytes($seal)
        $bytes=[Security.Cryptography.ProtectedData]::Unprotect($protected,$purpose,$level)
        $env:QZ_STORE_PASSWORD=[Text.Encoding]::UTF8.GetString($bytes)
    }
    if(Test-Path -LiteralPath $pin){$env:QZ_EXPECT_CERT=[IO.File]::ReadAllText($pin).Trim()}
    $report=& python -X utf8 (Join-Path $PSScriptRoot 'build.py') --out $release
    if($LASTEXITCODE -ne 0){throw 'Android build failed.'}
    $report | Write-Output
    $cert=$report | Where-Object {$_ -match '^Certificate SHA256: [a-fA-F0-9]{64}$'}
    if(!$cert){throw 'Certificate check failed.'}
    if(!(Test-Path -LiteralPath $pin)){[IO.File]::WriteAllText($pin,$cert.Split(' ')[-1])}
} finally {
    $env:QZ_STORE_PASSWORD=$null
    $env:QZ_KEYSTORE=$null
    $env:QZ_EXPECT_CERT=$null
    $env:QZ_KEY_ALIAS=$null
    $password=$null
    if($bytes){[Array]::Clear($bytes,0,$bytes.Length)}
    if($noise){[Array]::Clear($noise,0,$noise.Length)}
}
