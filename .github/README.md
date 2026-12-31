# J3 Code

My personal, **unofficial** fork of [T3 Code](https://github.com/pingdotgg/t3code), the open source app that runs Claude Code and Codex on your own subscriptions. Same engine, my interface. This project is not affiliated with, endorsed or maintained by T3 Tools, Inc.

## What's different

- Compact sidebar: one line per thread, status as an icon, archive on hover, empty projects hidden.
- Subchats shown as a tree under the thread that started them.
- One-line composer, with the model, effort and permissions right below it.
- Dark theme, optional glass theme, Phosphor icons, and the images an agent reads shown in the conversation.
- No GitHub star prompt or sign-in screen on first launch.
- A notification when a new T3 Code version is out, with a button to apply it and keep these changes.

## Install

You need a Mac, Node.js 22 or newer, pnpm, Git, and Claude Code or Codex already signed in.

```bash
git clone --filter=blob:none https://github.com/jeremy-prt/j3-code.git
cd j3-code && git remote add upstream https://github.com/pingdotgg/t3code.git
j3/installer.sh
```

The app installs next to T3 Code and keeps its own data in `~/.j3-code`. It starts in English: change the language in Settings > General, and turn on the glass theme in Settings > Appearance. To change or update it, see [j3/README.md](../j3/README.md).

## License

Code under the [MIT](../LICENSE) license, Copyright (c) 2026 T3 Tools Inc. "T3 Code" is a trademark of T3 Tools, Inc.
