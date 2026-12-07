@echo off
set "MOTOR_ROJO_ROOT=%~dp0"
powershell -NoProfile -Command "$r=$env:MOTOR_ROJO_ROOT; $file=Join-Path $r '.local/server.pid'; if(Test-Path -LiteralPath $file){ $taskPid=[int](Get-Content -LiteralPath $file); $proc=Get-CimInstance Win32_Process -Filter ('ProcessId='+$taskPid); if($proc -and $proc.CommandLine.Contains((Join-Path $r 'server.js'))){ Stop-Process -Id $taskPid; Write-Output 'Motor Rojo detenido.' } else { Write-Output 'El servidor no está activo.' } }"
pause
