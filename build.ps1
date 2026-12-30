$html = (Get-Content page.txt -Raw)+(Get-Content logic.txt -Raw)+(Get-Content photo.js -Raw)+(Get-Content personal.js -Raw)+(Get-Content end.txt -Raw)
$html = $html.Replace('</style>',(Get-Content custom.css -Raw)+(Get-Content responsive.css -Raw)+'</style>').Replace('ICONSJS',(Get-Content icons.js -Raw)).Replace('FONTDATA',[Convert]::ToBase64String([IO.File]::ReadAllBytes("$pwd/script.woff2"))).Replace('PHOTO',[Convert]::ToBase64String([IO.File]::ReadAllBytes("$pwd/cover.png")))
$html | Set-Content index.html -Encoding UTF8



