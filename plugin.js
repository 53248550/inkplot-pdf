const {Plugin, Notice, MarkdownView} = require("obsidian");
const {launch} = require("puppeteer-core");
const Markdown = require("markdown-it");
const css = require("./print.css");
const engine = MERMAID_SOURCE;
const {existsSync} = require("node:fs");
const path = require("node:path");

// 程序路径只取系统常见安装位置，笔记内容不能指定可执行程序或命令行参数。
function browserFile() {
  const dirs = ["ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"].map(k=>process.env[k]).filter(Boolean);
  const files = dirs.flatMap(dir=>["Microsoft/Edge/Application/msedge.exe","Google/Chrome/Application/chrome.exe"].map(f=>path.join(dir,f)));
  files.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge","/usr/bin/chromium","/usr/bin/google-chrome","/usr/bin/microsoft-edge");
  const file = files.find(existsSync);
  if(!file) throw Error("请先安装桌面版 Edge 或 Chrome。");
  return file;
}

// 解析围栏而非替换整篇文本，保留示例代码、嵌套列表和出错行号。
async function prepare(app,file,text) {
  const parser = new Markdown({html:false});
  const diagrams = [];
  const standard = parser.renderer.rules.fence;
  parser.renderer.rules.fence = (tokens,i,...rest)=>{
    const block=tokens[i];
    if(block.info.trim().toLowerCase()!=="mermaid") return standard(tokens,i,...rest);
    const id=diagrams.push({source:block.content,line:block.map[0]+1})-1;
    return '<figure id="diagram-'+id+'"></figure>';
  };
  const tokens=parser.parse(text,{});
  // 图片仅从当前库读取；不将远程地址交给浏览器，避免联网或泄露笔记内容。
  for(const row of tokens) for(const token of row.children||[]) {
    if(token.type!=="image") continue;
    const link=decodeURIComponent(token.attrGet("src"));
    const image=app.metadataCache.getFirstLinkpathDest(link,file.path);
    if(!image || !/^(png|gif|jpe?g|webp)$/i.test(image.extension)) throw Error("需要库内位图："+link);
    const bytes=await app.vault.readBinary(image);
    token.attrSet("src","data:image/"+image.extension.toLowerCase().replace("jpg","jpeg")+";base64,"+Buffer.from(bytes).toString("base64"));
  }
  return {body:parser.renderer.render(tokens,parser.options,{}),diagrams};
}

async function printNote(note) {
  const browser=await launch({executablePath:browserFile(),headless:true,pipe:true,
    handleSIGINT:false,handleSIGHUP:false,handleSIGTERM:false});
  try {
    const page=await browser.newPage();
    await page.setOfflineMode(true);
    await page.emulateMediaType("print");
    const policy="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'";
    await page.setContent('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style><body>'+note.body+'</body>');
    if(note.diagrams.length) {
      await page.addScriptTag({content:engine});
      await page.evaluate(()=>window.mermaid.initialize({securityLevel:"strict",startOnLoad:false,flowchart:{htmlLabels:false,rankSpacing:30}}));
    }
    // 在独立离线页面顺序绘图。以实际矢量尺寸等比缩放，给 A4 页边距和页码留白。
    for(const [id,diagram] of note.diagrams.entries()) {
      try {
        await page.evaluate(async(index,source)=>{
          const container=document.getElementById("diagram-"+index);
          const output=await window.mermaid.render("vector"+index,source);
          const doc=new DOMParser().parseFromString(output.svg,"image/svg+xml");
          const svg=doc.documentElement;
          if(svg.localName!=="svg" || svg.querySelector(".error-icon")) throw Error("图形解析失败");
          container.replaceChildren(document.adoptNode(svg));
          const box=svg.viewBox.baseVal;
          if(!(box.width>0 && box.height>0)) throw Error("图形尺寸无效");
          const ratio=Math.min(178/box.width,236/box.height,0.36);
          svg.style.maxWidth="none";
          svg.style.width=box.width*ratio+"mm";
          svg.style.height=box.height*ratio+"mm";
        },id,diagram.source);
      } catch(error) { throw Error("第 "+diagram.line+" 行 Mermaid 绘制失败："+error.message.slice(0,160)); }
    }
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all([...document.images].map(image=>image.decode()));
    });
    return await page.pdf({format:"A4",printBackground:true,displayHeaderFooter:true,
      margin:{top:"15mm",bottom:"18mm",left:"15mm",right:"15mm"},
      headerTemplate:"<span></span>",footerTemplate:'<div style="font-size:10px;width:100%;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'});
  } finally {await browser.close();}
}

module.exports=class DiagramPrint extends Plugin {
  onload(){
    this.addCommand({id:"export-current",name:"导出当前笔记为 PDF（含 Mermaid）",
      editorCallback:(editor,view)=>this.exportNote(view.file,editor.getValue())});
    this.addRibbonIcon("file-down","图印 PDF · 导出笔记为 PDF（含 Mermaid）",()=>{
      const view=this.app.workspace.getActiveViewOfType(MarkdownView);
      if(view) void this.exportNote(view.file,view.getViewData());
      else new Notice("请先打开 Markdown 笔记。");
    });
  }
  async exportNote(file,text){
    if(!file || this.busy) return;
    this.busy=true;
    const status=new Notice("正在排版并绘制图表…",0);
    try {
      const note=await prepare(this.app,file,text);
      const data=await printNote(note);
      // 全部绘制完成才创建文件。旧 PDF 即使由其他应用生成也始终保留。
      const base=file.path.slice(0,-3);
      let target=base+".pdf";
      for(let i=2;await this.app.vault.adapter.exists(target);i++) target=base+" ("+i+").pdf";
      await this.app.vault.createBinary(target,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
      new Notice("已导出 "+note.diagrams.length+" 张图表 · "+target,9000);
    } catch(error){new Notice("导出失败："+error.message,12000);}
    finally {status.hide();this.busy=false;}
  }
};