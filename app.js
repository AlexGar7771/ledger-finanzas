// =========================================================
// 1. CONFIGURACIÓN SUPABASE
// =========================================================
const SUPABASE_URL = "https://udwtfwicbwpdbxefnmth.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_S582CVeyAW6QzN_5RwTXRA_cFBxQloI";

const T_CUENTAS = "ledger_cuentas";
const T_MOVS = "ledger_movimientos";
const T_CUOTAS = "ledger_cuotas";
const T_FIJOS = "ledger_gastos_fijos";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =========================================================
// 2. SISTEMA DE TOASTS, CONFIRMACIÓN OSCURA Y MODO PRIVACIDAD
// =========================================================
const PRIVACY_KEY = 'ledger_v2_privacy';
const FREEZE_STORAGE_KEY = 'ledger_frozen_purchases_v1';

let privacyMode = localStorage.getItem(PRIVACY_KEY) === 'true';
let activeRecurrentesTab = 'cuotas';
let selectedSalaryFocusCardId = 'ALL_CUTS'; // 'ALL_CUTS' | card.id
let purchaseAdvisorAmount = '';
let purchaseAdvisorCurrency = 'GTQ';
let purchaseAdvisorConcept = '';

function showToast(message, type = 'success') {
  let container = document.getElementById('proToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'proToastContainer';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `pro-toast ${type}`;
  const icon = type === 'error' ? '✕' : (type === 'warn' ? '!' : '✓');
  toast.innerHTML = `<span class="pro-toast-icon">${icon}</span><span>${message}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 260);
  }, 2900);
}

function showDarkConfirm(message, onConfirm) {
  let dlg = document.getElementById('proConfirmDialog');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'proConfirmDialog';
    dlg.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:14px;">
        <strong style="font-size:1rem; color:#f3f4f6;">Confirmar acción</strong>
        <p id="proConfirmText" style="margin:0; font-size:0.88rem; color:#9ca3af; line-height:1.45;"></p>
        <div class="modal-actions" style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
          <button type="button" class="btn btn-ghost" id="proConfirmCancel">Cancelar</button>
          <button type="button" class="btn btn-primary" id="proConfirmOk">Confirmar</button>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);
  }

  document.getElementById('proConfirmText').textContent = message;
  const okBtn = document.getElementById('proConfirmOk');
  const cancelBtn = document.getElementById('proConfirmCancel');

  const cleanup = () => {
    okBtn.onclick = null;
    cancelBtn.onclick = null;
    if (dlg.open) dlg.close();
  };

  cancelBtn.onclick = cleanup;
  okBtn.onclick = () => {
    cleanup();
    onConfirm();
  };

  dlg.showModal();
}

window.togglePrivacyMode = function () {
  privacyMode = !privacyMode;
  localStorage.setItem(PRIVACY_KEY, String(privacyMode));
  updatePrivacyButtonIcon();
  renderAll();
  showToast(privacyMode ? 'Modo privacidad activado' : 'Montos visibles');
};

function updatePrivacyButtonIcon() {
  const btn = document.getElementById('proHeaderPrivacyBtn');
  if (!btn) return;
  btn.classList.toggle('active', privacyMode);
  btn.title = privacyMode ? 'Mostrar montos' : 'Ocultar montos';
  btn.innerHTML = privacyMode
    ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
    : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
}

// =========================================================
// 3. MOTOR UI PROFESIONAL MÓVIL, NAVEGACIÓN Y CONTROLES HEADER
// =========================================================
function findCardBoxByHeadingText(searchText) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.includes(searchText)) {
      let el = node.parentElement;
      while (el && el !== document.body) {
        const style = window.getComputedStyle(el);
        const hasBorder = style.borderStyle !== 'none' && parseFloat(style.borderWidth) > 0;
        const hasBg = style.backgroundColor &&
          style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          style.backgroundColor !== 'transparent';
        if ((hasBorder || hasBg) && el.offsetHeight >= 45 && el.offsetWidth >= 250) {
          return el;
        }
        el = el.parentElement;
      }
      return node.parentElement ? node.parentElement.parentElement : null;
    }
  }
  return null;
}

function getAllViewSections() {
  return Array.from(document.querySelectorAll('.view-section')).filter(s => s.id);
}

function findViewIdByKeyword(keywords) {
  const sections = getAllViewSections();
  for (const kw of keywords) {
    const found = sections.find(s => s.id.toLowerCase().includes(kw));
    if (found) return found.id;
  }
  return null;
}

function setupHeaderControls() {
  // Ocultar únicamente textos redundantes directos, SIN ocultar contenedores del menú superior
  ['headerRateLabel', 'headerQuincenaLabel'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });

  const header = document.querySelector('header, .topbar, .app-header, .top-bar');
  if (header) {
    header.style.display = 'flex';
    header.style.visibility = 'visible';
  }

  document.querySelectorAll('header nav, .nav-tabs, .header-nav, .header-actions').forEach(nav => {
    nav.style.display = 'flex';
    nav.style.visibility = 'visible';
  });

  if (header && !document.getElementById('proHeaderControlsWrap')) {
    const wrap = document.createElement('div');
    wrap.id = 'proHeaderControlsWrap';
    wrap.className = 'pro-header-actions';

    const alertsViewId = findViewIdByKeyword(['alert', 'consejo']);

    wrap.innerHTML = `
      <button type="button" id="proHeaderPrivacyBtn" class="pro-icon-pill" title="Ocultar montos"></button>
      ${alertsViewId ? `
        <button type="button" id="proHeaderBellBtn" class="pro-icon-pill" title="Ver Alertas y Consejos" data-view="${alertsViewId}">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          <span class="pro-bell-badge hidden" id="headerBellBadge">0</span>
        </button>
      ` : ''}
      <button type="button" id="proHeaderGearBtn" class="pro-icon-pill" title="Configurar Sueldo y Dólar">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      </button>
    `;

    header.appendChild(wrap);
    document.getElementById('proHeaderPrivacyBtn').addEventListener('click', togglePrivacyMode);
    document.getElementById('proHeaderGearBtn').addEventListener('click', () => openQuickSettingsModal());
    const bellBtn = document.getElementById('proHeaderBellBtn');
    if (bellBtn && alertsViewId) {
      bellBtn.addEventListener('click', () => switchView(alertsViewId));
    }
    updatePrivacyButtonIcon();
  }

  // Barra discreta + selector de enfoque en Control de Sueldo Quincenal
  const qCard = findCardBoxByHeadingText('Control de Sueldo Quincenal');
  if (qCard && !document.getElementById('quincenaQuickParamsBar')) {
    const focusBar = document.createElement('div');
    focusBar.id = 'quincenaFocusBar';
    focusBar.className = 'q-focus-bar';
    focusBar.innerHTML = `
      <span class="due-date-meta" style="margin:0;">Ver contra corte de:</span>
      <select id="salaryFocusSelect" class="q-focus-select" onchange="onSalaryFocusChange(this.value)">
        <option value="ALL_CUTS">Todas las tarjetas (Solo corte)</option>
      </select>
    `;
    qCard.appendChild(focusBar);

    const bar = document.createElement('div');
    bar.id = 'quincenaQuickParamsBar';
    bar.className = 'q-params-bar';
    bar.innerHTML = `
      <span>Base: <strong class="mono text-green" id="qInlineBase">${formatMoney(settings.baseQuincena)}</strong> · Dólar: <strong class="mono text-blue" id="qInlineRate">Q ${Number(settings.tipoCambio).toFixed(2)}</strong></span>
      <div style="display:flex; gap:6px;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="openIncomeAdvisorModal()">¿Qué pago?</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="openQuickSettingsModal()">Editar ✎</button>
      </div>
    `;
    qCard.appendChild(bar);
  }

  // Tarjeta de parámetros en Alertas
  const insightsEl = document.getElementById('insightsContainer');
  if (insightsEl && insightsEl.parentElement && !document.getElementById('relocatedSettingsCard')) {
    const cfgCard = document.createElement('div');
    cfgCard.id = 'relocatedSettingsCard';
    cfgCard.className = 'sim-card';
    cfgCard.innerHTML = `
      <div class="sim-header">
        <div>
          <strong style="font-size:0.95rem;">Parámetros Base (Sueldo y Dólar)</strong>
          <div class="due-date-meta">Configura tu ingreso quincenal y la tasa de conversión</div>
        </div>
        <span class="acc-type-pill">AJUSTES</span>
      </div>
      <div class="sim-grid-inputs" style="margin-bottom:10px;">
        <div class="sim-field">
          <label for="inlineCfgQuincena">Sueldo Quincenal Base (Q)</label>
          <input type="number" step="0.01" id="inlineCfgQuincena" value="${Number(settings.baseQuincena).toFixed(2)}">
        </div>
        <div class="sim-field">
          <label for="inlineCfgTipoCambio">Tipo de Cambio ($1 USD en Q)</label>
          <input type="number" step="0.01" id="inlineCfgTipoCambio" value="${Number(settings.tipoCambio).toFixed(2)}">
        </div>
      </div>
      <div style="display:flex; justify-content:flex-end;">
        <button type="button" class="btn btn-primary btn-sm" onclick="saveInlineSettings()">Guardar Cambios</button>
      </div>
    `;
    insightsEl.parentElement.insertBefore(cfgCard, insightsEl);
  }
}

window.onSalaryFocusChange = function (val) {
  selectedSalaryFocusCardId = val;
  renderAll();
};

function compactHomeKPIs() {
  const kpiLiq = document.getElementById('kpiLiquidez');
  const kpiDesp = document.getElementById('kpiParaDespues');
  const kpiDeuda = document.getElementById('kpiDeudaTotal');
  if (!kpiLiq || !kpiDesp || !kpiDeuda) return;

  const grid = kpiLiq.closest('.kpi-grid, .stats-grid');
  const cardDesp = kpiDesp.closest('.kpi-card');
  const cardDeuda = kpiDeuda.closest('.kpi-card');

  if (grid && cardDesp && cardDeuda && !document.getElementById('proSecondaryKpiStrip')) {
    cardDesp.style.display = 'none';
    cardDeuda.style.display = 'none';

    const strip = document.createElement('div');
    strip.id = 'proSecondaryKpiStrip';
    strip.className = 'pro-secondary-kpi-strip';
    strip.innerHTML = `
      <div class="sec-kpi-item">
        <span class="sec-kpi-lbl">Para Después (Post-corte)</span>
        <strong class="mono sec-kpi-val" id="secKpiParaDespues">Q 0.00</strong>
        <span class="sec-kpi-sub mono" id="secKpiParaDespuesUSD">≈ $ 0.00</span>
      </div>
      <div class="sec-kpi-divider"></div>
      <div class="sec-kpi-item">
        <span class="sec-kpi-lbl">Disponible Total Tarjetas</span>
        <strong class="mono sec-kpi-val text-green" id="secKpiDisponibleTotal">Q 0.00</strong>
        <span class="sec-kpi-sub mono" id="secKpiDisponibleTotalUSD">≈ $ 0.00</span>
      </div>
    `;
    grid.insertAdjacentElement('afterend', strip);
  }
}

function setupUnifiedRecurrentesView() {
  const cuotasViewId = findViewIdByKeyword(['cuota']);
  const fijosViewId = findViewIdByKeyword(['fijo']);
  if (!cuotasViewId || !fijosViewId || cuotasViewId === fijosViewId) return;

  const cuotasSec = document.getElementById(cuotasViewId);
  if (!cuotasSec || document.getElementById('recurrentesSegmentBar')) return;

  const bar = document.createElement('div');
  bar.id = 'recurrentesSegmentBar';
  bar.className = 'rec-segment-bar';
  bar.innerHTML = `
    <button type="button" class="rec-seg-btn active" data-rec="cuotas" onclick="switchRecurrentesSubTab('cuotas')">
      Visacuotas y Auto (<span id="recCountCuotas">0</span>)
    </button>
    <button type="button" class="rec-seg-btn" data-rec="fijos" onclick="switchRecurrentesSubTab('fijos')">
      Gastos Fijos (<span id="recCountFijos">0</span>)
    </button>
  `;
  cuotasSec.insertBefore(bar, cuotasSec.firstChild);

  const btnNewCuota = document.getElementById('btnNewCuota');
  if (btnNewCuota && btnNewCuota.parentElement && !document.getElementById('btnAdvanceAllCuotas')) {
    const bulkBtn = document.createElement('button');
    bulkBtn.id = 'btnAdvanceAllCuotas';
    bulkBtn.type = 'button';
    bulkBtn.className = 'btn btn-ghost btn-sm';
    bulkBtn.textContent = '+1 Mes a Cuotas';
    bulkBtn.title = 'Avanza 1 cuota en todos los planes activos';
    bulkBtn.onclick = () => advanceAllActiveVisacuotas();
    btnNewCuota.parentElement.insertBefore(bulkBtn, btnNewCuota);
  }
}

window.switchRecurrentesSubTab = function (sub) {
  activeRecurrentesTab = sub;
  const cuotasViewId = findViewIdByKeyword(['cuota']);
  const fijosViewId = findViewIdByKeyword(['fijo']);
  const cuotasSec = cuotasViewId ? document.getElementById(cuotasViewId) : null;
  const fijosSec = fijosViewId ? document.getElementById(fijosViewId) : null;

  if (cuotasSec && fijosSec) {
    const segBar = document.getElementById('recurrentesSegmentBar');
    if (sub === 'cuotas') {
      cuotasSec.classList.add('active');
      fijosSec.classList.remove('active');
      if (segBar && segBar.parentElement !== cuotasSec) {
        cuotasSec.insertBefore(segBar, cuotasSec.firstChild);
      }
    } else {
      cuotasSec.classList.remove('active');
      fijosSec.classList.add('active');
      if (segBar && segBar.parentElement !== fijosSec) {
        fijosSec.insertBefore(segBar, fijosSec.firstChild);
      }
    }
  }

  document.querySelectorAll('.rec-seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.rec === sub);
  });
};

function buildProMobileNavigation() {
  const homeId = findViewIdByKeyword(['resumen', 'home', 'inicio']) || getAllViewSections()[0]?.id;
  const pagosId = findViewIdByKeyword(['pago']);
  const cuentasId = findViewIdByKeyword(['cuenta', 'tarjeta']);
  const cuotasId = findViewIdByKeyword(['cuota', 'fijo']);
  const histId = findViewIdByKeyword(['mov', 'historial', 'tx']);

  const tabs = [
    homeId && {
      viewId: homeId,
      label: 'Inicio',
      svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`
    },
    pagosId && {
      viewId: pagosId,
      label: 'Pagar',
      badgeId: 'dockPagosBadge',
      svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
    },
    cuentasId && {
      viewId: cuentasId,
      label: 'Cuentas',
      svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`
    },
    cuotasId && {
      viewId: cuotasId,
      label: 'Recurrentes',
      isRecurrentes: true,
      svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`
    },
    histId && {
      viewId: histId,
      label: 'Historial',
      svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`
    }
  ].filter(Boolean);

  if (tabs.length === 0) return;

  document.querySelectorAll('.mobile-nav, .bottom-nav, nav.mobile-tabs').forEach(el => {
    if (el.id !== 'proMobileDock') el.style.display = 'none';
  });
  const oldMobTab = document.querySelector('.mob-tab');
  if (oldMobTab && oldMobTab.parentElement && oldMobTab.parentElement.id !== 'proMobileDock') {
    oldMobTab.parentElement.style.display = 'none';
  }

  const fijosViewId = findViewIdByKeyword(['fijo']);
  if (fijosViewId) {
    document.querySelectorAll(`.nav-tab[data-view="${fijosViewId}"]`).forEach(el => {
      el.style.display = 'none';
    });
  }
  if (cuotasId) {
    document.querySelectorAll(`.nav-tab[data-view="${cuotasId}"]`).forEach(el => {
      el.textContent = 'Recurrentes';
    });
  }

  if (!document.getElementById('proMobileDock')) {
    const dock = document.createElement('nav');
    dock.id = 'proMobileDock';
    dock.setAttribute('aria-label', 'Navegación principal');

    dock.innerHTML = tabs.map((t, idx) => `
      <button type="button" class="pro-dock-btn ${idx === 0 ? 'active' : ''}" data-view="${t.viewId}" ${t.isRecurrentes ? 'data-recurrentes="true"' : ''}>
        <span class="dock-icon">
          ${t.svg}
          ${t.badgeId ? `<span class="dock-badge" id="${t.badgeId}">0</span>` : ''}
        </span>
        <span class="dock-label">${t.label}</span>
      </button>
    `).join('');

    document.body.appendChild(dock);

    dock.querySelectorAll('.pro-dock-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.recurrentes === 'true') {
          switchView(btn.dataset.view);
          switchRecurrentesSubTab(activeRecurrentesTab);
        } else {
          switchView(btn.dataset.view);
        }
      });
    });
  }

  if (!document.getElementById('proFabAddTx')) {
    const fab = document.createElement('button');
    fab.id = 'proFabAddTx';
    fab.type = 'button';
    fab.title = 'Ingresar consumo o movimiento';
    fab.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span>Consumo</span>`;
    fab.addEventListener('click', () => openTxModal());
    document.body.appendChild(fab);
  }
}

function initSwipeNavigation() {
  if (window.__ledgerSwipeInit) return;
  window.__ledgerSwipeInit = true;

  let touchStartX = 0;
  let touchStartY = 0;
  let ignoreSwipe = false;

  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const target = e.target;
    ignoreSwipe = Boolean(
      target.closest('canvas, dialog, input, select, textarea, .table-wrapper, .tx-table-wrap, #proMobileDock')
    );
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', e => {
    if (ignoreSwipe || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) < 68 || Math.abs(dx) < Math.abs(dy) * 1.45) return;

    const dockBtns = Array.from(document.querySelectorAll('#proMobileDock .pro-dock-btn'));
    const views = dockBtns.map(b => b.dataset.view);
    const activeSec = document.querySelector('.view-section.active');
    if (!activeSec || views.length < 2) return;

    const fijosId = findViewIdByKeyword(['fijo']);
    const cuotasId = findViewIdByKeyword(['cuota']);
    const effectiveId = (activeSec.id === fijosId && cuotasId) ? cuotasId : activeSec.id;

    const currentIdx = views.indexOf(effectiveId);
    if (currentIdx === -1) return;

    if (dx < 0 && currentIdx < views.length - 1) {
      switchView(views[currentIdx + 1]);
    } else if (dx > 0 && currentIdx > 0) {
      switchView(views[currentIdx - 1]);
    }
  }, { passive: true });
}

function injectQuickExpenseChips() {
  const formTx = document.getElementById('formTx');
  if (!formTx || document.getElementById('quickTxChipsBar')) return;

  const chips = [
    { label: '⛽ Gasolina', cat: 'Transporte / Moto', nota: 'Gasolina' },
    { label: '🍔 Comida', cat: 'Alimentación', nota: 'Comida' },
    { label: '🅿️ Parqueo', cat: 'Transporte / Moto', nota: 'Parqueo' },
    { label: '🛒 Súper', cat: 'Compras / Otros', nota: 'Supermercado' },
    { label: '☕ Antojo', cat: 'Alimentación', nota: 'Café / Snack' }
  ];

  const bar = document.createElement('div');
  bar.id = 'quickTxChipsBar';
  bar.className = 'quick-chips-bar';
  bar.innerHTML = chips.map((c, idx) => `
    <button type="button" class="quick-chip-btn" data-chip-idx="${idx}">${c.label}</button>
  `).join('');

  formTx.insertBefore(bar, formTx.firstChild);

  bar.querySelectorAll('.quick-chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = chips[Number(btn.dataset.chipIdx)];
      const tipoEl = document.getElementById('txTipo');
      if (tipoEl && tipoEl.value !== 'gasto') {
        tipoEl.value = 'gasto';
        toggleTxFields();
      }
      const catEl = document.getElementById('txCategoria');
      if (catEl) {
        const match = Array.from(catEl.options).find(o => o.value.toLowerCase().includes(item.cat.split(' ')[0].toLowerCase()));
        if (match) catEl.value = match.value;
      }
      const notaEl = document.getElementById('txNota');
      if (notaEl && !notaEl.value.trim()) {
        notaEl.value = item.nota;
      }
      const montoEl = document.getElementById('txMonto');
      if (montoEl) montoEl.focus();
    });
  });
}

function enhanceHistoryFiltersAndCSV() {
  const filterAcc = document.getElementById('filterAccount');
  if (!filterAcc || document.getElementById('filterSearch')) return;

  const filterBar = filterAcc.parentElement;
  if (!filterBar) return;

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.id = 'filterSearch';
  searchInput.placeholder = 'Buscar nota o categoría...';
  searchInput.className = 'hist-search-input';
  searchInput.addEventListener('input', renderTransactionsTable);

  const periodSelect = document.createElement('select');
  periodSelect.id = 'filterPeriod';
  periodSelect.innerHTML = `
    <option value="ALL">Todo el historial</option>
    <option value="QUINCENA">Esta quincena</option>
    <option value="MES">Este mes</option>
  `;
  periodSelect.addEventListener('change', renderTransactionsTable);

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.id = 'btnExportCSV';
  exportBtn.className = 'btn btn-ghost btn-sm';
  exportBtn.textContent = '↓ CSV';
  exportBtn.title = 'Descargar movimientos en Excel/CSV';
  exportBtn.addEventListener('click', exportTransactionsCSV);

  filterBar.appendChild(searchInput);
  filterBar.appendChild(periodSelect);
  filterBar.appendChild(exportBtn);

  const tableWrap = filterBar.nextElementSibling;
  if (tableWrap && !document.getElementById('histSummaryStrip')) {
    const summaryStrip = document.createElement('div');
    summaryStrip.id = 'histSummaryStrip';
    summaryStrip.className = 'hist-summary-strip';
    filterBar.parentElement.insertBefore(summaryStrip, tableWrap);
  }
}

window.exportTransactionsCSV = function () {
  if (state.transactions.length === 0) {
    showToast('No hay movimientos para exportar', 'warn');
    return;
  }
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));
  const rows = [['Fecha', 'Tipo', 'Concepto', 'Categoria', 'Cuenta', 'Destino', 'Moneda', 'Monto', 'Equivalente_GTQ']];

  [...state.transactions]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .forEach(tx => {
      rows.push([
        tx.fecha,
        tx.tipo,
        `"${(tx.nota || '').replace(/"/g, '""')}"`,
        `"${(tx.categoria || '').replace(/"/g, '""')}"`,
        `"${(accMap[tx.cuentaId] || '').replace(/"/g, '""')}"`,
        `"${(accMap[tx.tarjetaDestinoId] || '').replace(/"/g, '""')}"`,
        tx.moneda || 'GTQ',
        Number(tx.monto || 0).toFixed(2),
        toGTQ(tx.monto, tx.moneda, tx.tasaCambio).toFixed(2)
      ]);
    });

  const csvContent = '\uFEFF' + rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledger_movimientos_${formatISO(today)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Archivo CSV descargado');
};

