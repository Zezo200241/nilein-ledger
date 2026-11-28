

(() => {
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const db=window.supabase.createClient(window.NILEIN_SUPABASE_URL,window.NILEIN_SUPABASE_KEY);
const yearsGrid=$("#yearsGrid"),resourceGrid=$("#resourceGrid"),searchInput=$("#searchInput"),searchClear=$("#searchClear");
const yearNames=["السنة الأولى","السنة الثانية","السنة الثالثة","السنة الرابعة"];
let semesters=[],subjects=[],resources=[],downloadCounts={},savedIds=new Set(JSON.parse(localStorage.getItem("neelain-saved-courses")||"[]"));
let activeFilter="الكل",activeYear=null,activeSemester=null,currentPreviewItem=null,searchTimer;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches,splash=$("#splash"),splashWillShow=!reduced&&!localStorage.getItem("neelain-splash-seen");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalize=v=>String(v||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064B-\u065F]/g,"").trim();
function toast(s){const e=$("#toast");e.textContent=s;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2600)}
function syncURL(id=null){const u=new URL(location.href);activeYear?u.searchParams.set("year",activeYear):u.searchParams.delete("year");activeSemester?u.searchParams.set("sem",activeSemester):u.searchParams.delete("sem");activeFilter!=="الكل"?u.searchParams.set("filter",activeFilter):u.searchParams.delete("filter");searchInput.value.trim()?u.searchParams.set("q",searchInput.value.trim()):u.searchParams.delete("q");id?u.searchParams.set("course",id):u.searchParams.delete("course");history.replaceState(null,"",u)}
function updateSavedBadge(){const b=$("#savedCountBadge");if(b)b.textContent=savedIds.size;updateFilterPill()}
function updateFilterPill(){const row=$("#filterRow"),a=$(".filter-chip.active",row);if(a){row.style.setProperty("--pill-width",a.offsetWidth+"px");row.style.setProperty("--pill-x",a.offsetLeft+"px")}}
function updateFilterButtons(){$$(".filter-chip").forEach(b=>b.classList.toggle("active",b.dataset.filter===activeFilter));requestAnimationFrame(updateFilterPill)}
function observeReveals(){const nodes=$$(".reveal:not(.observed)");if(!("IntersectionObserver"in window)){nodes.forEach(n=>n.classList.add("in-view"));return}const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in-view");io.unobserve(e.target)}}),{threshold:.12});nodes.forEach(n=>{n.classList.add("observed");io.observe(n)})}

function populateSubmissionSubjects(){
  const sel=$("#subSubject");
  if(!sel)return;
  const opts=['<option value="">غير محدد / عام</option>'].concat(
    (subjects||[]).map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`)
  );
  sel.innerHTML=opts.join("");
}

function renderYears(){yearsGrid.innerHTML=yearNames.map((n,i)=>`<button class="year-card reveal" data-year="${i+1}" aria-label="عرض ${n}" style="--stagger:${i*90}ms"><span class="year-index">YEAR 0${i+1}</span><h3>${n}</h3><p>السمستر ${i*2+1} و${i*2+2}</p><div class="year-bottom"><span>سمستران دراسيان</span><span class="year-arrow">←</span></div></button>`).join("");observeReveals()}
function currentList(){const q=normalize(searchInput.value);return resources.filter(r=>{const sub=subjects.find(s=>s.id===r.subject_id);const sem=semesters.find(s=>s.id===sub?.semester_id);const y=sem?.level_no||r.year;const sn=sem?.semester_no||r.semester;const matchYear=!activeYear||y===activeYear;const matchSem=!activeSemester||sn===activeSemester;const normType = String(r.display_type || "").trim();
const matchFilter = activeFilter === "الكل"
  || (activeFilter === "محفوظاتي" && savedIds.has(r.id))
  || normType === activeFilter
  || (activeFilter === "شيتات" && (r.resource_type === "document" || normType.includes("شيت")));const hay=normalize([r.title,sub?.name,r.description,r.display_type,y,sn].join(" "));return matchYear&&matchSem&&matchFilter&&(!q||hay.includes(q))})}
function renderSemesters(){const w=$("#semesterControls");if(!activeYear){w.hidden=true;w.innerHTML="";return}const list=semesters.filter(s=>s.level_no===activeYear).sort((a,b)=>a.semester_no-b.semester_no);w.hidden=false;w.innerHTML=`<button class="semester-chip ${!activeSemester?"active":""}" data-semester="all">الكل</button>`+list.map(s=>`<button class="semester-chip ${activeSemester===s.semester_no?"active":""}" data-semester="${s.semester_no}">${esc(s.name||"السمستر "+s.semester_no)}</button>`).join("")}
function renderResources(){const list=currentList(),groups=new Map();list.forEach(r=>{const sub=subjects.find(s=>s.id===r.subject_id),key=r.subject_id||"general";if(!groups.has(key))groups.set(key,{name:sub?.name||"موارد عامة",items:[],total:0});groups.get(key).items.push(r);groups.get(key).total+=Number(downloadCounts[r.id]||0)});resourceGrid.innerHTML=[...groups].map(([key,g])=>`<section class="subject-group"><header class="subject-heading"><h3>${esc(g.name)}</h3><span class="badge">↓ ${g.total} تحميل</span></header><div class="subject-resources">${g.items.map(r=>`<article class="resource-card stagger-in" data-type="${esc(r.display_type)}"><div class="file-icon">${esc(r.format)}</div><div class="resource-info"><h3>${esc(r.title)}</h3><p>${esc(r.year_label)} · ${esc(r.semester_label)}</p><div class="resource-meta"><span class="badge type">${esc(r.display_type)}</span><span class="badge">${esc(r.format)} · ${esc(r.size_label)}</span><span class="badge">↓ ${Number(downloadCounts[r.id]||0)} تحميل</span></div></div><div class="card-actions"><button class="bookmark-btn ${savedIds.has(r.id)?"is-saved":""}" data-bookmark="${esc(r.id)}" aria-label="حفظ المادة">${savedIds.has(r.id)?"★":"☆"}</button><button class="file-open" data-id="${esc(r.id)}" aria-label="معاينة ${esc(r.title)}">↗</button></div></article>`).join("")}</div></section>`).join("");const empty=$("#emptyState");empty.hidden=list.length>0;resourceGrid.hidden=list.length===0;if(!list.length){$("#emptyTitle").textContent=activeFilter==="محفوظاتي"?"قائمة محفوظاتك فارغة حالياً":"لا توجد موارد مطابقة";$("#emptyDesc").textContent="ستظهر الموارد المنشورة هنا عند إضافتها إلى المكتبة."}}
function refresh(skeleton=false,updateUrl=true){clearTimeout(searchTimer);const draw=()=>{if(updateUrl)syncURL();renderSemesters();renderResources();const bits=["المكتبة العامة",activeFilter==="محفوظاتي"?"محفوظاتي ★":"",activeYear?yearNames[activeYear-1]:"جميع السنوات",activeSemester?"السمستر "+activeSemester:""].filter(Boolean);const totalMatched = currentList().length;
$("#activePath").innerHTML = bits.map((x,i)=>(i?"<span>›</span>":"")+"<span>"+esc(x)+"</span>").join("") + `<span class="result-count-pill">${totalMatched} نتيجة</span>`};if(skeleton){searchTimer=setTimeout(draw,60)}else{draw()}}
function restoreURL(){const p=new URLSearchParams(location.search),y=Number(p.get("year")),s=Number(p.get("sem"));if(y>=1&&y<=4)activeYear=y;if(s>=1&&s<=8){activeSemester=s;if(!activeYear)activeYear=Math.ceil(s/2)}const f=p.get("filter");if(["الكل","محفوظاتي","محاضرات","شيتات","امتحانات","ملخصات"].includes(f))activeFilter=f;if(p.get("q"))searchInput.value=p.get("q");updateFilterButtons();refresh(false,false)}
function formatSize(n){if(!n)return"—";if(n<1024)return n+" B";if(n<1048576)return(n/1024).toFixed(1)+" KB";return(n/1048576).toFixed(1)+" MB"}
function openPreview(r){currentPreviewItem=r;syncURL(r.id);$("#previewTitle").textContent=r.title;$("#previewSubtitle").textContent=r.display_type+" · "+r.format;$("#previewFileMark").textContent=r.format;$("#previewDetails").innerHTML=`<div class="preview-detail"><b>${esc(r.year_label)}</b><span>السنة الدراسية</span></div><div class="preview-detail"><b>${esc(r.semester_label)}</b><span>الفصل الدراسي</span></div><div class="preview-detail"><b>${esc(r.size_label)}</b><span>حجم الملف</span></div><div class="preview-detail"><b>${Number(downloadCounts[r.id]||0)}</b><span>طلبات التنزيل المسجلة</span></div>`;$("#previewAction").disabled=!r.file_path&&!r.external_url;$("#previewAction").textContent=r.file_path?"تنزيل الملف ↓":r.external_url?"فتح الرابط ↗":"الملف غير متاح";$("#previewAction").onclick=downloadCurrent;$("#previewDialog").showModal()}
async function downloadCurrent(){const r=currentPreviewItem;if(!r)return;if(r.external_url&&!r.file_path){window.open(r.external_url,"_blank","noopener");return}try{const {data,error}=await db.storage.from("academic-resources").createSignedUrl(r.file_path,90,{download:r.file_name||true});if(error)throw error;const {error:countError}=await db.rpc("register_resource_download",{p_resource_id:r.id});if(countError)console.warn("Download count RPC:",countError);else downloadCounts[r.id]=Number(downloadCounts[r.id]||0)+1;renderResources();openPreview(r);window.open(data.signedUrl,"_blank","noopener");toast("تم تجهيز رابط التنزيل")}catch(e){console.error(e);toast("تعذر تجهيز التنزيل. تأكد من نشر المورد وصلاحية الملف.")}}
function closePreview(){if($("#previewDialog").open)$("#previewDialog").close();currentPreviewItem=null;syncURL()}
async function loadExtras(){try{const [annRes,faqRes]=await Promise.all([db.from("announcements").select("id,title,content,priority,created_at").eq("status","published").order("created_at",{ascending:false}).limit(6),db.from("faqs").select("id,question,answer").eq("status","published").order("created_at",{ascending:true})]);const annSec=$("#announcementsSection"),annGrid=$("#announcementsGrid");if(annSec&&annGrid){const items=annRes.error?[]:(annRes.data||[]);annSec.hidden=!items.length;if(items.length){const labels={urgent:"عاجل",important:"مهم",normal:"عام"};annGrid.innerHTML=items.map(a=>{const p=a.priority||"normal";return`<article class="announcement-card is-${esc(p)}"><div class="announcement-top"><h3>${esc(a.title)}</h3><span class="priority-badge ${esc(p)}">${esc(labels[p]||p)}</span></div><p>${esc(a.content||"")}</p></article>`}).join("")}}const faqSec=$("#faqsSection"),faqList=$("#faqList"),faqChip=$("#faqsCountChip");if(faqSec&&faqList){const faqs=faqRes.error?[]:(faqRes.data||[]);faqSec.hidden=!faqs.length;if(faqChip)faqChip.textContent=faqs.length+" أسئلة";if(faqs.length){faqList.innerHTML=faqs.map(q=>`<details class="faq-item"><summary>${esc(q.question)}</summary><div class="faq-answer">${esc(q.answer||"")}</div></details>`).join("")}}}catch(e){console.warn("Extras load:",e)}}
async function updateVisitsCounter(){const el=$("#siteVisitsCount");if(!el)return;const sessionKey="neelain-session-counted";const localFallback=()=>{let v=Number(localStorage.getItem("neelain-site-visits")||0);if(!sessionStorage.getItem(sessionKey)){v+=1;localStorage.setItem("neelain-site-visits",String(v));sessionStorage.setItem(sessionKey,"1")}return v};try{if(!sessionStorage.getItem(sessionKey)){const {data,error}=await db.rpc("increment_site_visits");if(!error&&data!=null){sessionStorage.setItem(sessionKey,"1");localStorage.setItem("neelain-site-visits",String(data));el.textContent=String(data);return}}const cached=localStorage.getItem("neelain-site-visits");el.textContent=cached||String(localFallback())}catch(_){el.textContent=String(localFallback())}}
async function loadData(){try{resourceGrid.innerHTML=Array.from({length:4},()=>'<div class="skeleton"></div>').join("");const [yr,se,sub,res,cnt]=await Promise.all([db.from("academic_years").select("id,level_no,name").eq("is_active",true).order("level_no"),db.from("semesters").select("id,academic_year_id,semester_no,name,academic_years!inner(level_no)").eq("is_active",true).order("semester_no"),db.from("subjects").select("id,semester_id,name,description").eq("is_active",true).order("name"),db.from("resources").select("id,subject_id,title,description,resource_type,file_path,external_url,file_name,file_size,subjects!inner(id,semester_id,semesters!inner(semester_no,name,academic_years!inner(level_no)))").eq("status","published").order("created_at",{ascending:false}),db.rpc("get_resource_download_counts")]);for(const x of [yr,se,sub,res,cnt])if(x.error)throw x.error;loadExtras();semesters=se.data.map(s=>({id:s.id,semester_no:s.semester_no,name:s.name,level_no:s.academic_years.level_no}));subjects=sub.data;downloadCounts=Object.fromEntries((cnt.data||[]).map(x=>[x.resource_id,Number(x.download_count)]));resources=res.data.map(r=>{const sem=r.subjects.semesters,year=sem.academic_years.level_no,semester=sem.semester_no;const type=r.resource_type;return{...r,year,semester,year_label:"السنة "+year,semester_label:sem.name||"السمستر "+semester,display_type:({pdf:"محاضرات",document:"شيتات",image:"ملخصات",link:"ملخصات",other:"ملفات"})[type]||"ملفات",format:({pdf:"PDF",document:"DOC",image:"IMG",link:"LINK",other:"FILE"})[type]||"FILE",size_label:formatSize(r.file_size)}});renderYears();
      syncCascadeSelectors();restoreURL();updateSavedBadge();const id=new URLSearchParams(location.search).get("course");if(id){const r=resources.find(x=>x.id===id);if(r)setTimeout(()=>openPreview(r),splashWillShow?2300:100)}(() => {
  const vEl = $("#siteVisitsCount");
  if (!vEl) return;
  let cur = Number(localStorage.getItem("neelain-site-visits") || vEl.textContent || 0);
  if (!sessionStorage.getItem("neelain-ui-visit-counted")) {
    cur = Math.max(1, cur + 1);
    localStorage.setItem("neelain-site-visits", String(cur));
    sessionStorage.setItem("neelain-ui-visit-counted", "1");
  }
  vEl.textContent = String(cur);
})();}catch(e){console.error("Supabase:",e);resourceGrid.innerHTML="";resourceGrid.hidden=true;$("#emptyState").hidden=false;$("#emptyTitle").textContent="تعذر تحميل المكتبة";$("#emptyDesc").textContent="راجع اتصال قاعدة البيانات وسياسات القراءة، ثم أعد المحاولة."}}
yearsGrid.addEventListener("click",e=>{const b=e.target.closest("[data-year]");if(!b)return;activeYear=Number(b.dataset.year);activeSemester=null;searchInput.value="";if(activeFilter==="محفوظاتي")activeFilter="الكل";updateFilterButtons();refresh(true);$("#library").scrollIntoView({behavior:"smooth"})});
$("#semesterControls").addEventListener("click",e=>{const b=e.target.closest("[data-semester]");if(!b)return;activeSemester=b.dataset.semester==="all"?null:Number(b.dataset.semester);refresh(true)});
resourceGrid.addEventListener("click",e=>{const b=e.target.closest("[data-bookmark]");if(b){const id=b.dataset.bookmark;savedIds.has(id)?savedIds.delete(id):savedIds.add(id);localStorage.setItem("neelain-saved-courses",JSON.stringify([...savedIds]));updateSavedBadge();refresh();return}const o=e.target.closest("[data-id]");if(o){const r=resources.find(x=>x.id===o.dataset.id);if(r)openPreview(r)}});
if(searchInput){searchInput.disabled=false;searchInput.readOnly=false;}
$$(".filter-chip").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;if(searchInput){searchInput.disabled=false;searchInput.readOnly=false;}updateFilterButtons();refresh(false)}));
searchInput.addEventListener("input",()=>{searchInput.disabled=false;searchInput.readOnly=false;searchClear.hidden=!searchInput.value;refresh(false,false)});
searchClear.addEventListener("click",()=>{searchInput.disabled=false;searchInput.readOnly=false;searchInput.value="";searchClear.hidden=true;refresh(false,false);searchInput.focus()});
$("#resetSearch").addEventListener("click",()=>{searchInput.value="";searchClear.hidden=true;activeYear=activeSemester=null;activeFilter="الكل";updateFilterButtons();refresh()});
$("#previewClose").addEventListener("click",closePreview);$("#previewDialog").addEventListener("click",e=>{if(e.target===$("#previewDialog"))closePreview()});$("#previewDialog").addEventListener("cancel",()=>{currentPreviewItem=null;syncURL()});
$("#previewShare").addEventListener("click",async()=>{if(!currentPreviewItem)return;const u=new URL(location.href);u.searchParams.set("course",currentPreviewItem.id);try{if(navigator.share)await navigator.share({title:currentPreviewItem.title,url:u.href});else{await navigator.clipboard.writeText(u.href);toast("تم نسخ الرابط")}}catch(e){if(e.name!=="AbortError")toast("تعذرت المشاركة")}});
$("#themeToggle").addEventListener("click",()=>{const t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;localStorage.setItem("neelain-theme",t)});const theme=localStorage.getItem("neelain-theme");if(theme)document.documentElement.dataset.theme=theme;
$("#menuToggle").addEventListener("click",()=>{const o=$("#navLinks").classList.toggle("open");$("#menuToggle").setAttribute("aria-expanded",String(o))});$$("#navLinks a").forEach(a=>a.addEventListener("click",()=>{$("#navLinks").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false")}));
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"||e.key==="/"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){e.preventDefault();searchInput.focus()}});
function onScroll(){const max=document.documentElement.scrollHeight-innerHeight;const sp=$("#scrollProgress");if(sp)sp.style.width=(max>0?scrollY/max*100:0)+"%";const btt=$("#backToTop");if(btt)btt.classList.toggle("visible",scrollY>420)}addEventListener("scroll",onScroll,{passive:true});$("#backToTop")?.addEventListener("click",()=>$("#top").scrollIntoView({behavior:"smooth"}));$("#yearNow").textContent=new Date().getFullYear();
$("#backToTop").setAttribute("aria-label","العودة إلى الأعلى");
if(splash){if(splashWillShow){localStorage.setItem("neelain-splash-seen","1");setTimeout(()=>splash.classList.add("is-leaving"),2200);setTimeout(()=>splash.remove(),3150)}else splash.remove()}
document.addEventListener("pointermove",e=>{const c=e.target.closest(".year-card,.resource-card");if(!c)return;const r=c.getBoundingClientRect();c.style.setProperty("--spot-x",(e.clientX-r.left)+"px");c.style.setProperty("--spot-y",(e.clientY-r.top)+"px")},{passive:true});
addEventListener("resize",()=>requestAnimationFrame(updateFilterPill),{passive:true});
updateVisitsCounter();




{
  const dlg = $("#feedbackDialog");
  const frm = $("#feedbackForm");
  const typeSel = $("#subType");
  const resFields = $("#subResourceFields");
  const fileInput = $("#subFile");
  const filePill = $("#selectedFilePill");
  const fileInfo = $("#selectedFileInfo");
  const clearFileBtn = $("#clearSelectedFile");
  const progBox = $("#uploadProgressBox");
  const progBar = $("#uploadProgressBar");
  const progPct = $("#uploadProgressPercent");
  const progLbl = $("#uploadProgressLabel");
  const okBox = $("#uploadSuccessBox");
  const allowed = ["suggestion", "resource", "correction", "schedule", "faq", "other"];

  function syncResourceFieldsVisibility(){
    if (!typeSel || !resFields) return;
    const isResource = typeSel.value === "resource";
    if (isResource) {
      resFields.setAttribute("data-open", "1");
      resFields.hidden = false;
    } else {
      resFields.removeAttribute("data-open");
      resFields.hidden = true;
    }
  }

  function setProgress(pct, label){
    if (!progBox) return;
    progBox.hidden = false;
    if (progBar) progBar.style.width = Math.min(100, Math.max(0, pct)) + "%";
    if (progPct) progPct.textContent = Math.round(pct) + "%";
    if (progLbl && label) progLbl.textContent = label;
  }

  if (fileInput) {
    fileInput.addEventListener("change", () => {
      const f = fileInput.files?.[0];
      if (!f) {
        if (filePill) filePill.hidden = true;
        return;
      }
      if (fileInfo) fileInfo.textContent = `${f.name} (${formatSize(f.size)})`;
      if (filePill) filePill.hidden = false;
    });
  }

  clearFileBtn?.addEventListener("click", () => {
    if (fileInput) fileInput.value = "";
    if (filePill) filePill.hidden = true;
  });

  typeSel?.addEventListener("change", syncResourceFieldsVisibility);

  if (dlg) {
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-open-feedback]");
      if (!trigger) return;
      if (okBox) okBox.hidden = true;
      if (progBox) progBox.hidden = true;
      const presetType = trigger.getAttribute("data-open-feedback");
      if (presetType && typeSel && allowed.includes(presetType)) {
        typeSel.value = presetType;
      }
      syncResourceFieldsVisibility();
      dlg.showModal();
    });
    $("#feedbackClose")?.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
    syncResourceFieldsVisibility();

    frm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#feedbackSubmitBtn");
      const fd = new FormData(frm);
      const title = String(fd.get("title") || "").trim();
      const content = String(fd.get("content") || "").trim();
      const rawType = String(fd.get("submission_type") || "suggestion").trim();
      const submission_type = allowed.includes(rawType) ? rawType : "suggestion";
      const submitter_name = String(fd.get("submitter_name") || "").trim() || null;

      if (!title || !content) {
        toast("يرجى تعبئة العنوان والتفاصيل");
        return;
      }
      if (btn) btn.disabled = true;
      if (okBox) okBox.hidden = true;
      let progressTimer = null;

      try {
        const isResource = submission_type === "resource";
        const file = isResource ? fd.get("file") : null;
        const rawSubjectId = isResource ? String(fd.get("subject_id") || "").trim() : "";
        const subject_id = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawSubjectId) ? rawSubjectId : null;
        let file_path = null, file_name = null, file_size = null;

        if (file && file.size > 0) {
          if (file.size > 25 * 1024 * 1024) {
            throw new Error("حجم الملف يتجاوز 25 ميجابايت");
          }
          let simPct = 12;
          setProgress(simPct, "جارٍ رفع الملف للمراجعة...");
          progressTimer = setInterval(() => {
            simPct = Math.min(86, simPct + 9);
            setProgress(simPct, "جارٍ رفع الملف للمراجعة...");
          }, 220);

          const ext = (file.name.match(/\.([A-Za-z0-9]{1,10})$/) || [])[1]?.toLowerCase() || "bin";
          file_path = "submissions/" + crypto.randomUUID() + "." + ext;
          const up = await db.storage.from("academic-resources").upload(file_path, file);
          clearInterval(progressTimer);
          if (up.error) throw up.error;
          file_name = file.name;
          file_size = file.size;
          setProgress(92, "جارٍ حفظ بيانات المساهمة...");
        } else {
          setProgress(65, "جارٍ إرسال طلبك للمشرفين...");
        }

        const yrText = isResource ? (document.querySelector("#subYear")?.selectedOptions?.[0]?.textContent?.trim() || "") : "";
        const semText = isResource ? (document.querySelector("#subSemesterSelect")?.selectedOptions?.[0]?.textContent?.trim() || "") : "";
        const scopePrefix = (yrText || semText) ? `[${[yrText, semText].filter(Boolean).join(" / ")}]
` : "";

        const { error } = await db.from("submissions").insert([{
          title,
          submission_type,
          submitter_name,
          content: scopePrefix ? (scopePrefix + (content || "")) : content,
          subject_id,
          file_path,
          file_name,
          file_size,
          status: "pending"
        }]);
        if (error && file_path) {
          await db.storage.from("academic-resources").remove([file_path]).catch(() => {});
        }
        if (error) throw error;

        setProgress(100, "اكتمل الرفع");
        setTimeout(() => {
          if (progBox) progBox.hidden = true;
          if (okBox) okBox.hidden = false;
        }, 240);

        frm.reset();
        if (filePill) filePill.hidden = true;
        syncResourceFieldsVisibility();
        toast("تم الرفع للمراجعة بنجاح");
        setTimeout(() => {
          if (dlg.open) dlg.close();
          if (okBox) okBox.hidden = true;
        }, 1700);
      } catch (err) {
        clearInterval(progressTimer);
        if (progBox) progBox.hidden = true;
        console.error("Submission error:", err);
        toast("فشل الإرسال: " + (err?.message || "خطأ غير معروف"));
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
}

loadData();
      setTimeout(populateSubmissionSubjects, 300);
})();

function syncCascadeSelectors(){
  const yrSel = document.querySelector("#subYear");
  const semGroup = document.querySelector("#subSemesterGroup");
  const semSel = document.querySelector("#subSemesterSelect");
  const subGroup = document.querySelector("#subSubjectGroup");
  const subSel = document.querySelector("#subSubject");
  if (!yrSel || !semSel || !subSel) return;

  const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

  const yearsList = [
    { level_no: 1, name: "السنة الأولى" },
    { level_no: 2, name: "السنة الثانية" },
    { level_no: 3, name: "السنة الثالثة" },
    { level_no: 4, name: "السنة الرابعة" }
  ];

  const prevYear = yrSel.value;
  yrSel.innerHTML = '<option value="">اختر السنة الدراسية</option>' +
    yearsList.map((y) => `<option value="${y.level_no}">${y.name}</option>`).join("");
  if (["1", "2", "3", "4"].includes(prevYear)) {
    yrSel.value = prevYear;
  }

  function setVisible(el, show){
    if (!el) return;
    if (show) {
      el.setAttribute("data-open", "1");
      el.hidden = false;
    } else {
      el.removeAttribute("data-open");
      el.hidden = true;
    }
  }

  function updateSemesters(){
    const lvl = Number(yrSel.value || 0);
    if (!lvl) {
      setVisible(semGroup, false);
      setVisible(subGroup, false);
      semSel.innerHTML = '<option value="">اختر السمستر</option>';
      subSel.innerHTML = '<option value="">غير محدد / عام للسمستر</option>';
      return;
    }

    const dbSems = (typeof semesters !== "undefined" && Array.isArray(semesters)) ? semesters : [];
    let matched = dbSems
      .filter((s) => Number(s.level_no) === lvl)
      .sort((a, b) => Number(a.semester_no) - Number(b.semester_no));

    if (!matched.length) {
      const s1 = (lvl - 1) * 2 + 1;
      const s2 = (lvl - 1) * 2 + 2;
      matched = [
        { id: "sem-" + s1, semester_no: s1, name: "السمستر " + s1 },
        { id: "sem-" + s2, semester_no: s2, name: "السمستر " + s2 }
      ];
    }

    const prevSem = semSel.value;
    semSel.innerHTML = '<option value="">اختر السمستر</option>' +
      matched.map((s) => {
        const label = s.name || ("السمستر " + s.semester_no);
        return `<option value="${escHtml(String(s.id))}">${escHtml(label)}</option>`;
      }).join("");

    if (prevSem && [...semSel.options].some((o) => o.value === prevSem)) {
      semSel.value = prevSem;
    } else {
      semSel.value = "";
    }

    setVisible(semGroup, true);
    updateSubjects();
  }

  function updateSubjects(){
    const semId = semSel.value;
    if (!semId) {
      setVisible(subGroup, false);
      subSel.innerHTML = '<option value="">غير محدد / عام للسمستر</option>';
      return;
    }

    const dbSubs = (typeof subjects !== "undefined" && Array.isArray(subjects)) ? subjects : [];
    const matchedSubs = dbSubs.filter((m) => String(m.semester_id) === String(semId));

    const prevSub = subSel.value;
    subSel.innerHTML = '<option value="">غير محدد / عام للسمستر</option>' +
      matchedSubs.map((m) => `<option value="${escHtml(String(m.id))}">${escHtml(m.name || "مقرر دراسي")}</option>`).join("");

    if (prevSub && [...subSel.options].some((o) => o.value === prevSub)) {
      subSel.value = prevSub;
    } else {
      subSel.value = "";
    }

    setVisible(subGroup, true);
  }

  yrSel.onchange = updateSemesters;
  yrSel.oninput = updateSemesters;
  semSel.onchange = updateSubjects;
  semSel.oninput = updateSubjects;

  const dlg = document.querySelector("#feedbackDialog");
  if (dlg && !dlg.dataset.cascadeObserved) {
    dlg.dataset.cascadeObserved = "1";
    new MutationObserver(() => {
      if (dlg.open) syncCascadeSelectors();
    }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }

  updateSemesters();
}

function applyDataCounts(){
  document.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.getAttribute("data-count"));
    if (!Number.isNaN(target)) el.textContent = String(target);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    syncCascadeSelectors();
    applyDataCounts();
  });
} else {
  syncCascadeSelectors();
  applyDataCounts();
}
setTimeout(() => {
  syncCascadeSelectors();
  applyDataCounts();
}, 300);


function initMemorialBanner(){
  const banner = document.querySelector("#memorialBanner");
  const closeBtn = document.querySelector("#memorialClose");
  if (!banner) return;

  let hideTimer = null;
  const hideBanner = () => {
    banner.classList.remove("is-visible");
    banner.setAttribute("aria-hidden", "true");
    clearTimeout(hideTimer);
  };

  const showBanner = () => {
    banner.classList.add("is-visible");
    banner.setAttribute("aria-hidden", "false");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideBanner, 6500);
  };

  closeBtn?.addEventListener("click", hideBanner);

  // يظهر بعد انتهاء شاشة الترحيب (أو بعد 450ms إذا كانت شاشة الترحيب قد انتهت مسبقاً في الجلسة)
  const splashEl = document.querySelector("#splash");
  const delay = splashEl ? 2750 : 450;
  setTimeout(showBanner, delay);
}

initMemorialBanner();


(() => {
  const sp = document.getElementById("splash");
  if (!sp) return;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = localStorage.getItem("neelain-splash-seen");
  if (reduced || seen) {
    sp.remove();
    return;
  }
  localStorage.setItem("neelain-splash-seen", "1");
  setTimeout(() => sp.classList.add("is-leaving"), 2100);
  setTimeout(() => { if (sp.parentNode) sp.remove(); }, 2950);
})();


(() => {
  function forceShowAllReveals() {
    document.querySelectorAll(".reveal").forEach((el) => {
      el.classList.add("in-view");
      el.style.opacity = "1";
      el.style.transform = "none";
    });
  }

  function renderFallbackYearsIfEmpty() {
    const grid = document.getElementById("yearsGrid");
    if (!grid || grid.children.length > 0) return;
    const names = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة"];
    grid.innerHTML = names.map((n, i) => `
      <button class="year-card reveal in-view" data-year="${i + 1}" aria-label="عرض ${n}" style="opacity:1;transform:none;">
        <span class="year-index">YEAR 0${i + 1}</span>
        <h3>${n}</h3>
        <p>السمستر ${i * 2 + 1} و${i * 2 + 2}</p>
        <div class="year-bottom"><span>سمستران دراسيان</span><span class="year-arrow">←</span></div>
      </button>
    `).join("");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      forceShowAllReveals();
      renderFallbackYearsIfEmpty();
    });
  } else {
    forceShowAllReveals();
    renderFallbackYearsIfEmpty();
  }

  setTimeout(() => {
    forceShowAllReveals();
    renderFallbackYearsIfEmpty();
  }, 500);
})();


(() => {
  const input = document.getElementById("searchInput");
  const clearBtn = document.getElementById("searchClear");
  const grid = document.getElementById("resourceGrid");
  const empty = document.getElementById("emptyState");
  if (!input || !grid) return;

  function normAr(s){
    return String(s || "")
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[\u064B-\u065F]/g, "")
      .trim();
  }

  function runLiveFilter(){
    const q = normAr(input.value);
    if (clearBtn) clearBtn.hidden = !input.value;

    const groups = [...grid.querySelectorAll(".subject-group")];
    let visibleCards = 0;

    groups.forEach((grp) => {
      const grpTitle = normAr(grp.querySelector(".subject-heading h3")?.textContent || "");
      const cards = [...grp.querySelectorAll(".resource-card")];
      let grpMatches = 0;

      cards.forEach((card) => {
        const hay = normAr((card.textContent || "") + " " + grpTitle);
        const ok = !q || hay.includes(q);
        card.style.display = ok ? "" : "none";
        if (ok) {
          grpMatches += 1;
          visibleCards += 1;
        }
      });

      grp.style.display = grpMatches > 0 ? "" : "none";
    });

    const countPill = document.querySelector("#activePath .result-count-pill");
    if (countPill) {
      countPill.textContent = `${visibleCards} نتيجة`;
    }

    if (empty && groups.length > 0) {
      empty.hidden = visibleCards > 0;
      grid.hidden = visibleCards === 0;
    }
  }

  input.addEventListener("input", () => {
    input.disabled = false;
    input.readOnly = false;
    runLiveFilter();
  });

  clearBtn?.addEventListener("click", () => {
    input.value = "";
    clearBtn.hidden = true;
    runLiveFilter();
    input.focus();
  });

  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      setTimeout(runLiveFilter, 40);
    });
  });

  setTimeout(runLiveFilter, 600);
})();
