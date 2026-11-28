(() => {
"use strict";
const db=window.supabase.createClient(window.NILEIN_SUPABASE_URL,window.NILEIN_SUPABASE_KEY),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null;const message=s=>$("#adminMessage").textContent=s;
function showLogin(){$("#loginPanel").classList.remove("hidden");$("#dashboard").classList.add("hidden");$("#logout").hidden=true}
async function start(){const {data:{session}}=await db.auth.getSession();if(!session){showLogin();return}user=session.user;const {data:roles,error}=await db.from("user_roles").select("role").eq("user_id",user.id);if(error||!roles?.some(x=>["admin","leader","moderator"].includes(x.role))){await db.auth.signOut();$("#loginMessage").textContent="الحساب لا يملك صلاحية الإدارة.";showLogin();return}$("#loginPanel").classList.add("hidden");$("#dashboard").classList.remove("hidden");$("#logout").hidden=false;$("#whoami").textContent=user.email+" · "+roles.map(x=>x.role).join("، ");await Promise.all([loadSubjects(),loadFaqs(),loadAnnouncements(),loadSubmissions()])}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);$("#loginMessage").textContent="جارٍ التحقق...";const {error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error){$("#loginMessage").textContent="تعذر الدخول: "+error.message;return}await start()});
$("#logout").addEventListener("click",async()=>{await db.auth.signOut();showLogin()});
$("#showForgot").addEventListener("click",()=>{$("#forgotForm").classList.remove("hidden");$("#showForgot").classList.add("hidden");$("#loginMessage").textContent=""});
$("#cancelForgot").addEventListener("click",()=>{$("#forgotForm").classList.add("hidden");$("#showForgot").classList.remove("hidden");$("#loginMessage").textContent=""});
$("#forgotForm").addEventListener("submit",async e=>{e.preventDefault();const email=new FormData(e.currentTarget).get("email").trim();const btn=e.submitter;btn.disabled=true;$("#loginMessage").textContent="جارٍ إرسال رابط الاستعادة...";try{const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/reset-password.html"});$("#loginMessage").textContent=error?"تعذر إرسال الرابط: "+error.message:"إذا كان البريد مسجلاً، فستصلك رسالة استعادة كلمة المرور. افحص الوارد والرسائل غير المرغوب فيها."}catch(err){$("#loginMessage").textContent="حدث خطأ أثناء الإرسال: "+err.message}finally{btn.disabled=false}});

$$("[data-tab]").forEach(b=>b.addEventListener("click",()=>{$$("#dashboard section[id$='Tab']").forEach(x=>x.classList.add("hidden"));$("#"+b.dataset.tab+"Tab").classList.remove("hidden")}));
async function loadSubjects(){const {data,error}=await db.from("subjects").select("id,name,semesters(name,semester_no,academic_years(level_no))").eq("is_active",true).order("name");if(error){message(error.message);return}$("#subjectSelect").innerHTML=(data||[]).map(s=>`<option value="${s.id}">${esc(s.name)} — السنة ${s.semesters?.academic_years?.level_no||""} / ${esc(s.semesters?.name||"")}</option>`).join("")}
$("#resourceForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const submitBtn = form.querySelector('button[type="submit"]');
  const f = new FormData(form);
  const file = f.get("file");
  let path = null;

  if (submitBtn) submitBtn.disabled = true;

  try {
    if (file?.size) {
      message("جارٍ رفع الملف إلى التخزين...");
      const ext = (file.name.match(/\.([A-Za-z0-9]{1,10})$/) || [])[1]?.toLowerCase() || "bin";
      path = "resources/" + crypto.randomUUID() + "." + ext;

      const up = await db.storage
        .from("academic-resources")
        .upload(path, file);

      if (up.error) {
        message("فشل رفع الملف: " + up.error.message);
        return;
      }

      message("تم رفع الملف. جارٍ حفظ البيانات...");
    } else {
      message("جارٍ حفظ البيانات...");
    }

    const { error } = await db.from("resources").insert({
      subject_id: f.get("subject_id"),
      title: f.get("title"),
      description: f.get("description") || null,
      resource_type: f.get("resource_type"),
      status: f.get("status"),
      file_path: path,
      external_url: f.get("external_url") || null,
      file_name: file?.name || null,
      file_size: file?.size || null,
      created_by: user.id
    });

    if (error) {
      if (path) {
        await db.storage.from("academic-resources").remove([path]);
      }
      message("فشل الحفظ: " + error.message);
      return;
    }

    form.reset();
    message("تم حفظ المورد بنجاح.");
  } catch (err) {
    if (path) {
      await db.storage.from("academic-resources").remove([path]).catch(() => {});
    }
    message("فشل الحفظ: " + (err?.message || "حدث خطأ غير متوقع"));
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});
$("#faqForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),{error}=await db.from("faqs").insert({question:f.get("question"),answer:f.get("answer"),status:f.get("status"),created_by:user.id});if(error){message(error.message);return}e.currentTarget.reset();message("تم حفظ السؤال.");loadFaqs()});
$("#announcementForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),{error}=await db.from("announcements").insert({title:f.get("title"),content:f.get("content"),priority:f.get("priority"),status:f.get("status"),created_by:user.id});if(error){message(error.message);return}e.currentTarget.reset();message("تم حفظ الإعلان.");loadAnnouncements()});
async function loadFaqs(){const {data,error}=await db.from("faqs").select("id,question,status").order("created_at",{ascending:false});$("#faqList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<div class="admin-row"><div>${esc(x.question)}<small>${esc(x.status)}</small></div><button class="danger" data-del-faq="${x.id}">حذف</button></div>`).join("")||"لا توجد أسئلة."}
async function loadAnnouncements(){const {data,error}=await db.from("announcements").select("id,title,status").order("created_at",{ascending:false});$("#announcementList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<div class="admin-row"><div>${esc(x.title)}<small>${esc(x.status)}</small></div><button class="danger" data-del-ann="${x.id}">حذف</button></div>`).join("")||"لا توجد إعلانات."}
async function loadSubmissions(){const {data,error}=await db.from("submissions").select("*").eq("status","pending").order("created_at");$("#submissionList").innerHTML=error?esc(error.message):(data||[]).map(x=>`<div class="admin-row"><div><strong>${esc(x.title)}</strong><small>${esc(x.submission_type)} · ${esc(x.submitter_name||"مساهم")} · ${new Date(x.created_at).toLocaleString("ar")}</small><p>${esc(x.content||"")}</p></div><div><button data-review="${x.id}" data-state="approved">قبول</button> <button class="danger" data-review="${x.id}" data-state="rejected">رفض</button></div></div>`).join("")||"لا توجد مساهمات معلقة."}
document.addEventListener("click",async e=>{const f=e.target.closest("[data-del-faq]"),a=e.target.closest("[data-del-ann]"),r=e.target.closest("[data-review]");if(f&&confirm("حذف السؤال؟")){const {error}=await db.from("faqs").delete().eq("id",f.dataset.delFaq);message(error?.message||"تم الحذف.");loadFaqs()}if(a&&confirm("حذف الإعلان؟")){const {error}=await db.from("announcements").delete().eq("id",a.dataset.delAnn);message(error?.message||"تم الحذف.");loadAnnouncements()}if(r){const {error}=await db.from("submissions").update({status:r.dataset.state,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",r.dataset.review);message(error?.message||"تم تحديث حالة المساهمة.");loadSubmissions()}});
start();
})();