function cleanRedundantDOMTexts() {
  const kpiLiq = document.getElementById('kpiLiquidez');
  if (kpiLiq && kpiLiq.parentElement) {
    kpiLiq.parentElement.querySelectorAll('.kpi-sub:not(.kpi-usd-sub)').forEach(el => {
      if (el.textContent.includes('Efectivo + Débito')) el.remove();
    });
  }
}

function ensureExtraStylesAndContainers() {
  if (!document.getElementById('ledger-due-styles')) {
    const style = document.createElement('style');
    style.id = 'ledger-due-styles';
    style.textContent = `
      html, body {
        max-width: 100vw;
        overflow-x: hidden;
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }

      /* Menú superior siempre visible y estilizado */
      header, .topbar, .app-header, .top-bar {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        flex-wrap: wrap !important;
        gap: 8px !important;
        background: #11141d !important;
        border-bottom: 1px solid #232836 !important;
        color: #f3f4f6 !important;
        visibility: visible !important;
        opacity: 1 !important;
      }
      header nav, .nav-tabs, .header-nav, .header-actions {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        flex-wrap: wrap !important;
        visibility: visible !important;
        opacity: 1 !important;
      }
      .nav-tab {
        color: #e5e7eb !important;
        background: #181d2a;
        border: 1px solid #283044;
        padding: 6px 11px;
        border-radius: 9px;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
      }
      .nav-tab.active {
        background: #10b981 !important;
        border-color: #10b981 !important;
        color: #051b11 !important;
      }

      /* Tema oscuro forzado en todos los <dialog> (elimina fondo blanco nativo) */
      dialog,
      #proIncomeAdvisorDialog,
      #proConfirmDialog {
        background: #131722 !important;
        color: #f3f4f6 !important;
        border: 1px solid #2b3348 !important;
        border-radius: 16px !important;
        padding: 18px !important;
        max-width: 520px;
        width: min(94vw, 520px);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.82) !important;
      }
      dialog::backdrop,
      #proIncomeAdvisorDialog::backdrop,
      #proConfirmDialog::backdrop {
        background: rgba(5, 8, 15, 0.82) !important;
        backdrop-filter: blur(4px);
      }

      /* Toasts flotantes */
      #proToastContainer {
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9999;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
        width: min(92vw, 380px);
      }
      .pro-toast {
        background: rgba(19, 22, 31, 0.96);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(16, 185, 129, 0.45);
        color: #f3f4f6;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 0.84rem;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 9px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        opacity: 0;
        transform: translateY(-10px);
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      .pro-toast.show { opacity: 1; transform: translateY(0); }
      .pro-toast.warn { border-color: rgba(245, 158, 11, 0.55); }
      .pro-toast.error { border-color: rgba(239, 68, 68, 0.55); }
      .pro-toast-icon {
        width: 20px;
        height: 20px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.16);
        color: #10b981;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        font-size: 0.75rem;
        flex-shrink: 0;
      }
      .pro-toast.warn .pro-toast-icon { background: rgba(245, 158, 11, 0.18); color: #f59e0b; }
      .pro-toast.error .pro-toast-icon { background: rgba(239, 68, 68, 0.18); color: #ef4444; }

      /* Controles del Header */
      .pro-header-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
        flex-shrink: 0;
      }
      .pro-icon-pill {
        position: relative;
        background: #161a24;
        border: 1px solid #262b38;
        color: #9ca3af;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
      }
      .pro-icon-pill.active, .pro-icon-pill:active {
        color: #10b981;
        border-color: #10b981;
      }
      .pro-bell-badge {
        position: absolute;
        top: -4px;
        right: -4px;
        background: #ef4444;
        color: #fff;
        font-size: 0.6rem;
        font-weight: 700;
        padding: 1px 4px;
        border-radius: 999px;
        line-height: 1.1;
      }
      .pro-bell-badge.hidden { display: none !important; }

      /* Banner preventivo en Inicio */
      .pro-alert-banner {
        background: rgba(245, 158, 11, 0.08);
        border: 1px solid rgba(245, 158, 11, 0.35);
        border-left: 3px solid #f59e0b;
        border-radius: 11px;
        padding: 10px 12px;
        margin-bottom: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 0.8rem;
      }
      .pro-alert-banner.urgent {
        background: rgba(239, 68, 68, 0.09);
        border-color: rgba(239, 68, 68, 0.38);
        border-left-color: #ef4444;
      }

      /* Tira secundaria de KPIs en Inicio */
      .pro-secondary-kpi-strip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #13161f;
        border: 1px solid #232836;
        border-radius: 12px;
        padding: 10px 14px;
        margin: -4px 0 12px 0;
        gap: 10px;
      }
      .sec-kpi-item {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .sec-kpi-lbl { font-size: 0.71rem; color: #9ca3af; }
      .sec-kpi-val { font-size: 0.92rem; color: #f3f4f6; }
      .sec-kpi-sub { font-size: 0.68rem; color: #6b7280; }
      .sec-kpi-divider { width: 1px; height: 28px; background: #232836; flex-shrink: 0; }

      /* Tarjeta compacta de próximo vencimiento en Inicio */
      .home-urgent-card {
        background: #0f1219;
        border: 1px solid #232733;
        border-left: 3px solid #f59e0b;
        border-radius: 11px;
        padding: 12px;
        margin-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .home-urgent-card.urgent { border-left-color: #ef4444; }
      .home-urgent-card.clear { border-left-color: #10b981; }
      .home-urgent-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        flex-wrap: wrap;
      }
      .home-urgent-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding-top: 8px;
        border-top: 1px dashed #232733;
        flex-wrap: wrap;
      }

      /* Selector interno de Recurrentes */
      .rec-segment-bar {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        background: #0b0e14;
        border: 1px solid #232836;
        padding: 4px;
        border-radius: 11px;
        margin-bottom: 12px;
      }
      .rec-seg-btn {
        background: transparent;
        border: none;
        color: #9ca3af;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .rec-seg-btn.active {
        background: #1a202e;
        color: #10b981;
      }

      /* Chips rápidos en modal de Consumo */
      .quick-chips-bar {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 8px;
        margin-bottom: 8px;
        border-bottom: 1px dashed #232836;
        scrollbar-width: none;
      }
      .quick-chips-bar::-webkit-scrollbar { display: none; }
      .quick-chip-btn {
        background: #161a24;
        border: 1px solid #262b38;
        color: #e5e7eb;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 0.76rem;
        white-space: nowrap;
        cursor: pointer;
        flex-shrink: 0;
      }
      .quick-chip-btn:active {
        border-color: #10b981;
        color: #10b981;
      }

      /* Buscador y resumen en Historial */
      .hist-search-input {
        flex: 1 1 160px;
        min-width: 140px;
        background: #0b0e14;
        border: 1px solid #262b38;
        color: #f3f4f6;
        border-radius: 8px;
        padding: 7px 10px;
        font-size: 0.82rem;
      }
      .hist-summary-strip {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        background: #0f1219;
        border: 1px solid #232733;
        border-radius: 9px;
        padding: 8px 12px;
        margin: 8px 0;
        font-size: 0.78rem;
        color: #9ca3af;
      }

      /* Selector de enfoque en Control de Sueldo */
      .q-focus-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px dashed #232836;
        flex-wrap: wrap;
      }
      .q-focus-select {
        background: #0b0e14;
        border: 1px solid #262b38;
        color: #f3f4f6;
        border-radius: 8px;
        padding: 6px 10px;
        font-size: 0.78rem;
        max-width: 100%;
      }

      /* Barra reubicada dentro de Control de Sueldo */
      .q-params-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px dashed #232836;
        font-size: 0.78rem;
        color: #9ca3af;
        flex-wrap: wrap;
      }

      /* Asesor de Compra + Detector de Exceso + Anti-Impulsos */
      .advisor-inputs-row {
        display: grid;
        grid-template-columns: 1fr 94px;
        gap: 8px;
        margin-bottom: 8px;
      }
      .adv-card-row {
        background: #0f131c;
        border: 1px solid #252c3f;
        border-radius: 11px;
        padding: 11px 12px;
        margin-bottom: 8px;
      }
      .adv-card-row.is-best {
        border-color: #10b981;
        background: rgba(16, 185, 129, 0.08);
      }
      .adv-card-row.is-over-limit {
        border-color: #ef4444;
        background: rgba(239, 68, 68, 0.10);
      }
      .adv-card-row.is-over-alert {
        border-color: #f59e0b;
        background: rgba(245, 158, 11, 0.09);
      }
      .adv-reality-check {
        background: linear-gradient(135deg, #1a1f2e 0%, #131722 100%);
        border: 1px solid #303952;
        border-left: 4px solid #f59e0b;
        border-radius: 11px;
        padding: 11px 13px;
        margin-top: 10px;
        font-size: 0.84rem;
        line-height: 1.45;
      }
      .adv-btn-freeze {
        background: #1e293b;
        color: #fbbf24;
        border: 1px solid #475569;
        padding: 7px 11px;
        border-radius: 9px;
        font-weight: 600;
        font-size: 0.79rem;
        cursor: pointer;
        margin-top: 8px;
      }

      /* Badges de cargos automáticos en tarjetas */
      .card-auto-strip {
        background: rgba(59, 130, 246, 0.08);
        border: 1px solid rgba(59, 130, 246, 0.25);
        border-radius: 8px;
        padding: 6px 9px;
        margin-top: 6px;
        font-size: 0.74rem;
        color: #93c5fd;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      .sim-card, .buy-window-card {
        background: #13161f;
        border: 1px solid #232836;
        border-radius: 14px;
        padding: 14px;
        margin: 12px 0;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
      }
      .sim-card { border-color: rgba(16,185,129,0.35); }
      .sim-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .sim-grid-inputs {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 10px;
        margin-bottom: 14px;
      }
      .sim-field { min-width: 0; }
      .sim-field label {
        display: block;
        font-size: 0.74rem;
        color: #9ca3af;
        margin-bottom: 4px;
      }
      .sim-field input, .sim-field select, .buy-card-select {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        background: #0b0e14;
        border: 1px solid #262b38;
        color: #f3f4f6;
        border-radius: 9px;
        padding: 9px 10px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.85rem;
      }
      .buy-card-select { width: auto; min-width: 180px; }
      .sim-field input:focus, .sim-field select:focus, .buy-card-select:focus {
        outline: none;
        border-color: #10b981;
      }
      .sim-results-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
        padding: 12px;
        background: #0b0e14;
        border: 1px solid #232733;
        border-radius: 10px;
      }
      .sim-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid #232733;
        font-size: 0.78rem;
        color: #9ca3af;
        align-items: center;
        justify-content: space-between;
      }
      .salary-cov-box {
        background: #0f1219;
        border: 1px solid #232733;
        border-radius: 10px;
        padding: 12px;
        margin-top: 10px;
      }
      .salary-cov-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 8px;
      }
      .due-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 12px;
      }
      .due-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 12px;
        border-radius: 10px;
        background: #0f1219;
        border: 1px solid #232733;
        flex-wrap: wrap;
      }
      .due-row.urgent { border-left: 3px solid #ef4444; }
      .due-row.soon { border-left: 3px solid #f59e0b; }
      .due-row.normal { border-left: 3px solid #3b82f6; }
      .due-left { flex: 1 1 200px; min-width: 0; }
      .due-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .due-name { font-weight: 600; font-size: 0.92rem; }
      .due-date-meta { font-size: 0.77rem; color: #9ca3af; margin-top: 4px; line-height: 1.35; }
      .due-right { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; }
      .due-amount-stack { display: flex; flex-direction: column; align-items: flex-end; }
      .due-amount { font-size: 1rem; font-weight: 700; }
      .due-sub-amt { font-size: 0.73rem; color: #9ca3af; }
      .usd-sub-box {
        background: rgba(59, 130, 246, 0.06);
        border: 1px solid rgba(59, 130, 246, 0.25);
        border-radius: 8px;
        padding: 8px 10px;
        margin-top: 6px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .manual-badge {
        display: inline-block;
        font-size: 0.65rem;
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(245, 158, 11, 0.16);
        color: #fbbf24;
        border: 1px solid rgba(245, 158, 11, 0.35);
        margin-left: 4px;
      }
      .buy-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        font-size: 0.73rem;
        color: #d1d5db;
        margin-bottom: 10px;
      }
      .buy-legend-item { display: inline-flex; align-items: center; gap: 5px; }
      .buy-dot { width: 9px; height: 9px; border-radius: 3px; display: inline-block; flex-shrink: 0; }
      .buy-chart-wrap { position: relative; height: 195px; width: 100%; }
      .buy-strip {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 5px;
        margin-top: 10px;
      }
      .buy-day-pill {
        background: #0b0e14;
        border: 1px solid #232733;
        border-radius: 7px;
        padding: 5px 2px;
        text-align: center;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.68rem;
        line-height: 1.25;
        overflow: hidden;
      }
      .buy-day-pill.optimal { border-color: rgba(16,185,129,0.55); background: rgba(16,185,129,0.10); color: #6ee7b7; }
      .buy-day-pill.normal  { border-color: rgba(59,130,246,0.45); background: rgba(59,130,246,0.08); color: #93c5fd; }
      .buy-day-pill.warn    { border-color: rgba(245,158,11,0.55); background: rgba(245,158,11,0.10); color: #fcd34d; }
      .buy-day-pill.avoid   { border-color: rgba(239,68,68,0.60);  background: rgba(239,68,68,0.12);  color: #fca5a5; }
      .buy-day-pill.is-today { box-shadow: 0 0 0 1.5px #f3f4f6; }

      /* Botón flotante de Consumo (FAB) */
      #proFabAddTx {
        position: fixed;
        right: 16px;
        bottom: 76px;
        z-index: 998;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #10b981;
        color: #051b11;
        border: none;
        border-radius: 999px;
        padding: 11px 16px;
        font-weight: 700;
        font-size: 0.86rem;
        box-shadow: 0 8px 24px rgba(16, 185, 129, 0.35);
        cursor: pointer;
        transition: transform 0.15s ease;
      }
      #proFabAddTx:active { transform: scale(0.95); }

      #proMobileDock { display: none; }

      @media (max-width: 820px) {
        #proMobileDock {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 999;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          background: rgba(13, 16, 23, 0.96);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-top: 1px solid #232836;
          padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
        }

        .pro-dock-btn {
          background: transparent;
          border: none;
          color: #8b93a7;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
          padding: 4px 2px;
          border-radius: 10px;
          cursor: pointer;
          transition: color 0.15s ease, background 0.15s ease;
        }
        .pro-dock-btn.active {
          color: #10b981;
          background: rgba(16, 185, 129, 0.10);
        }
        .dock-icon {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .dock-label {
          font-size: 0.66rem;
          font-weight: 600;
          letter-spacing: -0.01em;
          white-space: nowrap;
        }
        .dock-badge {
          position: absolute;
          top: -4px;
          right: -8px;
          background: #3b82f6;
          color: #fff;
          font-size: 0.58rem;
          font-weight: 700;
          padding: 1px 4px;
          border-radius: 999px;
          line-height: 1.1;
        }
      }

      @media (max-width: 480px) {
        input, select, textarea { font-size: 16px !important; }

        header, .topbar, .app-header, .top-bar {
          padding: 10px 12px !important;
        }

        main, .main-content, .app-container, .container {
          padding: 10px 10px 135px 10px !important;
        }

        .kpi-grid, .stats-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
        }
        .kpi-card {
          padding: 11px !important;
          min-width: 0 !important;
          border-radius: 12px !important;
        }
        .kpi-value, .acc-metric-val {
          font-size: 1.02rem !important;
          word-break: break-word;
        }

        .accounts-grid, .cards-grid {
          grid-template-columns: 1fr !important;
          gap: 10px !important;
        }
        .acc-card { padding: 12px !important; border-radius: 12px !important; }
        .acc-top { flex-wrap: wrap !important; gap: 6px !important; }
        .acc-top-right { width: 100%; justify-content: flex-end; flex-wrap: wrap; }
        .acc-amounts-3, .usd-sub-box {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
        }
        .acc-footer {
          flex-direction: column !important;
          align-items: flex-start !important;
          gap: 6px !important;
        }

        .buy-card-select { width: 100% !important; min-width: 0 !important; }
        .buy-chart-wrap { height: 170px; }
        .buy-strip { grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }

        .sim-grid-inputs { grid-template-columns: 1fr !important; gap: 8px !important; }
        .sim-results-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
          padding: 10px !important;
        }

        .due-right {
          width: 100%;
          margin-left: 0;
          justify-content: space-between;
          padding-top: 8px;
          border-top: 1px dashed #232733;
        }
        .due-amount-stack { align-items: flex-start; }

        .table-wrapper, .tx-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        table { font-size: 0.78rem !important; }
        th, td { padding: 8px 6px !important; }

        dialog {
          width: 94vw !important;
          max-width: 94vw !important;
          margin: auto !important;
          padding: 14px !important;
          border-radius: 14px !important;
        }
        .modal-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .modal-actions .btn { flex: 1 1 45%; justify-content: center; }
      }
    `;
    document.head.appendChild(style);
  }

  setupHeaderControls();
  compactHomeKPIs();
  setupUnifiedRecurrentesView();
  buildProMobileNavigation();
  initSwipeNavigation();
  injectQuickExpenseChips();
  enhanceHistoryFiltersAndCSV();
  cleanRedundantDOMTexts();

  // Banner de alertas preventivas en Inicio
  const homeSec = document.getElementById(findViewIdByKeyword(['resumen', 'home', 'inicio']) || '');
  if (homeSec && !document.getElementById('homePreventiveAlertMount')) {
    const alertDiv = document.createElement('div');
    alertDiv.id = 'homePreventiveAlertMount';
    homeSec.insertBefore(alertDiv, homeSec.firstChild);
  }

  const formAcc = document.getElementById('formAccount');
  if (formAcc && !document.getElementById('accLimiteUSD')) {
    const anchor = document.getElementById('fieldLimiteAlerta') || formAcc.querySelector('.modal-actions') || formAcc.lastElementChild;

    const currencyField = document.createElement('div');
    currencyField.className = 'form-group';
    currencyField.id = 'fieldAccMoneda';
    currencyField.innerHTML = `
      <label for="accMoneda">Moneda de la Cuenta</label>
      <select id="accMoneda">
        <option value="GTQ">Quetzales (GTQ · Q)</option>
        <option value="USD">Dólares (USD · $)</option>
      </select>
    `;

    const limitUsdField = document.createElement('div');
    limitUsdField.className = 'form-group';
    limitUsdField.id = 'fieldLimiteUSD';
    limitUsdField.innerHTML = `
      <label for="accLimiteUSD">Límite en Dólares ($ USD) — 0 = vinculado al límite en Q</label>
      <input type="number" step="0.01" id="accLimiteUSD" placeholder="0.00 (vinculado con Quetzales)">
    `;

    const manualAvailQField = document.createElement('div');
    manualAvailQField.className = 'form-group';
    manualAvailQField.id = 'fieldManualDispQ';
    manualAvailQField.innerHTML = `
      <label for="accManualDispQ">Disponible Manual según Banco (Q)</label>
      <input type="number" step="0.01" id="accManualDispQ" placeholder="Vacío = calcular automático">
    `;

    const manualAvailUsdField = document.createElement('div');
    manualAvailUsdField.className = 'form-group';
    manualAvailUsdField.id = 'fieldManualDispUSD';
    manualAvailUsdField.innerHTML = `
      <label for="accManualDispUSD">Disponible Manual según Banco ($ USD)</label>
      <input type="number" step="0.01" id="accManualDispUSD" placeholder="Vacío = vinculado al disponible en Q">
    `;

    if (anchor && anchor.parentElement === formAcc) {
      formAcc.insertBefore(currencyField, anchor);
      formAcc.insertBefore(limitUsdField, anchor);
      formAcc.insertBefore(manualAvailQField, anchor);
      formAcc.insertBefore(manualAvailUsdField, anchor);
    } else {
      formAcc.append(currencyField, limitUsdField, manualAvailQField, manualAvailUsdField);
    }
  }

  // En Inicio: gráfico 30 días + Asesor "¿En qué tarjeta comprar?" + tarjeta compacta próximo pago
  const homeBlock = findCardBoxByHeadingText('Qué Tarjeta Pagar, Cuánto y Cobertura');
  if (homeBlock) {
    if (!document.getElementById('buyWindowChartMount') && homeBlock.parentElement) {
      const chartMount = document.createElement('div');
      chartMount.id = 'buyWindowChartMount';
      homeBlock.parentElement.insertBefore(chartMount, homeBlock);
    }
    if (!document.getElementById('purchaseAdvisorMount') && homeBlock.parentElement) {
      const advMount = document.createElement('div');
      advMount.id = 'purchaseAdvisorMount';
      homeBlock.parentElement.insertBefore(advMount, homeBlock);
    }
    if (!document.getElementById('homeCompactNextDue')) {
      const compactDiv = document.createElement('div');
      compactDiv.id = 'homeCompactNextDue';
      homeBlock.appendChild(compactDiv);
    }
  }

  const covBlock = findCardBoxByHeadingText('Cobertura de Pagos con tu Sueldo');
  if (covBlock) {
    if (!document.getElementById('simulatorMountPoint') && covBlock.parentElement) {
      const simDiv = document.createElement('div');
      simDiv.id = 'simulatorMountPoint';
      covBlock.parentElement.insertBefore(simDiv, covBlock);
    }
    if (!document.getElementById('pagosSalaryCoverage')) {
      const div = document.createElement('div');
      div.id = 'pagosSalaryCoverage';
      covBlock.appendChild(div);
    }
  }

  const activeDueBlock = findCardBoxByHeadingText('A Pagar en Este Vencimiento');
  if (activeDueBlock && !document.getElementById('fullDueContainer')) {
    const div = document.createElement('div');
    div.id = 'fullDueContainer';
    div.className = 'due-list';
    activeDueBlock.appendChild(div);
  }

  const futureDueBlock = findCardBoxByHeadingText('Cargado Post-Corte (Se Paga en el Siguiente Ciclo)');
  if (futureDueBlock && !document.getElementById('futureDueContainer')) {
    const div = document.createElement('div');
    div.id = 'futureDueContainer';
    div.className = 'due-list';
    futureDueBlock.appendChild(div);
  }
}

