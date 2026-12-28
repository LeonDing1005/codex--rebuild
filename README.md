# Codex 固定版：Windows x64 / Linux x64

固定应用版本 **26.1218.51550**（2026-12-24 获取的官方底包）。Windows Store 包版本为 26.1218.6710.0。此目录是本地修改版本，并非官方发行版。

## 使用

产物在 `out/fixed/`：

- Windows：完整解压 `Codex-fixed-26.1218.51550-windows-x64.zip`，运行 `Codex.exe`，不要只复制 exe。使用解压版，避免微软商店覆盖补丁。
- Ubuntu/Debian x64：`sudo apt install ./Codex-fixed-26.1218.51550-linux-x64.deb`，随后从应用菜单启动 ChatGPT，或运行 `chatgpt`。需要满足官方包列出的依赖；此包不适用于所有 Linux 发行版。
- Linux 包名为 `chatgpt-fixed`，与官方 `chatgpt` 冲突并替换，安装时 apt 会提示相关变更。保留官方文件路径和 AppArmor 集成，不添加官方 APT 更新源。

## 已加入

1. 启用官方内置多语言，默认简体中文；已手动选择的语言优先，可以在设置中更改。
2. 为 API Key 登录开放 Fast 选项的客户端鉴权入口；仍保留模型支持、账号权限和服务端策略限制，不保证所有服务商均支持加速。
3. 关闭应用内所有平台更新开关；Linux 安装脚本不注册自动升级仓库。Windows 采用非 MSIX 的解压包，避开 Store 的包更新。

固定的是本地客户端文件；在线模型、服务端策略和网页内容仍由服务提供方控制。此版本不会跟随官方自动升级；以后升级需重新制作补丁。

## 校验与测试范围

`out/fixed/SHA256SUMS` 列出发布文件的 SHA-256。`*-patches.json` 列出每个修改文件和命中数。每端补丁计数为 i18n=4、默认中文=1、Fast=5、更新开关=15（合计 app.asar 和 webview.asar）。

已对比原始与修改 ASAR 的所有资源：只允许报告中列出的 JS 改动，其余内嵌文件、链接和外置原生模块引用保持不变。修改脚本通过语法解析，并验证 Fast API Key/未知登录方式及更新开关行为。Windows 同步修正 ChatGPT.exe 内嵌的 ASAR 头部校验值；修改后的 exe 不再具备原厂有效数字签名。Linux 运行时没有检出内嵌 ASAR 头部校验值，保留原始可执行文件。

构建宿主为 ARM64 macOS，**尚未完成 Windows/Linux x64 图形界面启动与账号实测**。安装后需要确认应用可启动、界面中文、Fast 可选择及后端接受请求。

## 重建

需要 Node.js 24+、Python 3.9+、curl：

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build:fixed
```

`fixed-sources.lock.json` 固定两端原包版本、下载定位和 SHA-256。每次先验证缓存；缺失时只请求锁定版本，不请求最新版。补丁目标缺失或原包校验不符会停止。微软旧下载链接若已不可用，请恢复 `cache/` 中的原包，构建不会退回其他版本。请离线保存原包、锁文件和最终产物。

修改入口是 `scripts/fixed-patches.cjs`，重打包入口是 `scripts/fixed-asar.cjs`，ASAR 验证是 `scripts/verify-fixed.cjs`，Windows/Linux 外壳打包在 `scripts/fixed-package.py`。不使用旧版的 Mac 转 Linux/替换 CLI 构建路线。上游项目说明保留在 `README.upstream.md`，上游旧同步工作流已停用，CI 只允许手动构建锁定版本。
