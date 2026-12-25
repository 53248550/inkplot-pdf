# Diagram Print PDF

在桌面版 Obsidian 里将当前 Markdown 笔记保存为 A4 PDF。流程图使用本地 Mermaid 绘制为矢量图，按页面可用空间等比缩放。跨页表格重复表头，页脚显示页码。

## 使用

1. 安装桌面版 Chrome 或 Edge，使用默认安装位置。系统 Chromium 的常见 Linux 路径也可识别。
2. 在社区插件中启用 Diagram Print PDF。手动安装时把发布附件 main.js 和 manifest.json 放入库的插件目录 diagram-print-pdf 下，然后刷新列表。
3. 在编辑模式打开笔记，点击左侧下载图标或从命令面板运行“导出当前笔记为 PDF（含 Mermaid）”。
4. PDF 保存在笔记所在目录，遇到同名文件自动编号。图表错误会显示起始行，修正后重新导出。

## 示例

```mermaid
flowchart LR
  A[撰写] --> B{校验通过?}
  B -->|是| C[导出]
  B -->|否| A
```

## 隐私和限制

仅桌面版。每次导出使用 Puppeteer 启动独立的无头浏览器进程，离线排版后关闭。插件不上传笔记，无遥测。支持标准 Markdown、库内标准图片链接（PNG、JPEG、GIF、WebP）。不支持远程图片、原始 HTML、双链嵌入、数学公式和第三方动态代码块。特别大的图表会缩小，请放大 PDF 阅读。

## 构建与测试

使用 Node.js 22.14 或更高版本及 npm。依次执行 npm ci、npm run build、node test.cjs。测试需要本机浏览器，使用模拟的库接口验证导出、重名及错误处理。发布附件只需 main.js 和 manifest.json，样式和第三方许可已内嵌。