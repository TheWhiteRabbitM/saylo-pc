; The base installer keeps a copy of itself for an updater, which SayLo does not have.
!macro customInstall
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$LOCALAPPDATA\saylo-desktop-updater"
!macroend
