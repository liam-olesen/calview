/* Calview - Liam's Structured week renderer.
   Usage in a visualize widget:
     <div id="cal"></div>
     <script src="https://cdn.jsdelivr.net/gh/liam-olesen/calview@v1/calview.js"></script>
     <script>Calview.render(TASKS, {default:"2026-07-05"});</script>
   TASKS = array of trimmed Structured tasks, each:
     {day:"YYYY-MM-DD", start_time:<decimal hours|null>, duration:<minutes>,
      is_all_day:<bool>, color:"#hex or palette name", title:"...",
      external_calendar_id:<id|null>}
   The engine does everything else: clean titles, map colors to categories,
   group into Sun-Sat weeks, compute grid bounds, all-day chips, holiday off
   bands, due-date flags, overlap warnings, hour legend, and the week pager. */
(function () {
  var CSS = "" +
".cal{--mtg-bg:#F1EFE8;--mtg-tx:#444441;--pel-bg:#FAECE7;--pel-tx:#712B13;--sb-bg:#E6F1FB;--sb-tx:#0C447C;--pit-bg:#EEEDFE;--pit-tx:#3C3489;--wood-bg:#EAF3DE;--wood-tx:#27500A;--adm-bg:#FAEEDA;--adm-tx:#633806;--psnl-bg:#E1F5EE;--psnl-tx:#0F6E56;--oth-bg:#FBEAF0;--oth-tx:#72243E;font-family:var(--font-sans);padding:1rem 0}" +
"@media (prefers-color-scheme:dark){.cal{--mtg-bg:#444441;--mtg-tx:#D3D1C7;--pel-bg:#712B13;--pel-tx:#F5C4B3;--sb-bg:#0C447C;--sb-tx:#B5D4F4;--pit-bg:#3C3489;--pit-tx:#CECBF6;--wood-bg:#27500A;--wood-tx:#C0DD97;--adm-bg:#633806;--adm-tx:#FAC775;--psnl-bg:#0F6E56;--psnl-tx:#9FE1CB;--oth-bg:#72243E;--oth-tx:#F4C0D1}}" +
".cal .nav{display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:14px}.cal .nav button{min-width:34px}.cal #cvlbl{min-width:150px;text-align:center;font-size:14px;font-weight:500;color:var(--text-primary)}.cal .nav button[disabled]{opacity:.3}" +
".cal .legend{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:16px;font-size:13px;color:var(--text-secondary);align-items:center}.cal .legend .it{display:flex;align-items:center;gap:6px}.cal .sw{width:13px;height:13px;border-radius:3px}.cal .hr{color:var(--text-muted)}.cal .tot{margin-left:auto;font-size:13px;color:var(--text-primary);font-weight:500}" +
".cal .grid{display:grid;grid-template-columns:28px repeat(7,1fr);gap:4px}.cal .grid>div{min-width:0}.cal .hd{height:48px}.cal .hd .dn{font-size:12px;font-weight:500;color:var(--text-primary)}.cal .hd .fl{font-size:11px;color:var(--text-secondary);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
".cal .track{position:relative}.cal .ax{position:relative}.cal .ax div{position:absolute;right:4px;font-size:12px;color:var(--text-muted)}" +
".cal .ev{position:absolute;left:1px;right:1px;border-radius:5px;padding:3px 5px;overflow:hidden;border-left:3px solid;box-sizing:border-box;text-decoration:none}.cal .ev .t{font-size:12px;font-weight:500;line-height:1.2}.cal .ev .d{font-size:11px;line-height:1.2;margin-top:1px;opacity:.85}.cal a.ev.lk:hover{box-shadow:inset 0 0 0 1.5px currentColor}" +
".cal .hol{position:absolute;left:1px;right:1px;top:0;border-radius:6px;border:.5px dashed var(--border-strong);color:var(--text-muted);font-size:11px;padding:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center}" +
".cal .usec{margin-top:6px;padding-top:16px;border-top:1px solid var(--border)}.cal .usec:empty{display:none}.cal .ushd{font-size:14px;font-weight:600;color:var(--text-primary);margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.cal .uscount{font-size:12px;font-weight:500;color:var(--text-secondary);background:var(--surface,rgba(127,127,127,.12));border:1px solid var(--border);border-radius:999px;padding:1px 8px}.cal .ussub{font-size:12px;font-weight:400;color:var(--text-muted)}.cal .usitems{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.cal .usit{border:1px solid var(--border);border-left-width:3px;border-radius:7px;padding:7px 10px;background:var(--surface,transparent)}.cal .usit .ust{font-size:12.5px;font-weight:500;color:var(--text-primary);line-height:1.25}.cal .usit .usn{font-size:11px;color:var(--text-secondary);margin-top:3px;line-height:1.25}";

  var CATS = [["mtg","Meetings"],["pel","Pelham"],["sb","Salt Barn"],["pit","Pittenger"],["wood","Woodbury"],["adm","Admin"],["psnl","Personal"],["oth","Other"]];
  var COLOR = {"#d85a30":"pel","#378add":"sb","#7f77dd":"pit","#639922":"wood","#ef9f27":"adm","#9fe1e7":"mtg","#addfe6":"mtg","twilight":"psnl"};
  var URL = {pel:"https://app.basecamp.com/3745737/buckets/44920116/todos/9341502067",sb:"https://app.basecamp.com/3745737/buckets/46600684/todos/9707185015",wood:"https://app.basecamp.com/3745737/buckets/46296563/todos/9638814184",pit:"https://app.basecamp.com/3745737/buckets/46877098/todos/9782738744"};
  var HOLIDAY = /independence day|thanksgiving|christmas|new year|memorial day|labor day|holiday/i;
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var DASH = new RegExp("\\s*[\\u2013\\u2014]\\s*", "g");

  function r1(n){return Math.round(n*10)/10;}
  function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
  function clean(t){return String(t||"").replace(/^[❏✓•\s]+/,"").replace(/\s*\(From the list:.*$/,"").replace(DASH,": ").trim();}
  function pd(s){var p=String(s).slice(0,10).split("-").map(Number);return new Date(p[0],p[1]-1,p[2]);}
  function key(dt){return dt.getFullYear()+"-"+("0"+(dt.getMonth()+1)).slice(-2)+"-"+("0"+dt.getDate()).slice(-2);}
  function sunday(dt){var x=new Date(dt);x.setDate(x.getDate()-x.getDay());x.setHours(0,0,0,0);return x;}
  function proj(title){var s=title.toLowerCase();if(/pelham/.test(s))return"Pelham";if(/salt barn/.test(s))return"Salt Barn";if(/pittenger/.test(s))return"Pittenger";if(/woodbury/.test(s))return"Woodbury";return null;}
  function catOf(t){
    var s=(t.title||"").toLowerCase();
    if(t.external_calendar_id) return "mtg";
    if(/standup|team meeting|one on one|celebration lunch|\bzoom\b/.test(s)) return "mtg";
    if(/^reply\b|mark .*done|update wordpress|notify team|^discuss/.test(s)) return "adm";
    var c=(t.color||"").toLowerCase();
    if(COLOR[c]) return COLOR[c];
    var p=proj(s); if(p) return {Pelham:"pel","Salt Barn":"sb",Pittenger:"pit",Woodbury:"wood"}[p];
    return "oth";
  }
  function tl(h){var hr=Math.floor(h),m=Math.round((h-hr)*60),ap=hr<12?"a":"p",H=hr%12;if(H===0)H=12;return H+(m?":"+("0"+m).slice(-2):"")+ap;}
  function unschedCat(t){
    var s=(t.title||"").toLowerCase();
    if(/workout|grocer|book\b|birth certificate|passport|laundry|gift card|money order|haircut|appt|appointment|\bcar\b/.test(s)) return "psnl";
    if(/email|verif|contact|info|logo|invoice|outreach|fb group|namecheap|square|reach out|follow ?up|\bcall\b/.test(s)) return "adm";
    return "oth";
  }
  function unschedHtml(list){
    if(!list||!list.length) return "";
    var items=list.map(function(t){
      var cat=unschedCat(t), ct=clean(t.title);
      var note=t.note?'<div class="usn">'+esc(t.note)+"</div>":"";
      return '<div class="usit" style="border-left-color:var(--'+cat+'-tx)"><div class="ust">'+esc(ct)+"</div>"+note+"</div>";
    }).join("");
    return '<div class="ushd">Unscheduled <span class="uscount">'+list.length+'</span> <span class="ussub">no due date</span></div><div class="usitems">'+items+"</div>";
  }

  function build(tasks){
    var wk={};
    tasks.forEach(function(t){
      if(!t.day) return;
      var w=key(sunday(pd(t.day)));
      (wk[w]=wk[w]||[]).push(t);
    });
    return Object.keys(wk).sort().map(function(w){
      var sun=pd(w), byDay={};
      wk[w].forEach(function(t){(byDay[t.day]=byDay[t.day]||[]).push(t);});
      var days=[];
      for(var i=0;i<7;i++){
        var dt=new Date(sun);dt.setDate(sun.getDate()+i);
        var items=byDay[key(dt)]||[], ev=[], allday=[], off=null, fl=null;
        items.forEach(function(t){
          var ct=clean(t.title);
          if(t.is_all_day||t.start_time==null){
            if(HOLIDAY.test(t.title||"")){off=ct;fl=fl||"Off";return;}
            if((t.color||"").toLowerCase()==="#a58163"){var p=proj(t.title);if(p){fl=p+" due";return;}}
            allday.push(ct);
            return;
          }
          var cat=catOf(t);
          ev.push({s:t.start_time,d:Math.round((t.duration/60)*100)/100,cat:cat,t:ct,u:URL[cat]});
        });
        ev.sort(function(a,b){return a.s-b.s;});
        for(var a=0;a<ev.length;a++)for(var b=a+1;b<ev.length;b++){if(ev[b].s<ev[a].s+ev[a].d-1e-3&&ev[b].s+ev[b].d>ev[a].s+1e-3){ev[a].warn=1;ev[b].warn=1;}}
        days.push({dn:DOW[i]+" · "+MON[dt.getMonth()]+" "+dt.getDate(),ev:ev,allday:allday,off:off,fl:fl});
      }
      var sat=new Date(sun);sat.setDate(sun.getDate()+6);
      var label=sun.getMonth()===sat.getMonth()?MON[sun.getMonth()]+" "+sun.getDate()+" - "+sat.getDate():MON[sun.getMonth()]+" "+sun.getDate()+" - "+MON[sat.getMonth()]+" "+sat.getDate();
      return {label:label,wk:w,days:days};
    });
  }

  function evHtml(e,base,pxh){
    var top=(e.s-base)*pxh, ht=e.d*pxh;
    var warn=e.warn?' <i class="ti ti-alert-triangle" aria-hidden="true"></i>':"";
    var ext=e.u?' <i class="ti ti-external-link" aria-hidden="true"></i>':"";
    var inner=e.d<=0.5?('<div class="t">'+tl(e.s)+" "+esc(e.t)+warn+ext+"</div>"):('<div class="t">'+esc(e.t)+warn+ext+'</div><div class="d">'+tl(e.s)+" · "+r1(e.d)+"h</div>");
    var sty="top:"+top+"px;height:"+ht+"px;background:var(--"+e.cat+"-bg);color:var(--"+e.cat+"-tx);border-left-color:var(--"+e.cat+"-tx)";
    return e.u?('<a class="ev lk" href="'+e.u+'" style="'+sty+'">'+inner+"</a>"):('<div class="ev" style="'+sty+'">'+inner+"</div>");
  }
  function dayHtml(d,base,end,pxh){
    var fl=d.fl?d.fl:(d.allday&&d.allday.length?d.allday.map(esc).join(" · "):"");
    var flsty=(d.fl&&/due/i.test(d.fl))?' style="color:var(--text-danger)"':"";
    var H=(end-base)*pxh;
    var body=d.off?'<div class="hol" style="height:'+H+'px">'+esc(d.off)+"</div>":"";
    if(!d.off)(d.ev||[]).forEach(function(e){body+=evHtml(e,base,pxh);});
    return "<div><div class=\"hd\"><div class=\"dn\">"+esc(d.dn)+'</div><div class="fl"'+flsty+">"+fl+'</div></div><div class="track" style="height:'+H+"px;background-image:repeating-linear-gradient(to bottom,var(--border) 0,var(--border) .5px,transparent .5px,transparent "+pxh+'px)">'+body+"</div></div>";
  }
  function axHtml(base,end,pxh){
    var H=(end-base)*pxh,out='<div><div class="hd"></div><div class="ax" style="height:'+H+'px">';
    for(var h=Math.ceil(base);h<=Math.floor(end);h++){
      var first=h===Math.ceil(base);
      var lab=h===12?"12p":(h<12?(first?h+"a":""+h):(first?(h-12)+"p":""+(h-12)));
      out+='<div style="top:'+((h-base)*pxh-8)+'px">'+lab+"</div>";
    }
    return out+"</div></div>";
  }
  function legendHtml(w){
    var sums={},tot=0,ad=0;
    w.days.forEach(function(d){(d.ev||[]).forEach(function(e){sums[e.cat]=(sums[e.cat]||0)+e.d;tot+=e.d;});if(d.allday)ad+=d.allday.length;});
    var s="";
    CATS.forEach(function(c){if(sums[c[0]])s+='<span class="it"><span class="sw" style="background:var(--'+c[0]+"-bg);border:.5px solid var(--"+c[0]+'-tx)"></span>'+c[1]+' <span class="hr">'+r1(sums[c[0]])+"h</span></span>";});
    return s+'<span class="tot">'+r1(tot)+"h planned"+(ad?" · "+ad+" all-day":"")+"</span>";
  }

  function render(tasks, opts){
    opts=opts||{};
    var weeks=build(tasks);
    var undated=(tasks||[]).filter(function(t){return !t.day;});
    if(!weeks.length){
      if(undated.length){
        if(!document.getElementById("cvcss")){var st0=document.createElement("style");st0.id="cvcss";st0.textContent=CSS;document.head.appendChild(st0);}
        var r0=document.getElementById(opts.mount||"cal");r0.className="cal";
        r0.innerHTML='<div class="usec" id="cvunsched"></div>';
        document.getElementById("cvunsched").innerHTML=unschedHtml(undated);
      }
      return;
    }
    var minS=9,maxE=16.5;
    weeks.forEach(function(w){w.days.forEach(function(d){d.ev.forEach(function(e){if(e.s<minS)minS=e.s;if(e.s+e.d>maxE)maxE=e.s+e.d;});});});
    var base=minS<9?Math.max(7,Math.floor(minS)):9;
    var end=maxE>16.5?Math.min(21,Math.ceil(maxE*2)/2):16.5;
    var pxh=opts.pxh||72;
    var i=0;
    if(opts.default){var dk=key(sunday(pd(opts.default)));var fi=weeks.map(function(w){return w.wk;}).indexOf(dk);if(fi>=0)i=fi;}
    if(!document.getElementById("cvcss")){var st=document.createElement("style");st.id="cvcss";st.textContent=CSS;document.head.appendChild(st);}
    var root=document.getElementById(opts.mount||"cal");
    root.className="cal";
    root.innerHTML='<div class="nav"><button id="cvprev" aria-label="Previous week"><i class="ti ti-chevron-left"></i></button><span id="cvlbl"></span><button id="cvnext" aria-label="Next week"><i class="ti ti-chevron-right"></i></button></div><div class="legend" id="cvleg"></div><div class="grid" id="cvgrid"></div><div class="usec" id="cvunsched"></div>';
    function draw(){
      var w=weeks[i];
      document.getElementById("cvleg").innerHTML=legendHtml(w);
      var g=axHtml(base,end,pxh);
      w.days.forEach(function(d){g+=dayHtml(d,base,end,pxh);});
      document.getElementById("cvgrid").innerHTML=g;
      document.getElementById("cvlbl").textContent=w.label;
      document.getElementById("cvprev").disabled=i===0;
      document.getElementById("cvnext").disabled=i===weeks.length-1;
    }
    document.getElementById("cvprev").onclick=function(){if(i>0){i--;draw();}};
    document.getElementById("cvnext").onclick=function(){if(i<weeks.length-1){i++;draw();}};
    draw();
    document.getElementById("cvunsched").innerHTML=unschedHtml(undated);
  }

  window.Calview = { render: render, build: build };
})();
