# 外观由 Go 持有，经 mygo.Theme.SetSource 切换原生主题

用户在 View › Appearance 中选择 System、Light 或 Dark。这个 **Appearance** 存在用户数据目录的独立 `settings.json` 里，由 Go 读写：启动时在创建窗口之前（`WhenReady` 内）读出并调用 `mygo.Theme.SetSource`，之后点选菜单项立即生效并写盘。这样原生标题栏、菜单、窗口底色和 WebView 内容一起切换，启动时窗口底色也不会先闪一下系统主题。页面不需要知道当前的 Appearance，仍只响应 `prefers-color-scheme`：现有 `src/theme/theme.ts` 据此更新 `<html data-theme>`，**Diagram** 同步重新渲染。

## Considered Options

- **前端用 `data-theme` 覆盖**：放弃。内容区能切，但原生标题栏、菜单和窗口底色仍跟随系统；系统是浅色而用户选深色时会出现亮标题栏配暗内容，启动瞬间还会闪一下亮色。
- **把 Appearance 并进 `session.json`**：放弃。**Session** 是文档列表、当前文档和布局的恢复数据，页面每次快照都会保存整个 Session；Appearance 是持久的应用偏好，放独立文件可避免退出的最后一次 Session flush 与 Go 写偏好互相覆盖。
- **只在页面内提供切换控件**：放弃。没有设置页的情况下，原生菜单栏是桌面应用的常规位置，也免去阅读区多出一组控件。
