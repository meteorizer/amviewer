$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path "$PSScriptRoot\bin\AMViewer.exe").Path
$prog = 'AMViewer.Markdown'
$classes = 'HKCU:\Software\Classes'
$cap = 'HKCU:\Software\AMViewer\Capabilities'
function Set-ViewerValue($key,$name,$value){
 if (!(Test-Path -LiteralPath $key)){ New-Item -Path $key -Force | Out-Null }
 if ($name){New-ItemProperty -LiteralPath $key -Name $name -Value $value -PropertyType String -Force | Out-Null}
 else{Set-Item -LiteralPath $key -Value $value}
}
Set-ViewerValue "$classes\$prog" '' 'Markdown document'
Set-ViewerValue "$classes\$prog\shell\open\command" '' ('"'+$exe+'" "%1"')
Set-ViewerValue "$classes\$prog\DefaultIcon" '' ('"'+$exe+'",0')
Set-ViewerValue $cap 'ApplicationName' 'AMViewer'
Set-ViewerValue $cap 'ApplicationDescription' 'Read-only Markdown viewer'
foreach($ext in '.md','.markdown','.mkd','.mdown','.mdwn','.mdtxt'){
 Set-ViewerValue "$cap\FileAssociations" $ext $prog
 Set-ViewerValue "$classes\$ext\OpenWithProgids" $prog ''
}
Set-ViewerValue 'HKCU:\Software\RegisteredApplications' 'AMViewer' 'Software\AMViewer\Capabilities'
Start-Process 'ms-settings:defaultapps'
