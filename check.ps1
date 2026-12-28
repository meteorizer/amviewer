Add-Type -AssemblyName UIAutomationClient
$p=Start-Process -FilePath .\bin\AMViewer.exe -ArgumentList '"테스트 문서.md"' -PassThru
try{
 Start-Sleep -Seconds 3
 $p.Refresh()
 $p | Select-Object MainWindowTitle,WorkingSet64
 $w=[System.Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
 $w.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition) | ForEach-Object {$_.Current.Name} | Select-Object -First 45
} finally {if(!$p.HasExited){$p.CloseMainWindow()}}
