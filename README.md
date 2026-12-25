# 图印 PDF · InkPlot PDF

**图表清晰，排版专业，一键交付 PDF。**

写完方案，点击一次，直接把笔记变成适合分享和打印的 A4 文档。无需截图、拼图或手动粘贴流程图。

- **图表精美，细节清晰**　Mermaid 图表以矢量方式绘制，放大查看节点、连线和中文标注。
- **长图不拆页**　按纸面空间等比缩放，完整保留判断分支，读图不用来回翻页。
- **专业排版**　分级标题、双色表格、跨页表头和自动页码，让长文档更好读。
- **离线导出**　笔记留在本机。同名文件自动编号，旧版 PDF 也能保留。

### 实际导出效果

![产品评审示例，包含流程图和交付表格](sample.png)

[查看示例笔记](example.md) · [查看矢量 PDF](sample.pdf)

## 使用

1. 安装桌面版 Chrome 或 Edge，使用默认安装位置。系统 Chromium 的常见 Linux 路径也可识别。
2. 在社区插件中搜索并启用 InkPlot PDF。手动安装时把发布附件 main.js 和 manifest.json 放入库的插件目录 diagram-print-pdf 下，然后刷新列表。
3. 在阅读或编辑模式点击左侧下载图标。也可以右键文件列表中的笔记、标签页或编辑区，选择“图印 PDF · 导出为 PDF（含 Mermaid）”。编辑时还可以从命令面板运行“导出当前笔记为 PDF（含 Mermaid）”。
4. PDF 保存在笔记所在目录，遇到同名文件自动编号。图表错误会显示起始行，修正后重新导出。

## 示例

```mermaid
flowchart LR
  A[撰写] --> B{校验通过?}
  B -->|是| C[导出]
  B -->|否| A
```

## 隐私和限制

仅桌面版。调用内置 Mermaid 绘图，启动独立的本地无头浏览器打印静态文档，结束后清理临时文件。插件不上传笔记，无遥测。支持标准 Markdown、库内标准图片链接（PNG、JPEG、GIF、WebP）。不支持远程图片、原始 HTML、双链嵌入、数学公式和第三方动态代码块。特别大的图表会缩小，请放大 PDF 阅读。

## 构建与测试

使用 Node.js 22.14 或更高版本及 npm。依次执行 npm ci、npm run build、node test.cjs。测试需要本机浏览器，使用模拟的库接口验证导出、重名及错误处理。发布附件只需 main.js 和 manifest.json，样式和第三方许可已内嵌。
## Installation and usage

InkPlot PDF exports a Markdown note with vector Mermaid diagrams to a paginated A4 PDF. Install Chrome or Edge in its default location on desktop. Enable InkPlot PDF in Community plugins. Open a note in editing mode and click the download icon. The PDF appears next to your note. Existing files are preserved.

Rendering uses the built-in Mermaid API. The plugin starts a local headless browser with a separate temporary profile and removes temporary print files afterwards. It does not upload notes. Remote images, raw HTML, wiki embeds and third-party code blocks are unsupported.