# 03: 代码高亮、front-matter 与 HTML 净化

**What to build:** 内容区的代码块按语言高亮显示；文件开头的 YAML front-matter 不显示；内嵌 HTML 正常渲染，但脚本和事件属性会被去掉。

**Blocked by:** 01

**Status:** done

- [x] 用 Shiki 高亮带语言标注的代码块；未知语言或没有标注语言时，按纯文本显示，不报错
- [ ] 高亮主题有亮色和暗色两套（这里先做好接口，跟随系统切换在 09 号任务完成） (needs manual check)
- [x] front-matter 被剥离，不出现在渲染结果中
- [x] 内嵌 HTML（如 `<details>`、`<kbd>`、`<img>`）正常显示；`<script>`、`on*` 事件属性和 `javascript:` 链接被 DOMPurify 去掉
- [x] 渲染管线的测试覆盖：front-matter 剥离、脚本净化、代码块输出包含高亮结构
