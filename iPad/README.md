# Folio · iPad 测试版

适用于 iPadOS 18 及以上。请先导入一份小 PDF 和一本无 DRM 的文字 EPUB，确认手感和保存功能。请始终保留原书，测试阶段不要只在应用内保留重要批注。

## 直接在 iPad 上试用

1. 在 iPad 上安装或更新 Apple 的 Swift Playground（Swift Playgrounds）。
2. [下载 Folio-iPad-Start.zip](https://raw.githubusercontent.com/Zhen-yin0117/folio-macos/ipad/iPad/Folio-iPad-Start.zip)，保存到「我的 iPad」，在「文件」中轻点压缩包解压。
3. 用 Swift Playgrounds 打开 `Folio-Start.swiftpm`。点顶部 ▶︎ 运行，全屏显示深绿色启动页后再点「进入书架」。请勿同时在编辑器预览中进入书架。
4. 预览运行在 Swift Playground 内。需要主屏幕独立图标或长期测试时，建议使用下方 Xcode 工程。两个工程的书库相互独立，迁移前请先备份。

## 用 Xcode 安装到自己的 iPad

1. 在 Mac 上安装支持所用 iPadOS 版本的完整 Xcode，首次启动时安装 iOS 平台支持。在 Xcode 设置的 Apple Accounts 中登录自己的 Apple 账号。
2. 打开完整工程目录内的 Folio.xcodeproj。不要只复制这一个文件，Web、Assets.xcassets 和 Swift 文件都要保留在旁边。
3. 用数据线连接已解锁的 iPad，按提示信任 Mac。在 iPad「设置 → 隐私与安全性 → 开发者模式」中开启，按提示重启并确认。该选项可能在首次与 Xcode 配对后才出现。
4. 选中左侧 Folio 工程 → TARGETS 下的 Folio → Signing & Capabilities，勾选 Automatically manage signing，Team 选自己的 Personal Team。如提示标识符已被占用，把 Bundle Identifier 改为自己的唯一值。之后更新尽量保持 Team 和标识符不变。
5. 顶部运行目标选自己的 iPad，按 ⌘R。若设备提示开发者未受信任，只在「设置 → 通用 → VPN 与设备管理」确认自己的开发者身份。
6. 免费 Personal Team 的描述文件有效期 7 天。到期后重新连接并用同一工程按 ⌘R，先别删除旧应用。删除应用可能清掉本机书库。

## 建议的第一轮测试

- **翻页**　横屏翻开书，慢拖右下角，中途反向松手，再快速左滑。竖屏时检查单页视图和双指缩放。宽高比接近正方形时由阅读器自动决定单页或双页。
- **落笔**　先把手掌放在纸面，再用 Apple Pencil 写字。抬笔稍停后用手指滑动翻页。轻点中央显示工具栏，长按画笔调整颜色与粗细。压力和笔身轻点两下取决于笔的型号和系统设置。
- **手指书写**　在「设置 → Apple Pencil」关闭「仅用 Apple Pencil 书写」，选中笔后可用手指画线。再点一次同一支笔即可放回。
- **保存**　画一条线、加书签，回书架后重新打开，再彻底退出并重开。检查位置和笔迹，旋转屏幕后确认笔迹仍与原文对齐。
- **迁移**　在设置的备份区点导出，选择「存储到‘文件’」。在另一端用恢复按钮选择 ZIP。请勿把私人备份发到公开仓库。
- **排版**　EPUB 在本地排成固定书页，页数和字体可能与电脑版不同。优先通过书库备份迁移已批注的书，避免重新排版。大型图册先在桌面端转换并导出备份，再在 iPad 恢复。
- **离线**　将书下载到「我的 iPad」后打开飞行模式，验证翻页、切换场景和书架整理。若文件来自 iCloud，请先下载到本机。

## 从 GitHub 源码准备工程

在仓库根目录运行 `python3 iPad/prepare.py`，再打开 `iPad/Folio.xcodeproj`。生成 Swift Playground 工程可继续运行 `python3 iPad/playground.py`。源码没有预置风景图。可将有权使用的图片放在 assets/views 目录后重新准备。已打包的本地工程无需运行这些脚本。

应用使用本机回环地址读取内置资源，书籍与笔迹存在 WebKit 的本地数据区。应用无需公网服务器。预览数据可能被重置，请及时导出备份。

阅读器原作与核心代码来自 [proclus381/folio](https://github.com/proclus381/folio)，场景和赏书交互参考 [Stripe Press](https://stripe.press/)。本项目是非官方 iPad 适配。预置风景图来自 Stripe Press，权利归各自权利人，署名不代表再分发授权。

[Apple 真机运行说明](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices) · [开发者模式](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device) · [免费账号限制](https://developer.apple.com/help/account/basics/about-your-developer-account) · [Swift Playground 运行说明](https://support.apple.com/guide/playgrounds-ipad/run-your-app-itc650868b1f/ipados)
