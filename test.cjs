let browser,page;
// 只在测试中用独立浏览器模拟宿主的 loadMermaid 接口，发布包不包含此依赖。
async function loadMermaid(){
  return {render:(id,text)=>page.evaluate(async(i,t)=>({svg:(await window.mermaid.render(i,t)).svg}),id,text)};
}
const fs=require("node:fs"),assert=require("node:assert/strict");
const mock={exports:{}};
const source=fs.readFileSync("main.js","utf8");
const messages=[];
new Function("module","exports","require",source)(mock,mock.exports,n=>n==="obsidian"?{loadMermaid,Plugin:class{},Notice:class{constructor(t){messages.push(t)} hide(){}}}:require(n));
const plugin=new mock.exports();
let output;
plugin.app={vault:{adapter:{exists:async p=>p==="test.pdf"},createBinary:async(p,b)=>{assert.equal(p,"test (2).pdf");output=Buffer.from(b)}}};
(async()=>{
const a={path:"a.md",extension:"md"},b={path:"b.md",extension:"md"};
const events={},calls=[];
const view={file:a,editor:{getValue:()=>"未保存的正文"}};
const workspace={getActiveViewOfType:()=>null,getActiveFile:()=>a,getMostRecentLeaf:()=>({view}),getLeavesOfType:()=>[{view}],on:(name,fn)=>{events[name]=fn}};
const ui=new mock.exports();
ui.app={workspace,vault:{read:async f=>f.path}};
ui.addCommand=c=>ui.command=c;
ui.addRibbonIcon=(_,label,fn)=>ui.ribbon=fn;
ui.registerEvent=()=>{};
ui.exportNote=(file,text)=>calls.push([file.path,text]);
ui.onload();
ui.ribbon();
assert.deepEqual(calls.pop(),["a.md","未保存的正文"]);
let action;
const menu={addItem:fn=>fn({setTitle(){return this},setIcon(){return this},onClick(cb){action=cb}})};
events["file-menu"](menu,b,"file-explorer");
await action();
assert.deepEqual(calls.pop(),["b.md","b.md"]);
events["file-menu"](menu,a,"tab-header",{view});
await action();
assert.deepEqual(calls.pop(),["a.md","未保存的正文"]);
action=null;
events["file-menu"](menu,{extension:"pdf"},"file-explorer");
assert.equal(action,null);
workspace.getActiveFile=()=>null;
view.editor=null;
await ui.ribbon();
assert.deepEqual(calls.pop(),["a.md","a.md"]);
console.log("侧栏、阅读模式、未打开文件、标签和非笔记过滤通过");
browser=await require("puppeteer-core").launch({executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
try{
page=await browser.newPage();
await page.addScriptTag({path:"node_modules/mermaid/dist/mermaid.min.js"});
await page.evaluate(()=>window.mermaid.initialize({startOnLoad:false})); const file={path:"test.md"};
 const text=process.argv[2]?fs.readFileSync(process.argv[2],"utf8"):"# 流程\n\n```mermaid\ngraph TD\n A[开始] --> B[结束]\n```";
 await plugin.exportNote(file,text);
 console.log(messages.at(-1));
 assert.equal(output?.subarray(0,4).toString(),"%PDF");
 if(process.argv[3])fs.writeFileSync(process.argv[3],output);
 output=null;
 await plugin.exportNote(file,"```mermaid\ninvalid\n```");
 assert.equal(output,null);
 assert.match(messages.at(-1),/第 1 行/);
 console.log("异常图形与重名保护通过");
}finally{await browser.close();}})();