$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root "dist-hostinger"
$stagingDir = Join-Path $outDir "staging"
$zipPath = Join-Path $outDir "thestage1-hostinger-deploy.zip"

if (Test-Path $stagingDir) { Remove-Item -Recurse -Force $stagingDir }
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
New-Item -ItemType Directory -Force -Path $stagingDir | Out-Null

$includeDirs = @("src", "public", "supabase", "scripts", "docs", "tests")
foreach ($d in $includeDirs) {
  $srcPath = Join-Path $root $d
  if (Test-Path $srcPath) {
    Copy-Item -Recurse -Force $srcPath (Join-Path $stagingDir $d)
  }
}

$includeFiles = @(
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "tsconfig.json",
  "postcss.config.mjs",
  "eslint.config.mjs",
  ".nvmrc",
  ".gitignore",
  "README.md",
  "hostinger.env.txt"
)
foreach ($f in $includeFiles) {
  $srcFile = Join-Path $root $f
  if (Test-Path $srcFile) {
    Copy-Item -Force $srcFile (Join-Path $stagingDir $f)
  }
}

Compress-Archive -Path (Join-Path $stagingDir "*") -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -Recurse -Force $stagingDir

$info = Get-Item $zipPath
Write-Output ("CREATED_HOSTINGER_ZIP path={0} sizeKB={1}" -f $info.FullName, [Math]::Round($info.Length / 1024, 1))
