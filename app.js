const supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

let entries = [];
let goals = [];
let draggedGoalId = null;

const fmt = n => '£' + Number(n).toLocaleString('en-GB', {minimumFractionDigits:2, maximumFractionDigits:2});

// ---------- Auth ----------

async function initAuth(){
  const {data: {session}} = await supabaseClient.auth.getSession();
  if(session){
    showApp();
  } else {
    showAuth();
  }

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if(session) showApp(); else showAuth();
  });
}

function showAuth(){
  document.getElementById('authView').style.display = '';
  document.getElementById('appView').style.display = 'none';
}

async function showApp(){
  document.getElementById('authView').style.display = 'none';
  document.getElementById('appView').style.display = '';
  await loadData();
}

document.getElementById('authForm').addEventListener('submit', async (ev)=>{
  ev.preventDefault();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const note = document.getElementById('authNote');
  note.textContent = '';
  note.classList.remove('success');

  const {error} = await supabaseClient.auth.signInWithPassword({email, password});
  if(error){ note.textContent = error.message; }
});

document.getElementById('signUpBtn').addEventListener('click', async ()=>{
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const note = document.getElementById('authNote');
  note.textContent = '';
  note.classList.remove('success');

  if(!email || !password){ note.textContent = 'Enter an email and password first.'; return; }

  const {data, error} = await supabaseClient.auth.signUp({email, password});
  if(error){ note.textContent = error.message; return; }

  // When "Confirm email" is on, Supabase deliberately doesn't return an error
  // for an email that's already registered (to avoid leaking which emails
  // exist) — instead it returns a user with an empty identities array.
  if(data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0){
    note.textContent = 'An account with that email already exists — try signing in instead.';
    return;
  }

  if(data.session){
    note.textContent = 'Account created — you\'re signed in.';
    note.classList.add('success');
  } else {
    note.textContent = 'Account created. Check your email to confirm, then sign in.';
    note.classList.add('success');
  }
});

document.getElementById('signOutBtn').addEventListener('click', async ()=>{
  await supabaseClient.auth.signOut();
});

// ---------- Data loading ----------

async function loadData(){
  const [{data: entryRows, error: entryErr}, {data: goalRows, error: goalErr}] = await Promise.all([
    supabaseClient.from('entries').select('*').order('entry_date', {ascending:false}),
    supabaseClient.from('goals').select('*').order('position', {ascending:true})
  ]);

  if(entryErr) console.error('Failed to load entries', entryErr);
  if(goalErr) console.error('Failed to load goals', goalErr);

  entries = (entryRows || []).map(r => ({id:r.id, date:r.entry_date, amount:Number(r.amount)}));
  goals = (goalRows || []).map(r => ({id:r.id, name:r.name, target:Number(r.target), position:r.position}));

  document.getElementById('entryDate').valueAsDate = new Date();
  document.getElementById('entryDate').max = localISO(new Date());
  render();
}

// ---------- Totals (fixed: compare date strings, not Date objects) ----------

function pad(n){ return String(n).padStart(2, '0'); }
function localISO(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }

function startOfWeekStr(now){
  const dt = new Date(now);
  const day = (dt.getDay() + 6) % 7; // Monday = 0
  dt.setDate(dt.getDate() - day);
  return localISO(dt);
}

function startOfMonthStr(now){
  return `${now.getFullYear()}-${pad(now.getMonth()+1)}-01`;
}

function computeTotals(){
  const now = new Date();
  const weekStartStr = startOfWeekStr(now);
  const monthStartStr = startOfMonthStr(now);

  let grand=0, week=0, month=0;
  entries.forEach(e=>{
    grand += e.amount;
    if(e.date >= weekStartStr) week += e.amount;   // string compare works: ISO dates sort chronologically
    if(e.date >= monthStartStr) month += e.amount;
  });
  return {grand, week, month};
}

