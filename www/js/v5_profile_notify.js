/* WKU_PROFILE_ABOUT_NOTIFY_V1 */
(function () {
  const NOTIFY_KEY = 'wku_notify_settings_v1';

  function getStudent() {
    try {
      const raw = localStorage.getItem('wku_student_profile');
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  function getNotifySettings() {
    try {
      const raw = localStorage.getItem(NOTIFY_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { enabled: true, hour: 6, minute: 30 };
  }

  function saveNotifySettings(cfg) {
    localStorage.setItem(NOTIFY_KEY, JSON.stringify(cfg));
  }

  function getCapLN() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications
      ? window.Capacitor.Plugins.LocalNotifications
      : null;
  }

  async function requestNotifyPerm() {
    const ln = getCapLN();
    if (ln) {
      const perm = await ln.requestPermissions();
      return perm && perm.display === 'granted';
    }
    if ('Notification' in window) {
      if (Notification.permission === 'granted') return true;
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
    return false;
  }

  async function sendSystemNotification(title, body, id) {
    const ln = getCapLN();
    const nid = id || Math.floor(Date.now() % 100000);
    if (ln) {
      const ok = await requestNotifyPerm();
      if (!ok) return false;
      await ln.schedule({
        notifications: [{
          id: nid,
          title: title,
          body: body,
          schedule: { at: new Date(Date.now() + 800) },
          sound: null,
          smallIcon: 'ic_stat_icon_config_sample'
        }]
      });
      return true;
    }
    if ('Notification' in window) {
      const ok = await requestNotifyPerm();
      if (!ok) return false;
      new Notification(title, { body: body });
      return true;
    }
    return false;
  }

  async function syncDailyReadingReminder(cfg) {
    const ln = getCapLN();
    if (!ln) return;
    try {
      await ln.cancel({ notifications: [{ id: 1001 }] });
    } catch (_) {}
    if (!cfg.enabled) return;
    const ok = await requestNotifyPerm();
    if (!ok) return;
    await ln.schedule({
      notifications: [{
        id: 1001,
        title: 'የዕለቱ የንባብ ሰዓት ደርሷል 📖',
        body: 'የዛሬውን የመጽሐፍ ቅዱስና የግቢ ጉባኤ ንባብዎን በሰላም ይጀምሩ።',
        schedule: {
          on: { hour: Number(cfg.hour), minute: Number(cfg.minute) },
          repeats: true,
          allowWhileIdle: true
        }
      }]
    });
  }

  window.WkuNotify = {
    send: sendSystemNotification,
    syncDaily: syncDailyReadingReminder
  };

  function openProfileModal(initialTab) {
    const existing = document.getElementById('wku-profile-overlay');
    if (existing) existing.remove();

    const stu = getStudent();
    const cfg = getNotifySettings();
    const hh = String(cfg.hour).padStart(2, '0');
    const mm = String(cfg.minute).padStart(2, '0');
    let activeTab = initialTab || 'profile';

    const overlay = document.createElement('div');
    overlay.id = 'wku-profile-overlay';
    overlay.className = 'wku-modal-backdrop';

    function render() {
      const s = getStudent();
      const c = getNotifySettings();
      const timeVal = String(c.hour).padStart(2, '0') + ':' + String(c.minute).padStart(2, '0');

      const profileHtml = s
        ? '<div class="wku-prof-card">' +
            '<div class="wku-prof-avatar">' + (s.fullName ? s.fullName.charAt(0) : 'ተ') + '</div>' +
            '<div style="min-width:0">' +
              '<div class="wku-prof-name">' + s.fullName + '</div>' +
              '<div class="wku-prof-sub">' + (s.portalId || 'Portal ID የለም') + ' • ' + (s.familyCode || 'FAM-01') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="wku-info-grid">' +
            '<div class="wku-info-item"><span>ሙሉ ስም</span><strong>' + (s.fullName || '-') + '</strong></div>' +
            '<div class="wku-info-item"><span>Portal ID</span><strong>' + (s.portalId || '-') + '</strong></div>' +
            '<div class="wku-info-item"><span>የቤተሰብ ኮድ</span><strong>' + (s.familyCode || '-') + '</strong></div>' +
            '<div class="wku-info-item"><span>የትምህርት ክፍል</span><strong>' + (s.department || 'ያልተገለጸ') + '</strong></div>' +
          '</div>' +
          '<div class="wku-prof-actions">' +
            '<button class="btn" id="wku-switch-acc" type="button">መለያ ቀይር</button>' +
            '<button class="btn" id="wku-logout-acc" type="button" style="color:#b91c1c">ውጣ</button>' +
          '</div>'
        : '<div class="wku-empty-prof">' +
            '<p style="margin:0 0 12px;font-size:13.5px;line-height:1.6">እንደ እንግዳ ገብተዋል። ንባብዎ እና አቴንዳንስዎ ከቤተሰብ መሪዎ ጋር እንዲገናኝ የተማሪ መለያዎን አንድ ጊዜ ያገናኙ።</p>' +
            '<button class="btn btn-primary" id="wku-link-now" type="button" style="width:100%">የተማሪ መለያዬን አገናኝ</button>' +
          '</div>';

      const notifyHtml =
        '<div class="wku-notify-box">' +
          '<label class="wku-toggle-row">' +
            '<span><strong>የዕለታዊ ንባብ ማስታወሻ</strong><br><small>ሰዓቱ ሲደርስ ከአፑ ውጪ በስልኩ ላይ ያሳያል</small></span>' +
            '<input type="checkbox" id="wku-noti-on" ' + (c.enabled ? 'checked' : '') + ' />' +
          '</label>' +
          '<div style="margin:12px 0">' +
            '<label style="display:block;font-size:12.5px;margin-bottom:6px;opacity:0.8">የንባብ ማስታወሻ ሰዓት (24-ሰዓት)</label>' +
            '<input type="time" id="wku-noti-time" class="input" value="' + timeVal + '" style="width:100%" />' +
          '</div>' +
          '<div class="wku-prof-actions">' +
            '<button class="btn btn-primary" id="wku-noti-save" type="button">ሰዓቱን አስቀምጥ</button>' +
            '<button class="btn" id="wku-noti-test" type="button">ሙከራ ማሳወቂያ ላክ</button>' +
          '</div>' +
          '<div id="wku-noti-status" style="font-size:12px;margin-top:8px;min-height:16px"></div>' +
        '</div>';

      const aboutHtml =
        '<div class="wku-about-box">' +
          '<div class="wku-about-logos" style="display:flex;align-items:center;justify-content:center;gap:18px;margin-bottom:14px">' +
            '<img src="img/mk-logo.jpg" alt="ማኅበረ ቅዱሳን" style="width:70px;height:70px;border-radius:50%;object-fit:cover;border:2px solid var(--gold);background:#fff;box-shadow:var(--shadow-sm)" />' +
            '<img src="img/wku-logo.jpg" alt="ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ" style="width:70px;height:70px;border-radius:16px;object-fit:cover;border:2px solid var(--gold);background:#fff;box-shadow:var(--shadow-sm)" />' +
          '</div>' +
          '<div class="wku-credit-badge">በወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ<br>የአባላት እንክብካቤ ክፍል የተዘጋጀ</div>' +
          '<h4>ስለ ማኅበረ ቅዱሳን</h4>' +
          '<p>ማኅበረ ቅዱሳን በኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተ ክርስቲያን በሰንበት ትምህርት ቤቶች ማደራጃ መምሪያ ሥር የተቋቋመ መንፈሳዊ ማኅበር ነው። የከፍተኛ ትምህርት ተቋማት ተማሪዎችንና ምሩቃንን በሃይማኖት፣ በምግባርና በቤተ ክርስቲያን አገልግሎት ማነጽ እንዲሁም የቤተ ክርስቲያንን ቅርስና አገልግሎት መደገፍ ዋና ዓላማው ነው።</p>' +
          '<h4>ስለ ወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ</h4>' +
          '<p>የወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ በዩኒቨርሲቲው የሚማሩ የኦርቶዶክስ ተዋሕዶ ተማሪዎች በግቢ ቆይታቸው በመንፈሳዊ ሕይወት እንዲጸኑ፣ በቤተሰብ ኅብረት እርስ በርስ እንዲደጋገፉና በትምህርታቸውም ውጤታማ እንዲሆኑ የሚያገለግል መንፈሳዊ ጉባኤ ነው።</p>' +
          '<p style="font-size:12px;opacity:0.75;margin-top:10px">ይህ መተግበሪያ ለተማሪዎች ዕለታዊ ንባብ፣ የጸሎት መጻሕፍት፣ ትምህርተ ሃይማኖት እና የቤተሰብ ኅብረት ክትትልን በአንድ ቦታ ለማቅረብ ተዘጋጅቷል።</p>' +
        '</div>';

      overlay.innerHTML =
        '<div class="wku-modal-card">' +
          '<div class="wku-modal-head">' +
            '<strong>መለያ እና መረጃ</strong>' +
            '<button class="wku-close-btn" id="wku-prof-close" type="button" aria-label="ዝጋ">✕</button>' +
          '</div>' +
          '<div class="wku-modal-tabs">' +
            '<button type="button" class="' + (activeTab === 'profile' ? 'active' : '') + '" data-mtab="profile">ፕሮፋይል</button>' +
            '<button type="button" class="' + (activeTab === 'notify' ? 'active' : '') + '" data-mtab="notify">ማሳወቂያ</button>' +
            '<button type="button" class="' + (activeTab === 'about' ? 'active' : '') + '" data-mtab="about">ስለ እኛ</button>' +
          '</div>' +
          '<div class="wku-modal-body">' +
            (activeTab === 'profile' ? profileHtml : activeTab === 'notify' ? notifyHtml : aboutHtml) +
          '</div>' +
        '</div>';

      overlay.querySelector('#wku-prof-close').onclick = () => overlay.remove();
      overlay.querySelectorAll('[data-mtab]').forEach(b => {
        b.onclick = () => { activeTab = b.getAttribute('data-mtab'); render(); };
      });

      const linkBtn = overlay.querySelector('#wku-link-now');
      if (linkBtn) linkBtn.onclick = () => {
        localStorage.removeItem('wku_student_guest');
        overlay.remove();
        if (typeof showOneTimeStudentLogin === 'function') showOneTimeStudentLogin();
      };
      const swBtn = overlay.querySelector('#wku-switch-acc');
      if (swBtn) swBtn.onclick = () => {
        localStorage.removeItem('wku_student_profile');
        localStorage.removeItem('wku_student_guest');
        overlay.remove();
        if (typeof showOneTimeStudentLogin === 'function') showOneTimeStudentLogin();
      };
      const outBtn = overlay.querySelector('#wku-logout-acc');
      if (outBtn) outBtn.onclick = () => {
        localStorage.removeItem('wku_student_profile');
        localStorage.setItem('wku_student_guest', '1');
        render();
      };

      const saveBtn = overlay.querySelector('#wku-noti-save');
      if (saveBtn) saveBtn.onclick = async () => {
        const enabled = overlay.querySelector('#wku-noti-on').checked;
        const tVal = (overlay.querySelector('#wku-noti-time').value || '06:30').split(':');
        const nextCfg = { enabled, hour: parseInt(tVal[0], 10) || 6, minute: parseInt(tVal[1], 10) || 30 };
        saveNotifySettings(nextCfg);
        await syncDailyReadingReminder(nextCfg);
        const st = overlay.querySelector('#wku-noti-status');
        st.style.color = '#15803d';
        st.textContent = enabled
          ? '✅ በየቀኑ ' + String(nextCfg.hour).padStart(2, '0') + ':' + String(nextCfg.minute).padStart(2, '0') + ' ላይ ማሳወቂያ እንዲመጣ ተቀምጧል።'
          : 'ℹ ዕለታዊ ማሳወቂያ ጠፍቷል።';
      };

      const testBtn = overlay.querySelector('#wku-noti-test');
      if (testBtn) testBtn.onclick = async () => {
        const st = overlay.querySelector('#wku-noti-status');
        const ok = await sendSystemNotification(
          'WKU ግቢ ጉባኤ • የንባብ ማስታወሻ',
          'ሰላም! የዕለቱ ንባብዎ እና የቤተሰብ መልእክትዎ ዝግጁ ነው።'
        );
        st.style.color = ok ? '#15803d' : '#b91c1c';
        st.textContent = ok
          ? '✅ ማሳወቂያው ወደ ስልክዎ ተልኳል።'
          : '❌ እባክዎ የNotification ፈቃድ (Allow) ይስጡ።';
      };
    }

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
    document.body.appendChild(overlay);
    render();
  }

  function injectHeaderButtons() {
    const topbar = document.querySelector('header.topbar');
    if (topbar && !document.getElementById('wku-top-profile-btn')) {
      const btn = document.createElement('button');
      btn.id = 'wku-top-profile-btn';
      btn.type = 'button';
      btn.className = 'wku-icon-btn';
      btn.title = 'ፕሮፋይል እና ስለ እኛ';
      btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      btn.onclick = () => openProfileModal('profile');
      topbar.appendChild(btn);
    }

    const sidebar = document.querySelector('aside.sidebar');
    if (sidebar && !document.getElementById('wku-side-about-btn')) {
      const sbtn = document.createElement('button');
      sbtn.id = 'wku-side-about-btn';
      sbtn.type = 'button';
      sbtn.className = 'btn';
      sbtn.style.cssText = 'width:100%;margin-top:8px;justify-content:center;font-size:13px';
      sbtn.textContent = '👤 ፕሮፋይል እና ስለ እኛ';
      sbtn.onclick = () => openProfileModal('profile');
      sidebar.appendChild(sbtn);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectHeaderButtons();
    syncDailyReadingReminder(getNotifySettings());
  });
  setTimeout(injectHeaderButtons, 400);
})();


/* WKU_GITHUB_UPDATE_CHECKER_V1 */
(function () {
  const APP_BUILD_NUM = 0;
  const APP_VERSION_NAME = '5.0.0';
  const REPO_API = 'https://api.github.com/repos/wolkiteuniversitygbigbuae-maker/wku-gibi-app/releases/latest';
  const RELEASES_PAGE = 'https://github.com/wolkiteuniversitygbigbuae-maker/wku-gibi-app/releases/latest';

  function parseBuildFromTag(tag) {
    const m = String(tag || '').match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function isNativeAndroid() {
    return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  }

  function showUpdateBanner(versionLabel, apkUrl) {
    if (document.getElementById('wku-update-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'wku-update-banner';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:76px;z-index:9990;background:linear-gradient(135deg,#183B2B,#10291E);color:#FAF5E8;border:1px solid #D4A24C;border-radius:14px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 10px 28px rgba(0,0,0,0.32)';
    bar.innerHTML =
      '<div style="min-width:0;font-size:12.5px;line-height:1.4">' +
        '<strong style="color:#F7E4B4;display:block">አዲስ የአፕ ዝማኔ አለ (' + versionLabel + ')</strong>' +
        '<span>አዳዲስ ማሻሻያዎችን ለማግኘት ያውርዱ</span>' +
      '</div>' +
      '<div style="display:flex;gap:6px;flex-shrink:0">' +
        '<a href="' + apkUrl + '" target="_blank" rel="noopener" style="background:#D4A24C;color:#10291E;font-weight:700;font-size:12px;padding:7px 12px;border-radius:10px;text-decoration:none">አውርድ</a>' +
        '<button type="button" id="wku-upd-dismiss" style="background:rgba(255,255,255,0.12);color:#FAF5E8;border:none;border-radius:10px;padding:7px 9px;cursor:pointer;font-size:12px">✕</button>' +
      '</div>';
    document.body.appendChild(bar);
    document.getElementById('wku-upd-dismiss').onclick = () => bar.remove();
  }

  async function checkForAppUpdate(manual) {
    try {
      const res = await fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const rel = await res.json();
      const latestBuild = parseBuildFromTag(rel.tag_name);
      const apkAsset = (rel.assets || []).find(a => String(a.name || '').toLowerCase().endsWith('.apk'));
      const downloadUrl = (apkAsset && apkAsset.browser_download_url) || rel.html_url || RELEASES_PAGE;
      const versionLabel = rel.tag_name || 'አዲስ ቨርዥን';

      if (latestBuild > APP_BUILD_NUM) {
        if (manual || isNativeAndroid()) {
          showUpdateBanner(versionLabel, downloadUrl);
        }
        return { hasUpdate: true, versionLabel, downloadUrl };
      }
      return { hasUpdate: false, versionLabel: APP_VERSION_NAME, downloadUrl };
    } catch (_) {
      return { hasUpdate: false, error: true, downloadUrl: RELEASES_PAGE };
    }
  }

  window.WkuUpdater = {
    version: APP_VERSION_NAME,
    build: APP_BUILD_NUM,
    check: checkForAppUpdate,
    releasesUrl: RELEASES_PAGE
  };

  // Inject Update Check button into About tab whenever Profile modal opens
  const obs = new MutationObserver(() => {
    const aboutBox = document.querySelector('.wku-about-box');
    if (aboutBox && !document.getElementById('wku-check-upd-btn')) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid var(--border)';
      wrap.innerHTML =
        '<div style="font-size:12px;opacity:0.75;margin-bottom:8px">የአፑ ቨርዥን፦ <strong>v' + APP_VERSION_NAME + '</strong></div>' +
        '<button type="button" id="wku-check-upd-btn" class="btn btn-primary" style="width:100%">🔄 አዲስ ዝማኔ ፈትሽ / APK አውርድ</button>' +
        '<div id="wku-upd-msg" style="font-size:12px;margin-top:8px;min-height:16px"></div>';
      aboutBox.appendChild(wrap);
      document.getElementById('wku-check-upd-btn').onclick = async () => {
        const msg = document.getElementById('wku-upd-msg');
        msg.textContent = 'ከGitHub ዝማኔ እየተፈተሸ ነው...';
        const r = await checkForAppUpdate(true);
        if (r.error) {
          msg.innerHTML = '❌ ኔትወርክ አልተገኘም። <a href="' + RELEASES_PAGE + '" target="_blank">GitHub Releases ክፈት</a>';
        } else if (r.hasUpdate) {
          msg.innerHTML = '✅ አዲስ ዝማኔ ተገኝቷል (' + r.versionLabel + ') — <a href="' + r.downloadUrl + '" target="_blank"><strong>APK አውርድ</strong></a>';
        } else {
          msg.textContent = '✅ ያለዎት አፕ የመጨረሻው ዝማኔ ነው (v' + APP_VERSION_NAME + ')።';
        }
      };
    }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });

  // Auto-check silently on native Android once every 12 hours
  if (isNativeAndroid()) {
    const last = parseInt(localStorage.getItem('wku_upd_last_check') || '0', 10);
    if (Date.now() - last > 12 * 60 * 60 * 1000) {
      localStorage.setItem('wku_upd_last_check', String(Date.now()));
      setTimeout(() => checkForAppUpdate(false), 4500);
    }
  }
})();


/* WKU_OFFICIAL_BRAND_SEALS_V1 */
(function () {
  function applyOfficialSeals() {
    ['brand-seal', 'side-seal'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el && !el.querySelector('img[data-wku-logo]')) {
        el.style.padding = '0';
        el.style.overflow = 'hidden';
        el.style.background = '#ffffff';
        el.innerHTML = '<img data-wku-logo="1" src="img/wku-logo.jpg" alt="ወልቂጤ ግቢ ጉባኤ" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit" />';
      }
    });
  }
  window.addEventListener('DOMContentLoaded', applyOfficialSeals);
  window.addEventListener('load', applyOfficialSeals);
  setTimeout(applyOfficialSeals, 300);
  setTimeout(applyOfficialSeals, 900);
})();
