# Markdown 渲染全部在前端完成，Go 只提供本地能力

Mermaid 只能在 JS 里渲染，所以 Markdown 解析（markdown-it）、代码高亮和 Mermaid 渲染都放在 WebView 前端。这样标题锚点、**Outline** 和 **Diagram** 懒渲染共用同一棵 DOM。Go 端（MyGo）只负责读文件、监听文件变化、通过自定义协议提供本地图片、处理文件对话框、拖放、“用此程序打开”和 **Session** 持久化。

## Considered Options

- **Go 端用 goldmark 渲染 HTML**：放弃。Mermaid 仍然得在前端二次处理，标题 id 的生成规则也要在两端保持一致。这样就有两条渲染链路。