function renderTotals(){
  const {grand, week, month} = computeTotals();
  document.getElementById('grandTotal').textContent = fmt(grand);
  document.getElementById('weekTotal').textContent = fmt(week);
  document.getElementById('monthTotal').textContent = fmt(month);
}

// ---------- Entries ----------

function renderEntries(){
  const body = document.getElementById('entryBody');
  body.innerHTML = '';
  const sorted = [...entries].sort((a,b)=> b.date.localeCompare(a.date));
  if(sorted.length===0){
    body.innerHTML = '<tr class="empty-row"><td colspan="3">No entries yet &mdash; add today\'s figure above.</td></tr>';
    return;
  }
  sorted.forEach(e=>{
    const tr = document.createElement('tr');
    const dateTd = document.createElement('td');
    dateTd.textContent = new Date(e.date+'T00:00:00').toLocaleDateString('en-GB', {weekday:'short', day:'2-digit', month:'short', year:'numeric'});
    const amtTd = document.createElement('td');
    amtTd.textContent = fmt(e.amount);
    amtTd.className = e.amount === 0 ? 'amt-zero' : 'amt';
    const actionTd = document.createElement('td');
    const del = document.createElement('button');
    del.className = 'ghost';
    del.textContent = 'Remove';
    del.onclick = () => removeEntry(e.id);
    actionTd.appendChild(del);
    tr.appendChild(dateTd); tr.appendChild(amtTd); tr.appendChild(actionTd);
    body.appendChild(tr);
  });
}

async function removeEntry(id){
  const {error} = await supabaseClient.from('entries').delete().eq('id', id);
  if(error){ console.error('Failed to remove entry', error); return; }
  entries = entries.filter(e => e.id !== id);
  render();
}

document.getElementById('entryForm').addEventListener('submit', async (ev)=>{
  ev.preventDefault();
  const dateEl = document.getElementById('entryDate');
  const amtEl = document.getElementById('entryAmount');
  const errEl = document.getElementById('dateError');
  errEl.textContent = '';
  const date = dateEl.value;
  const amount = parseFloat(amtEl.value);
  if(!date || isNaN(amount) || amount < 0) return;

  const todayStr = localISO(new Date());
  if(date > todayStr){
    errEl.textContent = "Can't log income for a future date.";
    return;
  }

  const {data: {user}} = await supabaseClient.auth.getUser();

  // upsert on (user_id, entry_date) so re-adding the same day updates it instead of duplicating
  const {data, error} = await supabaseClient
    .from('entries')
    .upsert({entry_date: date, amount, user_id: user.id}, {onConflict:'user_id,entry_date'})
    .select()
    .single();

  if(error){ console.error('Failed to save entry', error); return; }

  const idx = entries.findIndex(e => e.date === date);
  const record = {id:data.id, date:data.entry_date, amount:Number(data.amount)};
  if(idx >= 0) entries[idx] = record; else entries.push(record);

  amtEl.value = '';
  render();
});

// ---------- Goals ----------

