# Folio · macOS 本地版

**原作者是 [proclus381](https://github.com/proclus381)。** 这个项目基于 [proclus381/folio](https://github.com/proclus381/folio)，可在[原作者的网站](https://proclus381.github.io/folio/)体验网页版。

我没有原创开发 Folio。这里的核心代码、视觉设计、3D 书架、纸张与光影、翻页动画、PDF 阅读和批注功能均来自原项目及其贡献者。我的工作是将网页版适配为独立运行的 Mac 应用，并在此基础上加入 EPUB 导入和简体中文界面。这是个人维护的非官方版本。

本仓库保留了原项目截至 [0225c88](https://github.com/proclus381/folio/commit/0225c886afb2362fe3107d01c3c8d606fd5c18b2) 的提交历史。感谢原作者及所有贡献者。

## 本地版

- 用 Electron 封装，启动和阅读时无需浏览器、服务器或网络连接。
- 按 ⌘O 导入 PDF 或无 DRM 的 EPUB，按 ⇧⌘O 添加文件夹。也可以直接把书拖到窗口中。
- EPUB 在本机转换为固定排版的 PDF 书页，沿用原版的翻页、书签、高亮与手写工具。复杂格式可能有差异，阅读时不能动态调整字号。请保留原始 EPUB 文件。
- 书库、进度和批注保存在本机的 `~/Library/Application Support/Folio Local/`。设置中的问号页提供中文手势和快捷键说明。

## 构建

在 Apple 芯片 Mac 上安装 Xcode 命令行工具和 Python 3，在仓库根目录执行以下命令。

```bash
bash scripts/build-mac.sh
open dist/Folio.app
```

首次构建会从 Electron 官方发布页下载 45.8.2 版运行时并校验 SHA-256。构建产物使用本机临时签名，未经 Apple 公证。仓库不包含个人电子书、书库数据、演示视频或预编译应用。

## 版权与许可

所用上游版本未提供覆盖整个项目的许可证。本仓库保留原作归属和第三方组件的许可文件，不代表原作者授权再分发。第三方组件及字体的许可见 `vendor/` 和 `fonts/`，Electron 的许可随运行时一同打包。
