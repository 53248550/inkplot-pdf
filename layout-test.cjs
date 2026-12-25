const fs=require("node:fs");
const assert=require("node:assert/strict");
const md=require("markdown-it")();
// 使用和打印页面相同的 180 毫米可用宽度。统计代码块增加的视觉行数，排除原本就有的换行。
const input=process.argv[2]?fs.readFileSync(process.argv[2],"utf8"):"~~~cpp\n"+"x".repeat(96)+"\n"+"a".repeat(250)+"\n~~~";
const blocks=md.parse(input,{}).filter(t=>["code_block","fence"].includes(t.type)&&t.info.trim().toLowerCase()!=="mermaid").map(t=>t.content);
(async()=>{
 const browser=await require("puppeteer-core").launch({executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
 const page=await browser.newPage();
 await page.emulateMediaType("print");
 for(const file of process.argv.slice(3).concat("print.css")){
 await page.setContent("<style>"+fs.readFileSync(file,"utf8")+"</style><body style='width:180mm'></body>");
 const stats=await page.evaluate(async blocks=>{
   const pre=document.createElement("pre"),code=document.createElement("code");
   pre.append(code);document.body.append(pre);
   code.textContent="Test 中文";
   await document.fonts.ready;
   const height=parseFloat(getComputedStyle(pre).lineHeight);
   const rows=blocks.flatMap(t=>t.replace(/\n$/,"").split("\n"));
   let extra=0,wrapped=0,overflow=0;
   for(const row of rows){
     code.textContent=row||" ";
     const n=Math.round(pre.clientHeight/height-(parseFloat(getComputedStyle(pre).paddingTop)+parseFloat(getComputedStyle(pre).paddingBottom))/height)-1;
     if(n>0){extra+=n;wrapped++;}
     if(pre.scrollWidth>pre.clientWidth+1)overflow++;
   }
   return {blocks:blocks.length,rows:rows.length,wrapped,extra,overflow};
 },blocks);
 console.log(file,stats);
 assert.equal(stats.overflow,0);
 if(!process.argv[2])assert.equal(stats.wrapped,1);
 }
 } finally{await browser.close()}
})();