function renderGoals(){
  const stack = document.getElementById('goalStack');
  stack.innerHTML = '';
  if(goals.length===0){
    stack.innerHTML = '<p class="no-goals">No goals yet. Add one above to start saving toward it.</p>';
    return;
  }
  const {grand} = computeTotals();
  let remaining = grand;

  goals.forEach((g, idx)=>{
    const filled = Math.min(remaining, g.target);
    const pct = Math.min(100, (filled / g.target) * 100);
    const done = filled >= g.target;
    const toGo = Math.max(0, g.target - filled);
    remaining = Math.max(0, remaining - g.target);

    const card = document.createElement('div');
    card.className = 'goal-card' + (done ? ' done' : '');
    card.draggable = true;
    card.dataset.id = g.id;

    card.addEventListener('dragstart', () => {
      draggedGoalId = g.id;
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      draggedGoalId = null;
      document.querySelectorAll('.goal-card').forEach(c => c.classList.remove('drag-over'));
    });
    card.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      if(g.id !== draggedGoalId) card.classList.add('drag-over');
    });
    card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
    card.addEventListener('drop', async (ev) => {
      ev.preventDefault();
      card.classList.remove('drag-over');
      if(!draggedGoalId || draggedGoalId === g.id) return;
      await reorderGoals(draggedGoalId, g.id);
    });

    const top = document.createElement('div');
    top.className = 'goal-top';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'goal-name';
    nameSpan.innerHTML = `<span class="drag-handle">&#10021;</span>${idx+1}. ${escapeHtml(g.name)}`;

    const right = document.createElement('div');
    right.className = 'goal-right';

    const nums = document.createElement('span');
    nums.className = 'goal-nums';
    nums.innerHTML = `<span class="main-line">${fmt(filled)} / ${fmt(g.target)}</span><br>` +
      (done ? `<span class="sub-line">Complete</span>` : `<span class="sub-line">${fmt(toGo)} to go</span>`);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'ghost';
    removeBtn.textContent = 'Remove';
    removeBtn.onclick = () => removeGoal(g.id);

    right.appendChild(nums);
    right.appendChild(removeBtn);
    top.appendChild(nameSpan);
    top.appendChild(right);

    const track = document.createElement('div');
    track.className = 'goal-bar-track';
    track.innerHTML = `<div class="goal-bar-fill" style="width:${pct}%"></div><span class="goal-pct">${pct.toFixed(0)}%</span>`;

    card.appendChild(top);
    card.appendChild(track);
    stack.appendChild(card);

    if(idx < goals.length-1){
      const drip = document.createElement('div');
      drip.className = 'drip';
      drip.innerHTML = `<svg width="14" height="16" viewBox="0 0 14 16"><path d="M7 0 L7 9 M2 8 L7 14 L12 8" stroke="${done ? '#A9822E' : '#C9C2AC'}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      stack.appendChild(drip);
    }
  });
}

function escapeHtml(s){
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

async function removeGoal(id){
  const {error} = await supabaseClient.from('goals').delete().eq('id', id);
  if(error){ console.error('Failed to remove goal', error); return; }
  goals = goals.filter(g => g.id !== id);
  render();
}

async function reorderGoals(draggedId, targetId){
  const fromIdx = goals.findIndex(g => g.id === draggedId);
  const toIdx = goals.findIndex(g => g.id === targetId);
  if(fromIdx === -1 || toIdx === -1) return;

  const reordered = [...goals];
  const [moved] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, moved);

  goals = reordered.map((g, i) => ({...g, position: i}));
  render(); // reflect instantly, then persist

  const updates = goals.map(g =>
    supabaseClient.from('goals').update({position: g.position}).eq('id', g.id)
  );
  const results = await Promise.all(updates);
  const failed = results.find(r => r.error);
  if(failed) console.error('Failed to save new goal order', failed.error);
}

document.getElementById('goalForm').addEventListener('submit', async (ev)=>{
  ev.preventDefault();
  const nameEl = document.getElementById('goalName');
  const targetEl = document.getElementById('goalTarget');
  const name = nameEl.value.trim();
  const target = parseFloat(targetEl.value);
  if(!name || isNaN(target) || target <= 0) return;

  const {data: {user}} = await supabaseClient.auth.getUser();
  const nextPosition = goals.length ? Math.max(...goals.map(g => g.position)) + 1 : 0;

  const {data, error} = await supabaseClient
    .from('goals')
    .insert({name, target, user_id: user.id, position: nextPosition})
    .select()
    .single();

  if(error){ console.error('Failed to save goal', error); return; }

  goals.push({id:data.id, name:data.name, target:Number(data.target), position:data.position});
  nameEl.value = '';
  targetEl.value = '';
  render();
});

// ---------- Shared render ----------

function render(){
  renderTotals();
  renderEntries();
  renderGoals();
}

initAuth();