window.openQuickSettingsModal = function () {
  const cfgQ = document.getElementById('cfgQuincena');
  const cfgTC = document.getElementById('cfgTipoCambio');
  if (cfgQ) cfgQ.value = settings.baseQuincena;
  if (cfgTC) cfgTC.value = settings.tipoCambio;
  const modal = document.getElementById('modalSettings');
  if (modal) modal.showModal();
};

window.saveInlineSettings = function () {
  const qVal = parseFloat(document.getElementById('inlineCfgQuincena')?.value);
  const tcVal = parseFloat(document.getElementById('inlineCfgTipoCambio')?.value);
  if (Number.isFinite(qVal) && qVal >= 0) settings.baseQuincena = qVal;
  if (Number.isFinite(tcVal) && tcVal > 0) settings.tipoCambio = tcVal;
  saveSettings();
  simState.sueldoSim = settings.baseQuincena.toFixed(2);
  renderAll();
  showToast('Sueldo y tipo de cambio guardados');
};

function setTextSafe(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// =========================================================
// 4. ESTADO LOCAL, MIGRACIÓN V1 & COLA OFFLINE
// =========================================================
const CACHE_KEY = 'ledger_v2_cache';
const QUEUE_KEY = 'ledger_v2_queue';
const SETTINGS_KEY = 'ledger_v2_settings';

const today = new Date();
today.setHours(0, 0, 0, 0);

let settings = loadSettings();
let state = loadCache();
let syncQueue = loadQueue();
let isSyncing = false;

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { baseQuincena: 2029, tipoCambio: 7.75 };
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function parseNullableNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function loadCache() {
  try {
    const rawV2 = localStorage.getItem(CACHE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if ((parsed.accounts && parsed.accounts.length > 0) || (parsed.transactions && parsed.transactions.length > 0)) {
        return {
          accounts: (parsed.accounts || []).map(a => ({
            ...a,
            moneda: a.moneda || 'GTQ',
            limiteUSD: Number(a.limiteUSD || 0),
            disponibleManualQ: parseNullableNum(a.disponibleManualQ),
            disponibleManualUSD: parseNullableNum(a.disponibleManualUSD)
          })),
          transactions: parsed.transactions || [],
          cuotas: parsed.cuotas || [],
          fijos: parsed.fijos || []
        };
      }
    }

    const rawV1 = localStorage.getItem('ledger_clean_cache_v1');
    if (rawV1) {
      const oldData = JSON.parse(rawV1);
      const migrated = {
        accounts: (oldData.accounts || []).map(a => ({
          ...a,
          moneda: a.moneda || 'GTQ',
          limiteUSD: 0,
          disponibleManualQ: null,
          disponibleManualUSD: null,
          limiteAlerta: a.limiteAlerta || 0
        })),
        transactions: (oldData.transactions || []).map(t => ({
          ...t,
          moneda: t.moneda || 'GTQ',
          tasaCambio: t.tasaCambio || 7.75
        })),
        cuotas: [],
        fijos: []
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(migrated));
      localStorage.setItem('ledger_needs_v1_upload', 'true');
      return migrated;
    }
  } catch (e) {
    console.error('Error leyendo caché local:', e);
  }
  return { accounts: [], transactions: [], cuotas: [], fijos: [] };
}

function saveCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(state));
}

function loadQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return [];
}

function saveQueue() {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(syncQueue));
  updateSyncIndicator();
}

function updateSyncIndicator(customState = null) {
  const dot = document.getElementById('syncDot');
  const text = document.getElementById('syncText');
  if (!dot || !text) return;

  dot.className = 'sync-dot';

  if (customState === 'syncing') {
    dot.classList.add('pending');
    text.textContent = `Subiendo (${syncQueue.length})...`;
    return;
  }
  if (customState === 'error') {
    dot.classList.add('offline');
    text.textContent = 'Revisar SQL';
    return;
  }
  if (!navigator.onLine) {
    dot.classList.add('offline');
    text.textContent = syncQueue.length > 0 ? `Offline (${syncQueue.length})` : 'Offline';
    return;
  }
  if (syncQueue.length > 0) {
    dot.classList.add('pending');
    text.textContent = `Pendiente: ${syncQueue.length}`;
  } else {
    dot.classList.add('online');
    text.textContent = 'En línea';
  }
}

// =========================================================
// 5. SINCRONIZACIÓN BIDIRECCIONAL OFFLINE-FIRST
// =========================================================
function enqueueOperation(table, action, payload) {
  syncQueue.push({
    queueId: crypto.randomUUID(),
    table,
    action,
    payload,
    timestamp: Date.now()
  });
  saveQueue();
  syncWithSupabase();
}

async function syncWithSupabase() {
  if (!supabaseClient || !navigator.onLine || isSyncing) {
    updateSyncIndicator();
    return;
  }

  isSyncing = true;
  updateSyncIndicator('syncing');

  try {
    while (syncQueue.length > 0) {
      const op = syncQueue[0];
      let error = null;

      if (op.action === 'upsert') {
        const res = await supabaseClient.from(op.table).upsert(op.payload);
        error = res.error;
      } else if (op.action === 'delete') {
        const res = await supabaseClient.from(op.table).delete().eq('id', op.payload.id);
        error = res.error;
      }

      if (error) {
        console.error('Error sincronizando:', op, error);
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      syncQueue.shift();
      saveQueue();
    }

    if (syncQueue.length === 0) {
      const [accRes, txRes, cuotasRes, fijosRes] = await Promise.all([
        supabaseClient.from(T_CUENTAS).select('*').order('created_at', { ascending: true }),
        supabaseClient.from(T_MOVS).select('*').order('fecha', { ascending: false }),
        supabaseClient.from(T_CUOTAS).select('*').order('created_at', { ascending: true }),
        supabaseClient.from(T_FIJOS).select('*').order('dia_vencimiento', { ascending: true })
      ]);

      if (accRes.error || txRes.error || cuotasRes.error || fijosRes.error) {
        updateSyncIndicator('error');
        isSyncing = false;
        return;
      }

      state.accounts = accRes.data.map(a => ({
        id: a.id,
        nombre: a.nombre,
        tipo: a.tipo,
        moneda: a.moneda || 'GTQ',
        saldoInicial: Number(a.saldo_inicial || 0),
        limite: Number(a.limite || 0),
        limiteUSD: Number(a.limite_usd || 0),
        disponibleManualQ: parseNullableNum(a.disponible_manual_q),
        disponibleManualUSD: parseNullableNum(a.disponible_manual_usd),
        diaCorte: Number(a.dia_corte || 8),
        diaPago: Number(a.dia_pago || 2),
        limiteAlerta: Number(a.limite_alerta || 0)
      }));

      state.transactions = txRes.data.map(t => ({
        id: t.id,
        tipo: t.tipo,
        monto: Number(t.monto),
        moneda: t.moneda || 'GTQ',
        tasaCambio: Number(t.tasa_cambio || settings.tipoCambio),
        cuentaId: t.cuenta_id,
        tarjetaDestinoId: t.tarjeta_destino_id,
        categoria: t.categoria || 'Compras / Otros',
        fecha: t.fecha,
        nota: t.nota
      }));

      state.cuotas = cuotasRes.data.map(c => ({
        id: c.id,
        tipoPlan: c.tipo_plan,
        nombre: c.nombre,
        cuentaId: c.cuenta_id,
        moneda: c.moneda || 'GTQ',
        montoTotal: Number(c.monto_total || 0),
        montoCuota: Number(c.monto_cuota || 0),
        cuotasTotales: Number(c.cuotas_totales || 1),
        cuotasPagadas: Number(c.cuotas_pagadas || 0),
        diaCobro: Number(c.dia_cobro || 15),
        ultimoMesAplicado: c.ultimo_mes_aplicado || ''
      }));

      state.fijos = fijosRes.data.map(f => ({
        id: f.id,
        nombre: f.nombre,
        moneda: f.moneda || 'GTQ',
        montoObjetivo: Number(f.monto_objetivo || 0),
        montoAbonado: Number(f.monto_abonado || 0),
        diaVencimiento: Number(f.dia_vencimiento || 15)
      }));

      saveCache();
      processAutoCharges(false);
      renderAll();
    }
  } catch (err) {
    console.error('Fallo de red:', err);
  } finally {
    isSyncing = false;
    updateSyncIndicator();
  }
}

window.addEventListener('online', () => { updateSyncIndicator(); syncWithSupabase(); });
window.addEventListener('offline', () => { updateSyncIndicator(); });

// =========================================================
// 6. UTILIDADES DE CONVERSIÓN BIMONEDA, PRIVACIDAD Y FECHAS
// =========================================================
function toGTQ(monto, moneda = 'GTQ', tasaCustom = null) {
  const val = Number(monto || 0);
  if (moneda === 'USD') return val * (tasaCustom || settings.tipoCambio || 7.75);
  return val;
}

function toUSD(montoGTQ, tasaCustom = null) {
  const val = Number(montoGTQ || 0);
  const tasa = tasaCustom || settings.tipoCambio || 7.75;
  return tasa > 0 ? val / tasa : 0;
}

function toAccountCurrency(montoTx, monedaTx = 'GTQ', monedaCuenta = 'GTQ', tasaCustom = null) {
  const val = Number(montoTx || 0);
  const tasa = tasaCustom || settings.tipoCambio || 7.75;
  if (monedaTx === monedaCuenta) return val;
  if (monedaTx === 'USD' && monedaCuenta === 'GTQ') return val * tasa;
  if (monedaTx === 'GTQ' && monedaCuenta === 'USD') return val / tasa;
  return val;
}

function formatMoney(num, moneda = 'GTQ', bypassPrivacy = false) {
  const prefix = moneda === 'USD' ? '$ ' : 'Q ';
  if (privacyMode && !bypassPrivacy) {
    return `${prefix}•••••`;
  }
  return prefix + Number(num || 0).toLocaleString('es-GT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatHumanDate(dateObj) {
  return dateObj.toLocaleDateString('es-GT', { day: '2-digit', month: 'short' });
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function getNextOccurrenceDate(dayOfMonth) {
  const y = today.getFullYear();
  const m = today.getMonth();
  let target = new Date(y, m, dayOfMonth);
  if (target < today) {
    target = new Date(y, m + 1, dayOfMonth);
  }
  const daysLeft = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  return { dateObj: target, daysLeft };
}

// =========================================================
// 7. MOTOR BANCARIO BIMONEDA VINCULADO (Q <-> USD) + RECURRENTES
// =========================================================
function getCardVisacuotasMetrics(cardId) {
  const plans = state.cuotas.filter(c => c.cuentaId === cardId && c.tipoPlan === 'visacuota');
  let saldoPendienteTotalQ = 0;
  let cuotaMensualQ = 0;

  plans.forEach(p => {
    const restantes = Math.max(0, p.cuotasTotales - p.cuotasPagadas);
    if (restantes > 0) {
      const cuotaQ = toGTQ(p.montoCuota, p.moneda);
      cuotaMensualQ += cuotaQ;
      saldoPendienteTotalQ += cuotaQ * restantes;
    }
  });

  return { saldoPendienteTotalQ, cuotaMensualQ, activeCount: plans.length };
}

function getCardAutoChargesMetrics(cardId) {
  const autos = state.cuotas.filter(c => c.cuentaId === cardId && c.tipoPlan === 'automatico');
  const totalMensualQ = autos.reduce((acc, a) => acc + toGTQ(a.montoCuota, a.moneda), 0);
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const appliedThisMonth = autos.filter(a => a.ultimoMesAplicado === currentMonthKey);
  const pendingThisMonth = autos.filter(a => a.ultimoMesAplicado !== currentMonthKey);
  return { autos, totalMensualQ, appliedThisMonth, pendingThisMonth };
}

function evaluatePurchaseDate(card, targetDate) {
  const dObj = new Date(targetDate);
  dObj.setHours(0, 0, 0, 0);
  const y = dObj.getFullYear();
  const m = dObj.getMonth();
  const d = dObj.getDate();

  let corteQueAplica;
  if (d >= card.diaCorte) {
    corteQueAplica = new Date(y, m + 1, card.diaCorte);
  } else {
    corteQueAplica = new Date(y, m, card.diaCorte);
  }

  let pagoQueAplica;
  if (card.diaPago > card.diaCorte) {
    pagoQueAplica = new Date(corteQueAplica.getFullYear(), corteQueAplica.getMonth(), card.diaPago);
  } else {
    pagoQueAplica = new Date(corteQueAplica.getFullYear(), corteQueAplica.getMonth() + 1, card.diaPago);
  }

  const diasPlazo = Math.ceil((pagoQueAplica - dObj) / (1000 * 60 * 60 * 24));
  const diasAntesDelCorte = Math.ceil((corteQueAplica - dObj) / (1000 * 60 * 60 * 24));

  let zone = 'normal';
  let statusText = 'Buen día (Plazo normal)';
  let colorHex = '#3b82f6';

  if (diasPlazo >= 45) {
    zone = 'optimal';
    statusText = 'ÓPTIMO · Máximo plazo sin intereses';
    colorHex = '#10b981';
  } else if (diasAntesDelCorte <= 3) {
    zone = 'avoid';
    statusText = `EVITAR · Cierra en ${diasAntesDelCorte}d (espera al día ${card.diaCorte})`;
    colorHex = '#ef4444';
  } else if (diasAntesDelCorte <= 7) {
    zone = 'warn';
    statusText = `PRECAUCIÓN · Corta en ${diasAntesDelCorte}d`;
    colorHex = '#f59e0b';
  }

  return {
    dateObj: dObj,
    corteQueAplica,
    pagoQueAplica,
    diasPlazo,
    diasAntesDelCorte,
    zone,
    statusText,
    colorHex
  };
}

function getCardCycleMetrics(card) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  let ultimoCorte;
  if (d >= card.diaCorte) {
    ultimoCorte = new Date(y, m, card.diaCorte);
  } else {
    ultimoCorte = new Date(y, m - 1, card.diaCorte);
  }

  const corteAnterior = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() - 1, card.diaCorte);
  const proximoCorte = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() + 1, card.diaCorte);

  let fechaPago;
  if (card.diaPago > card.diaCorte) {
    fechaPago = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth(), card.diaPago);
  } else {
    fechaPago = new Date(ultimoCorte.getFullYear(), ultimoCorte.getMonth() + 1, card.diaPago);
  }

  let fechaPagoSiguiente;
  if (card.diaPago > card.diaCorte) {
    fechaPagoSiguiente = new Date(proximoCorte.getFullYear(), proximoCorte.getMonth(), card.diaPago);
  } else {
    fechaPagoSiguiente = new Date(proximoCorte.getFullYear(), proximoCorte.getMonth() + 1, card.diaPago);
  }

  const cardTxs = state.transactions.filter(
    t => t.cuentaId === card.id || t.tarjetaDestinoId === card.id
  );

  let consumosCortadosQ = 0;
  let consumosPostCorteQ = 0;
  let pagosPostCorteQ = 0;
  let historicoAnteriorQ = 0;

  let consumosCortadosUSD = 0;
  let consumosPostCorteUSD = 0;
  let pagosPostCorteUSD = 0;
  let historicoAnteriorUSD = 0;

  cardTxs.forEach(tx => {
    const txDate = new Date(tx.fecha + 'T00:00:00');
    const montoQ = toGTQ(tx.monto, tx.moneda, tx.tasaCambio);
    const isUSD = tx.moneda === 'USD';
    const montoUSD = isUSD ? Number(tx.monto || 0) : 0;

    if (tx.tipo === 'gasto' && tx.cuentaId === card.id) {
      if (txDate > ultimoCorte) {
        consumosPostCorteQ += montoQ;
        if (isUSD) consumosPostCorteUSD += montoUSD;
      } else if (txDate > corteAnterior && txDate <= ultimoCorte) {
        consumosCortadosQ += montoQ;
        if (isUSD) consumosCortadosUSD += montoUSD;
      } else {
        historicoAnteriorQ += montoQ;
        if (isUSD) historicoAnteriorUSD += montoUSD;
      }
    } else if (tx.tipo === 'pago_tarjeta' && tx.tarjetaDestinoId === card.id) {
      if (txDate > ultimoCorte) {
        pagosPostCorteQ += montoQ;
        if (isUSD) pagosPostCorteUSD += montoUSD;
      } else {
        historicoAnteriorQ -= montoQ;
        if (isUSD) historicoAnteriorUSD -= montoUSD;
      }
    }
  });

  const vc = getCardVisacuotasMetrics(card.id);
  const autoInfo = getCardAutoChargesMetrics(card.id);

  const saldoBrutoCorte = Math.max(0, consumosCortadosQ + historicoAnteriorQ + vc.cuotaMensualQ);
  const saldoAlCorte = Math.max(0, saldoBrutoCorte - pagosPostCorteQ);
  const paraDespues = Math.max(0, consumosPostCorteQ);
  const saldoCargadoActual = saldoAlCorte + paraDespues;
  const deudaTotalLimite = Math.max(0, saldoCargadoActual + Math.max(0, vc.saldoPendienteTotalQ - vc.cuotaMensualQ));

  const saldoBrutoCorteUSD = Math.max(0, consumosCortadosUSD + historicoAnteriorUSD);
  const saldoAlCorteUSD = Math.max(0, saldoBrutoCorteUSD - pagosPostCorteUSD);
  const paraDespuesUSD = Math.max(0, consumosPostCorteUSD);
  const deudaTotalUSD = saldoAlCorteUSD + paraDespuesUSD;

  const disponibleCalcQ = Math.max(0, card.limite - deudaTotalLimite);
  const hasManualQ = card.disponibleManualQ !== null && card.disponibleManualQ !== undefined;
  const disponible = hasManualQ ? Math.max(0, Number(card.disponibleManualQ)) : disponibleCalcQ;

  const limiteUSD = Number(card.limiteUSD || 0);
  const limiteVinculadoUSD = limiteUSD > 0 ? limiteUSD : toUSD(card.limite);
  const disponibleCalcUSD = limiteUSD > 0
    ? Math.max(0, limiteUSD - deudaTotalUSD)
    : toUSD(disponible);
  const hasManualUSD = card.disponibleManualUSD !== null && card.disponibleManualUSD !== undefined;
  const disponibleUSD = hasManualUSD ? Math.max(0, Number(card.disponibleManualUSD)) : disponibleCalcUSD;

  const usadoSobreLimiteQ = hasManualQ ? Math.max(0, card.limite - disponible) : deudaTotalLimite;
  const utilizacion = card.limite > 0 ? (usadoSobreLimiteQ / card.limite) * 100 : 0;

  const diasParaPago = Math.ceil((fechaPago - today) / (1000 * 60 * 60 * 24));
  const diasParaCorte = Math.ceil((proximoCorte - today) / (1000 * 60 * 60 * 24));
  const diasDesdeCorte = Math.floor((today - ultimoCorte) / (1000 * 60 * 60 * 24));
  const diasFinanciamientoHoy = Math.ceil((fechaPagoSiguiente - today) / (1000 * 60 * 60 * 24));

  let biAdvice = {
    status: 'neutral',
    label: `Corta en ${diasParaCorte}d (${diasFinanciamientoHoy}d plazo)`,
    detail: `Si compras hoy, pagas hasta el ${formatHumanDate(fechaPagoSiguiente)} (${diasFinanciamientoHoy} días sin intereses).`
  };

  if (diasDesdeCorte >= 0 && diasDesdeCorte <= 7) {
    biAdvice = {
      status: 'optimal',
      label: `Óptima hoy (${diasFinanciamientoHoy}d plazo)`,
      detail: `Cortó hace ${diasDesdeCorte}d. Máximo plazo sin intereses (${diasFinanciamientoHoy} días hasta ${formatHumanDate(fechaPagoSiguiente)}).`
    };
  } else if (diasParaCorte <= 3) {
    biAdvice = {
      status: 'wait',
      label: `Espera ${diasParaCorte}d (Corta pronto)`,
      detail: `Si compras hoy, pagas en ${diasFinanciamientoHoy}d. Si esperas ${diasParaCorte}d al corte, ganas ~30 días extra.`
    };
  }

  return {
    corteAnterior,
    ultimoCorte,
    proximoCorte,
    fechaPago,
    fechaPagoSiguiente,
    saldoBrutoCorte,
    pagosPostCorte: pagosPostCorteQ,
    saldoAlCorte,
    paraDespues,
    saldoCargadoActual,
    deudaTotalLimite,
    usadoSobreLimiteQ,
    disponible,
    disponibleCalcQ,
    hasManualQ,
    limiteUSD,
    limiteVinculadoUSD,
    saldoAlCorteUSD,
    paraDespuesUSD,
    deudaTotalUSD,
    disponibleUSD,
    hasManualUSD,
    utilizacion,
    diasParaPago,
    diasParaCorte,
    diasDesdeCorte,
    diasFinanciamientoHoy,
    vc,
    autoInfo,
    biAdvice
  };
}

function getLiquidBalance(account) {
  const accCurrency = account.moneda || 'GTQ';
  let balance = Number(account.saldoInicial || 0);
  state.transactions.forEach(tx => {
    const montoEnMonedaCuenta = toAccountCurrency(tx.monto, tx.moneda, accCurrency, tx.tasaCambio);
    if (tx.cuentaId === account.id) {
      if (tx.tipo === 'ingreso') balance += montoEnMonedaCuenta;
      if (tx.tipo === 'gasto' || tx.tipo === 'pago_tarjeta') balance -= montoEnMonedaCuenta;
    }
  });
  return balance;
}

// =========================================================
// 8. GRÁFICO VISUAL DE DÍAS ADECUADOS PARA COMPRAR (SEMÁFORO 30 DÍAS)
// =========================================================
let selectedBuyWindowCardId = '';
let buyWindowChartInstance = null;

window.onBuyWindowCardChange = function (newId) {
  selectedBuyWindowCardId = newId;
  renderBuyWindowChartSection();
};

