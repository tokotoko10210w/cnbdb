(() => {
  const cfg = window.CEPCOM_CONFIG || {};
  const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.startsWith('YOUR_') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.startsWith('YOUR_');
  const loginPanel = document.getElementById('login-panel');
  const dashboard = document.getElementById('dashboard');
  const loginMessage = document.getElementById('login-message');
  const client = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const say = (el, text, ok=false) => { el.textContent=text; el.className='form-message'+(ok?' success':''); };
  if (!configured) say(loginMessage, 'ადმინისტრატორის პანელის გასააქტიურებლად შეავსე config.js და მიჰყევი README-ს.');
  function showDashboard(show) { loginPanel.classList.toggle('hidden',show); dashboard.classList.toggle('hidden',!show); }
  async function loadRows() {
    const body = document.getElementById('registrations-body');
    body.innerHTML = '<tr><td colspan="4" class="empty-state">იტვირთება...</td></tr>';
    const { data, error } = await client.from('registrations').select('id,first_name,last_name,email,created_at').order('created_at',{ascending:false});
    if (error) {
      console.error('CEPCOM admin query error:', error);
      body.innerHTML='<tr><td colspan="4" class="empty-state">მონაცემების ჩატვირთვა ვერ მოხერხდა.</td></tr>';
      const tableMessage = document.getElementById('table-message');
      if (tableMessage) tableMessage.textContent = error.message || 'შეამოწმე Supabase-ის წვდომები.';
      return;
    }
    const tableMessage = document.getElementById('table-message');
    if (tableMessage) tableMessage.textContent = '';
    const rows = data || [];
    document.getElementById('total-count').textContent=rows.length;
    const weekAgo=Date.now()-7*24*60*60*1000;
    document.getElementById('week-count').textContent=rows.filter(r=>new Date(r.created_at).getTime()>=weekAgo).length;
    document.getElementById('latest-date').textContent=rows.length?new Date(rows[0].created_at).toLocaleDateString('ka-GE'):'—';
    const search=document.getElementById('search-input').value.trim().toLowerCase();
    const filtered=rows.filter(r=>`${r.first_name} ${r.last_name} ${r.email}`.toLowerCase().includes(search));
    body.innerHTML='';
    if (!filtered.length) { body.innerHTML='<tr><td colspan="4" class="empty-state">რეგისტრაციები ჯერ არ არის.</td></tr>'; return; }
    filtered.forEach(r=>{const tr=document.createElement('tr');[r.first_name,r.last_name,r.email,new Date(r.created_at).toLocaleString('ka-GE')].forEach(value=>{const td=document.createElement('td');td.textContent=value??'';tr.appendChild(td)});body.appendChild(tr)});
  }
  async function syncSession() {
    if (!client) return;
    const {data:{session}}=await client.auth.getSession();
    if (session && session.user.email?.toLowerCase()===cfg.ADMIN_EMAIL.toLowerCase()) { showDashboard(true); await loadRows(); }
    else { if(session) await client.auth.signOut(); showDashboard(false); }
  }
  document.getElementById('login-form').addEventListener('submit',async e=>{
    e.preventDefault(); if(!client)return;
    const email=document.getElementById('admin-email').value.trim().toLowerCase(); const password=document.getElementById('admin-password').value;
    if(email!==cfg.ADMIN_EMAIL.toLowerCase()) return say(loginMessage,'ამ პანელზე ამ ელფოსტით შესვლა დაშვებული არ არის.');
    const {error}=await client.auth.signInWithPassword({email,password});
    if(error) return say(loginMessage,'შესვლა ვერ მოხერხდა. გადაამოწმე ელფოსტა და პაროლი.');
    say(loginMessage,'წარმატებით შეხვედით.',true); await syncSession();
  });
  document.getElementById('logout-btn').addEventListener('click',async()=>{await client.auth.signOut();showDashboard(false)});
  document.getElementById('refresh-btn').addEventListener('click',loadRows);
  document.getElementById('search-input').addEventListener('input',loadRows);
  if(client) syncSession();
})();
