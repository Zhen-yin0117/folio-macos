[Setup]
AppId=local.reader.Folio
AppName=Folio
AppVersion={#Version}
AppPublisher=Folio Desktop
AppPublisherURL=https://github.com/Zhen-yin0117/folio-macos
DefaultDirName={localappdata}\Programs\Folio
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableProgramGroupPage=yes
WizardStyle=modern
UninstallDisplayIcon={app}\Folio.exe
SetupIconFile=..\dist\Folio.ico
OutputDir=..\dist
OutputBaseFilename={#Output}
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked

[Files]
Source: "..\dist\Folio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Folio"; Filename: "{app}\Folio.exe"; AppUserModelID: "local.reader.Folio"
Name: "{autodesktop}\Folio"; Filename: "{app}\Folio.exe"; Tasks: desktopicon; AppUserModelID: "local.reader.Folio"

[Run]
Filename: "{app}\Folio.exe"; Description: "{cm:LaunchProgram,Folio}"; Flags: nowait postinstall skipifsilent
