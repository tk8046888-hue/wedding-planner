$ErrorActionPreference = 'Stop'
$source = @(
 'build.mjs','package.json','package-lock.json','DEPLOY.md','pwa.js','worker.js',
 'cloud.js','sync.mjs','start-cloud.js','test.mjs','firebase.json','firestore.rules','firestore.indexes.json',
 'vercel.demo.json','vercel.buyer.json','vercel.online.json','.gitignore','.vercelignore',
 'page.txt','logic.txt','end.txt','custom.css','responsive.css','personal.js','photo.js',
 'icons.js','script.woff2','cover.png','LICENSE.txt','OFL.txt','Guide.txt','release.ps1','build.ps1'
)
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Write-PlannerArchive([string]$name,[string[]]$files){
 foreach($file in $files){if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw "Missing $file"}}
 Compress-Archive -LiteralPath $files -DestinationPath $name -Force
 $archive=[System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $name))
 try {
  foreach($file in $files){
   $entry=$archive.GetEntry([IO.Path]::GetFileName($file))
   if(!$entry -or $entry.Length -ne (Get-Item -LiteralPath $file).Length){throw "Archive mismatch $file"}
  }
  Write-Output "$name verified $($archive.Entries.Count) files"
 }finally{$archive.Dispose()}
}
Write-PlannerArchive 'Planner-Source.zip' $source
foreach($edition in 'demo','buyer','online'){
 $folder="dist/$edition"
 $files=@('index.html','manifest.webmanifest','sw.js','icon-180.png','icon-192.png','icon-512.png','LICENSE.txt','OFL.txt','vercel.json')
 if($edition -eq 'online'){$files+='cloud.js'}
 $name="Planner-$edition.zip"
 if($edition -eq 'online' -and (Get-Content "$folder/cloud.js" -Raw).Contains('apiKey:""')){$name='Planner-online-setup.zip'}
 Write-PlannerArchive $name ($files | ForEach-Object {"$folder/$_"})
}

