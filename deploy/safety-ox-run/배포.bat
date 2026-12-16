@echo off
chcp 65001 >nul
rem safety-ox-run 배포: 기존 3종 챌린지 + 안전순찰(patrol) + 점수 규칙
cd /d "%~dp0"
if exist public\patrol rmdir /s /q public\patrol
xcopy /e /i /y "..\..\patrol" "public\patrol" >nul
call firebase deploy --only hosting,firestore:rules --project safety-ox-run
echo.
echo 게임: https://safety-ox-run.web.app/patrol/
echo 식당 TV: https://safety-ox-run.web.app/patrol/tv.html
pause
