Add-Type -AssemblyName UIAutomationClient
$path=Join-Path $env:TEMP ("amviewer-"+[guid]::NewGuid()+".md")
$chunk=("# 문서`n`n"+("본문입니다. "*18)+"`n`n")*4096
$writer=[IO.StreamWriter]::new($path)
try{for($i=0;$i -lt 110;$i++){$writer.Write($chunk)}}finally{$writer.Dispose()}
$watch=[Diagnostics.Stopwatch]::StartNew()
$p=Start-Process -FilePath .\bin\AMViewer.exe -ArgumentList ('"'+$path+'"') -PassThru
try{
 $filter=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,'문서')
 while($watch.ElapsedMilliseconds -lt 12000){
  $p.Refresh()
  if($p.MainWindowHandle -ne [IntPtr]::Zero){
   $w=[System.Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
   if($w.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$filter)){
    Write-Output "first heading accessible after $($watch.ElapsedMilliseconds) ms"
    break
   }
  }
  Start-Sleep -Milliseconds 25
 }
 Start-Sleep -Seconds 2
 $p.Refresh()
 $p | Select-Object MainWindowTitle,WorkingSet64
 $w.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | Select-Object -Last 7 | ForEach-Object {$_.Current.Name}
}finally{
 if(!$p.HasExited){$p.CloseMainWindow();$p.WaitForExit(4000)}
 if($p.HasExited){Remove-Item -LiteralPath $path}
}
