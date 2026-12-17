(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const status = (text) => { $('status').textContent = text; };
  const cfg = window.MUSENI_SUPABASE || {};
  if (!window.supabase || !cfg.url || !cfg.publishableKey || cfg.publishableKey.startsWith('ВСТАВЬТЕ_')) {
    status('Кабинет пока не настроен. Владельцу сайта нужно добавить публичный ключ Supabase по инструкции.'); return;
  }
  if (!/^https:\/\//.test(cfg.url) || /^sb_secret_/.test(cfg.publishableKey)) {
    status('Ошибка настроек кабинета. Нужен публичный ключ Supabase, а не секретный.'); return;
  }
  // Do not leave authentication requests waiting indefinitely on a bad connection.
  const boundedFetch = (url, options = {}) => fetch(url, {...options, signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000)});
  const client = window.supabase.createClient(cfg.url, cfg.publishableKey, { global: { fetch: boundedFetch } });
  let authBusy = false;
  async function withAuthProgress(text, action) {
    if (authBusy) return;
    authBusy = true;
    const buttons = document.querySelectorAll('#auth-form button');
    buttons.forEach(button => button.disabled = true);
    status(text);
    try { await action(); }
    catch (error) { message(error, 'Соединение прервалось или заняло слишком много времени.'); }
    finally { authBusy = false; buttons.forEach(button => button.disabled = false); }
  }
  let currentUser = null;
  let loadGeneration = 0;
  function message(error, fallback) {
    console.error('MUSENI cloud:', error?.message || fallback);
    status(fallback + ' Проверь настройки и попробуй ещё раз.');
  }
  function signedIn(user) {
    currentUser = user;
    $('auth-panel').hidden = !!user;
    $('user-panel').hidden = !user;
    $('who').textContent = user?.email || '';
    if (!user) { ++loadGeneration; $('entries').replaceChildren(); $('local-looks').replaceChildren(); return; }
    localLooks();
    loadEntries();
  }
  function clean(v, max) {
    if (typeof v !== 'string') return '';
    v = v.trim();
    // Не переносим из локального хранилища изображения, URL и подозрительно длинные значения.
    if (v.length > max || /(?:data:image|base64,|https?:\/\/)/i.test(v)) return '';
    return v;
  }
  function localLooks() {
    const wrap = $('local-looks'); wrap.replaceChildren();
    let local;
    try { local = JSON.parse(localStorage.getItem('forma-studio-v2') || '{}'); }
    catch { wrap.textContent = 'Не удалось прочитать локальные образы.'; return; }
    const wardrobe = Array.isArray(local.wardrobe) ? local.wardrobe : [];
    const looks = Array.isArray(local.looks) ? local.looks : [];
    if (!looks.length) { wrap.textContent = 'На этом устройстве пока нет сохранённых образов.'; return; }
    for (const look of looks.slice(0,100)) {
      const name = clean(look.name, 160) || 'Образ';
      const names = (Array.isArray(look.items) ? look.items : []).slice(0, 30).map(id => {
        const found = wardrobe.find(i => i && i.id === id);
        return clean(found?.name, 160);
      }).filter(Boolean);
      const item = document.createElement('div'); item.className = 'cloud-item';
      const title = document.createElement('h3'); title.textContent = name;
      const summary = document.createElement('p'); summary.textContent = names.join(', ') || 'Названия вещей не найдены — можно вписать вручную.';
      const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Взять текст';
      button.addEventListener('click', () => {
        $('entry-kind').value = 'look'; $('entry-title').value = name;
        $('entry-body').value = names.join(', '); $('entry-title').focus();
        status('Текст перенесён в форму. Проверь его и нажми «Сохранить в облаке».');
      });
      item.append(title,summary,button); wrap.append(item);
    }
  }
  async function loadEntries() {
    if (!currentUser) return;
    const generation = ++loadGeneration;
    const { data, error } = await client.from('museni_entries').select('id,kind,title,body,created_at').order('created_at',{ascending:false}).limit(100);
    if (generation !== loadGeneration || !currentUser) return;
    if (error) { message(error,'Не удалось загрузить облачные записи.'); return; }
    const wrap=$('entries'); wrap.replaceChildren();
    if (!data.length) { wrap.textContent='Здесь пока ничего нет.'; return; }
    for (const row of data) {
      const item=document.createElement('div'); item.className='cloud-item';
      const title=document.createElement('h3'); title.textContent=(row.kind==='look'?'Образ: ':'Заметка: ')+row.title;
      const body=document.createElement('p'); body.textContent=row.body;
      const del=document.createElement('button'); del.type='button'; del.textContent='Удалить из облака';
      del.addEventListener('click',async()=>{
        if(!confirm('Удалить эту запись из облака?')) return;
        del.disabled=true;
        const {error}=await client.from('museni_entries').delete().eq('id',row.id);
        if(error){del.disabled=false;message(error,'Не удалось удалить запись.');return;}
        status('Запись удалена из облака.');loadEntries();
      });
      item.append(title,body,del);wrap.append(item);
    }
  }
  $('auth-form').addEventListener('submit', e => {
    e.preventDefault();
    withAuthProgress('Входим… Это может занять несколько секунд.', async () => {
      const {data,error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
      $('password').value='';
      if(error){message(error,'Не удалось войти. Проверь почту, пароль и подтверждение почты.');return;}
      signedIn(data.user);status('Вы вошли в кабинет.');
    });
  });
  $('signup').addEventListener('click',()=>{
    const email=$('email').value.trim(),password=$('password').value;
    if(!$('email').validity.valid || !email || password.length<6){status('Введи почту и пароль не короче 6 символов.');return;}
    withAuthProgress('Регистрируем… Это может занять несколько секунд.', async () => {
      const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/account.html'}});
      $('password').value='';
      if(error){message(error,'Регистрация не удалась.');return;}
      if(data.session){signedIn(data.user);status('Регистрация завершена.');}
      else status('Проверьте почту и перейдите по ссылке для подтверждения. Если письмо не пришло, проверьте папку «Спам».');
    });
  });
  $('reset').addEventListener('click',()=>{
    const email=$('email').value.trim();if(!email || !$('email').validity.valid){status('Сначала введи почту.');return;}
    withAuthProgress('Запрашиваем письмо…', async () => {
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/account.html'});
      if(error){message(error,'Не удалось запросить восстановление.');return;}
      status('Если адрес зарегистрирован, на него придёт ссылка для смены пароля.');
    });
  });
  $('recovery-form').addEventListener('submit',async e=>{
    e.preventDefault(); const pass=$('new-password').value;
    const {error}=await client.auth.updateUser({password:pass});$('new-password').value='';
    if(error){message(error,'Не удалось обновить пароль.');return;}
    $('recovery-panel').hidden=true;status('Пароль изменён.');
  });
  $('logout').addEventListener('click',async()=>{
    const {error}=await client.auth.signOut();if(error){message(error,'Не удалось выйти.');return;}
    signedIn(null);status('Вы вышли. Локальные данные браузера остались на этом устройстве.');
  });
  $('save-form').addEventListener('submit',async e=>{
    e.preventDefault();if(!currentUser){status('Сначала войди.');return;}
    const title=clean($('entry-title').value,160),body=clean($('entry-body').value,6000);
    if(!title){status('Укажи название без ссылок и изображений.');return;}
    if($('entry-body').value.trim() && !body){status('Проверь описание: ссылки и изображения в этом кабинете не сохраняются.');return;}
    const button=e.submitter;button.disabled=true;
    const {error}=await client.from('museni_entries').insert({kind:$('entry-kind').value,title,body});button.disabled=false;
    if(error){message(error,'Не удалось сохранить запись.');return;}
    $('save-form').reset();status('Запись сохранена в облаке.');loadEntries();
  });
  $('refresh').addEventListener('click',loadEntries);
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='PASSWORD_RECOVERY') $('recovery-panel').hidden=false;
    setTimeout(()=>signedIn(session?.user||null),0);
  });
  client.auth.getSession().then(({data,error})=>{
    if(error){message(error,'Не удалось открыть кабинет.');return;}
    signedIn(data.session?.user||null);
  });
})();
