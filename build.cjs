const fs = require("node:fs");
// 将渲染器作为静态文本嵌入，安装时无需下载额外脚本，也不依赖插件目录的位置。
const result = require("esbuild").buildSync({
  entryPoints:["plugin.js"], outfile:"main.js", bundle:true, platform:"node",
  target:"node22", external:["obsidian"], metafile:true, legalComments:"eof",
  loader:{".css":"text"}, define:{MERMAID_SOURCE:JSON.stringify(fs.readFileSync("node_modules/mermaid/dist/mermaid.min.js","utf8")),"import.meta.url":"moduleLocation"},
  banner:{js:"var moduleLocation = require('url').pathToFileURL(process.execPath).href;"},
  plugins:undefined
});
const dirs = new Set(["node_modules/mermaid"]);
for (const input of Object.keys(result.metafile.inputs)) {
  const match = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/);
  if (match) dirs.add(match[1]);
}
let licenses="";
for (const dir of dirs) {
  const pkg=JSON.parse(fs.readFileSync(dir+"/package.json","utf8"));
  licenses += "\n"+pkg.name+" "+pkg.version+" "+pkg.license+"\n";
  for(const file of fs.readdirSync(dir).filter(f=>/^(license|licence|notice)(\.|$)/i.test(f)))
    if(fs.statSync(dir+"/"+file).isFile()) licenses+=fs.readFileSync(dir+"/"+file,"utf8")+"\n";
}
fs.appendFileSync("main.js","\n/*"+licenses.replaceAll("*/","* /")+"*/\n");