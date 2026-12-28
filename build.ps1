$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try{
 npm run build
 if($LASTEXITCODE){throw 'JavaScript build failed'}
 windres app.rc -O coff -o resource_windows_amd64.syso
 if($LASTEXITCODE){throw 'Resource build failed'}
 go build -trimpath -tags desktop,production -ldflags '-s -w -H windowsgui' -o bin/AMViewer.exe .
 if($LASTEXITCODE){throw 'Go build failed'}
}finally{Pop-Location}
