# pi-upload

Pi extension that adds `/upload` and `/attach` for Windows file picking.

When used inside Pi, the command opens a native Windows file picker and inserts the selected file path into the Pi editor without submitting the message.

Example inserted text:

```text
G:\SS\Screenshot_3.jpg
```

Pi will not respond until you press Enter yourself.

## Install

### Option 1: PowerShell Installer

1. Download or clone this repository.
2. Open PowerShell in the repository folder.
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

4. Restart Pi.
5. In Pi, run:

```text
/attach
```

or:

```text
/upload
```

### Option 2: Manual Install

Copy `index.ts` to:

```text
%USERPROFILE%\.pi\agent\extensions\pi-file-upload.ts
```

Then restart Pi.

## Notes

- Windows only for the native file picker.
- Multiple files are supported; each selected path is inserted on its own line.
- The command only inserts paths into the editor. It does not automatically submit to the model.
