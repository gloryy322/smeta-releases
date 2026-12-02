param(
    [string]$SdkPath = 'D:/GPT/tv-tools/android-sdk',
    [string]$JdkPath = 'D:/GPT/tv-tools/jdk/jdk-17.0.21+9'
)
$ErrorActionPreference='Stop'
$projectPath=Split-Path -Parent $PSScriptRoot
$manifestXml=[xml](Get-Content -LiteralPath (Join-Path $PSScriptRoot 'AndroidManifest.xml') -Raw)
$appVersion=[string]$manifestXml.manifest.versionName
if($appVersion -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid app version'}
$apkName="Smeta-$appVersion.apk"
$buildPath=Join-Path $PSScriptRoot 'build'
$classesPath=Join-Path $buildPath 'classes'
$dexPath=Join-Path $buildPath 'dex'
$signingPath=Join-Path $PSScriptRoot '.signing'
$outputPath=Join-Path $projectPath 'output/android'
$toolsPath=Join-Path $SdkPath 'build-tools/34.0.0'
$androidJar=Join-Path $SdkPath 'platforms/android-25/android.jar'
$javaExe=Join-Path $JdkPath 'bin/java.exe'
$javacExe=Join-Path $JdkPath 'bin/javac.exe'
$jarExe=Join-Path $JdkPath 'bin/jar.exe'
$keytoolExe=Join-Path $JdkPath 'bin/keytool.exe'
foreach($file in @($androidJar,$javaExe,$javacExe,$jarExe,$keytoolExe,(Join-Path $toolsPath 'aapt.exe'),(Join-Path $toolsPath 'zipalign.exe'))){if(-not(Test-Path -LiteralPath $file)){throw "Missing build tool: $file"}}
foreach($dir in @($buildPath,$classesPath,$dexPath,$signingPath,$outputPath)){New-Item -ItemType Directory -Path $dir -Force | Out-Null}
function Check-Native([string]$stage){if($LASTEXITCODE -ne 0){throw "$stage failed ($LASTEXITCODE)"}}
Push-Location $projectPath
try {
    & node scripts/build.mjs
    Check-Native 'Build web assets'
    & node scripts/stage-android.mjs
    Check-Native 'Stage Android assets'
    $sourceFiles=@(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src') -Recurse -Filter '*.java' | ForEach-Object {$_.FullName})
    & $javacExe -source 8 -target 8 -bootclasspath $androidJar -encoding UTF-8 -d $classesPath $sourceFiles
    Check-Native 'Compile Java'
    $classesJar=Join-Path $buildPath 'classes.jar'
    & $jarExe cf $classesJar -C $classesPath .
    Check-Native 'Package classes'
    & $javaExe -cp (Join-Path $toolsPath 'lib/d8.jar') com.android.tools.r8.D8 --lib $androidJar --min-api 26 --output $dexPath $classesJar
    Check-Native 'Compile Android DEX'
    $unsignedApk=Join-Path $buildPath 'smeta-unsigned.apk'
    & (Join-Path $toolsPath 'aapt.exe') package -f -M (Join-Path $PSScriptRoot 'AndroidManifest.xml') -S (Join-Path $PSScriptRoot 'res') -A (Join-Path $PSScriptRoot 'assets') -I $androidJar -F $unsignedApk
    Check-Native 'Package Android resources'
    & $jarExe uf $unsignedApk -C $dexPath classes.dex
    Check-Native 'Add DEX'
    $alignedApk=Join-Path $buildPath 'smeta-aligned.apk'
    & (Join-Path $toolsPath 'zipalign.exe') -f -p 4 $unsignedApk $alignedApk
    Check-Native 'Align APK'
    $keystore=Join-Path $signingPath 'smeta-release.p12'
    $passwordFile=Join-Path $signingPath 'keystore-password.txt'
    if(-not(Test-Path -LiteralPath $keystore) -or -not(Test-Path -LiteralPath $passwordFile)){throw 'Signing key or password is missing. Restore android/.signing from a secure backup before building an update.'}
    $apk=Join-Path $outputPath $apkName
    & $javaExe -jar (Join-Path $toolsPath 'lib/apksigner.jar') sign --ks $keystore --ks-key-alias smeta-release --ks-pass "file:$passwordFile" --out $apk $alignedApk
    Check-Native 'Sign APK'
    & $javaExe -jar (Join-Path $toolsPath 'lib/apksigner.jar') verify --verbose --min-sdk-version 26 $apk
    Check-Native 'Verify APK signature'
    & (Join-Path $toolsPath 'zipalign.exe') -c -p 4 $apk
    Check-Native 'Verify APK alignment'
    $hash=(Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText((Join-Path $outputPath "Smeta-$appVersion.sha256"),"$hash  $apkName`n",[Text.UTF8Encoding]::new($false))
    $update = [ordered]@{
        packageName = [string]$manifestXml.manifest.package
        versionName = $appVersion
        versionCode = [int]$manifestXml.manifest.versionCode
    }
    [IO.File]::WriteAllText((Join-Path $outputPath 'update.json'),($update | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
    Write-Output "APK ready: $apk"
    Write-Output "SHA256: $hash"
} finally {Pop-Location}
