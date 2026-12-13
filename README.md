# DevDock

DevDock is a desktop app for managing local development projects. Open a project in your editor,
run saved commands, and see which processes are using local ports.

## Run from source

Install Node.js 22.12 or newer and npm. From the repository root, run

```bash
npm ci
npm run dev
```

The development script starts Electron with hot reload and disables the Electron sandbox.
Use it only with trusted code.

## Work with projects

1. In **Projects**, choose **Add Project** to register an existing folder or **Scan folder** to
   discover projects under a parent directory.
2. Open a project to see its Git status, save notes and quick URLs, or add a named command
   such as `npm run dev`. Commands run in the project folder with your shell permissions.
3. Use **View output** to inspect a command's logs or **Stop** to end it. You can also open
   the folder in VS Code, Zed, or a terminal.

To start a new Electron app, open **Project Starter**, enter a name, and choose a parent directory.
DevDock uses Git to clone [Electron Blueprint](https://github.com/iamgururaj/electron-blueprint).
Git also enables branch, status, and GitHub repository links for existing projects.

**Remove registration** leaves the project folder on disk. **Rename** and **Move** change the
actual folder. **Move project to trash** in Project Starter sends the folder and its contents
to the system trash.

DevDock stores the project list in `projects.json` and each project's commands, URLs, and notes
in `workspace-<id>.json` under Electron's local `userData` directory. These files are plain text.
Keep credentials out of them.

## Inspect ports

Open **Ports** to find a TCP or UDP port and inspect its owning process. Check the process
name and PID before stopping it. Stopping the process affects all ports and work it handles.

Port inspection uses `ss` and `ps` on Linux, `lsof` and `ps` on macOS, and PowerShell on Windows.
On Linux, opening a project terminal also requires `x-terminal-emulator`.

## Development

The React interface lives in `app/`. Typed IPC handlers in `conveyor/modules/` connect it to
Electron and operating system utilities in `lib/main/`.

| Command                  | Purpose                            |
| ------------------------ | ---------------------------------- |
| `npm test`               | Run Vitest                         |
| `npm run typecheck`      | Check main and renderer TypeScript |
| `npm run lint:check`     | Check ESLint rules                 |
| `npm run format:check`   | Check formatting                   |
| `npm run vite:build:app` | Compile the app into `out/`        |
| `npm start`              | Preview the compiled app           |
| `npm run build:unpack`   | Build an unpacked app              |
| `npm run build:win`      | Package for Windows                |
| `npm run build:mac`      | Package for macOS                  |
| `npm run build:linux`    | Package for Linux                  |

The package and Electron Builder product name are still `electron-blueprint`.

## License

[MIT](LICENSE)
