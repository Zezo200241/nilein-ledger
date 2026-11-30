/* nilein-contrib.js - المرحلة 2 */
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
    var type=$("subType"), yr=$("subYear"), sem=$("subSemesterSelect"), subj=$("subSubject"), file=$("subFile");
    if(type){ type.innerHTML='<option value="resource">مساهمة بملف أو مرجع دراسي</option>'; type.value="resource"; }
    var legacy=$("contribFileGroup"); if(legacy&&legacy.parentNode) legacy.parentNode.removeChild(legacy);
    var grp=$("subResourceFields"); if(grp) grp.hidden=false;
    ["subSemesterGroup","subSubjectGroup"].forEach(function(i){ var g=$(i); if(g) g.setAttribute("data-open","1"); });
    if(file){ file.setAttribute("accept", EXT.map(function(e){return "."+e;}).concat(MIME).join(",")); file.required=true; }
    [yr,sem,subj].forEach(function(s){ if(s) s.required=true; });
    var lbl=document.querySelector('label[for="subSubject"]'); if(lbl) lbl.textContent="3. المقرر الدراسي";
    [yr,sem,subj].forEach(function(s){ if(s) s.style.fontSize="16px"; });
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
    dlg.addEventListener("submit", async function(e){
      if(e.target!==form) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var btn=$("feedbackSubmitBtn"); if(btn&&btn.disabled) return;
      var fd=new FormData(form), title=String(fd.get("title")||"").trim(), content=String(fd.get("content")||"").trim();
      var f=file&&file.files&&file.files[0];
      if(!yr.value||!sem.value||!subj.value||!f||!title) return toast("السنة والسمستر والمقرر والملف والعنوان إلزامية");
      var ext=((f.name.match(/\.([A-Za-z0-9]{1,10})$/)||[])[1]||"").toLowerCase();
      if(EXT.indexOf(ext)<0 || (f.type && MIME.indexOf(f.type)<0 && f.type!=="application/octet-stream")) return toast("نوع الملف غير مدعوم (PDF أو Office أو صورة أو TXT أو CSV)");
      if(f.size>MAX) return toast("حجم الملف يتجاوز 20MB");
      if(f.size===0) return toast("الملف فارغ");
      var c=db(); if(!c) return toast("لا يوجد اتصال بالخدمة");
      if(btn) btn.disabled=true;
      var path="submissions/"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2))+"."+ext;
      var box=$("uploadProgressBox"); if(box) box.hidden=false;
      try{
        var up=await c.storage.from("academic-resources").upload(path,f,{contentType:f.type||undefined,upsert:false});
        if(up.error) throw new Error("upload");
        var ins=await c.from("submissions").insert([{
          title:title, submission_type:"resource", content:content||title,
          submitter_name:String(fd.get("submitter_name")||"").trim()||null,
          semester_id:sem.value, subject_id:subj.value,
          file_path:path, file_name:f.name, file_size:f.size, status:"pending"
        }]);
        if(ins.error){ await c.storage.from("academic-resources").remove([path]).catch(function(){}); throw new Error("insert"); }
        form.reset(); opt(sem,[], "اختر السمستر"); opt(subj,[], "اختر المقرر");
        var ok=$("uploadSuccessBox"); if(ok) ok.hidden=false; toast("تم الرفع للمراجعة بنجاح");
        setTimeout(function(){ if(dlg.open) dlg.close(); if(ok) ok.hidden=true; if(box) box.hidden=true; },1400);
      }catch(err){
        toast(err.message==="upload" ? "تعذر رفع الملف، تحقق من الاتصال وأعد المحاولة" : "تعذر حفظ المساهمة، لم يُرفع أي ملف");
      }finally{ if(btn) btn.disabled=false; if(box&&!($("uploadSuccessBox")&&!$("uploadSuccessBox").hidden)) box.hidden=true; }
    }, true);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
