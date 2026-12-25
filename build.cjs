const fs = require("node:fs");
// 只打包排版逻辑和样式，图形由宿主提供的渲染器生成。
const result = require("esbuild").buildSync({
  entryPoints:["plugin.js"], outfile:"main.js", bundle:true, platform:"node",
  target:"node22", external:["obsidian"], metafile:true, legalComments:"eof",
  loader:{".css":"text"},
});
const dirs=new Set();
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