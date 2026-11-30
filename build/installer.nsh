; Cubiq Browser – Zusätze für das Windows-Setup (electron-builder bindet diese Datei automatisch ein).
; Trägt den Browser bei Windows als Browser ein, damit er unter
; „Einstellungen → Apps → Standard-Apps“ auswählbar ist. Als Standard festlegen muss ihn der Nutzer dort selbst –
; das erlaubt Windows keinem Programm von sich aus.

!macro customInstall
  ; Browser-Eintrag (Startmenü-Internet-Client)
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser" "" "Cubiq Browser"
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'

  ; Was der Browser öffnen kann
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities" "ApplicationName" "Cubiq Browser"
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities" "ApplicationDescription" "Cubiq Browser – einfach, schnell, privat."
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities" "ApplicationIcon" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities\URLAssociations" "http" "CubiqBrowserURL"
  WriteRegStr SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities\URLAssociations" "https" "CubiqBrowserURL"
  WriteRegStr SHCTX "Software\RegisteredApplications" "CubiqBrowser" "Software\Clients\StartMenuInternet\CubiqBrowser\Capabilities"

  ; Wie Adressen an den Browser übergeben werden
  WriteRegStr SHCTX "Software\Classes\CubiqBrowserURL" "" "Cubiq Browser"
  WriteRegStr SHCTX "Software\Classes\CubiqBrowserURL" "FriendlyTypeName" "Cubiq Browser"
  WriteRegStr SHCTX "Software\Classes\CubiqBrowserURL" "URL Protocol" ""
  WriteRegStr SHCTX "Software\Classes\CubiqBrowserURL\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr SHCTX "Software\Classes\CubiqBrowserURL\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
!macroend

!macro customUnInstall
  DeleteRegKey SHCTX "Software\Clients\StartMenuInternet\CubiqBrowser"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "CubiqBrowser"
  DeleteRegKey SHCTX "Software\Classes\CubiqBrowserURL"
!macroend
