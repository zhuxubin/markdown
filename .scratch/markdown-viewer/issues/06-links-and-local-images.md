# 06: 链接与本地图片

**What to build:** 文档里用相对路径（包括 `../`）或绝对路径引用的本地图片能正常显示。`#锚点` 在当前文档内跳转；`./b.md#锚点` 打开 b、设为 **Active Document** 并跳到锚点；链接指向的文件不存在时提示；外部链接用系统浏览器打开。

**Blocked by:** 02, 05

**Status:** done

- [x] Go 端注册了本地图片的自定义协议：按绝对路径读取文件，只放行图片扩展名（png、jpg、jpeg、gif、svg、webp、bmp、ico、avif），非图片返回 403，文件不存在返回 404（有 `go test` 覆盖）
- [x] 渲染管线把相对路径和绝对路径的图片改写为协议 URL，`http(s)` 和 `data:` 图片不改写（有测试覆盖）
- [x] 渲染管线把链接标记为三类：文档内锚点、本地 `.md`（含可选的锚点）、外部链接（有测试覆盖）
- [ ] 点击 `#锚点` 时，在当前文档内平滑滚动到对应标题 (needs manual check)
- [ ] 点击本地 `.md` 链接时，如果文件存在，就在本程序中打开（已打开则切换过去），渲染完成后滚动到锚点 (needs manual check)
- [ ] 本地 `.md` 链接指向的文件不存在时，显示提示，不加进 Document List (needs manual check)
- [ ] `http(s)` 和 `mailto:` 链接用系统默认程序打开，WebView 本身不会跳转离开 (needs manual check)
