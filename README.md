# Folio · macOS、Windows 与 iPad

**Folio 阅读器原作与代码来源**为 [proclus381/folio](https://github.com/proclus381/folio)（[在线体验](https://proclus381.github.io/folio/)）。原项目及其贡献者实现了 3D 书架、纸张与光影、翻页动画、PDF 阅读和批注等核心功能。

**场景与交互参考**来自 [Stripe Press 官网](https://stripe.press/)。[Devin Jacoviello 的发布帖](https://x.com/devinjacoviello/status/2122725822704623925)介绍了他与 Nick Jones（@narrowd）及团队共同打造的网站。本次适配参考了其中的风景切换、立体赏书和手电筒交互。该署名仅指 Stripe Press 网站。

**我做的是非官方 Windows、macOS 和 iPad 适配。** 我没有原创开发 Folio。我在原项目基础上加入了离线桌面封装、EPUB 转换、简体中文界面以及下方的场景和立体赏书功能。这个版本与 Stripe Press 没有官方合作关系。

本仓库保留了原项目截至 [0225c88](https://github.com/proclus381/folio/commit/0225c886afb2362fe3107d01c3c8d606fd5c18b2) 的提交历史。感谢原作者及所有贡献者。

[下载 Windows 或 Mac 版](https://github.com/Zhen-yin0117/folio-macos/releases/latest) · [下载 iPad 测试包](https://raw.githubusercontent.com/Zhen-yin0117/folio-macos/ipad/iPad/Folio-iPad-Start.zip) · [观看 68 秒演示 · 1080p](demo/Folio-Reading.mp4)

演示片在独立书库中使用宗白华的《美学散步》展示阅读功能，部分书脊与封面为示例。安装包不含演示书籍。

## iPad 测试版

适用于 iPadOS 18 及以上，支持触控翻页和 Apple Pencil 批注。此版本通过 Swift Playgrounds 运行。

下载上方测试包，存到「我的 iPad」，在「文件」中轻点 ZIP 解压。用 Swift Playgrounds 打开 `Folio-Start.swiftpm`，点顶部 ▶︎ 运行。看到全屏深绿色启动页后，点「进入书架」。请保留原书并定期导出备份。

[查看 iPad 源码、手势说明与 Xcode 安装方法](https://github.com/Zhen-yin0117/folio-macos/tree/ipad/iPad)

## 桌面版安装与迁移

在上方发布页选择与你的电脑匹配的文件。Windows 安装向导为英文，应用内为简体中文。

| 系统 | 下载文件 | 用法 |
| --- | --- | --- |
| Windows 10 / 11 x64 | `Windows-x64-Setup.exe` 结尾 | 安装到当前用户，在开始菜单打开 Folio。 |
| Windows 10 / 11 x64 | `Windows-x64-Portable.zip` 结尾 | 完整解压到本地文件夹，打开其中的 `Folio.exe`，请保留同目录的文件。 |
| Apple 芯片 Mac | `macOS-arm64.zip` 结尾 | 退出旧版，解压后打开 Folio.app。 |

Windows 程序未签名，Mac 程序采用临时签名、未经 Apple 公证。请确认下载来源并核对发布页的 SHA-256 校验值。GitHub 自动生成的 Source code 压缩包只含源码。

Windows 的两个版本共用 `%APPDATA%\Folio Local` 中的本机书库，免安装版也会在此存储数据。Mac 书库位于 `~/Library/Application Support/Folio Local/`。换设备时，在「设置」的备份区导出 ZIP，把 ZIP 拖到另一台电脑的 Folio 窗口中恢复。两台设备之间不会自动同步。删除应用前建议先导出备份。

## 本地版

- 用 Electron 封装，启动和阅读时无需浏览器、服务器或网络连接。
- 在书架点「＋」或按 Ctrl+O（Mac 为 ⌘O） 导入 PDF 或无 DRM 的 EPUB，在「整理书架」中选择「将文件夹导入为书架」或按 Ctrl+Shift+O（Mac 为 ⇧⌘O） 添加文件夹。也可以直接把书拖到窗口中。
- EPUB 在本机转换为固定排版的 PDF 书页，沿用原版的翻页、书签、高亮与手写工具。复杂格式可能有差异，阅读时不能动态调整字号。请保留原始 EPUB 文件。
- Windows 轻按 Alt 显示菜单栏，F11 切换全屏，Ctrl+F 搜索，Ctrl+Z 撤销，Ctrl+Y 重做。设置中的问号页提供中文手势和快捷键说明。

## 场景与赏书

- 按 L 打开灯光与场景，选择背景、调节雾感或开启随书换景。按左右方括号切换背景。自选图片会在本机保留最近一张，选纯色可恢复原来的墙面。
- 在书架按 V，拖动查看封面、书脊和封底。按 F 开关手电筒，按 I 切换深色书页。
- 可以在灯光菜单中开关翻页声。翻页音效取自本项目演示片中用 Sound 生成的纸张音效。

本机预置风景图来自 Stripe Press 网站，例如 [Nomad Letters 山谷](https://stripe.press/images/backgrounds/Nomad_1_color.jpg)。这些图的权利归各自权利人，源码不包含这些背景图片，普通本地构建不会下载。自行构建时，可将有权使用的 JPG 放入 `assets/views/`，以 `js/views.js` 的场景代号命名（例如 `Nomad_1.jpg`）。构建脚本会生成场景列表。未放入图片时仍可在应用内自选图片。

## 构建

### Windows x64

在 64 位 Windows 上准备 Python 3.12、curl、Inno Setup 6（ISCC 加入 PATH 或安装到默认目录）。在仓库根目录运行：

```powershell
python -m pip install Pillow==11.3.0
python scripts/build-windows.py
```

脚本会下载并校验 Electron 45.8.2 和 rcedit 2.0.0，生成 `dist/Folio`、安装程序及免安装 ZIP。再次构建前请先移走已有的 `dist/Folio`。普通本地构建只包含你放入 assets/views 的场景。正式版工作流会额外校验旧版发布包并复用其中的 23 张场景和预览图。

### macOS

在 Apple 芯片 Mac 上安装 Xcode 命令行工具和 Python 3，在仓库根目录执行以下命令。

```bash
bash scripts/build-mac.sh
open dist/Folio.app
```

首次构建会从 Electron 官方发布页下载 45.8.2 版运行时并校验 SHA-256。构建产物使用本机临时签名，未经 Apple 公证。仓库不包含个人电子书、书库数据。

## 版权与许可

所用上游版本未提供覆盖整个项目的许可证。本仓库保留原作归属和第三方组件的许可文件，不代表原作者授权再分发。第三方组件及字体的许可见 `vendor/` 和 `fonts/`，Electron 的许可随运行时一同打包。
