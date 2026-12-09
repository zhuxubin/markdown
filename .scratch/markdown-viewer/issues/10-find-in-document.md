# 10: 文档内查找 Cmd+F

**What to build:** 按 Cmd+F 打开查找栏，在 **Active Document** 中查找关键词，高亮所有匹配并显示匹配数，可以在匹配之间跳转。

**Blocked by:** 01

**Status:** done

- [ ] Cmd+F 打开查找栏，焦点在输入框；Esc 关闭查找栏，并清除所有高亮 (needs manual check)
- [x] 输入关键词后，高亮内容区中所有不区分大小写的匹配，并显示“第 n / 共 m 个”
- [x] Enter 跳到下一个匹配，Shift+Enter 跳到上一个，界面上也有对应按钮；到末尾后循环回开头；当前匹配有区别于其他匹配的高亮，并滚动到可见位置
- [x] 不在 Diagram 的 SVG 内部查找，不破坏 Diagram 和代码高亮的结构
- [ ] 切换 Active Document 或文档自动刷新后，查找结果重新计算 (needs manual check)
