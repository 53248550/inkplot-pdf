const {Plugin, Notice} = require("obsidian");
const {loadMermaid}=require("obsidian");
const {randomUUID}=require("node:crypto");
const {tmpdir}=require("node:os");
const {pathToFileURL}=require("node:url");
const files=require("node:fs/promises");
const run=require("node:util").promisify(require("node:child_process").execFile);
const Markdown = require("markdown-it");
const css = require("./print.css");

const {existsSync} = require("node:fs");
const path = require("node:path");

// 程序路径只取系统常见安装位置，笔记内容不能指定可执行程序或命令行参数。
function browserFile() {
  const dirs = ["ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"].map(k=>process.env[k]).filter(Boolean);
  const files = dirs.flatMap(dir=>["Google/Chrome/Application/chrome.exe","Microsoft/Edge/Application/msedge.exe"].map(f=>path.join(dir,f)));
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
  // 复用宿主提供的绘图接口，不重新初始化全局主题，不给打印页面注入可执行代码。
  let body=note.body;
  if(note.diagrams.length){
    const mermaid=await loadMermaid();
    for(const [id,diagram] of note.diagrams.entries()){
      try {
        const key="inkplot"+randomUUID().replaceAll("-","");
        const {svg}=await mermaid.render(key,diagram.source);
        // 仅接受含有效视图的 SVG。独立打印进程还会通过内容安全策略禁用脚本和外部资源。
        if(!/<svg\b[^>]*\bviewBox=["'][^"']+["']/i.test(svg) || svg.includes('class="error-icon"'))
          throw Error("没有有效图形");
        const empty='<figure id="diagram-'+id+'"></figure>';
        const dimensions=svg.match(/viewBox=["']([^"']+)["']/)[1].trim().split(/[ ,]+/).map(Number);
        const [, ,width,height]=dimensions;
        if(!(width>0 && height>0)) throw Error("无效的图表尺寸");
        // 小图保持接近原始字号，长图同时满足纸面宽、高两个限制。
        const mm=Math.min(178,width*0.34,235*width/height);
        body=body.replace(empty,()=>'<figure style="width:'+mm+'mm;max-width:100%;margin-inline:auto">'+svg+'</figure>');
      } catch(error){throw Error("第 "+diagram.line+" 行 Mermaid 绘制失败："+error.message.slice(0,160));}
    }
  }
  const executable=browserFile();
  // 每次创建独立的临时目录，不复用用户浏览器配置；参数数组不经过 shell。
  const dir=await files.mkdtemp(path.join(tmpdir(),"inkplot-"));
  try {
    const source=path.join(dir,"document.html");
    const output=path.join(dir,"document.pdf");
    const policy="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
    const html='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style><body>'+body+'</body>';
    await files.writeFile(source,html,{mode:0o600});
    await run(executable,["--headless","--no-first-run","--no-default-browser-check","--disable-background-networking",
      "--user-data-dir="+path.join(dir,"profile"),"--no-pdf-header-footer","--print-to-pdf="+output,pathToFileURL(source).href],
      {windowsHide:true,timeout:90000});
    const bytes=await files.readFile(output);
    if(bytes.subarray(0,5).toString()!=="%PDF-") throw Error("未生成有效 PDF");
    return bytes;
  } finally {
    // 无论成功或失败，仅清理本次创建的临时工作目录。
    await files.rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:250});
  }
}
module.exports=class DiagramPrint extends Plugin {
  onload(){
    const workspace=this.app.workspace;
    this.addCommand({id:"export-current",name:"导出当前笔记为 PDF（含 Mermaid）",
      editorCallback:(editor,view)=>this.exportFile(view.file,editor)});
    this.addRibbonIcon("file-down","图印 PDF · 导出当前笔记（含 Mermaid）",()=>{
      // 工具栏、侧栏和阅读模式可能没有活动编辑器。按文件确定目标，
      // 非 Markdown 文件有焦点时不能擅自导出上一份笔记。
      const recent=workspace.getMostRecentLeaf();
      const file=workspace.getActiveFile() ?? recent?.view?.file;
      if(!this.isNote(file)){
        new Notice("请先选择 Markdown 笔记，或右键笔记名称导出。");
        return;
      }
      return this.exportFile(file);
    });

    // 文件列表和标签页共用文件菜单事件。不要通过激活标签来获取正文，
    // 否则右键另一个文件时可能误导出当前正在编辑的内容。
    const addExport=(menu,file,editor)=>{
      if(!this.isNote(file)) return;
      menu.addItem(item=>item.setTitle("图印 PDF · 导出为 PDF（含 Mermaid）")
        .setIcon("file-down").onClick(()=>this.exportFile(file,editor)));
    };
    this.registerEvent(workspace.on("file-menu",(menu,file,source,leaf)=>{
      const view=leaf?.view;
      addExport(menu,file,view?.file && view.file.path===file?.path ? view.editor : undefined);
    }));
    this.registerEvent(workspace.on("editor-menu",(menu,editor,info)=>{
      addExport(menu,info.file,editor);
    }));
  }

  isNote(file){
    return file?.extension?.toLowerCase()==="md";
  }

  async exportFile(file,editor){
    if(!this.isNote(file)) return;
    try {
      // 同一路径优先读取编辑缓冲区，保留尚未写盘的修改。延迟加载的标签
      // 以及从未打开的文件不强制切换视图，直接由仓库接口读取。
      const workspace=this.app.workspace;
      const leaves=[workspace.getMostRecentLeaf(),...workspace.getLeavesOfType("markdown")];
      const view=leaves.find(leaf=>leaf && !leaf.isDeferred &&
        leaf.view?.file?.path===file.path && leaf.view.editor?.getValue)?.view;
      const current=editor ?? view?.editor;
      const text=current?.getValue ? current.getValue() : await this.app.vault.read(file);
      await this.exportNote(file,text);
    } catch(error){
      new Notice("无法读取笔记 "+file.path+"："+error.message,9000);
    }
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