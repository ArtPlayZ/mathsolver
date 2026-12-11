const $ = (s) => document.querySelector(s);
const modes = {
  calculate:{name:"Калькулятор",title:"Думайте. <em>Вычисляйте.</em>",desc:"От простой арифметики до численных методов — всё в одном пространстве.",form:"Калькулятор",sub:"Введите математическое выражение",button:"Вычислить",examples:["(2+3)*4","sqrt(144)+pi","1/3+1/6","sin(pi/2)"]},
  equation:{name:"Уравнения",title:"Найдите <em>неизвестное.</em>",desc:"Численный поиск корней с проверкой результата на заданном интервале.",form:"Решение уравнения",sub:"Приведём выражение к виду f(x) = 0",button:"Найти корни",examples:["x^2-4=0","(x-1)^2=0","sin(x)=0"]},
  inequality:{name:"Неравенства",title:"Исследуйте <em>условия.</em>",desc:"Определение промежутков, на которых неравенство выполняется.",form:"Решение неравенства",sub:"Укажите знак сравнения и диапазон поиска",button:"Найти интервалы",examples:["x^2-4<0","x-3>=0","x^2+1>0"]},
  system:{name:"Системы",title:"Несколько условий. <em>Одно решение.</em>",desc:"Решение линейных систем 2×2 методом Крамера.",form:"Система уравнений",sub:"Введите два уравнения с двумя переменными",button:"Решить систему",examples:["x+y=3; x-y=1","2*x+y=5; x-y=1"]},
  plot:{name:"Графики",title:"Увидьте <em>форму функции.</em>",desc:"Построение графика функции по точкам на выбранном интервале.",form:"Построение графика",sub:"Задайте функцию и диапазон по оси X",button:"Построить график",examples:["sin(x)","x^2-4","cos(x)*x"]}
};
let currentMode="calculate",lastResult=null;
function field(label,id,placeholder,meta="",type="text"){return '<div class="field"><label for="'+id+'">'+label+'<span>'+meta+'</span></label><input id="'+id+'" name="'+id+'" type="'+type+'" placeholder="'+placeholder+'" autocomplete="off" spellcheck="false"></div>'}
function rangeFields(){return '<div class="field-row">'+field("ОТ","range-lo","-10","MIN","number")+field("ДО","range-hi","10","MAX","number")+'</div>'}
function renderFields(mode){
 let h="";
 if(mode==="calculate")h=field("МАТЕМАТИЧЕСКОЕ ВЫРАЖЕНИЕ","expression","Например: (2 + 3) * sqrt(16)","ENTER ↵");
 if(mode==="equation")h=field("УРАВНЕНИЕ","equation","Например: x^2 - 4 = 0","ОДНА ПЕРЕМЕННАЯ")+field("ПЕРЕМЕННАЯ","variable","x","ПО УМОЛЧАНИЮ X")+rangeFields();
 if(mode==="inequality")h=field("НЕРАВЕНСТВО","inequality","Например: x^2 - 4 < 0","<, >, ≤, ≥")+field("ПЕРЕМЕННАЯ","variable","x","ПО УМОЛЧАНИЮ X")+rangeFields();
 if(mode==="system")h='<div class="field"><label for="system-equations">УРАВНЕНИЯ <span>2 × 2</span></label><textarea id="system-equations" placeholder="x + y = 3&#10;x - y = 1" spellcheck="false"></textarea></div><div class="field-row">'+field("ПЕРВАЯ ПЕРЕМЕННАЯ","var-a","x")+field("ВТОРАЯ ПЕРЕМЕННАЯ","var-b","y")+'</div>';
 if(mode==="plot")h=field("ФУНКЦИЯ","expression","Например: sin(x) + x/4","F(X)")+field("ПЕРЕМЕННАЯ","variable","x","ПО УМОЛЧАНИЮ X")+rangeFields();
 $("#dynamic-fields").innerHTML=h;
}
function setMode(mode){
 currentMode=mode;const m=modes[mode];
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));
 $("#crumb-mode").textContent=m.name;$("#page-title").innerHTML=m.title;$("#page-description").textContent=m.desc;
 $("#form-title").textContent=m.form;$("#form-subtitle").textContent=m.sub;$("#solve-btn span").textContent=m.button;
 renderFields(mode);$("#examples-list").innerHTML=m.examples.map(x=>'<button class="example-chip" type="button">'+x.replaceAll("&","&amp;").replaceAll("<","&lt;")+'</button>').join("");
 $("#examples-list").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>fillExample(b.textContent)));
 $("#result-status").className="result-status";$("#result-status").innerHTML="<i></i>ОЖИДАНИЕ";$("#result-content").innerHTML=emptyMarkup();
}
function emptyMarkup(){return '<div class="empty-state"><div class="empty-visual"><span>∫</span><i>+</i><b>∑</b></div><h3>Здесь появится решение</h3><p>Введите задачу слева и запустите вычисление. Результат и ход решения отобразятся здесь.</p><div class="empty-meta"><span>01</span> INPUT <span class="meta-sep">/</span> <span>02</span> SOLVE <span class="meta-sep">/</span> <span>03</span> RESULT</div></div>'}
function fillExample(value){
 if(currentMode==="system"){$("#system-equations").value=value.replace("; ","\n");return}
 const target=$("#expression")||$("#equation")||$("#inequality");if(target)target.value=value;
}
function getPayload(){
 const val=id=>$("#"+id)?.value.trim()||"";
 if(currentMode==="calculate")return {action:"calculate",expression:val("expression")};
 if(currentMode==="equation")return {action:"solve_equation",eq:val("equation"),var:val("variable")||"x",lo:Number(val("range-lo")||-10),hi:Number(val("range-hi")||10)};
 if(currentMode==="inequality")return {action:"solve_inequality",ineq:val("inequality"),var:val("variable")||"x",lo:Number(val("range-lo")||-10),hi:Number(val("range-hi")||10)};
 if(currentMode==="system")return {action:"solve_system",equations:val("system-equations").split(/\n|;/).map(s=>s.trim()).filter(Boolean),vars:[val("var-a")||"x",val("var-b")||"y"]};
 return {action:"plot",expr:val("expression"),var:val("variable")||"x",lo:Number(val("range-lo")||-10),hi:Number(val("range-hi")||10),n:500};
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function showResult(data){
 lastResult=data;const status=$("#result-status");
 if(!data.ok){status.className="result-status error";status.innerHTML="<i></i>ОШИБКА";$("#result-content").innerHTML='<div class="error-card"><b>Не удалось выполнить вычисление</b><br>'+esc(data.error||"Неизвестная ошибка")+'</div>';return}
 status.className="result-status success";status.innerHTML="<i></i>ГОТОВО";
 let answer="",extra="";
 if(data.kind==="calculation"){answer=esc(data.result);extra="Точное представление вычисленного значения";}
 else if(data.kind==="equation"){answer=data.solutions?.length?data.solutions.map((v,i)=>'<span class="solution-pill">x'+(data.solutions.length>1?"₍"+(i+1)+"₎":"")+" = "+esc(v)+'</span>').join(""):"Корни не найдены на заданном интервале";extra="Найдено решений: "+(data.solutions?.length||0)}
 else if(data.kind==="inequality"){answer=data.solutions?.length?data.solutions.map(v=>'<span class="solution-pill">('+esc(v[0])+"; "+esc(v[1])+')</span>').join(""):"Подходящих интервалов не найдено";extra="Промежутки на заданном диапазоне"}
 else if(data.kind==="system"){const s=data.solutions?.[0];answer=s?Object.entries(s).map(([k,v])=>'<span class="solution-pill">'+esc(k)+" = "+esc(Number(v.toFixed(8)))+'</span>').join(""):"Решение не найдено";extra="Линейная система · метод Крамера"}
 else if(data.kind==="plot"){answer="f(x) = "+esc(data.data.expr);extra="График функции"}
 const answerHTML=data.kind==="equation"||data.kind==="inequality"||data.kind==="system"?'<div class="solution-list">'+answer+'</div>':'<div class="answer-value">'+answer+'</div>';
 let steps=(data.steps||[]).map((s,i)=>'<div class="step-row"><span class="step-num">0'+(i+1)+'</span><div><b>'+esc(typeof s==="string"?s:"")+'</b></div></div>').join("");
 if(data.kind==="calculation")steps=(data.steps||[]).map((s,i)=>'<div class="step-row"><span class="step-num">0'+(i+1)+'</span><div><b>'+esc(s.title)+'</b><p>'+esc(s.detail)+'</p></div></div>').join("");
 $("#result-content").innerHTML='<div class="answer-card"><div class="answer-label">РЕЗУЛЬТАТ</div>'+answerHTML+'<div class="answer-sub">'+esc(extra)+'</div></div>'+(steps?'<div class="steps-title">ХОД РЕШЕНИЯ</div>'+steps:"")+(data.kind==="plot"?'<div class="plot-wrap"><canvas id="plot-canvas" width="900" height="420"></canvas><div class="plot-caption"><span>'+esc(data.data.range[0])+' ≤ x ≤ '+esc(data.data.range[1])+'</span><span>'+data.data.points.length+' ТОЧЕК</span></div></div>':"");
 if(data.kind==="plot")drawPlot(data.data);
}
function drawPlot(data){
 const c=$("#plot-canvas");if(!c)return;const ctx=c.getContext("2d"),w=c.width,h=c.height,p=42;
 ctx.clearRect(0,0,w,h);const xs=data.points.map(v=>v[0]),ys=data.points.map(v=>v[1]).filter(v=>v!==null&&Number.isFinite(v));
 if(!ys.length)return;let ymin=Math.min(...ys),ymax=Math.max(...ys);if(ymin===ymax){ymin-=1;ymax+=1}const pad=(ymax-ymin)*.12;ymin-=pad;ymax+=pad;
 const X=x=>p+(x-data.range[0])/(data.range[1]-data.range[0])*(w-2*p),Y=y=>h-p-(y-ymin)/(ymax-ymin)*(h-2*p);
 ctx.strokeStyle="rgba(150,170,210,.13)";ctx.lineWidth=1;ctx.font="12px monospace";ctx.fillStyle="#7785a6";
 for(let i=0;i<=5;i++){let x=p+i*(w-2*p)/5;ctx.beginPath();ctx.moveTo(x,p);ctx.lineTo(x,h-p);ctx.stroke();let y=p+i*(h-2*p)/5;ctx.beginPath();ctx.moveTo(p,y);ctx.lineTo(w-p,y);ctx.stroke();ctx.fillText((ymax-i*(ymax-ymin)/5).toFixed(1),4,y+4)}
 if(data.range[0]<=0&&data.range[1]>=0){ctx.strokeStyle="rgba(160,177,220,.55)";ctx.beginPath();ctx.moveTo(X(0),p);ctx.lineTo(X(0),h-p);ctx.stroke()}
 if(ymin<=0&&ymax>=0){ctx.strokeStyle="rgba(160,177,220,.55)";ctx.beginPath();ctx.moveTo(p,Y(0));ctx.lineTo(w-p,Y(0));ctx.stroke()}
 ctx.beginPath();ctx.strokeStyle="#8e9cff";ctx.lineWidth=3;ctx.lineJoin="round";let active=false;
 data.points.forEach(([x,y])=>{if(y===null||!Number.isFinite(y)||y<ymin||y>ymax){active=false;return}if(!active){ctx.moveTo(X(x),Y(y));active=true}else ctx.lineTo(X(x),Y(y))});ctx.stroke();
}
$("#solver-form").addEventListener("submit",async e=>{
 e.preventDefault();const btn=$("#solve-btn");btn.disabled=true;btn.querySelector("span").textContent="Считаем…";
 try{const response=await fetch("/api/solve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(getPayload())});const data=await response.json();showResult(data)}
 catch(err){$("#result-status").className="result-status error";$("#result-status").innerHTML="<i></i>НЕТ СВЯЗИ";$("#result-content").innerHTML='<div class="error-card">Не удалось связаться с локальным сервером. Проверьте, что MathSolver запущен.</div>'}
 finally{btn.disabled=false;btn.querySelector("span").textContent=modes[currentMode].button}
});
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){document.querySelectorAll("#dynamic-fields input,#dynamic-fields textarea").forEach(x=>x.value="")}if(e.altKey&&["1","2","3","4","5"].includes(e.key)){e.preventDefault();setMode(["calculate","equation","inequality","system","plot"][Number(e.key)-1])}});
$("#theme-toggle").addEventListener("click",()=>document.body.classList.toggle("light"));
setMode("calculate");