function renderBuyWindowChartSection() {
  const mount = document.getElementById('buyWindowChartMount');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (creditCards.length > 0 && !creditCards.some(c => c.id === selectedBuyWindowCardId)) {
    selectedBuyWindowCardId = creditCards[0].id;
  }

  const card = creditCards.find(c => c.id === selectedBuyWindowCardId) || {
    id: 'demo-card',
    nombre: 'Tarjeta Ejemplo (Corte 8 / Pago 2)',
    diaCorte: 8,
    diaPago: 2,
    limite: 5000
  };

  const todayEval = evaluatePurchaseDate(card, today);
  const statusPillClass = todayEval.zone === 'optimal'
    ? 'status-good'
    : (todayEval.zone === 'avoid' ? 'status-danger' : (todayEval.zone === 'warn' ? 'status-warn' : 'status-blue'));

  const selectorHTML = creditCards.length > 0
    ? `<select class="buy-card-select" onchange="onBuyWindowCardChange(this.value)">
        ${creditCards.map(c => `<option value="${c.id}" ${c.id === card.id ? 'selected' : ''}>${c.nombre} (Corte ${c.diaCorte} / Pago ${c.diaPago})</option>`).join('')}
       </select>`
    : `<span class="acc-type-pill">Vista previa (Corte 8 / Pago 2)</span>`;

  const daysData = [];
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, i);
    daysData.push(evaluatePurchaseDate(card, d));
  }

  const stripHTML = daysData.slice(0, 14).map((item, idx) => {
    const dayNum = String(item.dateObj.getDate()).padStart(2, '0');
    const monthShort = item.dateObj.toLocaleDateString('es-GT', { month: 'short' }).replace('.', '');
    const isCutDay = item.dateObj.getDate() === card.diaCorte;
    const isPayDay = item.dateObj.getDate() === card.diaPago;
    const tag = idx === 0 ? 'HOY' : (isCutDay ? 'CORTE' : (isPayDay ? 'PAGO' : `${item.diasPlazo}d`));
    return `
      <div class="buy-day-pill ${item.zone} ${idx === 0 ? 'is-today' : ''}" title="${formatHumanDate(item.dateObj)}: ${item.statusText} (${item.diasPlazo} días plazo)">
        <div style="font-weight:700;">${dayNum} ${monthShort}</div>
        <div style="font-size:0.65rem;opacity:0.9;">${tag}</div>
      </div>
    `;
  }).join('');

  mount.innerHTML = `
    <div class="buy-window-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:0.96rem;">Mejores Días para Comprar (30 días)</strong>
          <div class="due-date-meta">Hoy: <strong>${todayEval.diasPlazo}d sin intereses</strong> · Pagas ${formatHumanDate(todayEval.pagoQueAplica)}</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; width:100%;">
          <span class="status-tag ${statusPillClass}">${todayEval.statusText}</span>
          ${selectorHTML}
        </div>
      </div>

      <div class="buy-legend">
        <span class="buy-legend-item"><span class="buy-dot" style="background:#10b981;"></span>Óptimo (45-55d)</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#3b82f6;"></span>Normal (34-44d)</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#f59e0b;"></span>Cerca corte (29-33d)</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#ef4444;"></span>Evitar (espera día ${card.diaCorte})</span>
      </div>

      <div class="buy-chart-wrap">
        <canvas id="buyWindowCanvas"></canvas>
      </div>

      <div class="buy-strip">${stripHTML}</div>
    </div>
  `;

  if (typeof Chart === 'undefined') return;
  const canvas = document.getElementById('buyWindowCanvas');
  if (!canvas) return;

  const labels = daysData.map((item, idx) => {
    const base = formatHumanDate(item.dateObj);
    if (idx === 0) return `HOY`;
    if (item.dateObj.getDate() === card.diaCorte) return `${base} ★`;
    return base;
  });

  if (buyWindowChartInstance) buyWindowChartInstance.destroy();
  buyWindowChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Días sin intereses',
        data: daysData.map(d => d.diasPlazo),
        backgroundColor: daysData.map(d => d.colorHex),
        borderRadius: 4,
        barPercentage: 0.78
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => {
              const idx = items[0].dataIndex;
              const info = daysData[idx];
              return `${idx === 0 ? 'HOY · ' : ''}${formatHumanDate(info.dateObj)} (${info.statusText})`;
            },
            label: item => {
              const info = daysData[item.dataIndex];
              return ` Plazo sin intereses: ${info.diasPlazo} días (Pagas ${formatHumanDate(info.pagoQueAplica)})`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { maxRotation: 45, minRotation: 0, autoSkip: true, maxTicksLimit: 9 }
        },
        y: {
          min: 20,
          max: 58,
          grid: { color: '#1f232d' },
          border: { display: false }
        }
      }
    }
  });
}

// =========================================================
// 8B. ASESOR "¿EN QUÉ TARJETA CONVIENE COMPRAR?" (SIN CERRAR TECLADO)
// =========================================================
function getFrozenPurchases() {
  try {
    return JSON.parse(localStorage.getItem(FREEZE_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

window.freezeImpulsePurchase = function (amountGTQ, label) {
  if (!amountGTQ || amountGTQ <= 0) return;
  const list = getFrozenPurchases();
  list.unshift({
    id: Date.now(),
    amount: amountGTQ,
    label: label || 'Compra pensada 48h',
    createdAt: new Date().toISOString(),
    unlockAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    saved: false
  });
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
  updatePurchaseAdvisorResults();
  showToast('Compra congelada por 48h para pensarlo mejor');
};

window.markFrozenAsSaved = function (id) {
  const list = getFrozenPurchases().map(item =>
    item.id === id ? { ...item, saved: true } : item
  );
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list));
  updatePurchaseAdvisorResults();
  showToast('¡Excelente! Sumado a tu ahorro evitado');
};

window.removeFrozenItem = function (id) {
  const list = getFrozenPurchases().filter(item => item.id !== id);
  localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(list));
  updatePurchaseAdvisorResults();
};

window.useRecommendedCardForPurchase = function (cardId, amount, currency, concept = '') {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) {
    txTipo.value = 'gasto';
    toggleTxFields();
  }
  const txCuenta = document.getElementById('txCuenta');
  if (txCuenta) txCuenta.value = cardId;
  const txMoneda = document.getElementById('txMoneda');
  if (txMoneda) txMoneda.value = currency;
  const txMonto = document.getElementById('txMonto');
  if (txMonto && amount > 0) txMonto.value = Number(amount).toFixed(2);
  const txNota = document.getElementById('txNota');
  if (txNota && concept) txNota.value = concept;
};

function renderPurchaseAdvisorCard() {
  const mount = document.getElementById('purchaseAdvisorMount');
  if (!mount) return;

  // IMPORTANTE: Si el input ya existe, NO reconstruir el DOM del contenedor para que el teclado móvil NO se cierre
  if (document.getElementById('advPurchaseAmount')) {
    updatePurchaseAdvisorResults();
    return;
  }

  mount.innerHTML = `
    <div class="buy-window-card">
      <div class="sim-header" style="margin-bottom:8px;">
        <div>
          <strong style="font-size:0.96rem;">💳 ¿En qué tarjeta me conviene comprar?</strong>
          <div class="due-date-meta">Control de límites, días sin intereses y filtro anti-impulsos</div>
        </div>
        <span class="acc-type-pill">ASESOR</span>
      </div>
      <div class="advisor-inputs-row">
        <input
          type="number"
          inputmode="decimal"
          step="0.01"
          min="0"
          id="advPurchaseAmount"
          class="hist-search-input"
          style="width:100%;"
          placeholder="Monto de la compra (ej. 350)"
          autocomplete="off"
          value="${purchaseAdvisorAmount}"
        >
        <select id="advPurchaseCurrency" class="q-focus-select" style="height:100%;">
          <option value="GTQ" ${purchaseAdvisorCurrency === 'GTQ' ? 'selected' : ''}>GTQ (Q)</option>
          <option value="USD" ${purchaseAdvisorCurrency === 'USD' ? 'selected' : ''}>USD ($)</option>
        </select>
      </div>
      <input
        type="text"
        id="advPurchaseConcept"
        class="hist-search-input"
        style="width:100%; margin-bottom:8px;"
        placeholder="¿Qué vas a comprar? (opcional, ej. audífonos, comida...)"
        value="${purchaseAdvisorConcept}"
      >
      <div id="purchaseAdvisorResult"></div>
    </div>
  `;

  const amtEl = document.getElementById('advPurchaseAmount');
  const curEl = document.getElementById('advPurchaseCurrency');
  const conEl = document.getElementById('advPurchaseConcept');

  amtEl.addEventListener('input', () => {
    purchaseAdvisorAmount = amtEl.value;
    updatePurchaseAdvisorResults();
  });
  curEl.addEventListener('change', () => {
    purchaseAdvisorCurrency = curEl.value;
    updatePurchaseAdvisorResults();
  });
  conEl.addEventListener('input', () => {
    purchaseAdvisorConcept = conEl.value;
    updatePurchaseAdvisorResults();
  });

  updatePurchaseAdvisorResults();
}

