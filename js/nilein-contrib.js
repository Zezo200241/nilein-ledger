/* nilein-contrib.js v2 - مساهمة بملف (resource) أو ملاحظة/اقتراح بلا ملف */
(function () {
  "use strict";
  var MAX = 20 * 1024 * 1024;
  var EXT = ["pdf","doc","docx","ppt","pptx","xls","xlsx","csv","txt","png","jpg","jpeg","webp"];
  var MIME = ["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/csv","text/plain",
    "image/png","image/jpeg","image/webp"];
  function $(id){ return document.getElementById(id); }
  function db(){ return window.supabaseClient || window._supabase; }
  function toast(m){ var t=$("toast"); if(t){ t.textContent=m; t.classList.add("show"); setTimeout(function(){t.classList.remove("show");},3500);} else alert(m); }
  function opt(sel, items, ph){ sel.innerHTML = '<option value="">'+ph+'</option>' + items.map(function(x){ return '<option value="'+x.id+'">'+String(x.name||"").replace(/</g,"&lt;")+'</option>'; }).join(""); }

  function init(){
    var form=$("feedbackForm"), dlg=$("feedbackDialog"); if(!form||!dlg||form.dataset.nileinContrib) return;
    form.dataset.nileinContrib="1";
    var type=$("subType"), yr=$("subYear"), sem=$("subSemesterSelect"), subj=$("subSubject"), file=$("subFile"), grp=$("subResourceFields"), content=$("subContent");
    var legacy=$("contribFileGroup"); if(legacy&&legacy.parentNode) legacy.parentNode.removeChild(legacy);
    var stage=$("stage53PlacementBox"); if(stage&&stage.parentNode) stage.parentNode.removeChild(stage);
    ["subSemesterGroup","subSubjectGroup"].forEach(function(i){ var g=$(i); if(g) g.setAttribute("data-open","1"); });
    if(file) file.setAttribute("accept", EXT.map(function(e){return "."+e;}).concat(MIME).join(","));
    var lbl=document.querySelector('label[for="subSubject"]'); if(lbl) lbl.textContent="3. المقرر الدراسي";
    var note=document.querySelector('label[for="subContent"]');

    function sync(){
      if(type && !type.value) type.value="resource";
      var isRes = !type || type.value==="resource";
      if(grp){ grp.hidden=!isRes; grp.setAttribute("data-open", isRes ? "1" : "0"); }
      [yr,sem,subj,file].forEach(function(el){ if(el) el.required=isRes; });
      if(content){ content.required=!isRes; }
      if(note) note.textContent = isRes ? "ملاحظة إضافية للمشرفين (اختياري)" : "التفاصيل أو الملاحظة";
    }
    type && type.addEventListener("change", sync);
    document.addEventListener("click", function(e){ if(e.target.closest("[data-open-feedback]")) setTimeout(sync,0); });
    dlg.addEventListener("toggle",function(){
      sync();
      if(dlg.open){dlg.classList.remove("nilein-contrib-closing");var sh=dlg.querySelector(".feedback-shell");
        if(sh)Array.prototype.forEach.call(sh.children,function(n){n.classList.remove("nilein-contrib-hide-after-success")});
        var su=$("nileinContributionSuccess");if(su){su.hidden=true;su.classList.remove("is-visible")}
      }else{
        form.reset();if(sem)opt(sem,[],"اختر السمستر");if(subj)opt(subj,[],"اختر المقرر");
        var bx=$("uploadProgressBox");if(bx)bx.hidden=true;var br=$("uploadProgressBar");if(br)br.style.width="0%";
        var pc=$("uploadProgressPercent");if(pc)pc.textContent="0%";
        var sh=dlg.querySelector(".feedback-shell");if(sh)Array.prototype.forEach.call(sh.children,function(n){n.classList.remove("nilein-contrib-hide-after-success")});
        var su=$("nileinContributionSuccess");if(su){su.hidden=true;su.classList.remove("is-visible")}sync();
      }
    });sync();

    yr && yr.addEventListener("change", async function(){
      opt(sem,[], "اختر السمستر"); opt(subj,[], "اختر المقرر"); if(!yr.value) return;
      var c=db(); if(!c) return;
      var y=await c.from("academic_years").select("id").eq("level_no", Number(yr.value)).eq("is_active", true).limit(1);
      if(y.error||!y.data||!y.data.length){ toast("تعذر تحميل السمسترات"); return; }
      var s=await c.from("semesters").select("id,name,semester_no").eq("academic_year_id", y.data[0].id).eq("is_active", true).order("semester_no");
      if(s.error){ toast("تعذر تحميل السمسترات"); return; }
      opt(sem, s.data||[], "اختر السمستر");
    });
    sem && sem.addEventListener("change", async function(){
      opt(subj,[], "اختر المقرر"); if(!sem.value) return;
      var r=await db().from("subjects").select("id,name").eq("semester_id", sem.value).eq("is_active", true).order("name");
      if(r.error){ toast("تعذر تحميل المقررات"); return; }
      opt(subj, r.data||[], "اختر المقرر");
    });

    function done(message){
      var successDlg=document.getElementById("nileinContributionSuccessDialog");
      if(!successDlg){
        successDlg=document.createElement("dialog");
        successDlg.id="nileinContributionSuccessDialog";
        successDlg.className="nilein-contrib-success-dialog";
        successDlg.setAttribute("aria-labelledby","nileinContributionSuccessTitle");
        successDlg.innerHTML='<div class="nilein-contrib-success-card"><span class="nilein-contrib-success-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg></span><strong id="nileinContributionSuccessTitle"></strong><p>وصلت مساهمتك بنجاح، وستظهر بعد مراجعتها واعتمادها.</p></div>';
        document.body.appendChild(successDlg);
      }
      var title=successDlg.querySelector("#nileinContributionSuccessTitle");
      if(title) title.textContent=message||"تم إرسال مساهمتك للمراجعة";
      successDlg.classList.remove("is-closing");
      if(dlg && dlg.open) dlg.close();
      if(!successDlg.open){
        try{ successDlg.showModal(); }
        catch(e){ successDlg.setAttribute("open",""); }
      }
      requestAnimationFrame(function(){successDlg.classList.add("is-visible");});
      window.setTimeout(function(){
        successDlg.classList.add("is-closing");
        window.setTimeout(function(){
          if(successDlg.open && typeof successDlg.close==="function") successDlg.close();
          else successDlg.removeAttribute("open");
          successDlg.classList.remove("is-visible","is-closing");
        },420);
      },2200);
    }
    function uploadWithProgress(client,bucket,objectPath,file,onProgress){
      return new Promise(async function(resolve,reject){
        try{
          var auth=await client.auth.getSession();if(auth.error)throw auth.error;
          var token=auth.data&&auth.data.session?auth.data.session.access_token:client.supabaseKey;
          var base=String(client.supabaseUrl||"").replace(/\/$/,"");
          if(!base||!client.supabaseKey)throw new Error("storage_config");
          var path=objectPath.split("/").map(encodeURIComponent).join("/");
          var xhr=new XMLHttpRequest();xhr.open("POST",base+"/storage/v1/object/"+encodeURIComponent(bucket)+"/"+path,true);
          xhr.setRequestHeader("apikey",client.supabaseKey);xhr.setRequestHeader("Authorization","Bearer "+token);
          xhr.setRequestHeader("x-upsert","false");if(file.type)xhr.setRequestHeader("Content-Type",file.type);
          xhr.upload.addEventListener("progress",function(e){if(e.lengthComputable)onProgress(Math.min(99,Math.round(e.loaded/e.total*100)));});
          xhr.onload=function(){if(xhr.status>=200&&xhr.status<300){onProgress(100);resolve();}else reject(new Error("upload"));};
          xhr.onerror=function(){reject(new Error("upload"));};xhr.onabort=function(){reject(new Error("upload"));};xhr.send(file);
        }catch(e){reject(e);}
      });
    }

    dlg.addEventListener("submit", async function(e){
      if(e.target!==form) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var btn=$("feedbackSubmitBtn"); if(btn&&btn.disabled) return;
      var fd=new FormData(form), title=String(fd.get("title")||"").trim(), body=String(fd.get("content")||"").trim();
      var st=type?type.value:"resource", name=String(fd.get("submitter_name")||"").trim()||null;
      var c=db(); if(!c) return toast("لا يوجد اتصال بالخدمة");

      if(st!=="resource"){
        if(!title||!body) return toast("يرجى تعبئة العنوان والتفاصيل");
        if(btn) btn.disabled=true;
        try{
          var r=await c.from("submissions").insert([{ title:title, submission_type:st, content:body, submitter_name:name, status:"pending" }]);
          if(r.error) throw r.error; done("تم إرسال مساهمتك للمراجعة");
        }catch(err){ toast("تعذر إرسال الملاحظة، أعد المحاولة"); }
        finally{ if(btn) btn.disabled=false; }
        return;
      }

      var f=file&&file.files&&file.files[0];
      if(!yr.value||!sem.value||!subj.value||!f||!title) return toast("السنة والسمستر والمقرر والملف والعنوان إلزامية");
      var ext=((f.name.match(/\.([A-Za-z0-9]{1,10})$/)||[])[1]||"").toLowerCase();
      if(EXT.indexOf(ext)<0 || (f.type && MIME.indexOf(f.type)<0 && f.type!=="application/octet-stream")) return toast("نوع الملف غير مدعوم (PDF أو Office أو صورة أو TXT أو CSV)");
      if(f.size>MAX) return toast("حجم الملف يتجاوز 20MB");
      if(f.size===0) return toast("الملف فارغ");
      if(btn) btn.disabled=true;
      var path="submissions/"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2))+"."+ext;
      var box=$("uploadProgressBox"),bar=$("uploadProgressBar"),pct=$("uploadProgressPercent"),label=$("uploadProgressLabel");
      if(box)box.hidden=false;if(bar)bar.style.width="0%";if(pct)pct.textContent="0%";
      if(label)label.textContent="جارٍ رفع ملفك للمراجعة";
      try{
        await uploadWithProgress(c,"academic-resources",path,f,function(v){
          if(bar)bar.style.width=v+"%";if(pct)pct.textContent=v+"%";
          if(label)label.textContent=v>=100?"اكتمل الرفع، جارٍ حفظ طلب المراجعة...":"جارٍ رفع ملفك للمراجعة";
        });
        var ins=await c.from("submissions").insert([{
          title:title, submission_type:"resource", content:body||title, submitter_name:name,
          semester_id:sem.value, subject_id:subj.value,
          file_path:path, file_name:f.name, file_size:f.size, status:"pending"
        }]);
        if(ins.error){ await c.storage.from("academic-resources").remove([path]).catch(function(){}); throw new Error("insert"); }
        done("تم تحميل ملفك للمراجعة");
      }catch(err){
        toast(String(err.message||"").indexOf("upload")===0 ? "تعذر رفع الملف، تحقق من الاتصال وأعد المحاولة" : "تعذر حفظ المساهمة، أعد المحاولة");
      }finally{ if(btn) btn.disabled=false; if(box) box.hidden=true; }
    }, true);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* لوحة الصدارة: المساهمات المنشورة (RPC get_published_contributions) + عدادات التنزيل */
(function () {
  var tries = 0;
  function db(){ return window.supabaseClient || window._supabase; }
  async function loadLeaderboard() {
    var c = db();
    if (!c) { if (tries++ < 15) setTimeout(loadLeaderboard, 600); return; }
    try {
      var a = await c.rpc("get_published_contributions");
      if (a.error) { console.error("leaderboard:", a.error); return; }
      var d = await c.rpc("get_resource_download_counts");
      var map = {};
      ((d && d.data) || []).forEach(function (x) { map[String(x.resource_id)] = Number(x.download_count) || 0; });
      window.nileinData = {
        resources: (a.data || []).map(function (x) { return { id: String(x.resource_id), contributor_name: x.submitter_name || "" }; }),
        downloadCounts: map
      };
      if (window.__nileinRenderLB) window.__nileinRenderLB();
    } catch (e) { console.error("leaderboard failed", e); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ setTimeout(loadLeaderboard, 300); });
  else setTimeout(loadLeaderboard, 300);
  document.addEventListener("visibilitychange", function(){ if (!document.hidden) loadLeaderboard(); });
})();

// NILEIN_SUCCESS_CLEAN_FIX_START
(() => {
  const SVG_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>`;

  function isDarkThemeActive() {
    const html = document.documentElement;
    const body = document.body;
    const themeAttr = ((html && html.getAttribute("data-theme")) || (body && body.getAttribute("data-theme")) || "").toLowerCase();
    if (themeAttr === "dark") return true;
    if (themeAttr === "light") return false;
    const cls = `${html ? html.className : ""} ${body ? body.className : ""}`.toLowerCase();
    if (/(?:^|\s)(dark|dark-mode|theme-dark)(?:\s|$)/.test(cls)) return true;
    if (/(?:^|\s)(light|light-mode|theme-light)(?:\s|$)/.test(cls)) return false;
    try {
      if (body) {
        const bg = getComputedStyle(body).backgroundColor || "";
        const m = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (m) {
          const lum = 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
          if (lum < 95) return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function applySuccessDialogContrast() {
    const dlg = document.getElementById("nileinContributionSuccessDialog");
    if (!dlg) return;
    const dark = isDarkThemeActive();
    const card = dlg.querySelector(".nilein-contrib-success-card");
    const title = dlg.querySelector("#nileinContributionSuccessTitle, strong");
    const desc = dlg.querySelector("p");
    const mark = dlg.querySelector(".nilein-contrib-success-mark");

    if (mark && !mark.querySelector("svg")) {
      mark.innerHTML = SVG_CHECK;
    }

    if (card) {
      card.style.setProperty("background-color", dark ? "#111827" : "#ffffff", "important");
      card.style.setProperty("color", dark ? "#f8fafc" : "#000000", "important");
      card.style.setProperty("opacity", "1", "important");
    }
    if (title) {
      title.style.setProperty("color", dark ? "#f8fafc" : "#000000", "important");
      title.style.setProperty("opacity", "1", "important");
    }
    if (desc) {
      desc.style.setProperty("color", dark ? "#cbd5e1" : "#1e293b", "important");
      desc.style.setProperty("opacity", "1", "important");
    }
    if (mark) {
      mark.style.setProperty("background-color", dark ? "rgba(16, 185, 129, 0.18)" : "rgba(21, 128, 61, 0.14)", "important");
      mark.style.setProperty("color", dark ? "#34d399" : "#15803d", "important");
    }
  }

  const origDone = typeof window.done === "function" ? window.done : null;
  if (origDone && !origDone.__nileinCleanWrapped) {
    const wrappedDone = function(message) {
      const ret = origDone.apply(this, arguments);
      applySuccessDialogContrast();
      requestAnimationFrame(applySuccessDialogContrast);
      return ret;
    };
    wrappedDone.__nileinCleanWrapped = true;
    window.done = wrappedDone;
  }

  document.addEventListener("DOMContentLoaded", applySuccessDialogContrast);
  window.addEventListener("load", applySuccessDialogContrast);
})();
// NILEIN_SUCCESS_CLEAN_FIX_END
