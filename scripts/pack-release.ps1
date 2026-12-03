# Assemble allowlisted deliverables without including host or original review materials.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$roots = @(
  "src", "public", "supabase", "tests", "scripts", "docs", "licenses", ".github",
  ".env.example", ".dockerignore", ".editorconfig", ".gitignore", ".prettierignore",
  "package.json", "package-lock.json", "components.json", "tsconfig.json", "vite.config.ts",
  "eslint.config.js", "playwright.config.ts", "README.md", "CHANGELOG.md", "SECURITY.md",
  "THIRD_PARTY_NOTICES.md", "sbom.cdx.json", "Dockerfile"
)

function New-SourceArchive($archiveName, $included) {
  $destination = Join-Path $project $archiveName
  $partial = $destination + ".building"
  $archive = [IO.Compression.ZipFile]::Open($partial, [IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($item in $included) {
      $path = Join-Path $project $item
      $entries = if ((Get-Item -LiteralPath $path).PSIsContainer) {
        Get-ChildItem -LiteralPath $path -File -Recurse -Force
      } else { Get-Item -LiteralPath $path -Force }
      foreach ($entry in $entries) {
        $relative = [IO.Path]::GetRelativePath($project, $entry.FullName).Replace([char]92, [char]47)
        if ($relative -match '(^|/)(node_modules|dist|\.task-runtime|\.git|config)(/|$)' -or
            $entry.Name -match '^\.env(?!\.example$)|\.(zip|log|pdf|exe)$') {
          throw "Unexpected release file: $relative"
        }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
          $archive, $entry.FullName, $relative, [IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
      }
    }
  } finally { $archive.Dispose() }
  [IO.File]::Move($partial, $destination, $true)
  Get-Item -LiteralPath $destination | Select-Object Name, Length
}
New-SourceArchive "MindAura-AI-Production.zip" $roots
if (Test-Path -LiteralPath (Join-Path $project "visual-evidence")) {
  New-SourceArchive "MindAura-AI-Visual-Evidence.zip" @("visual-evidence")
}