function renderFrozenListHTML(frozenList, totalSavedImpulse) {
  if (!frozenList.length) return '';

  const itemsHTML = frozenList.slice(0, 4).map(item => {
    const hoursLeft = Math.max(0, Math.ceil((new Date(item.unlockAt) - new Date()) / 3600000));
    if (item.saved) {
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid #22293a; font-size:0.8rem;">
          <span style="color:#6ee7b7;">✅ Evitado: ${item.label} (<strong class="mono">${formatMoney(item.amount)}</strong>)</span>
          <button type="button" onclick="removeFrozenItem(${item.id})" style="background:none; border:none; color:#6b7280; cursor:pointer;">✕</button>
        </div>
      `;
    }
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:6px 0; border-bottom:1px solid #22293a; font-size:0.8rem;">
        <span style="color:#e5e7eb;">⏳ ${item.label} — <strong class="mono">${formatMoney(item.amount)}</strong> (${hoursLeft}h)</span>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button type="button" onclick="markFrozenAsSaved(${item.id})" style="background:#065f46; color:#ecfdf5; border:none; border-radius:6px; padding:3px 7px; font-size:0.73rem; cursor:pointer;">No lo compré</button>
          <button type="button" onclick="removeFrozenItem(${item.id})" style="background:#1f2937; color:#9ca3af; border:none; border-radius:6px; padding:3px 7px; font-size:0.73rem; cursor:pointer;">✕</button>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:#0b0e14; border:1px solid #232a3d;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:0.8rem;">
        <strong style="color:#93c5fd;">🧊 Compras en pausa (48h)</strong>
        <span class="mono" style="color:#34d399; font-weight:700;">Ahorrado: ${formatMoney(totalSavedImpulse)}</span>
      </div>
      ${itemsHTML}
    </div>
  `;
}

function updatePurchaseAdvisorResults() {
  const resultBox = document.getElementById('purchaseAdvisorResult');
  if (!resultBox) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const rawAmt = parseFloat(purchaseAdvisorAmount);
  const validAmt = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 0;
  const amountGTQ = validAmt > 0 ? toGTQ(validAmt, purchaseAdvisorCurrency) : 0;

  const frozenList = getFrozenPurchases();
  const totalSavedImpulse = frozenList
    .filter(i => i.saved)
    .reduce((acc, i) => acc + Number(i.amount || 0), 0);

  if (validAmt <= 0) {
    resultBox.innerHTML = `
      <div class="due-date-meta">Escribe el monto de tu compra arriba para ver cuánto llevas gastado en cada tarjeta, si te pasarías de algún límite y cuántas horas de trabajo te cuesta.</div>
      ${renderFrozenListHTML(frozenList, totalSavedImpulse)}
    `;
    return;
  }

  if (creditCards.length === 0) {
    resultBox.innerHTML = `<div class="due-date-meta">Registra tus tarjetas en <strong>Cuentas</strong> para comparar cuál te conviene más.</div>`;
    return;
  }

  const evaluated = creditCards.map(cc => {
    const m = getCardCycleMetrics(cc);
    const evalToday = evaluatePurchaseDate(cc, today);

    const limiteTotal = Number(cc.limite || 0);
    const usadoActual = Number(m.usadoSobreLimiteQ || 0);
    const nuevoSaldo = usadoActual + amountGTQ;
    const excesoLimite = limiteTotal > 0 ? Math.max(0, nuevoSaldo - limiteTotal) : 0;

    // Tope personal de alerta configurado en la tarjeta
    const topeAlerta = Number(cc.limiteAlerta || 0);
    const gastoCicloActual = m.saldoAlCorte + m.paraDespues;
    const nuevoGastoCiclo = gastoCicloActual + amountGTQ;
    const excesoAlerta = topeAlerta > 0 ? Math.max(0, nuevoGastoCiclo - topeAlerta) : 0;

    const pctUsoNuevo = limiteTotal > 0 ? (nuevoSaldo / limiteTotal) * 100 : 0;
    const viable = excesoLimite === 0;

    return {
      cc,
      m,
      evalToday,
      limiteTotal,
      usadoActual,
      nuevoSaldo,
      excesoLimite,
      topeAlerta,
      gastoCicloActual,
      nuevoGastoCiclo,
      excesoAlerta,
      pctUsoNuevo,
      viable
    };
  }).sort((a, b) => {
    if (a.viable !== b.viable) return a.viable ? -1 : 1;
    if ((a.excesoAlerta === 0) !== (b.excesoAlerta === 0)) return a.excesoAlerta === 0 ? -1 : 1;
    if (a.evalToday.diasPlazo !== b.evalToday.diasPlazo) return b.evalToday.diasPlazo - a.evalToday.diasPlazo;
    return a.pctUsoNuevo - b.pctUsoNuevo;
  });

  const bestCard = evaluated.find(e => e.viable);
  const safeConceptEscaped = (purchaseAdvisorConcept.trim() || `Compra ${formatMoney(amountGTQ, 'GTQ', true)}`).replace(/'/g, "\\'");

  const cardsHTML = evaluated.map((item, idx) => {
    const isBest = bestCard && idx === 0 && item.viable;
    const rowClass = item.excesoLimite > 0
      ? 'adv-card-row is-over-limit'
      : item.excesoAlerta > 0
        ? 'adv-card-row is-over-alert'
        : isBest
          ? 'adv-card-row is-best'
          : 'adv-card-row';

    let badgeHTML = '';
    if (item.excesoLimite > 0) {
      badgeHTML = `<span style="color:#fca5a5; font-weight:700; font-size:0.78rem;">🚫 EXCEDE LÍMITE</span>`;
    } else if (item.excesoAlerta > 0) {
      badgeHTML = `<span style="color:#fcd34d; font-weight:700; font-size:0.78rem;">⚠️ SUPERA TOPE PERSONAL</span>`;
    } else if (isBest) {
      badgeHTML = `<span style="color:#6ee7b7; font-weight:700; font-size:0.78rem;">✅ MEJOR OPCIÓN (${item.evalToday.diasPlazo}d plazo)</span>`;
    } else {
      badgeHTML = `<span style="color:#9ca3af; font-size:0.78rem;">${item.evalToday.diasPlazo}d sin intereses</span>`;
    }

    let detailHTML = '';
    if (item.excesoLimite > 0) {
      detailHTML = `
        <div style="margin-top:6px; padding:7px 9px; border-radius:8px; background:rgba(239,68,68,0.16); color:#fecaca; font-size:0.8rem; line-height:1.4;">
          Llevas gastado <strong class="mono">${formatMoney(item.usadoActual)}</strong> de tu límite de <strong class="mono">${formatMoney(item.limiteTotal)}</strong>.
          Con esta compra quedarías en <strong class="mono">${formatMoney(item.nuevoSaldo)}</strong>: <strong>te pasarías por <span class="mono">${formatMoney(item.excesoLimite)}</span></strong>.
        </div>
      `;
    } else if (item.excesoAlerta > 0) {
      detailHTML = `
        <div style="margin-top:6px; padding:7px 9px; border-radius:8px; background:rgba(245,158,11,0.16); color:#fde68a; font-size:0.8rem; line-height:1.4;">
          Llevas <strong class="mono">${formatMoney(item.gastoCicloActual)}</strong> en el ciclo. Aunque cabe en el banco (<span class="mono">${formatMoney(item.limiteTotal)}</span>),
          supera tu tope personal de <strong class="mono">${formatMoney(item.topeAlerta)}</strong> por <strong class="mono">${formatMoney(item.excesoAlerta)}</strong>.
        </div>
      `;
    } else {
      const dispDespues = Math.max(0, item.limiteTotal - item.nuevoSaldo);
      detailHTML = `
        <div class="due-date-meta" style="margin-top:5px;">
          Gastado: <strong class="mono">${formatMoney(item.usadoActual)}</strong> / <span class="mono">${formatMoney(item.limiteTotal)}</span>
          → Quedarías en <strong class="mono">${formatMoney(item.nuevoSaldo)}</strong> (Disp: <strong class="mono text-green">${formatMoney(dispDespues)}</strong> · ${item.pctUsoNuevo.toFixed(0)}% uso).
          Pagas hasta <strong>${formatHumanDate(item.evalToday.pagoQueAplica)}</strong>.
        </div>
      `;
    }

    const actionBtn = item.viable
      ? `<button type="button" class="btn btn-primary btn-sm" style="margin-top:7px;" onclick="useRecommendedCardForPurchase('${item.cc.id}', ${validAmt}, '${purchaseAdvisorCurrency}', '${safeConceptEscaped}')">Usar ${item.cc.nombre} →</button>`
      : '';

    return `
      <div class="${rowClass}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong style="color:#f9fafb; font-size:0.92rem;">${item.cc.nombre}</strong>
          ${badgeHTML}
        </div>
        ${detailHTML}
        ${actionBtn}
      </div>
    `;
  }).join('');

  // Conciencia real del gasto: horas de trabajo + porcentaje de quincena + impacto anual
  const sueldoQuincenal = Number(settings.baseQuincena || 2029);
  const pagoPorHora = sueldoQuincenal > 0 ? sueldoQuincenal / 104 : 19.5;
  const horasTrabajo = amountGTQ / pagoPorHora;
  const diasTrabajo = horasTrabajo / 8;
  const pctQuincena = sueldoQuincenal > 0 ? (amountGTQ / sueldoQuincenal) * 100 : 0;
  const ahorroAnual = amountGTQ * 12;

  const esGastoFuerte = pctQuincena >= 15 || horasTrabajo >= 8;
  const mensajeConciencia = esGastoFuerte
    ? `Este gasto equivale a <strong>${horasTrabajo.toFixed(1)} horas (${diasTrabajo.toFixed(1)} días)</strong> de tu trabajo y consume el <strong>${pctQuincena.toFixed(0)}%</strong> de tu quincena. Si no es una necesidad urgente, congélalo 48h.`
    : `Equivale a <strong>${horasTrabajo.toFixed(1)} horas</strong> de trabajo (${pctQuincena.toFixed(1)}% de tu quincena). Si evitaras un gasto así una vez al mes, ahorrarías <strong class="mono text-green">${formatMoney(ahorroAnual)}</strong> al año.`;

  resultBox.innerHTML = `
    <div style="margin-top:6px;">${cardsHTML}</div>

    <div class="adv-reality-check">
      <div style="font-weight:700; color:#fbbf24; margin-bottom:4px;">🧠 Filtro Anti-Impulso: ¿Vale la pena gastarlo?</div>
      <div style="color:#e5e7eb;">${mensajeConciencia}</div>
      <button
        type="button"
        class="adv-btn-freeze"
        onclick="freezeImpulsePurchase(${amountGTQ.toFixed(2)}, '${safeConceptEscaped}')"
      >
        ❄️ Congelar compra 48h (Pensarlo antes de gastar)
      </button>
    </div>

    ${renderFrozenListHTML(frozenList, totalSavedImpulse)}
  `;
}

// =========================================================
// 8C. ASESOR AL INGRESAR DINERO ("¿QUÉ PAGO CON ESTE INGRESO?")
// =========================================================
window.openIncomeAdvisorModal = function (incomeAmountGTQ = null, accountName = '') {
  let dlg = document.getElementById('proIncomeAdvisorDialog');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'proIncomeAdvisorDialog';
    document.body.appendChild(dlg);
  }

  const baseMoney = incomeAmountGTQ !== null && incomeAmountGTQ > 0
    ? incomeAmountGTQ
    : Number(settings.baseQuincena || 2029);

  const { activeItems } = buildDueSchedule();
  let remaining = baseMoney;
  const planRows = [];

  activeItems.forEach(item => {
    if (remaining <= 0) {
      planRows.push({
        title: item.title,
        due: formatHumanDate(item.dateObj),
        suggested: 0,
        total: item.amountQ,
        status: 'Pendiente para siguiente ingreso'
      });
      return;
    }
    const payNow = Math.min(remaining, item.amountQ);
    remaining = Number((remaining - payNow).toFixed(2));
    planRows.push({
      title: item.title,
      due: formatHumanDate(item.dateObj),
      suggested: payNow,
      total: item.amountQ,
      status: payNow >= item.amountQ ? 'Cubre 100% del corte' : `Abono parcial (falta ${formatMoney(item.amountQ - payNow)})`,
      cardId: item.kind === 'tarjeta' ? item.id : null
    });
  });

  const metaAhorro20 = baseMoney * 0.20;
  const ahorroSugerido = Math.min(remaining, metaAhorro20);
  const gastoSeguroLibre = Math.max(0, remaining - ahorroSugerido);

  dlg.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:12px; color:#f3f4f6;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="font-size:1.02rem; color:#f9fafb;">💡 Consejo de Pago y Plan de Ahorro</strong>
        <span class="status-tag status-good mono">${formatMoney(baseMoney)}</span>
      </div>
      <div class="due-date-meta" style="margin:0; color:#9ca3af;">
        ${accountName ? `Ingresado en <strong style="color:#e5e7eb;">${accountName}</strong>. ` : ''}Ordenado por vencimiento para evitar intereses moratorios:
      </div>

      <div style="display:flex; flex-direction:column; gap:8px; max-height:42vh; overflow-y:auto;">
        ${planRows.length === 0
          ? `<div style="background:#0f131c; border:1px solid #10b981; border-radius:10px; padding:11px;"><strong class="text-green">¡Todo al día!</strong><div class="due-date-meta">No tienes cortes pendientes. Los ${formatMoney(baseMoney)} están libres para ahorro y gastos básicos.</div></div>`
          : planRows.map(r => `
            <div class="due-row ${r.suggested > 0 ? 'soon' : 'normal'}" style="padding:10px; background:#0f131c; border:1px solid #252c3f;">
              <div class="due-left">
                <div class="due-name" style="color:#f3f4f6;">${r.title} <span class="due-date-meta">· Vence ${r.due}</span></div>
                <div class="due-date-meta">${r.status}</div>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <strong class="mono ${r.suggested > 0 ? 'text-green' : ''}">${formatMoney(r.suggested)}</strong>
                ${r.cardId && r.suggested > 0 ? `<button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('proIncomeAdvisorDialog').close(); quickPayCard('${r.cardId}')">Pagar</button>` : ''}
              </div>
            </div>
          `).join('')}
      </div>

      <div style="background:rgba(16,185,129,0.09); border:1px solid #059669; border-radius:11px; padding:11px 12px; font-size:0.84rem; line-height:1.45;">
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
          <span style="color:#d1d5db;">Sobrante tras cubrir pagos:</span>
          <strong class="mono text-green">${formatMoney(remaining)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
          <span style="color:#6ee7b7;">🎯 Ahorro recomendado (meta 20%):</span>
          <strong class="mono" style="color:#6ee7b7;">${formatMoney(ahorroSugerido)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; padding-top:5px; border-top:1px dashed rgba(16,185,129,0.35);">
          <span style="color:#e5e7eb;">Presupuesto seguro para gasolina/comida/salidas:</span>
          <strong class="mono" style="color:#fbbf24;">${formatMoney(gastoSeguroLibre)}</strong>
        </div>
      </div>

      <div style="font-size:0.78rem; color:#9ca3af; line-height:1.4;">
        • Aparta tu ahorro el mismo día que cae el sueldo.<br>
        • Mantén el uso de cada tarjeta debajo del <strong>30%</strong> y congela 48h cualquier compra no esencial.
      </div>

      <div class="modal-actions" style="display:flex; justify-content:flex-end;">
        <button type="button" class="btn btn-primary" onclick="document.getElementById('proIncomeAdvisorDialog').close()">Entendido</button>
      </div>
    </div>
  `;

  dlg.showModal();
};

// =========================================================
// 9. SIMULADOR Y CUADRE REAL CON BANCA VIRTUAL (Q + USD + LÍMITE)
// =========================================================
let simState = {
  cardId: '',
  cortePasado: '0.00',
  postCorte: '0.00',
  pagado: '0.00',
  deudaUSD: '0.00',
  dispManualQ: '',
  sueldoSim: Number(settings.baseQuincena || 2029).toFixed(2)
};

function initSimulatorDefaults(forceCardId = null) {
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (creditCards.length === 0) {
    simState = {
      cardId: 'sim-temp',
      cortePasado: '0.00',
      postCorte: '0.00',
      pagado: '0.00',
      deudaUSD: '0.00',
      dispManualQ: '',
      sueldoSim: Number(settings.baseQuincena || 2029).toFixed(2)
    };
    return;
  }

  const selectedId = forceCardId || simState.cardId || creditCards[0].id;
  const cc = creditCards.find(c => c.id === selectedId) || creditCards[0];
  const m = getCardCycleMetrics(cc);

  simState = {
    cardId: cc.id,
    cortePasado: m.saldoBrutoCorte.toFixed(2),
    postCorte: m.paraDespues.toFixed(2),
    pagado: m.pagosPostCorte.toFixed(2),
    deudaUSD: m.deudaTotalUSD.toFixed(2),
    dispManualQ: cc.disponibleManualQ !== null && cc.disponibleManualQ !== undefined ? Number(cc.disponibleManualQ).toFixed(2) : '',
    sueldoSim: Number(settings.baseQuincena || 2029).toFixed(2)
  };
}

window.onSimCardChange = function (newCardId) {
  initSimulatorDefaults(newCardId);
  renderSimulator();
};

window.recalcSimulator = function () {
  const cardSel = document.getElementById('simCardSelect');
  if (!cardSel) return;

  simState.cardId = cardSel.value;
  simState.cortePasado = document.getElementById('simCortePasado').value;
  simState.postCorte = document.getElementById('simPostCorte').value;
  simState.pagado = document.getElementById('simPagado').value;
  simState.deudaUSD = document.getElementById('simDeudaUSD').value;
  simState.dispManualQ = document.getElementById('simDispManualQ').value;
  simState.sueldoSim = document.getElementById('simSueldo').value;

  updateSimulatorOutput();
};

function updateSimulatorOutput() {
  const outEl = document.getElementById('simOutputArea');
  if (!outEl) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const cc = creditCards.find(a => a.id === simState.cardId) || creditCards[0] || {
    id: 'sim-temp',
    nombre: 'Tarjeta Simulada',
    limite: 5000,
    limiteUSD: 0,
    diaCorte: 8,
    diaPago: 2
  };

  const m = getCardCycleMetrics(cc);
  const realCortePasado = Math.max(0, parseFloat(simState.cortePasado) || 0);
  const realPostCorte = Math.max(0, parseFloat(simState.postCorte) || 0);
  const realPagado = Math.max(0, parseFloat(simState.pagado) || 0);
  const realDeudaUSD = Math.max(0, parseFloat(simState.deudaUSD) || 0);
  const manualDispInput = simState.dispManualQ !== '' ? parseFloat(simState.dispManualQ) : null;
  const sueldoEvaluado = Math.max(0, parseFloat(simState.sueldoSim) || 0);

  const netoAPagarAhora = Math.max(0, realCortePasado - realPagado);
  const deudaTotalSimulada = netoAPagarAhora + realPostCorte;
  const disponibleCalculado = Math.max(0, cc.limite - deudaTotalSimulada - Math.max(0, m.vc.saldoPendienteTotalQ - m.vc.cuotaMensualQ));
  const disponibleSimulado = (manualDispInput !== null && Number.isFinite(manualDispInput)) ? Math.max(0, manualDispInput) : disponibleCalculado;

  const dispUSDSimulado = m.limiteUSD > 0
    ? Math.max(0, m.limiteUSD - realDeudaUSD)
    : toUSD(disponibleSimulado);

  const diffSueldo = sueldoEvaluado - netoAPagarAhora;
  const pctSueldoCubre = netoAPagarAhora > 0 ? Math.min(100, (sueldoEvaluado / netoAPagarAhora) * 100) : 100;

  const deltaCorte = Number((realCortePasado - m.saldoBrutoCorte).toFixed(2));
  const deltaPost = Number((realPostCorte - m.paraDespues).toFixed(2));
  const deltaPago = Number((realPagado - m.pagosPostCorte).toFixed(2));
  const prevManualStr = cc.disponibleManualQ !== null && cc.disponibleManualQ !== undefined ? Number(cc.disponibleManualQ).toFixed(2) : '';
  const changedManualDisp = simState.dispManualQ !== prevManualStr;
  const hayDiferencia = Math.abs(deltaCorte) >= 0.01 || Math.abs(deltaPost) >= 0.01 || Math.abs(deltaPago) >= 0.01 || changedManualDisp;

  outEl.innerHTML = `
    <div class="sim-results-grid">
      <div>
        <div class="acc-metric-label">Pagar Ahorita (${formatHumanDate(m.fechaPago)})</div>
        <div class="acc-metric-val mono text-amber">${formatMoney(netoAPagarAhora)}</div>
        <div class="due-date-meta">≈ ${formatMoney(toUSD(netoAPagarAhora), 'USD')} · Faltan <strong>${m.diasParaPago}d</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Deuda Dólares ($)</div>
        <div class="acc-metric-val mono text-blue">${formatMoney(realDeudaUSD, 'USD')}</div>
        <div class="due-date-meta">Disp: <strong>${formatMoney(dispUSDSimulado, 'USD')}</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Con Sueldo (${formatMoney(sueldoEvaluado)})</div>
        <div class="acc-metric-val mono ${diffSueldo >= 0 ? 'text-green' : 'text-red'}">
          ${diffSueldo >= 0 ? 'Sobra ' + formatMoney(diffSueldo) : 'Falta ' + formatMoney(Math.abs(diffSueldo))}
        </div>
        <div class="due-date-meta">Cubre <strong>${pctSueldoCubre.toFixed(0)}%</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Disponible Real ${manualDispInput !== null && Number.isFinite(manualDispInput) ? '<span class="manual-badge">M</span>' : ''}</div>
        <div class="acc-metric-val mono text-green">${formatMoney(disponibleSimulado)}</div>
        <div class="due-date-meta">≈ ${formatMoney(dispUSDSimulado, 'USD')}</div>
      </div>
    </div>

    <div class="sim-actions">
      <div class="due-date-meta">
        ${creditCards.length === 0
          ? 'Crea tu tarjeta en Cuentas para guardar el cuadre.'
          : (hayDiferencia ? 'Hay cambios listos para aplicar a tu tarjeta.' : '✓ Sincronizado con tu tarjeta real.')}
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; width:100%;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="resetSimulatorToReal()">Restaurar</button>
        ${creditCards.length > 0
          ? `<button type="button" class="btn btn-primary btn-sm" onclick="applySimulationToRealAccount()">Aplicar Cuadre</button>`
          : `<button type="button" class="btn btn-primary btn-sm" onclick="openAccountModal()">+ Crear Tarjeta</button>`}
      </div>
    </div>
  `;
}

window.resetSimulatorToReal = function () {
  initSimulatorDefaults(simState.cardId);
  renderSimulator();
  showToast('Valores restaurados');
};

window.applySimulationToRealAccount = function () {
  const cc = state.accounts.find(a => a.id === simState.cardId);
  if (!cc) return;

  const m = getCardCycleMetrics(cc);
  const realCortePasado = Math.max(0, parseFloat(simState.cortePasado) || 0);
  const realPostCorte = Math.max(0, parseFloat(simState.postCorte) || 0);
  const realPagado = Math.max(0, parseFloat(simState.pagado) || 0);
  const manualDispVal = simState.dispManualQ !== '' ? parseFloat(simState.dispManualQ) : null;

  const deltaCorte = Number((realCortePasado - m.saldoBrutoCorte).toFixed(2));
  const deltaPost = Number((realPostCorte - m.paraDespues).toFixed(2));
  const deltaPago = Number((realPagado - m.pagosPostCorte).toFixed(2));
  const prevManualStr = cc.disponibleManualQ !== null && cc.disponibleManualQ !== undefined ? Number(cc.disponibleManualQ).toFixed(2) : '';
  const changedManualDisp = simState.dispManualQ !== prevManualStr;

  if (Math.abs(deltaCorte) < 0.01 && Math.abs(deltaPost) < 0.01 && Math.abs(deltaPago) < 0.01 && !changedManualDisp) {
    showToast('Tu tarjeta ya tiene esos montos', 'warn');
    return;
  }

  const fechaCorteISO = formatISO(m.ultimoCorte);
  const fechaHoyISO = formatISO(today);
  const liquidAcc = state.accounts.find(a => a.tipo !== 'credito' && (a.moneda || 'GTQ') === 'GTQ') || state.accounts.find(a => a.tipo !== 'credito');

  if (changedManualDisp) {
    cc.disponibleManualQ = (manualDispVal !== null && Number.isFinite(manualDispVal)) ? Math.max(0, manualDispVal) : null;
    enqueueOperation(T_CUENTAS, 'upsert', {
      id: cc.id,
      nombre: cc.nombre,
      tipo: cc.tipo,
      moneda: cc.moneda || 'GTQ',
      saldo_inicial: 0,
      limite: cc.limite,
      limite_usd: cc.limiteUSD || 0,
      disponible_manual_q: cc.disponibleManualQ,
      disponible_manual_usd: cc.disponibleManualUSD ?? null,
      dia_corte: cc.diaCorte,
      dia_pago: cc.diaPago,
      limite_alerta: cc.limiteAlerta || 0
    });
  }

  if (Math.abs(deltaCorte) >= 0.01) {
    const txId = crypto.randomUUID();
    if (deltaCorte > 0) {
      const tx = {
        id: txId, tipo: 'gasto', monto: deltaCorte, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: cc.id, tarjetaDestinoId: null, categoria: 'Compras / Otros',
        fecha: fechaCorteISO, nota: `[Cuadre Real] Corte ${formatHumanDate(m.ultimoCorte)}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: null,
        categoria: tx.categoria, fecha: tx.fecha, nota: tx.nota
      });
    } else {
      const abonoMonto = Math.abs(deltaCorte);
      const origenId = liquidAcc ? liquidAcc.id : cc.id;
      const tx = {
        id: txId, tipo: 'pago_tarjeta', monto: abonoMonto, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
        fecha: fechaCorteISO, nota: `[Cuadre Real] Ajuste corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
        categoria: null, fecha: tx.fecha, nota: tx.nota
      });
    }
  }

  if (Math.abs(deltaPost) >= 0.01) {
    const txId = crypto.randomUUID();
    if (deltaPost > 0) {
      const tx = {
        id: txId, tipo: 'gasto', monto: deltaPost, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: cc.id, tarjetaDestinoId: null, categoria: 'Compras / Otros',
        fecha: fechaHoyISO, nota: `[Cuadre Real] Post-corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: null,
        categoria: tx.categoria, fecha: tx.fecha, nota: tx.nota
      });
    } else {
      const abonoMonto = Math.abs(deltaPost);
      const origenId = liquidAcc ? liquidAcc.id : cc.id;
      const tx = {
        id: txId, tipo: 'pago_tarjeta', monto: abonoMonto, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
        cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
        fecha: fechaHoyISO, nota: `[Cuadre Real] Ajuste post-corte ${cc.nombre}`
      };
      state.transactions.push(tx);
      enqueueOperation(T_MOVS, 'upsert', {
        id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
        tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
        categoria: null, fecha: tx.fecha, nota: tx.nota
      });
    }
  }

  if (Math.abs(deltaPago) >= 0.01 && deltaPago > 0) {
    const txId = crypto.randomUUID();
    const origenId = liquidAcc ? liquidAcc.id : cc.id;
    const tx = {
      id: txId, tipo: 'pago_tarjeta', monto: deltaPago, moneda: 'GTQ', tasaCambio: settings.tipoCambio,
      cuentaId: origenId, tarjetaDestinoId: cc.id, categoria: null,
      fecha: fechaHoyISO, nota: `[Cuadre Real] Pago ${cc.nombre}`
    };
    state.transactions.push(tx);
    enqueueOperation(T_MOVS, 'upsert', {
      id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda,
      tasa_cambio: tx.tasaCambio, cuenta_id: tx.cuentaId, tarjeta_destino_id: tx.tarjetaDestinoId,
      categoria: null, fecha: tx.fecha, nota: tx.nota
    });
  }

  saveCache();
  initSimulatorDefaults(cc.id);
  renderAll();
  showToast(`Cuadre aplicado a ${cc.nombre}`);
};

function renderSimulator() {
  const mount = document.getElementById('simulatorMountPoint');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (!simState.cardId || (creditCards.length > 0 && !creditCards.some(c => c.id === simState.cardId))) {
    initSimulatorDefaults(creditCards[0]?.id || null);
  }
  if (!simState.sueldoSim) {
    simState.sueldoSim = Number(settings.baseQuincena || 2029).toFixed(2);
  }

  const optionsHTML = creditCards.length > 0
    ? creditCards.map(c => `<option value="${c.id}" ${c.id === simState.cardId ? 'selected' : ''}>${c.nombre}</option>`).join('')
    : `<option value="sim-temp">Simulación General</option>`;

  mount.innerHTML = `
    <div class="sim-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:0.96rem;">Cuadre Real con Banca Virtual</strong>
          <div class="due-date-meta">Ajusta corte, post-corte, dólares o disponible manual</div>
        </div>
        <span class="status-tag status-good">En Vivo</span>
      </div>

      <div class="sim-grid-inputs">
        <div class="sim-field">
          <label>Tarjeta</label>
          <select id="simCardSelect" onchange="onSimCardChange(this.value)">${optionsHTML}</select>
        </div>
        <div class="sim-field">
          <label>Corte Pasado / Por Pagar (Q)</label>
          <input type="number" step="0.01" id="simCortePasado" value="${simState.cortePasado}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Cargado Post-Corte (Q)</label>
          <input type="number" step="0.01" id="simPostCorte" value="${simState.postCorte}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Ya Pagado / Abonado (Q)</label>
          <input type="number" step="0.01" id="simPagado" value="${simState.pagado}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Deuda en Dólares ($)</label>
          <input type="number" step="0.01" id="simDeudaUSD" value="${simState.deudaUSD}" oninput="recalcSimulator()">
        </div>
        <div class="sim-field">
          <label>Disponible Manual Banco (Q)</label>
          <input type="number" step="0.01" id="simDispManualQ" value="${simState.dispManualQ}" oninput="recalcSimulator()" placeholder="Automático">
        </div>
        <div class="sim-field">
          <label>Sueldo Disponible (Q)</label>
          <input type="number" step="0.01" id="simSueldo" value="${simState.sueldoSim}" oninput="recalcSimulator()">
        </div>
      </div>

      <div id="simOutputArea"></div>
    </div>
  `;

  updateSimulatorOutput();
}

// =========================================================
// 10. AGENDA DE TARJETAS A PAGAR Y COBERTURA CON SUELDO
// =========================================================
function buildDueSchedule() {
  const activeItems = [];
  const futureItems = [];
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));

  state.accounts.filter(a => a.tipo === 'credito').forEach(cc => {
    const m = getCardCycleMetrics(cc);

    if (m.saldoAlCorte > 0) {
      const usdPart = m.saldoAlCorteUSD > 0 ? ` (${formatMoney(m.saldoAlCorteUSD, 'USD')})` : ` (≈ ${formatMoney(toUSD(m.saldoAlCorte), 'USD')})`;
      activeItems.push({
        kind: 'tarjeta',
        id: cc.id,
        title: cc.nombre,
        subtitle: `Cortó ${formatHumanDate(m.ultimoCorte)} · Pagar antes del ${formatHumanDate(m.fechaPago)}${usdPart}`,
        extraNote: m.paraDespues > 0 ? `+ ${formatMoney(m.paraDespues)} post-corte` : `Disp: ${formatMoney(m.disponible)}`,
        dateObj: m.fechaPago,
        daysLeft: m.diasParaPago,
        amountQ: m.saldoAlCorte,
        displayAmount: formatMoney(m.saldoAlCorte, 'GTQ')
      });
    }

    if (m.paraDespues > 0) {
      const daysToNextPay = Math.ceil((m.fechaPagoSiguiente - today) / (1000 * 60 * 60 * 24));
      const usdPost = m.paraDespuesUSD > 0 ? ` (${formatMoney(m.paraDespuesUSD, 'USD')})` : ` (≈ ${formatMoney(toUSD(m.paraDespues), 'USD')})`;
      futureItems.push({
        kind: 'tarjeta_futura',
        id: cc.id,
        title: `${cc.nombre} (Post-corte)`,
        subtitle: `Corta ${formatHumanDate(m.proximoCorte)} · Paga ${formatHumanDate(m.fechaPagoSiguiente)}${usdPost}`,
        extraNote: `${m.diasFinanciamientoHoy}d plazo`,
        dateObj: m.fechaPagoSiguiente,
        daysLeft: daysToNextPay,
        amountQ: m.paraDespues,
        displayAmount: formatMoney(m.paraDespues, 'GTQ')
      });
    }
  });

  state.fijos.forEach(f => {
    const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
    if (falta > 0.01) {
      const { dateObj, daysLeft } = getNextOccurrenceDate(f.diaVencimiento);
      const faltaQ = toGTQ(falta, f.moneda);
      activeItems.push({
        kind: 'fijo',
        id: f.id,
        title: f.nombre,
        subtitle: `Abonado ${formatMoney(f.montoAbonado, f.moneda)} / ${formatMoney(f.montoObjetivo, f.moneda)}`,
        extraNote: '',
        dateObj,
        daysLeft,
        amountQ: faltaQ,
        displayAmount: formatMoney(falta, f.moneda)
      });
    }
  });

  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  state.cuotas.filter(c => c.tipoPlan === 'automatico').forEach(auto => {
    if (auto.ultimoMesAplicado !== currentMonthKey) {
      const { dateObj, daysLeft } = getNextOccurrenceDate(auto.diaCobro);
      const montoQ = toGTQ(auto.montoCuota, auto.moneda);
      activeItems.push({
        kind: 'automatico',
        id: auto.id,
        title: auto.nombre,
        subtitle: `Cobro auto en ${accMap[auto.cuentaId] || 'Cuenta'}`,
        extraNote: '',
        dateObj,
        daysLeft,
        amountQ: montoQ,
        displayAmount: formatMoney(auto.montoCuota, auto.moneda)
      });
    }
  });

  activeItems.sort((a, b) => a.dateObj - b.dateObj);
  futureItems.sort((a, b) => a.dateObj - b.dateObj);

  const totalActiveQ = activeItems.reduce((acc, item) => acc + item.amountQ, 0);
  const totalCardsDueQ = activeItems.filter(i => i.kind === 'tarjeta').reduce((acc, item) => acc + item.amountQ, 0);
  const totalFutureQ = futureItems.reduce((acc, item) => acc + item.amountQ, 0);

  return { activeItems, futureItems, totalActiveQ, totalCardsDueQ, totalFutureQ };
}

window.quickPayCard = function (cardId) {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) {
    txTipo.value = 'pago_tarjeta';
    toggleTxFields();
  }
  const dest = document.getElementById('txTarjetaDestino');
  if (dest) dest.value = cardId;
  const cc = state.accounts.find(a => a.id === cardId);
  if (cc) {
    const m = getCardCycleMetrics(cc);
    const amountToFill = m.saldoAlCorte > 0 ? m.saldoAlCorte : m.paraDespues;
    if (amountToFill > 0 && document.getElementById('txMonto')) {
      document.getElementById('txMonto').value = amountToFill.toFixed(2);
    }
    if (document.getElementById('txNota')) {
      document.getElementById('txNota').value = `Pago ${cc.nombre}`;
    }
  }
};

window.loadCardIntoSimulator = function (cardId) {
  initSimulatorDefaults(cardId);
  const pagosId = findViewIdByKeyword(['pago']) || 'viewPagos';
  switchView(pagosId);
  renderSimulator();
};

// =========================================================
// 11. CÁLCULO QUINCENAL ENFOCADO (SOLO CORTES O UNA TARJETA)
// =========================================================
function getQuincenaMetrics() {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  let startQuincena, endQuincena;
  if (d <= 15) {
    startQuincena = new Date(y, m, 1);
    endQuincena = new Date(y, m, 15);
  } else {
    startQuincena = new Date(y, m, 16);
    endQuincena = new Date(y, m + 1, 0);
  }

  const diasRestantes = Math.max(1, Math.ceil((endQuincena - today) / (1000 * 60 * 60 * 24)) + 1);
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');

  let comprometidoCorte = 0;
  let focusLabel = 'Solo cortes próximos';

  if (selectedSalaryFocusCardId !== 'ALL_CUTS') {
    const targetCard = creditCards.find(c => c.id === selectedSalaryFocusCardId);
    if (targetCard) {
      const metrics = getCardCycleMetrics(targetCard);
      comprometidoCorte = metrics.saldoAlCorte;
      focusLabel = `Corte ${targetCard.nombre}`;
    } else {
      selectedSalaryFocusCardId = 'ALL_CUTS';
    }
  }

  if (selectedSalaryFocusCardId === 'ALL_CUTS') {
    comprometidoCorte = creditCards.reduce((sum, cc) => sum + getCardCycleMetrics(cc).saldoAlCorte, 0);
    focusLabel = 'Cortes próximos (tarjetas)';
  }

  const base = Number(settings.baseQuincena || 2029);
  const restante = base - comprometidoCorte;
  const pct = base > 0 ? (comprometidoCorte / base) * 100 : 0;
  const diarioSugerido = Math.max(0, restante / diasRestantes);

  return {
    startQuincena,
    endQuincena,
    diasRestantes,
    base,
    gastadoQuincena: comprometidoCorte,
    restante,
    pct,
    diarioSugerido,
    focusLabel
  };
}

// =========================================================
// 12. MOTOR DE CONSEJOS Y ALERTAS DE TOPE
// =========================================================
function generateInsightsAndAlerts() {
  const insights = [];
  const notifications = [];

  let totalLiquidez = 0;
  let totalLiquidezUSD = 0;
  let totalPorPagar = 0;
  let totalParaDespues = 0;

  const qm = getQuincenaMetrics();
  if (qm.restante < 0) {
    const msg = `El corte seleccionado (${formatMoney(qm.gastadoQuincena, 'GTQ', true)}) supera tu sueldo base de ${formatMoney(qm.base, 'GTQ', true)} por ${formatMoney(Math.abs(qm.restante), 'GTQ', true)}.`;
    insights.push({ level: 'danger', title: 'Corte supera sueldo quincenal', desc: msg });
    notifications.push(msg);
  } else if (qm.pct >= 80) {
    insights.push({
      level: 'warn',
      title: `Sueldo comprometido al ${qm.pct.toFixed(0)}%`,
      desc: `Te quedan ${formatMoney(qm.restante)} libres (${formatMoney(qm.diarioSugerido)}/día).`
    });
  } else {
    insights.push({
      level: 'good',
      title: `Sueldo cubierto (${qm.pct.toFixed(0)}% en cortes)`,
      desc: `Te quedan ${formatMoney(qm.restante)} libres después de cubrir el corte.`
    });
  }

  state.accounts.forEach(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';
      totalLiquidez += toGTQ(bal, mon);
      if (mon === 'USD') totalLiquidezUSD += bal;

      if (acc.limiteAlerta > 0 && bal <= acc.limiteAlerta) {
        const msg = `${acc.nombre}: Saldo (${formatMoney(bal, mon, true)}) bajo el mínimo de ${formatMoney(acc.limiteAlerta, mon, true)}.`;
        insights.push({ level: 'warn', title: `Saldo bajo · ${acc.nombre}`, desc: msg });
        notifications.push(msg);
      }
    } else {
      const m = getCardCycleMetrics(acc);
      totalPorPagar += m.saldoAlCorte;
      totalParaDespues += m.paraDespues;

      if (acc.limiteAlerta > 0) {
        const gastoCiclo = m.saldoAlCorte + m.paraDespues;
        if (gastoCiclo >= acc.limiteAlerta) {
          const msg = `${acc.nombre}: Tope alcanzado (${formatMoney(gastoCiclo, 'GTQ', true)} / ${formatMoney(acc.limiteAlerta, 'GTQ', true)}).`;
          insights.push({ level: 'danger', title: `Tope alcanzado · ${acc.nombre}`, desc: msg });
          notifications.push(msg);
        }
      }

      if (m.saldoAlCorte > 0 && m.diasParaPago >= 0 && m.diasParaPago <= 7) {
        const msg = `${acc.nombre}: Pagar ${formatMoney(m.saldoAlCorte, 'GTQ', true)} en ${m.diasParaPago === 0 ? 'HOY' : m.diasParaPago + 'd'} (${formatHumanDate(m.fechaPago)}).`;
        insights.push({ level: 'danger', title: `Pago próximo · ${acc.nombre}`, desc: msg });
        notifications.push(msg);
      }

      if (m.autoInfo.appliedThisMonth.length > 0) {
        const names = m.autoInfo.appliedThisMonth.map(a => a.nombre).join(', ');
        insights.push({
          level: 'good',
          title: `Cargos automáticos en ${acc.nombre}`,
          desc: `Ya reflejados este mes: ${names} (${formatMoney(m.autoInfo.totalMensualQ)}/mes).`
        });
      }

      if (m.biAdvice.status === 'optimal') {
        insights.push({
          level: 'good',
          title: `Buen momento · ${acc.nombre}`,
          desc: `${m.biAdvice.detail} Disponible: ${formatMoney(m.disponible)}.`
        });
      } else if (m.biAdvice.status === 'wait') {
        insights.push({
          level: 'warn',
          title: `Espera antes de usar ${acc.nombre}`,
          desc: m.biAdvice.detail
        });
      }
    }
  });

  if (totalLiquidez < 0) {
    insights.unshift({
      level: 'warn',
      title: 'Liquidez en negativo (saldo base sin registrar)',
      desc: `Tus cuentas de débito/efectivo suman ${formatMoney(totalLiquidez)} porque se registraron pagos o gastos sin saldo inicial. Edita el Saldo Base en Cuentas o registra un Ingreso.`
    });
  }

  return { insights, notifications, totalLiquidez, totalLiquidezUSD, totalPorPagar, totalParaDespues };
}

// =========================================================
// 13. PAGOS AUTOMÁTICOS Y AVANCE MASIVO DE VISACUOTAS
// =========================================================
function processAutoCharges(manualTrigger = false) {
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const currentDay = today.getDate();
  let appliedCount = 0;

  state.cuotas.forEach(plan => {
    if (plan.tipoPlan === 'automatico' && plan.diaCobro <= currentDay && plan.ultimoMesAplicado !== currentMonthKey) {
      const fechaCobro = `${currentMonthKey}-${String(plan.diaCobro).padStart(2, '0')}`;
      const txId = crypto.randomUUID();

      state.transactions.push({
        id: txId,
        tipo: 'gasto',
        monto: plan.montoCuota,
        moneda: plan.moneda,
        tasaCambio: settings.tipoCambio,
        cuentaId: plan.cuentaId,
        tarjetaDestinoId: null,
        categoria: 'Suscripciones / Tech',
        fecha: fechaCobro,
        nota: `[Auto] ${plan.nombre}`
      });

      plan.ultimoMesAplicado = currentMonthKey;
      appliedCount++;

      enqueueOperation(T_MOVS, 'upsert', {
        id: txId, tipo: 'gasto', monto: plan.montoCuota, moneda: plan.moneda,
        tasa_cambio: settings.tipoCambio, cuenta_id: plan.cuentaId,
        categoria: 'Suscripciones / Tech', fecha: fechaCobro, nota: `[Auto] ${plan.nombre}`
      });

      enqueueOperation(T_CUOTAS, 'upsert', {
        id: plan.id, tipo_plan: plan.tipoPlan, nombre: plan.nombre, cuenta_id: plan.cuentaId,
        moneda: plan.moneda, monto_total: plan.montoTotal, monto_cuota: plan.montoCuota,
        cuotas_totales: plan.cuotasTotales, cuotas_pagadas: plan.cuotasPagadas,
        dia_cobro: plan.diaCobro, ultimo_mes_aplicado: currentMonthKey
      });
    }
  });

  if (appliedCount > 0) {
    saveCache();
    renderAll();
    showToast(`${appliedCount} cobro(s) automático(s) aplicado(s) a tus tarjetas`);
  } else if (manualTrigger) {
    showToast('Cobros automáticos al día', 'warn');
  }
}

window.advanceAllActiveVisacuotas = function () {
  const activePlans = state.cuotas.filter(c => c.tipoPlan === 'visacuota' && c.cuotasPagadas < c.cuotasTotales);
  if (activePlans.length === 0) {
    showToast('No hay Visacuotas pendientes por avanzar', 'warn');
    return;
  }

  showDarkConfirm(`¿Sumar +1 cuota pagada a tus ${activePlans.length} plan(es) de Visacuotas activos?`, () => {
    activePlans.forEach(c => {
      c.cuotasPagadas += 1;
      enqueueOperation(T_CUOTAS, 'upsert', {
        id: c.id,
        tipo_plan: c.tipoPlan,
        nombre: c.nombre,
        cuenta_id: c.cuentaId,
        moneda: c.moneda,
        monto_total: c.montoTotal,
        monto_cuota: c.montoCuota,
        cuotas_totales: c.cuotasTotales,
        cuotas_pagadas: c.cuotasPagadas,
        dia_cobro: c.diaCobro,
        ultimo_mes_aplicado: c.ultimoMesAplicado || null
      });
    });
    saveCache();
    renderAll();
    showToast(`+1 cuota aplicada a ${activePlans.length} plan(es)`);
  });
};

// =========================================================
// 14. RENDERIZADO DE VISTAS, TARJETA COMPACTA INICIO Y GRÁFICAS
// =========================================================
let categoryChartInstance = null;
let dailyChartInstance = null;

function renderPreventiveAlertBanner() {
  const mount = document.getElementById('homePreventiveAlertMount');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  const urgentCards = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0 && x.m.diasParaPago <= 7)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (urgentCards.length === 0) {
    mount.innerHTML = '';
    return;
  }

  const top = urgentCards[0];
  const isUrgent = top.m.diasParaPago <= 3;
  const daysStr = top.m.diasParaPago < 0
    ? `venció hace ${Math.abs(top.m.diasParaPago)}d`
    : (top.m.diasParaPago === 0 ? 'vence HOY' : `vence en ${top.m.diasParaPago}d (${formatHumanDate(top.m.fechaPago)})`);

  mount.innerHTML = `
    <div class="pro-alert-banner ${isUrgent ? 'urgent' : ''}">
      <div>
        <strong class="${isUrgent ? 'text-red' : 'text-amber'}">⏰ Recordatorio de Pago: ${top.cc.nombre}</strong>
        <div class="due-date-meta" style="margin-top:2px;">
          Corte de <strong class="mono">${formatMoney(top.m.saldoAlCorte)}</strong> (${formatMoney(toUSD(top.m.saldoAlCorte), 'USD')}) ${daysStr}.
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-sm" onclick="quickPayCard('${top.cc.id}')">Pagar ahora</button>
    </div>
  `;
}

function renderSalaryCoverageHTML(totalCardsDueQ) {
  const sueldo = Number(settings.baseQuincena || 2029);
  const diff = sueldo - totalCardsDueQ;
  const pctSalaryUsed = sueldo > 0 ? (totalCardsDueQ / sueldo) * 100 : 0;
  const pctCovered = totalCardsDueQ > 0 ? Math.min(100, (sueldo / totalCardsDueQ) * 100) : 100;

  let statusTag = '';
  let barClass = 'good';

  if (totalCardsDueQ === 0) {
    statusTag = `<span class="status-tag status-good">Sueldo 100% libre</span>`;
  } else if (diff >= 0) {
    statusTag = `<span class="status-tag status-good">Cubre 100% · Sobra ${formatMoney(diff)}</span>`;
    barClass = pctSalaryUsed >= 80 ? 'warn' : 'good';
  } else {
    statusTag = `<span class="status-tag status-danger">Cubre ${pctCovered.toFixed(0)}% · Falta ${formatMoney(Math.abs(diff))}</span>`;
    barClass = 'danger';
  }

  return `
    <div class="salary-cov-box">
      <div class="acc-footer" style="margin-bottom:8px;">
        <strong>Cobertura de Cortes (${formatMoney(sueldo)})</strong>
        ${statusTag}
      </div>
      <div class="salary-cov-grid">
        <div>
          <div class="acc-metric-label">Sueldo Base</div>
          <div class="acc-metric-val mono text-green">${formatMoney(sueldo)}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(sueldo), 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">A Pagar en Cortes</div>
          <div class="acc-metric-val mono text-amber">${formatMoney(totalCardsDueQ)}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(totalCardsDueQ), 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">${diff >= 0 ? 'Sobra Libre' : 'Falta Cubrir'}</div>
          <div class="acc-metric-val mono ${diff >= 0 ? 'text-green' : 'text-red'}">${formatMoney(Math.abs(diff))}</div>
          <div class="due-date-meta">≈ ${formatMoney(toUSD(Math.abs(diff)), 'USD')}</div>
        </div>
        <div style="display:flex; align-items:center; justify-content:flex-end;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="openIncomeAdvisorModal()">Consejo de Pago</button>
        </div>
      </div>
      <div class="progress-track" style="height:6px; margin-top:10px;">
        <div class="progress-fill ${barClass}" style="width:${Math.min(100, pctSalaryUsed)}%"></div>
      </div>
    </div>
  `;
}

function renderHomeCompactUrgentCard(activeItems, futureItems, totalCardsDueQ) {
  const el = document.getElementById('homeCompactNextDue');
  if (!el) return;

  const pagosId = findViewIdByKeyword(['pago']) || 'viewPagos';
  const cardDueItems = activeItems.filter(i => i.kind === 'tarjeta');
  const nextItem = cardDueItems[0] || activeItems[0] || futureItems[0];

  if (!nextItem) {
    el.innerHTML = `
      <div class="home-urgent-card clear">
        <div class="home-urgent-top">
          <div>
            <strong style="font-size:0.9rem;">Sin cortes pendientes</strong>
            <div class="due-date-meta">Tus tarjetas están al día.</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="switchView('${pagosId}')">Abrir Cuadre →</button>
        </div>
      </div>
    `;
    return;
  }

  const isUrgent = nextItem.daysLeft <= 3;
  const tagClass = isUrgent ? 'status-danger' : (nextItem.daysLeft <= 7 ? 'status-warn' : 'status-blue');
  const daysText = nextItem.daysLeft < 0
    ? `Venció hace ${Math.abs(nextItem.daysLeft)}d`
    : (nextItem.daysLeft === 0 ? 'HOY' : `en ${nextItem.daysLeft}d`);

  const extraCount = Math.max(0, cardDueItems.length - 1);
  const payBtn = (nextItem.kind === 'tarjeta' || nextItem.kind === 'tarjeta_futura')
    ? `<button type="button" class="btn btn-primary btn-sm" onclick="quickPayCard('${nextItem.id}')">Pagar</button>`
    : (nextItem.kind === 'fijo' ? `<button type="button" class="btn btn-primary btn-sm" onclick="openAbonoModal('${nextItem.id}')">Abonar</button>` : '');

  el.innerHTML = `
    <div class="home-urgent-card ${isUrgent ? 'urgent' : ''}">
      <div class="home-urgent-top">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="acc-type-pill">PAGAR ESTE CORTE</span>
            <strong style="font-size:0.95rem;">${nextItem.title}</strong>
            <span class="status-tag ${tagClass} mono">${formatHumanDate(nextItem.dateObj)} · ${daysText}</span>
          </div>
          <div class="due-date-meta">${nextItem.subtitle}</div>
        </div>
        <div style="text-align:right;">
          <div class="mono ${isUrgent ? 'text-red' : 'text-amber'}" style="font-size:1.05rem; font-weight:700;">${nextItem.displayAmount}</div>
          <div class="due-date-meta mono">≈ ${formatMoney(toUSD(nextItem.amountQ), 'USD')}</div>
        </div>
      </div>
      <div class="home-urgent-footer">
        <span class="due-date-meta" style="margin:0;">
          ${extraCount > 0 ? `+${extraCount} tarjeta(s) más · Total cortes: <strong>${formatMoney(totalCardsDueQ)}</strong>` : `Total cortes: <strong>${formatMoney(totalCardsDueQ)}</strong>`}
        </span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="switchView('${pagosId}')">Ver desglose →</button>
          ${payBtn}
        </div>
      </div>
    </div>
  `;
}

function renderDueItemRow(item, includeActionBtn = true) {
  const urgencyClass = item.daysLeft <= 3 ? 'urgent' : (item.daysLeft <= 7 ? 'soon' : 'normal');
  const tagClass = item.daysLeft <= 3 ? 'status-danger' : (item.daysLeft <= 7 ? 'status-warn' : 'status-blue');
  const daysText = item.daysLeft < 0
    ? `Venció hace ${Math.abs(item.daysLeft)}d`
    : (item.daysLeft === 0 ? 'HOY' : `${item.daysLeft}d`);

  const typeLabel = item.kind === 'tarjeta' ? 'CORTE'
    : (item.kind === 'fijo' ? 'FIJO'
    : (item.kind === 'automatico' ? 'AUTO' : 'POST-CORTE'));

  let actionBtn = '';
  if (includeActionBtn) {
    if (item.kind === 'tarjeta' || item.kind === 'tarjeta_futura') {
      actionBtn = `
        <button class="btn btn-ghost btn-sm" onclick="loadCardIntoSimulator('${item.id}')">Cuadrar</button>
        <button class="btn btn-primary btn-sm" onclick="quickPayCard('${item.id}')">Pagar</button>
      `;
    } else if (item.kind === 'fijo') {
      actionBtn = `<button class="btn btn-secondary btn-sm" onclick="openAbonoModal('${item.id}')">Abonar</button>`;
    }
  }

  return `
    <div class="due-row ${urgencyClass}">
      <div class="due-left">
        <div class="due-title-row">
          <span class="acc-type-pill">${typeLabel}</span>
          <span class="due-name">${item.title}</span>
          <span class="status-tag ${tagClass} mono">${formatHumanDate(item.dateObj)} · ${daysText}</span>
        </div>
        <div class="due-date-meta">${item.subtitle}</div>
      </div>
      <div class="due-right">
        <div class="due-amount-stack">
          <span class="due-amount mono ${item.daysLeft <= 3 ? 'text-red' : 'text-amber'}">${item.displayAmount}</span>
          <span class="due-sub-amt mono">≈ ${formatMoney(toUSD(item.amountQ), 'USD')}${item.extraNote ? ' · ' + item.extraNote : ''}</span>
        </div>
        <div style="display:flex; gap:6px;">${actionBtn}</div>
      </div>
    </div>
  `;
}

function renderDueSections() {
  ensureExtraStylesAndContainers();
  renderPreventiveAlertBanner();
  renderBuyWindowChartSection();
  renderPurchaseAdvisorCard();
  renderSimulator();

  const { activeItems, futureItems, totalCardsDueQ } = buildDueSchedule();

  setTextSafe('navPagosBadge', activeItems.length + futureItems.length);
  setTextSafe('dockPagosBadge', activeItems.length + futureItems.length);
  setTextSafe('pagosTotalActivoBadge', `Cortes: ${formatMoney(totalCardsDueQ)}`);

  renderHomeCompactUrgentCard(activeItems, futureItems, totalCardsDueQ);

  const covHTML = renderSalaryCoverageHTML(totalCardsDueQ);
  const pagosCovEl = document.getElementById('pagosSalaryCoverage');
  if (pagosCovEl) pagosCovEl.innerHTML = covHTML;

  const fullEl = document.getElementById('fullDueContainer');
  if (fullEl) {
    if (activeItems.length === 0) {
      fullEl.innerHTML = `<div class="empty-state" style="padding:12px;">Sin cortes pendientes por pagar ahora.</div>`;
    } else {
      fullEl.innerHTML = activeItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }

  const futureEl = document.getElementById('futureDueContainer');
  if (futureEl) {
    if (futureItems.length === 0) {
      futureEl.innerHTML = `<div class="empty-state" style="padding:12px;">Sin consumos post-corte acumulados.</div>`;
    } else {
      futureEl.innerHTML = futureItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }
}

function renderAll() {
  ensureExtraStylesAndContainers();

  const focusSel = document.getElementById('salaryFocusSelect');
  if (focusSel) {
    const creditCards = state.accounts.filter(a => a.tipo === 'credito');
    focusSel.innerHTML = `<option value="ALL_CUTS">Todas las tarjetas (Solo corte)</option>` +
      creditCards.map(c => `<option value="${c.id}">Solo ${c.nombre} (Corte)</option>`).join('');
    focusSel.value = selectedSalaryFocusCardId;
  }

  setTextSafe('qInlineBase', formatMoney(settings.baseQuincena));
  setTextSafe('qInlineRate', `Q ${Number(settings.tipoCambio).toFixed(2)}`);
  const inQ = document.getElementById('inlineCfgQuincena');
  const inTC = document.getElementById('inlineCfgTipoCambio');
  if (inQ && document.activeElement !== inQ) inQ.value = Number(settings.baseQuincena).toFixed(2);
  if (inTC && document.activeElement !== inTC) inTC.value = Number(settings.tipoCambio).toFixed(2);

  setTextSafe('recCountCuotas', state.cuotas.length);
  setTextSafe('recCountFijos', state.fijos.length);

  const analysis = generateInsightsAndAlerts();
  setTextSafe('navAlertBadge', analysis.notifications.length);
  const bellBadge = document.getElementById('headerBellBadge');
  if (bellBadge) {
    bellBadge.textContent = analysis.notifications.length;
    bellBadge.classList.toggle('hidden', analysis.notifications.length === 0);
  }

  let totalDisponibleTarjetasQ = 0;
  let totalDisponibleTarjetasUSD = 0;
  let nextDueText = 'Sin pagos urgentes';

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  creditCards.forEach(cc => {
    const m = getCardCycleMetrics(cc);
    totalDisponibleTarjetasQ += m.disponible;
    totalDisponibleTarjetasUSD += m.disponibleUSD;
  });

  const cardsWithDue = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (cardsWithDue.length > 0) {
    const first = cardsWithDue[0];
    const extraCards = cardsWithDue.length > 1 ? ` (+${cardsWithDue.length - 1})` : '';
    nextDueText = `${first.cc.nombre}: ${formatMoney(first.m.saldoAlCorte)} en ${first.m.diasParaPago}d${extraCards}`;
  } else {
    const cardsWithPostCut = creditCards
      .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
      .filter(x => x.m.paraDespues > 0)
      .sort((a, b) => a.m.fechaPagoSiguiente - b.m.fechaPagoSiguiente);
    if (cardsWithPostCut.length > 0) {
      const firstPost = cardsWithPostCut[0];
      nextDueText = `${firstPost.cc.nombre}: ${formatMoney(firstPost.m.paraDespues)} post-corte`;
    }
  }

  setTextSafe('kpiLiquidez', formatMoney(analysis.totalLiquidez));
  const kpiLiqEl = document.getElementById('kpiLiquidez');
  if (kpiLiqEl && kpiLiqEl.parentElement) {
    kpiLiqEl.classList.toggle('text-red', analysis.totalLiquidez < 0);
    let subLiq = kpiLiqEl.parentElement.querySelector('.kpi-usd-sub');
    if (!subLiq) {
      subLiq = document.createElement('div');
      subLiq.className = 'kpi-sub mono kpi-usd-sub';
      kpiLiqEl.parentElement.appendChild(subLiq);
    }
    subLiq.textContent = analysis.totalLiquidez < 0
      ? 'Falta Saldo Base en Cuentas'
      : `≈ ${formatMoney(toUSD(analysis.totalLiquidez), 'USD')}`;
  }

  setTextSafe('kpiPorPagar', formatMoney(analysis.totalPorPagar));
  setTextSafe('kpiProximoVencimiento', nextDueText);

  setTextSafe('secKpiParaDespues', formatMoney(analysis.totalParaDespues));
  setTextSafe('secKpiParaDespuesUSD', `≈ ${formatMoney(toUSD(analysis.totalParaDespues), 'USD')}`);
  setTextSafe('secKpiDisponibleTotal', formatMoney(totalDisponibleTarjetasQ));
  setTextSafe('secKpiDisponibleTotalUSD', `≈ ${formatMoney(totalDisponibleTarjetasUSD, 'USD')}`);

  const qm = getQuincenaMetrics();
  setTextSafe('quincenaPeriodoLabel', `${qm.focusLabel} · ${formatISO(qm.startQuincena)} al ${formatISO(qm.endQuincena)}`);
  setTextSafe('quincenaDiasBadge', `Faltan ${qm.diasRestantes}d`);
  setTextSafe('qBaseVal', formatMoney(qm.base));
  setTextSafe('qGastadoVal', formatMoney(qm.gastadoQuincena));

  const qRestEl = document.getElementById('qRestanteVal');
  if (qRestEl) {
    qRestEl.textContent = formatMoney(qm.restante);
    qRestEl.className = `acc-metric-val mono ${qm.restante < 0 ? 'text-red' : 'text-green'}`;
  }

  const qBar = document.getElementById('qProgressBar');
  if (qBar) {
    qBar.style.width = `${Math.min(100, qm.pct)}%`;
    qBar.className = `progress-fill ${qm.pct > 100 ? 'danger' : (qm.pct >= 80 ? 'warn' : 'good')}`;
  }

  setTextSafe('qRitmoText', `Libre: ${formatMoney(qm.restante)} (≈ ${formatMoney(toUSD(Math.max(0, qm.restante)), 'USD')})`);
  setTextSafe('qPctText', `${qm.pct.toFixed(0)}% del sueldo`);

  renderDueSections();
  renderAccounts();
  renderCuotas();
  renderFijos();
  populateSelects();
  renderTransactionsTable();
  renderInsights(analysis.insights);
  renderCharts();
  cleanRedundantDOMTexts();
}

function renderAccounts() {
  const container = document.getElementById('accountsContainer');
  if (!container) return;

  if (state.accounts.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin cuentas registradas.</p><button class="btn btn-secondary" onclick="openAccountModal()">+ Agregar Cuenta</button></div>`;
    return;
  }

  container.innerHTML = state.accounts.map(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';
      const eqInfo = mon === 'USD'
        ? `<div class="acc-metric-label">≈ <strong class="mono">${formatMoney(toGTQ(bal, 'USD'))}</strong></div>`
        : `<div class="acc-metric-label">≈ <strong class="mono">${formatMoney(toUSD(bal), 'USD')}</strong></div>`;

      return `
        <div class="acc-card">
          <div class="acc-top">
            <div>
              <div class="acc-name">${acc.nombre}</div>
              <div class="acc-metric-label">${acc.limiteAlerta > 0 ? 'Mínimo: ' + formatMoney(acc.limiteAlerta, mon) : acc.tipo.toUpperCase()}</div>
            </div>
            <div class="acc-top-right">
              <span class="acc-type-pill">${mon}</span>
              <button class="icon-btn" onclick="openAccountModal('${acc.id}')" title="Editar">✎</button>
              <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
            </div>
          </div>
          <div class="acc-amounts">
            <div>
              <div class="acc-metric-label">Disponible (${mon})</div>
              <div class="acc-metric-val mono ${bal < 0 ? 'text-red' : 'text-green'}">${formatMoney(bal, mon)}</div>
              ${eqInfo}
            </div>
            <div>
              <div class="acc-metric-label">Saldo Base</div>
              <div class="acc-metric-val mono">${formatMoney(acc.saldoInicial, mon)}</div>
            </div>
          </div>
        </div>
      `;
    }

    const m = getCardCycleMetrics(acc);
    const cardStateClass = m.saldoAlCorte > 0 && m.diasParaPago <= 4
      ? 'urgent-pay'
      : (m.biAdvice.status === 'optimal' ? 'optimal-use' : (m.biAdvice.status === 'wait' ? 'near-cut' : ''));

    const biTagClass = m.biAdvice.status === 'optimal' ? 'status-good' : (m.biAdvice.status === 'wait' ? 'status-warn' : 'status-blue');
    const barClass = m.utilizacion > 60 ? 'danger' : (m.utilizacion > 30 ? 'warn' : 'good');

    let payBadgeText = `Sin saldo cortado (${formatHumanDate(m.fechaPago)})`;
    if (m.saldoAlCorte > 0) {
      payBadgeText = `Pagar ${formatMoney(m.saldoAlCorte)} en ${m.diasParaPago}d (${formatHumanDate(m.fechaPago)})`;
    } else if (m.paraDespues > 0) {
      payBadgeText = `Próx. pago ${formatMoney(m.paraDespues)} (${formatHumanDate(m.fechaPagoSiguiente)})`;
    }

    const usdSectionHTML = `
      <div class="usd-sub-box">
        <div>
          <div class="acc-metric-label">Deuda $</div>
          <div class="acc-metric-val mono text-blue" style="font-size:0.9rem;">${formatMoney(m.deudaTotalUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Disp. $ ${m.hasManualUSD ? '<span class="manual-badge">M</span>' : ''}</div>
          <div class="acc-metric-val mono text-green" style="font-size:0.9rem;">${formatMoney(m.disponibleUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Límite $</div>
          <div class="acc-metric-val mono" style="font-size:0.9rem;">${formatMoney(m.limiteVinculadoUSD, 'USD')}</div>
        </div>
      </div>
    `;

    const autoStripHTML = m.autoInfo.autos.length > 0 ? `
      <div class="card-auto-strip">
        <span>🔄 Auto: <strong>${m.autoInfo.autos.map(a => a.nombre).join(', ')}</strong></span>
        <span class="mono">${formatMoney(m.autoInfo.totalMensualQ)}/mes (${m.autoInfo.appliedThisMonth.length}/${m.autoInfo.autos.length} aplicado)</span>
      </div>
    ` : '';

    return `
      <div class="acc-card ${cardStateClass}">
        <div class="acc-top">
          <div>
            <div class="acc-name">${acc.nombre}</div>
            <div class="acc-metric-label">Corte ${acc.diaCorte} · Pago ${acc.diaPago} · Límite <strong class="mono">${formatMoney(acc.limite)}</strong></div>
          </div>
          <div class="acc-top-right">
            <button class="btn btn-ghost btn-sm" onclick="openAccountModal('${acc.id}')">Límite / Disp.</button>
            <button class="icon-btn" onclick="loadCardIntoSimulator('${acc.id}')" title="Cuadrar">⇄</button>
            <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts-3">
          <div>
            <div class="acc-metric-label">Pagar Ahorita</div>
            <div class="acc-metric-val mono ${m.saldoAlCorte > 0 ? 'text-amber' : ''}">${formatMoney(m.saldoAlCorte)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.saldoAlCorte), 'USD')}</div>
          </div>
          <div>
            <div class="acc-metric-label">Para Después</div>
            <div class="acc-metric-val mono">${formatMoney(m.paraDespues)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.paraDespues), 'USD')}</div>
          </div>
          <div>
            <div class="acc-metric-label">Visacuotas</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(m.vc.cuotaMensualQ)}</div>
            <div class="due-date-meta mono">≈ ${formatMoney(toUSD(m.vc.cuotaMensualQ), 'USD')}</div>
          </div>
        </div>

        ${usdSectionHTML}
        ${autoStripHTML}

        <div style="margin-top:6px;">
          <div class="acc-footer" style="margin-bottom:4px;">
            <span>Disponible: <strong class="mono text-green">${formatMoney(m.disponible)}</strong> <span class="due-date-meta mono">(≈ ${formatMoney(m.disponibleUSD, 'USD')})</span>${m.hasManualQ ? '<span class="manual-badge">Manual</span>' : ''}</span>
            <span class="mono">${m.utilizacion.toFixed(0)}% usado</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${barClass}" style="width:${Math.min(100, m.utilizacion)}%"></div>
          </div>
        </div>

        <div class="acc-footer">
          <span class="status-tag ${m.saldoAlCorte > 0 && m.diasParaPago <= 5 ? 'status-danger' : 'status-warn'} mono">
            ${payBadgeText}
          </span>
          <span class="status-tag ${biTagClass}">${m.biAdvice.label}</span>
        </div>
      </div>
    `;
  }).join('');
}

function renderCuotas() {
  const summaryEl = document.getElementById('visacuotasSummary');
  const container = document.getElementById('cuotasContainer');
  if (!summaryEl || !container) return;

  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));
  const creditCards = state.accounts.filter(a => a.tipo === 'credito');

  if (creditCards.length === 0) {
    summaryEl.innerHTML = `<span class="panel-meta">Agrega una tarjeta para ver Visacuotas.</span>`;
  } else {
    summaryEl.innerHTML = creditCards.map(cc => {
      const vc = getCardVisacuotasMetrics(cc.id);
      return `
        <div class="vc-pill">
          <strong>${cc.nombre}:</strong>
          <span class="mono text-blue">${formatMoney(vc.cuotaMensualQ)}/mes</span>
          <span class="panel-meta">(Restante: <span class="mono">${formatMoney(vc.saldoPendienteTotalQ)}</span>)</span>
        </div>
      `;
    }).join('');
  }

  if (state.cuotas.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin Visacuotas ni pagos automáticos.</p><button class="btn btn-secondary" onclick="openCuotaModal()">+ Agregar Plan</button></div>`;
    return;
  }

  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  container.innerHTML = state.cuotas.map(c => {
    const isVC = c.tipoPlan === 'visacuota';
    const restantes = Math.max(0, c.cuotasTotales - c.cuotasPagadas);
    const saldoPendiente = c.montoCuota * restantes;
    const pct = c.cuotasTotales > 0 ? (c.cuotasPagadas / c.cuotasTotales) * 100 : 0;
    const autoApplied = !isVC && c.ultimoMesAplicado === currentMonthKey;

    return `
      <div class="acc-card">
        <div class="acc-top">
          <div>
            <div class="acc-name">${c.nombre}</div>
            <div class="acc-metric-label">${accMap[c.cuentaId] || 'Cuenta'} · Día ${c.diaCobro}</div>
          </div>
          <div class="acc-top-right">
            <span class="acc-type-pill">${isVC ? 'CUOTA' : 'AUTO'}</span>
            <button class="icon-btn" onclick="openCuotaModal('${c.id}')" title="Editar">✎</button>
            <button class="icon-btn del" onclick="deleteCuota('${c.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts">
          <div>
            <div class="acc-metric-label">Mensual</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(c.montoCuota, c.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">${isVC ? 'Pendiente' : 'Estado del mes'}</div>
            <div class="acc-metric-val mono">${isVC ? formatMoney(saldoPendiente, c.moneda) : (autoApplied ? '✓ Cargado' : 'Programado')}</div>
          </div>
        </div>

        ${isVC ? `
          <div>
            <div class="acc-footer" style="margin-bottom:4px;">
              <span><strong>${c.cuotasPagadas}/${c.cuotasTotales}</strong> pagadas</span>
              <button class="btn btn-ghost btn-sm" onclick="advanceVisacuota('${c.id}')">+1 Cuota</button>
            </div>
            <div class="progress-track">
              <div class="progress-fill good" style="width:${Math.min(100, pct)}%"></div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function renderFijos() {
  const container = document.getElementById('fijosContainer');
  if (!container) return;

  if (state.fijos.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>Sin gastos fijos registrados.</p><button class="btn btn-secondary" onclick="openFijoModal()">+ Agregar Fijo</button></div>`;
    return;
  }

  container.innerHTML = state.fijos.map(f => {
    const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
    const pct = f.montoObjetivo > 0 ? (f.montoAbonado / f.montoObjetivo) * 100 : 0;
    const completado = falta <= 0.01;

    return `
      <div class="acc-card ${completado ? 'optimal-use' : ''}">
        <div class="acc-top">
          <div>
            <div class="acc-name">${f.nombre}</div>
            <div class="acc-metric-label">Vence día ${f.diaVencimiento}</div>
          </div>
          <div class="acc-top-right">
            <button class="icon-btn" onclick="openFijoModal('${f.id}')" title="Editar">✎</button>
            <button class="icon-btn del" onclick="deleteFijo('${f.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts-3">
          <div>
            <div class="acc-metric-label">Total</div>
            <div class="acc-metric-val mono">${formatMoney(f.montoObjetivo, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Abonado</div>
            <div class="acc-metric-val mono text-green">${formatMoney(f.montoAbonado, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Falta</div>
            <div class="acc-metric-val mono ${completado ? 'text-green' : 'text-amber'}">${formatMoney(falta, f.moneda)}</div>
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill ${completado ? 'good' : 'warn'}" style="width:${Math.min(100, pct)}%"></div>
        </div>

        <div class="acc-footer">
          <span class="status-tag ${completado ? 'status-good' : 'status-warn'}">${completado ? 'Cubierto 100%' : pct.toFixed(0) + '%'}</span>
          ${!completado ? `<button class="btn btn-primary btn-sm" onclick="openAbonoModal('${f.id}')">+ Abonar</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderTransactionsTable() {
  const tbody = document.getElementById('txTableBody');
  const fAccEl = document.getElementById('filterAccount');
  const fTypeEl = document.getElementById('filterType');
  if (!tbody || !fAccEl || !fTypeEl) return;

  const fAcc = fAccEl.value;
  const fType = fTypeEl.value;
  const searchQuery = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
  const periodVal = document.getElementById('filterPeriod')?.value || 'ALL';
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));
  const qm = getQuincenaMetrics();

  const filtered = [...state.transactions]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .filter(tx => {
      if (fAcc !== 'ALL' && tx.cuentaId !== fAcc && tx.tarjetaDestinoId !== fAcc) return false;
      if (fType !== 'ALL' && tx.tipo !== fType) return false;
      if (periodVal === 'QUINCENA') {
        const d = new Date(tx.fecha + 'T00:00:00');
        if (d < qm.startQuincena || d > qm.endQuincena) return false;
      } else if (periodVal === 'MES') {
        const d = new Date(tx.fecha + 'T00:00:00');
        if (d.getMonth() !== today.getMonth() || d.getFullYear() !== today.getFullYear()) return false;
      }
      if (searchQuery) {
        const hay = `${tx.nota || ''} ${tx.categoria || ''} ${accMap[tx.cuentaId] || ''}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

  const summaryEl = document.getElementById('histSummaryStrip');
  if (summaryEl) {
    const totalGastosQ = filtered
      .filter(t => t.tipo === 'gasto')
      .reduce((s, t) => s + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    const totalIngresosQ = filtered
      .filter(t => t.tipo === 'ingreso')
      .reduce((s, t) => s + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    summaryEl.innerHTML = `
      <span>Mostrando <strong>${filtered.length}</strong> mov.</span>
      <span>Gastos: <strong class="mono text-amber">${formatMoney(totalGastosQ)}</strong> · Ingresos: <strong class="mono text-green">${formatMoney(totalIngresosQ)}</strong></span>
    `;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">Sin movimientos con esos filtros.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(tx => {
    let sign = '-';
    let amountClass = '';
    let accLabel = accMap[tx.cuentaId] || 'Cuenta';

    if (tx.tipo === 'ingreso') {
      sign = '+';
      amountClass = 'text-green';
    } else if (tx.tipo === 'pago_tarjeta') {
      sign = '⇄ ';
      amountClass = 'text-amber';
      accLabel = `${accMap[tx.cuentaId] || '?'} → ${accMap[tx.tarjetaDestinoId] || '?'}`;
    }

    const eqAlt = tx.moneda === 'USD'
      ? `<span class="tx-cat">≈ ${formatMoney(toGTQ(tx.monto, 'USD', tx.tasaCambio))}</span>`
      : `<span class="tx-cat">≈ ${formatMoney(toUSD(tx.monto, tx.tasaCambio), 'USD')}</span>`;

    return `
      <tr>
        <td class="mono" style="color:var(--text-secondary); white-space:nowrap;">${tx.fecha}</td>
        <td>
          <strong>${tx.nota}</strong>
          <span class="tx-cat">${tx.tipo === 'pago_tarjeta' ? 'Pago Tarjeta' : tx.categoria} · ${accLabel}</span>
        </td>
        <td style="color:var(--text-secondary);">${accLabel}</td>
        <td class="text-right mono ${amountClass}" style="font-weight:600; white-space:nowrap;">
          ${sign}${formatMoney(tx.monto, tx.moneda)}
          ${eqAlt}
        </td>
        <td class="text-right" style="white-space:nowrap;">
          <button class="icon-btn" onclick="openTxModal('${tx.id}')" title="Editar">✎</button>
          <button class="icon-btn del" onclick="deleteTransaction('${tx.id}')" title="Eliminar">✕</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderInsights(insights) {
  const el = document.getElementById('insightsContainer');
  if (!el) return;
  el.innerHTML = insights.map(i => `
    <div class="insight-item ${i.level}">
      <div class="insight-title">${i.title}</div>
      <div class="insight-desc">${i.desc}</div>
    </div>
  `).join('');
}

function renderCharts() {
  if (typeof Chart === 'undefined') return;
  const catCanvas = document.getElementById('categoryChart');
  const dailyCanvas = document.getElementById('dailyChart');
  if (!catCanvas || !dailyCanvas) return;

  Chart.defaults.color = '#9ca3af';
  Chart.defaults.font.family = "'JetBrains Mono', monospace";
  Chart.defaults.font.size = 11;

  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const catTotals = {};

  state.transactions.forEach(t => {
    const d = new Date(t.fecha + 'T00:00:00');
    if (t.tipo === 'gasto' && d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
      catTotals[t.categoria] = (catTotals[t.categoria] || 0) + toGTQ(t.monto, t.moneda, t.tasaCambio);
    }
  });

  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const labels = entries.length ? entries.map(e => e[0]) : ['Sin gastos'];
  const data = entries.length ? entries.map(e => e[1]) : [0];

  if (categoryChartInstance) categoryChartInstance.destroy();
  categoryChartInstance = new Chart(catCanvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ data, backgroundColor: entries.length ? '#f3f4f6' : '#222630', borderRadius: 4, barThickness: 14 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: '#1f232d' }, border: { display: false }, beginAtZero: true },
        y: { grid: { display: false }, border: { display: false } }
      }
    }
  });

  const dayLabels = [];
  const dayValues = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    const iso = formatISO(d);
    dayLabels.push(iso.slice(5));
    const sum = state.transactions
      .filter(t => t.tipo === 'gasto' && t.fecha === iso)
      .reduce((acc, t) => acc + toGTQ(t.monto, t.moneda, t.tasaCambio), 0);
    dayValues.push(sum);
  }

  if (dailyChartInstance) dailyChartInstance.destroy();
  dailyChartInstance = new Chart(dailyCanvas, {
    type: 'bar',
    data: {
      labels: dayLabels,
      datasets: [{ data: dayValues, backgroundColor: '#10b981', borderRadius: 3, barThickness: 18 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: { grid: { color: '#1f232d' }, border: { display: false }, beginAtZero: true }
      }
    }
  });
}

function populateSelects() {
  const filterAcc = document.getElementById('filterAccount');
  if (filterAcc) {
    const prevFilter = filterAcc.value;
    filterAcc.innerHTML = `<option value="ALL">Todas las cuentas</option>` +
      state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
    filterAcc.value = prevFilter || 'ALL';
  }

  const txCuenta = document.getElementById('txCuenta');
  const txTarjetaDestino = document.getElementById('txTarjetaDestino');
  const txTipoEl = document.getElementById('txTipo');
  if (!txCuenta || !txTarjetaDestino || !txTipoEl) return;

  const tipo = txTipoEl.value;
  if (tipo === 'pago_tarjeta' || tipo === 'ingreso') {
    const liquidAccs = state.accounts.filter(a => a.tipo !== 'credito');
    txCuenta.innerHTML = liquidAccs.map(a => {
      const mon = a.moneda || 'GTQ';
      return `<option value="${a.id}">${a.nombre} (${formatMoney(getLiquidBalance(a), mon)})</option>`;
    }).join('');
  } else {
    txCuenta.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
  }

  const creditAccs = state.accounts.filter(a => a.tipo === 'credito');
  txTarjetaDestino.innerHTML = creditAccs.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');
}

// =========================================================
// 15. MODALES DE CREACIÓN Y EDICIÓN + CRUD
// =========================================================
window.openTxModal = function (editId = null) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una cuenta o tarjeta', 'warn');
    openAccountModal();
    return;
  }

  const form = document.getElementById('formTx');
  if (!form) return;
  form.reset();
  document.getElementById('txEditId').value = editId || '';
  setTextSafe('modalTxTitle', editId ? 'Editar Movimiento' : 'Registrar Movimiento');

  if (editId) {
    const tx = state.transactions.find(t => t.id === editId);
    if (tx) {
      document.getElementById('txTipo').value = tx.tipo;
      toggleTxFields();
      document.getElementById('txMoneda').value = tx.moneda || 'GTQ';
      document.getElementById('txMonto').value = tx.monto;
      document.getElementById('txFecha').value = tx.fecha;
      document.getElementById('txCuenta').value = tx.cuentaId;
      if (tx.tarjetaDestinoId) document.getElementById('txTarjetaDestino').value = tx.tarjetaDestinoId;
      document.getElementById('txCategoria').value = tx.categoria || 'Compras / Otros';
      document.getElementById('txNota').value = tx.nota;
    }
  } else {
    document.getElementById('txTipo').value = 'gasto';
    document.getElementById('txMoneda').value = 'GTQ';
    document.getElementById('txFecha').value = formatISO(today);
    toggleTxFields();
  }

  document.getElementById('modalTx').showModal();
};

window.openAccountModal = function (editId = null) {
  ensureExtraStylesAndContainers();
  const form = document.getElementById('formAccount');
  if (!form) return;
  form.reset();
  document.getElementById('accEditId').value = editId || '';
  setTextSafe('modalAccTitle', editId ? 'Editar Cuenta / Tarjeta' : 'Nueva Cuenta o Tarjeta');

  if (editId) {
    const acc = state.accounts.find(a => a.id === editId);
    if (acc) {
      document.getElementById('accNombre').value = acc.nombre;
      document.getElementById('accTipo').value = acc.tipo;
      if (document.getElementById('accMoneda')) document.getElementById('accMoneda').value = acc.moneda || 'GTQ';
      toggleAccountFields();
      document.getElementById('accSaldo').value = acc.saldoInicial || 0;
      document.getElementById('accLimite').value = acc.limite || 5000;
      if (document.getElementById('accLimiteUSD')) document.getElementById('accLimiteUSD').value = acc.limiteUSD || 0;
      if (document.getElementById('accManualDispQ')) {
        document.getElementById('accManualDispQ').value = (acc.disponibleManualQ !== null && acc.disponibleManualQ !== undefined) ? acc.disponibleManualQ : '';
      }
      if (document.getElementById('accManualDispUSD')) {
        document.getElementById('accManualDispUSD').value = (acc.disponibleManualUSD !== null && acc.disponibleManualUSD !== undefined) ? acc.disponibleManualUSD : '';
      }
      document.getElementById('accCorte').value = acc.diaCorte || 8;
      document.getElementById('accPago').value = acc.diaPago || 2;
      document.getElementById('accLimiteAlerta').value = acc.limiteAlerta || 0;
    }
  } else {
    document.getElementById('accTipo').value = 'credito';
    if (document.getElementById('accMoneda')) document.getElementById('accMoneda').value = 'GTQ';
    toggleAccountFields();
  }

  document.getElementById('modalAccount').showModal();
};

window.openCuotaModal = function (editId = null) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una tarjeta o cuenta', 'warn');
    return;
  }

  const form = document.getElementById('formCuota');
  if (!form) return;
  form.reset();
  document.getElementById('cuotaEditId').value = editId || '';
  setTextSafe('modalCuotaTitle', editId ? 'Editar Cuota / Automático' : 'Nueva Visacuota o Automático');

  const selectAcc = document.getElementById('cuotaCuentaId');
  selectAcc.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre}</option>`).join('');

  if (editId) {
    const c = state.cuotas.find(x => x.id === editId);
    if (c) {
      document.getElementById('cuotaTipoPlan').value = c.tipoPlan;
      toggleCuotaFields();
      selectAcc.value = c.cuentaId;
      document.getElementById('cuotaNombre').value = c.nombre;
      document.getElementById('cuotaMoneda').value = c.moneda || 'GTQ';
      document.getElementById('cuotaMontoTotal').value = c.montoTotal || '';
      document.getElementById('cuotaTotales').value = c.cuotasTotales;
      document.getElementById('cuotaPagadas').value = c.cuotasPagadas;
      document.getElementById('cuotaMensual').value = c.montoCuota;
      document.getElementById('cuotaDiaCobro').value = c.diaCobro;
    }
  } else {
    document.getElementById('cuotaTipoPlan').value = 'visacuota';
    toggleCuotaFields();
  }

  document.getElementById('modalCuota').showModal();
};

window.openFijoModal = function (editId = null) {
  const form = document.getElementById('formFijo');
  if (!form) return;
  form.reset();
  document.getElementById('fijoEditId').value = editId || '';
  setTextSafe('modalFijoTitle', editId ? 'Editar Gasto Fijo' : 'Nuevo Gasto Fijo');

  if (editId) {
    const f = state.fijos.find(x => x.id === editId);
    if (f) {
      document.getElementById('fijoNombre').value = f.nombre;
      document.getElementById('fijoMoneda').value = f.moneda || 'GTQ';
      document.getElementById('fijoMontoObjetivo').value = f.montoObjetivo;
      document.getElementById('fijoMontoAbonado').value = f.montoAbonado;
      document.getElementById('fijoDiaVenc').value = f.diaVencimiento;
    }
  }

  document.getElementById('modalFijo').showModal();
};

window.openAbonoModal = function (fijoId) {
  if (state.accounts.length === 0) {
    showToast('Primero crea una cuenta o tarjeta', 'warn');
    return;
  }
  const f = state.fijos.find(x => x.id === fijoId);
  if (!f) return;

  const falta = Math.max(0, f.montoObjetivo - f.montoAbonado);
  document.getElementById('abonoFijoId').value = f.id;
  setTextSafe('abonoFijoResumen', `${f.nombre} · Falta por cubrir: ${formatMoney(falta, f.moneda)}`);
  document.getElementById('abonoMonto').value = falta.toFixed(2);
  document.getElementById('abonoFecha').value = formatISO(today);

  const sel = document.getElementById('abonoCuentaId');
  sel.innerHTML = state.accounts.map(a => `<option value="${a.id}">${a.nombre} (${a.tipo.toUpperCase()})</option>`).join('');

  document.getElementById('modalAbonoFijo').showModal();
};

window.deleteTransaction = function (id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_MOVS, 'delete', { id });
  showToast('Movimiento eliminado');
};

window.deleteAccount = function (id) {
  showDarkConfirm('¿Eliminar esta cuenta y todos sus movimientos y cuotas asociados?', () => {
    state.accounts = state.accounts.filter(a => a.id !== id);
    state.transactions = state.transactions.filter(t => t.cuentaId !== id && t.tarjetaDestinoId !== id);
    state.cuotas = state.cuotas.filter(c => c.cuentaId !== id);
    saveCache();
    renderAll();
    enqueueOperation(T_CUENTAS, 'delete', { id });
    showToast('Cuenta eliminada');
  });
};

window.deleteCuota = function (id) {
  state.cuotas = state.cuotas.filter(c => c.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_CUOTAS, 'delete', { id });
  showToast('Plan eliminado');
};

window.advanceVisacuota = function (id) {
  const c = state.cuotas.find(x => x.id === id);
  if (!c || c.cuotasPagadas >= c.cuotasTotales) return;
  c.cuotasPagadas += 1;
  saveCache();
  renderAll();
  enqueueOperation(T_CUOTAS, 'upsert', {
    id: c.id,
    tipo_plan: c.tipoPlan,
    nombre: c.nombre,
    cuenta_id: c.cuentaId,
    moneda: c.moneda,
    monto_total: c.montoTotal,
    monto_cuota: c.montoCuota,
    cuotas_totales: c.cuotasTotales,
    cuotas_pagadas: c.cuotasPagadas,
    dia_cobro: c.diaCobro,
    ultimo_mes_aplicado: c.ultimoMesAplicado || null
  });
  showToast(`Cuota ${c.cuotasPagadas}/${c.cuotasTotales} registrada`);
};

window.deleteFijo = function (id) {
  state.fijos = state.fijos.filter(f => f.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_FIJOS, 'delete', { id });
  showToast('Gasto fijo eliminado');
};

function toggleTxFields() {
  const tipoEl = document.getElementById('txTipo');
  if (!tipoEl) return;
  const tipo = tipoEl.value;
  const isPay = tipo === 'pago_tarjeta';
  const isIncome = tipo === 'ingreso';

  const dest = document.getElementById('fieldTarjetaDestino');
  const cat = document.getElementById('fieldCategoria');
  if (dest) dest.classList.toggle('hidden', !isPay);
  if (cat) cat.classList.toggle('hidden', isPay || isIncome);
  setTextSafe('labelCuentaOrigen', isPay ? 'Pagar desde (Débito/Efectivo)' : (isIncome ? 'Depositar en (Débito/Efectivo)' : 'Cuenta / Tarjeta'));
  populateSelects();
}

function toggleAccountFields() {
  const accTipo = document.getElementById('accTipo');
  if (!accTipo) return;
  const isCredit = accTipo.value === 'credito';
  ['fieldSaldoInicial', 'fieldAccMoneda'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', isCredit);
  });
  ['fieldLimite', 'fieldLimiteUSD', 'fieldManualDispQ', 'fieldManualDispUSD', 'fieldDiaCorte', 'fieldDiaPago'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !isCredit);
  });
}

function toggleCuotaFields() {
  const planEl = document.getElementById('cuotaTipoPlan');
  if (!planEl) return;
  const isVC = planEl.value === 'visacuota';
  ['fieldCuotaMontoTotal', 'fieldCuotaMeses', 'fieldCuotaPagadas'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !isVC);
  });
}

function recalcVisacuotaMonthly() {
  const totalEl = document.getElementById('cuotaMontoTotal');
  const mesesEl = document.getElementById('cuotaTotales');
  const mensualEl = document.getElementById('cuotaMensual');
  if (!totalEl || !mesesEl || !mensualEl) return;
  const total = parseFloat(totalEl.value) || 0;
  const meses = parseInt(mesesEl.value, 10) || 1;
  if (total > 0 && meses > 0) {
    mensualEl.value = (total / meses).toFixed(2);
  }
}

const bindEvent = (id, evt, fn) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener(evt, fn);
};

bindEvent('cuotaMontoTotal', 'input', recalcVisacuotaMonthly);
bindEvent('cuotaTotales', 'input', recalcVisacuotaMonthly);
bindEvent('txTipo', 'change', toggleTxFields);
bindEvent('accTipo', 'change', toggleAccountFields);
bindEvent('cuotaTipoPlan', 'change', toggleCuotaFields);

bindEvent('formTx', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('txEditId').value;
  const id = editId || crypto.randomUUID();
  const tipo = document.getElementById('txTipo').value;
  const moneda = document.getElementById('txMoneda').value;
  const monto = parseFloat(document.getElementById('txMonto').value);
  const fecha = document.getElementById('txFecha').value;
  const cuentaId = document.getElementById('txCuenta').value;
  const tarjetaDestinoId = tipo === 'pago_tarjeta' ? document.getElementById('txTarjetaDestino').value : null;
  const categoria = (tipo === 'pago_tarjeta' || tipo === 'ingreso') ? null : document.getElementById('txCategoria').value;
  const nota = document.getElementById('txNota').value.trim();

  const item = {
    id, tipo, moneda, tasaCambio: settings.tipoCambio, monto,
    cuentaId, tarjetaDestinoId, categoria: categoria || 'Compras / Otros', fecha, nota
  };

  if (editId) {
    const idx = state.transactions.findIndex(t => t.id === editId);
    if (idx >= 0) state.transactions[idx] = item;
  } else {
    state.transactions.push(item);
  }

  saveCache();
  document.getElementById('modalTx').close();
  renderAll();
  showToast(editId ? 'Movimiento actualizado' : `Guardado: ${formatMoney(monto, moneda, true)}`);

  enqueueOperation(T_MOVS, 'upsert', {
    id, tipo, monto, moneda, tasa_cambio: settings.tipoCambio,
    cuenta_id: cuentaId, tarjeta_destino_id: tarjetaDestinoId, categoria, fecha, nota
  });

  if (!editId && tipo === 'ingreso') {
    const accObj = state.accounts.find(a => a.id === cuentaId);
    openIncomeAdvisorModal(toGTQ(monto, moneda), accObj ? accObj.nombre : '');
  }
});

bindEvent('formAccount', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('accEditId').value;
  const id = editId || crypto.randomUUID();
  const tipo = document.getElementById('accTipo').value;
  const nombre = document.getElementById('accNombre').value.trim();
  const limiteAlerta = parseFloat(document.getElementById('accLimiteAlerta').value) || 0;
  const moneda = tipo === 'credito' ? 'GTQ' : (document.getElementById('accMoneda')?.value || 'GTQ');

  const localAcc = { id, nombre, tipo, moneda, limiteAlerta };
  const dbPayload = { id, nombre, tipo, moneda, limite_alerta: limiteAlerta };

  if (tipo === 'credito') {
    localAcc.limite = parseFloat(document.getElementById('accLimite').value) || 5000;
    localAcc.limiteUSD = parseFloat(document.getElementById('accLimiteUSD')?.value) || 0;

    const rawManQ = document.getElementById('accManualDispQ')?.value ?? '';
    const rawManUSD = document.getElementById('accManualDispUSD')?.value ?? '';
    localAcc.disponibleManualQ = rawManQ !== '' ? parseFloat(rawManQ) : null;
    localAcc.disponibleManualUSD = rawManUSD !== '' ? parseFloat(rawManUSD) : null;

    localAcc.diaCorte = parseInt(document.getElementById('accCorte').value, 10) || 8;
    localAcc.diaPago = parseInt(document.getElementById('accPago').value, 10) || 2;

    dbPayload.limite = localAcc.limite;
    dbPayload.limite_usd = localAcc.limiteUSD;
    dbPayload.disponible_manual_q = localAcc.disponibleManualQ;
    dbPayload.disponible_manual_usd = localAcc.disponibleManualUSD;
    dbPayload.dia_corte = localAcc.diaCorte;
    dbPayload.dia_pago = localAcc.diaPago;
    dbPayload.saldo_inicial = 0;
  } else {
    localAcc.saldoInicial = parseFloat(document.getElementById('accSaldo').value) || 0;
    localAcc.limiteUSD = 0;
    localAcc.disponibleManualQ = null;
    localAcc.disponibleManualUSD = null;

    dbPayload.saldo_inicial = localAcc.saldoInicial;
    dbPayload.limite_usd = 0;
    dbPayload.disponible_manual_q = null;
    dbPayload.disponible_manual_usd = null;
  }

  if (editId) {
    const idx = state.accounts.findIndex(a => a.id === editId);
    if (idx >= 0) state.accounts[idx] = localAcc;
  } else {
    state.accounts.push(localAcc);
  }

  saveCache();
  document.getElementById('modalAccount').close();
  renderAll();
  showToast(editId ? 'Cuenta actualizada' : 'Cuenta creada');
  enqueueOperation(T_CUENTAS, 'upsert', dbPayload);
});

bindEvent('formCuota', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('cuotaEditId').value;
  const id = editId || crypto.randomUUID();
  const tipoPlan = document.getElementById('cuotaTipoPlan').value;
  const cuentaId = document.getElementById('cuotaCuentaId').value;
  const nombre = document.getElementById('cuotaNombre').value.trim();
  const moneda = document.getElementById('cuotaMoneda').value;
  const montoTotal = parseFloat(document.getElementById('cuotaMontoTotal').value) || 0;
  const cuotasTotales = parseInt(document.getElementById('cuotaTotales').value, 10) || 1;
  const cuotasPagadas = parseInt(document.getElementById('cuotaPagadas').value, 10) || 0;
  const montoCuota = parseFloat(document.getElementById('cuotaMensual').value);
  const diaCobro = parseInt(document.getElementById('cuotaDiaCobro').value, 10) || 15;

  const prev = editId ? state.cuotas.find(x => x.id === editId) : null;
  const item = {
    id, tipoPlan, nombre, cuentaId, moneda, montoTotal, montoCuota,
    cuotasTotales, cuotasPagadas, diaCobro,
    ultimoMesAplicado: prev ? prev.ultimoMesAplicado : ''
  };

  if (editId) {
    const idx = state.cuotas.findIndex(x => x.id === editId);
    if (idx >= 0) state.cuotas[idx] = item;
  } else {
    state.cuotas.push(item);
  }

  saveCache();
  document.getElementById('modalCuota').close();
  renderAll();
  showToast('Plan recurrente guardado');

  enqueueOperation(T_CUOTAS, 'upsert', {
    id, tipo_plan: tipoPlan, nombre, cuenta_id: cuentaId, moneda,
    monto_total: montoTotal, monto_cuota: montoCuota, cuotas_totales: cuotasTotales,
    cuotas_pagadas: cuotasPagadas, dia_cobro: diaCobro,
    ultimo_mes_aplicado: item.ultimoMesAplicado || null
  });
});

bindEvent('formFijo', 'submit', e => {
  e.preventDefault();
  const editId = document.getElementById('fijoEditId').value;
  const id = editId || crypto.randomUUID();
  const nombre = document.getElementById('fijoNombre').value.trim();
  const moneda = document.getElementById('fijoMoneda').value;
  const montoObjetivo = parseFloat(document.getElementById('fijoMontoObjetivo').value);
  const montoAbonado = parseFloat(document.getElementById('fijoMontoAbonado').value) || 0;
  const diaVencimiento = parseInt(document.getElementById('fijoDiaVenc').value, 10) || 15;

  const item = { id, nombre, moneda, montoObjetivo, montoAbonado, diaVencimiento };

  if (editId) {
    const idx = state.fijos.findIndex(x => x.id === editId);
    if (idx >= 0) state.fijos[idx] = item;
  } else {
    state.fijos.push(item);
  }

  saveCache();
  document.getElementById('modalFijo').close();
  renderAll();
  showToast('Gasto fijo guardado');

  enqueueOperation(T_FIJOS, 'upsert', {
    id, nombre, moneda, monto_objetivo: montoObjetivo,
    monto_abonado: montoAbonado, dia_vencimiento: diaVencimiento
  });
});

bindEvent('formAbonoFijo', 'submit', e => {
  e.preventDefault();
  const fijoId = document.getElementById('abonoFijoId').value;
  const f = state.fijos.find(x => x.id === fijoId);
  if (!f) return;

  const monto = parseFloat(document.getElementById('abonoMonto').value);
  const cuentaId = document.getElementById('abonoCuentaId').value;
  const fecha = document.getElementById('abonoFecha').value;

  f.montoAbonado = Number((f.montoAbonado + monto).toFixed(2));

  const txId = crypto.randomUUID();
  state.transactions.push({
    id: txId, tipo: 'gasto', moneda: f.moneda, tasaCambio: settings.tipoCambio,
    monto, cuentaId, tarjetaDestinoId: null, categoria: 'Gastos Fijos',
    fecha, nota: `Abono fijo: ${f.nombre}`
  });

  saveCache();
  document.getElementById('modalAbonoFijo').close();
  renderAll();
  showToast(`Abono registrado a ${f.nombre}`);

  enqueueOperation(T_FIJOS, 'upsert', {
    id: f.id, nombre: f.nombre, moneda: f.moneda,
    monto_objetivo: f.montoObjetivo, monto_abonado: f.montoAbonado,
    dia_vencimiento: f.diaVencimiento
  });

  enqueueOperation(T_MOVS, 'upsert', {
    id: txId, tipo: 'gasto', monto, moneda: f.moneda,
    tasa_cambio: settings.tipoCambio, cuenta_id: cuentaId,
    categoria: 'Gastos Fijos', fecha, nota: `Abono fijo: ${f.nombre}`
  });
});

bindEvent('formSettings', 'submit', e => {
  e.preventDefault();
  settings.baseQuincena = parseFloat(document.getElementById('cfgQuincena').value) || 2029;
  settings.tipoCambio = parseFloat(document.getElementById('cfgTipoCambio').value) || 7.75;
  saveSettings();
  simState.sueldoSim = settings.baseQuincena.toFixed(2);
  document.getElementById('modalSettings').close();
  renderAll();
  showToast('Parámetros actualizados');
});

// =========================================================
// 16. NAVEGACIÓN POR PESTAÑAS (DESKTOP, DOCK 5 TABS Y SWIPE)
// =========================================================
window.switchView = function (viewId) {
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  const target = document.getElementById(viewId);
  if (target) target.classList.add('active');

  const fijosId = findViewIdByKeyword(['fijo']);
  const cuotasId = findViewIdByKeyword(['cuota']);
  const navMatchId = (viewId === fijosId && cuotasId) ? cuotasId : viewId;

  document.querySelectorAll('.nav-tab, .mob-tab, .pro-dock-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === navMatchId);
  });

  const bellBtn = document.getElementById('proHeaderBellBtn');
  if (bellBtn) {
    bellBtn.classList.toggle('active', bellBtn.dataset.view === viewId);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

document.querySelectorAll('.nav-tab, .mob-tab').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

bindEvent('btnNewTx', 'click', () => openTxModal());
bindEvent('btnNewTxFromPagos', 'click', () => {
  openTxModal();
  const txTipo = document.getElementById('txTipo');
  if (txTipo) {
    txTipo.value = 'pago_tarjeta';
    toggleTxFields();
  }
});
bindEvent('btnNewAccount', 'click', () => openAccountModal());
bindEvent('btnNewCuota', 'click', () => openCuotaModal());
bindEvent('btnNewFijo', 'click', () => openFijoModal());
bindEvent('btnRunAutoCharges', 'click', () => processAutoCharges(true));

bindEvent('btnResetFijos', 'click', () => {
  showDarkConfirm('¿Reiniciar todos los abonos de gastos fijos a Q0.00?', () => {
    state.fijos.forEach(f => {
      f.montoAbonado = 0;
      enqueueOperation(T_FIJOS, 'upsert', {
        id: f.id, nombre: f.nombre, moneda: f.moneda,
        monto_objetivo: f.montoObjetivo, monto_abonado: 0,
        dia_vencimiento: f.diaVencimiento
      });
    });
    saveCache();
    renderAll();
    showToast('Abonos reiniciados a Q 0.00');
  });
});

bindEvent('btnSettings', 'click', () => openQuickSettingsModal());

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.close);
    if (dlg) dlg.close();
  });
});

bindEvent('filterAccount', 'change', renderTransactionsTable);
bindEvent('filterType', 'change', renderTransactionsTable);
bindEvent('syncStatusBtn', 'click', syncWithSupabase);

bindEvent('btnTestNotify', 'click', async () => {
  const { notifications } = generateInsightsAndAlerts();
  if (!('Notification' in window)) {
    showToast('Tu navegador no soporta notificaciones', 'warn');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    if (notifications.length === 0) {
      new Notification('LEDGER · Todo bajo control', { body: 'No tienes pagos urgentes.' });
    } else {
      notifications.forEach(msg => new Notification('LEDGER · Alerta', { body: msg }));
    }
    showToast('Notificación enviada');
  }
});

// =========================================================
// 17. SERVICE WORKER & INICIALIZACIÓN
// =========================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) {
      navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
}

processAutoCharges(false);
renderAll();
updateSyncIndicator();
syncWithSupabase();

if (localStorage.getItem('ledger_needs_v1_upload') === 'true') {
  state.accounts.forEach(acc => {
    enqueueOperation(T_CUENTAS, 'upsert', {
      id: acc.id, nombre: acc.nombre, tipo: acc.tipo,
      saldo_inicial: acc.saldoInicial || 0, limite: acc.limite || 0,
      limite_usd: acc.limiteUSD || 0,
      disponible_manual_q: acc.disponibleManualQ ?? null,
      disponible_manual_usd: acc.disponibleManualUSD ?? null,
      dia_corte: acc.diaCorte || 8, dia_pago: acc.diaPago || 2,
      moneda: acc.moneda || 'GTQ', limite_alerta: acc.limiteAlerta || 0
    });
  });

  state.transactions.forEach(tx => {
    enqueueOperation(T_MOVS, 'upsert', {
      id: tx.id, tipo: tx.tipo, monto: tx.monto, moneda: tx.moneda || 'GTQ',
      tasa_cambio: tx.tasaCambio || settings.tipoCambio, cuenta_id: tx.cuentaId,
      tarjeta_destino_id: tx.tarjetaDestinoId || null,
      categoria: tx.categoria || 'Compras / Otros', fecha: tx.fecha, nota: tx.nota
    });
  });

  localStorage.removeItem('ledger_needs_v1_upload');
}