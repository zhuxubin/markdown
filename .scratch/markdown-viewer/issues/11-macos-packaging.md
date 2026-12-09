# 11: macOS 打包与文件关联

**What to build:** 用 `mygo build` 生成 macOS 的 `.app` 和 DMG，并把程序声明为 `.md` 和 `.markdown` 文件的打开方式。安装后，在 Finder 里双击或“用此程序打开”就能用本程序查看。

**Blocked by:** 02

**Status:** done

- [x] `mygo.config.ts` 配置了应用名、bundle id 和图标，并声明了 `fileAssociations`（扩展名为 `md`、`markdown`）
- [x] `mygo build` 生成可以运行的 `.app` 和 DMG；`mygo doctor` 没有报错
- [ ] 手动验收：安装后，Finder 右键“打开方式”中出现本程序；双击 `.md` 能打开；程序运行时再从 Finder 打开文件，会加进已有窗口 (needs manual check)
- [ ] 生产构建下，本地图片协议和所有功能与开发模式一致 (needs manual check)
- [x] README 中写清楚开发、测试和打包的命令
