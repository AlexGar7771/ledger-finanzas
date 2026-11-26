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
// 2. AUTO-INYECCIÓN DE ESTILOS RESPONSIVOS, GRÁFICO Y CAMPOS USD/MANUAL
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

function ensureExtraStylesAndContainers() {
  if (!document.getElementById('ledger-due-styles')) {
    const style = document.createElement('style');
    style.id = 'ledger-due-styles';
    style.textContent = `
      /* Blindaje global contra desbordamiento horizontal en pantallas estrechas */
      html, body {
        max-width: 100%;
        overflow-x: hidden;
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }

      /* Tarjetas de Simulador y Semáforo de Compra */
      .sim-card, .buy-window-card {
        background: linear-gradient(180deg, rgba(16,185,129,0.05) 0%, rgba(255,255,255,0.02) 100%);
        border: 1px solid #262b38;
        border-radius: 12px;
        padding: 14px;
        margin: 12px 0;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
      }
      .sim-card {
        border-color: rgba(16,185,129,0.35);
      }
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
      .sim-field {
        min-width: 0;
      }
      .sim-field label {
        display: block;
        font-size: 0.75rem;
        color: #9ca3af;
        margin-bottom: 4px;
      }
      .sim-field input, .sim-field select, .buy-card-select {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        background: #0d1017;
        border: 1px solid #262b38;
        color: #f3f4f6;
        border-radius: 8px;
        padding: 9px 10px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.85rem;
      }
      .buy-card-select {
        width: auto;
        min-width: 180px;
      }
      .sim-field input:focus, .sim-field select:focus, .buy-card-select:focus {
        outline: none;
        border-color: #10b981;
      }
      .sim-results-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
        gap: 10px;
        padding: 12px;
        background: rgba(13,16,23,0.8);
        border: 1px solid #232733;
        border-radius: 10px;
      }
      .sim-cycle-bar, .sim-actions {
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
        background: rgba(255,255,255,0.02);
        border: 1px solid #232733;
        border-radius: 10px;
        padding: 12px;
        margin-top: 12px;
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
        background: rgba(255,255,255,0.02);
        border: 1px solid #232733;
        flex-wrap: wrap;
      }
      .due-row.urgent { border-left: 3px solid #ef4444; }
      .due-row.soon { border-left: 3px solid #f59e0b; }
      .due-row.normal { border-left: 3px solid #3b82f6; }
      .due-left {
        flex: 1 1 200px;
        min-width: 0;
      }
      .due-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .due-name { font-weight: 600; font-size: 0.92rem; }
      .due-date-meta { font-size: 0.78rem; color: #9ca3af; margin-top: 4px; line-height: 1.35; }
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
        font-size: 0.66rem;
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
        gap: 8px 12px;
        font-size: 0.74rem;
        color: #d1d5db;
        margin-bottom: 10px;
      }
      .buy-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .buy-dot {
        width: 9px;
        height: 9px;
        border-radius: 3px;
        display: inline-block;
        flex-shrink: 0;
      }
      .buy-chart-wrap {
        position: relative;
        height: 205px;
        width: 100%;
      }
      .buy-strip {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 5px;
        margin-top: 10px;
      }
      .buy-day-pill {
        background: #0d1017;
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

      /* Ajustes responsivos para móviles de 360px - 480px (Xiaomi Redmi 15C) */
      @media (max-width: 480px) {
        input, select, textarea {
          font-size: 16px !important;
        }
        main, .main-content, .app-container, .container {
          padding-left: 10px !important;
          padding-right: 10px !important;
          padding-bottom: 84px !important;
        }
        header, .topbar, .app-header {
          padding: 10px 12px !important;
          gap: 8px !important;
          flex-wrap: wrap !important;
        }
        .kpi-grid, .stats-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
        }
        .kpi-card {
          padding: 10px !important;
          min-width: 0 !important;
        }
        .kpi-value, .acc-metric-val {
          font-size: 0.98rem !important;
          word-break: break-word;
        }
        .accounts-grid, .cards-grid {
          grid-template-columns: 1fr !important;
          gap: 10px !important;
        }
        .acc-card {
          padding: 12px !important;
        }
        .acc-top {
          flex-wrap: wrap !important;
          gap: 6px !important;
        }
        .acc-top-right {
          width: 100%;
          justify-content: flex-end;
          flex-wrap: wrap;
        }
        .acc-amounts-3, .usd-sub-box {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 8px !important;
        }
        .acc-footer {
          flex-direction: column !important;
          align-items: flex-start !important;
          gap: 6px !important;
        }
        .buy-card-select {
          width: 100% !important;
          min-width: 0 !important;
        }
        .buy-chart-wrap {
          height: 175px;
        }
        .buy-strip {
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 4px;
        }
        .sim-grid-inputs {
          grid-template-columns: 1fr !important;
          gap: 8px !important;
        }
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
        .due-amount-stack {
          align-items: flex-start;
        }
        .table-wrapper, .tx-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        table {
          font-size: 0.78rem !important;
        }
        th, td {
          padding: 8px 6px !important;
        }
        dialog {
          width: 94vw !important;
          max-width: 94vw !important;
          margin: auto !important;
          padding: 14px !important;
          border-radius: 12px !important;
        }
        .modal-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .modal-actions .btn {
          flex: 1 1 45%;
          justify-content: center;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // Inyectar campos USD y Disponible Manual dentro de #formAccount si no existen en index.html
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
      <label for="accLimiteUSD">Límite de Crédito en Dólares ($ USD)</label>
      <input type="number" step="0.01" id="accLimiteUSD" placeholder="0.00 (0 = comparte límite en Q)">
    `;

    const manualAvailQField = document.createElement('div');
    manualAvailQField.className = 'form-group';
    manualAvailQField.id = 'fieldManualDispQ';
    manualAvailQField.innerHTML = `
      <label for="accManualDispQ">Disponible Manual según Banco (Q) <span style="color:#9ca3af;font-weight:400;">(opcional)</span></label>
      <input type="number" step="0.01" id="accManualDispQ" placeholder="Vacío = calcular automático">
    `;

    const manualAvailUsdField = document.createElement('div');
    manualAvailUsdField.className = 'form-group';
    manualAvailUsdField.id = 'fieldManualDispUSD';
    manualAvailUsdField.innerHTML = `
      <label for="accManualDispUSD">Disponible Manual según Banco ($ USD) <span style="color:#9ca3af;font-weight:400;">(opcional)</span></label>
      <input type="number" step="0.01" id="accManualDispUSD" placeholder="Vacío = calcular automático">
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

  // Contenedor del Gráfico de Días Óptimos para Comprar en Resumen
  const homeBlock = findCardBoxByHeadingText('Qué Tarjeta Pagar, Cuánto y Cobertura');
  if (homeBlock) {
    if (!document.getElementById('buyWindowChartMount') && homeBlock.parentElement) {
      const chartMount = document.createElement('div');
      chartMount.id = 'buyWindowChartMount';
      homeBlock.parentElement.insertBefore(chartMount, homeBlock);
    }
    if (!document.getElementById('homeSalaryCoverage')) {
      const covDiv = document.createElement('div');
      covDiv.id = 'homeSalaryCoverage';
      homeBlock.appendChild(covDiv);
    }
    if (!document.getElementById('homeDueContainer')) {
      const dueDiv = document.createElement('div');
      dueDiv.id = 'homeDueContainer';
      dueDiv.className = 'due-list';
      homeBlock.appendChild(dueDiv);
    }
  }

  // Contenedores en Por Pagar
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

function setTextSafe(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// =========================================================
// 3. ESTADO LOCAL, MIGRACIÓN V1 & COLA OFFLINE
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
  return { baseQuincena: 2000, tipoCambio: 7.75 };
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
    text.textContent = 'Sincronizado';
  }
}

// =========================================================
// 4. SINCRONIZACIÓN BIDIRECCIONAL OFFLINE-FIRST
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
// 5. UTILIDADES DE CONVERSIÓN, MONEDA Y FECHAS
// =========================================================
function toGTQ(monto, moneda = 'GTQ', tasaCustom = null) {
  const val = Number(monto || 0);
  if (moneda === 'USD') return val * (tasaCustom || settings.tipoCambio || 7.75);
  return val;
}

function toAccountCurrency(montoTx, monedaTx = 'GTQ', monedaCuenta = 'GTQ', tasaCustom = null) {
  const val = Number(montoTx || 0);
  const tasa = tasaCustom || settings.tipoCambio || 7.75;
  if (monedaTx === monedaCuenta) return val;
  if (monedaTx === 'USD' && monedaCuenta === 'GTQ') return val * tasa;
  if (monedaTx === 'GTQ' && monedaCuenta === 'USD') return val / tasa;
  return val;
}

function formatMoney(num, moneda = 'GTQ') {
  const prefix = moneda === 'USD' ? '$ ' : 'Q ';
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
// 6. MOTOR BANCARIO BIMONEDA (Q + USD + LÍMITE/DISPONIBLE MANUAL)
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
  const disponibleCalcUSD = limiteUSD > 0
    ? Math.max(0, limiteUSD - deudaTotalUSD)
    : Number((disponible / (settings.tipoCambio || 7.75)).toFixed(2));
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
    disponible,
    disponibleCalcQ,
    hasManualQ,
    limiteUSD,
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
// 6B. GRÁFICO VISUAL DE DÍAS ADECUADOS PARA COMPRAR (SEMÁFORO 30 DÍAS)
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
        <div style="font-size:0.66rem;opacity:0.9;">${tag}</div>
      </div>
    `;
  }).join('');

  mount.innerHTML = `
    <div class="buy-window-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:1rem;">Semáforo de Compra: Días Ideales vs. Días a Evitar (Próximos 30 días)</strong>
          <div class="due-date-meta">Altura = días sin intereses que obtienes si compras ese día · Hoy: <strong>${todayEval.diasPlazo} días de plazo</strong> (pagas ${formatHumanDate(todayEval.pagoQueAplica)})</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; width:100%;">
          <span class="status-tag ${statusPillClass}">${todayEval.statusText}</span>
          ${selectorHTML}
        </div>
      </div>

      <div class="buy-legend">
        <span class="buy-legend-item"><span class="buy-dot" style="background:#10b981;"></span><strong>Óptimo (45–55d):</strong> Justo tras el corte</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#3b82f6;"></span><strong>Normal (34–44d):</strong> Buen margen</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#f59e0b;"></span><strong>Precaución (29–33d):</strong> Cerca del corte</span>
        <span class="buy-legend-item"><span class="buy-dot" style="background:#ef4444;"></span><strong>Evitar (25–28d):</strong> Espera al día ${card.diaCorte}</span>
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
    if (idx === 0) return `HOY (${base})`;
    if (item.dateObj.getDate() === card.diaCorte) return `${base} ★CORTE`;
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
              return ` Plazo sin intereses: ${info.diasPlazo} días (Pagas hasta el ${formatHumanDate(info.pagoQueAplica)})`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { maxRotation: 45, minRotation: 0, autoSkip: true, maxTicksLimit: 10 }
        },
        y: {
          min: 20,
          max: 58,
          grid: { color: '#1f232d' },
          border: { display: false },
          title: { display: true, text: 'Días sin intereses', color: '#9ca3af' }
        }
      }
    }
  });
}

// =========================================================
// 7. SIMULADOR Y CUADRE REAL CON BANCA VIRTUAL (Q + USD + LÍMITE)
// =========================================================
let simState = {
  cardId: '',
  cortePasado: '0.00',
  postCorte: '0.00',
  pagado: '0.00',
  deudaUSD: '0.00',
  dispManualQ: '',
  sueldoSim: Number(settings.baseQuincena || 2000).toFixed(2)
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
      sueldoSim: Number(settings.baseQuincena || 2000).toFixed(2)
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
    sueldoSim: Number(settings.baseQuincena || 2000).toFixed(2)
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
    nombre: 'Tarjeta Simulada (Corte 8 / Pago 2)',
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
    : Number((disponibleSimulado / (settings.tipoCambio || 7.75)).toFixed(2));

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
        <div class="acc-metric-label">Debes Pagar Ahorita (${formatHumanDate(m.fechaPago)})</div>
        <div class="acc-metric-val mono text-amber">${formatMoney(netoAPagarAhora)}</div>
        <div class="due-date-meta">Faltan <strong>${m.diasParaPago} días</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Deuda en Dólares ($)</div>
        <div class="acc-metric-val mono text-blue">${formatMoney(realDeudaUSD, 'USD')}</div>
        <div class="due-date-meta">≈ ${formatMoney(toGTQ(realDeudaUSD, 'USD'))} · Disp: <strong>${formatMoney(dispUSDSimulado, 'USD')}</strong></div>
      </div>
      <div>
        <div class="acc-metric-label">Cobertura con Sueldo (${formatMoney(sueldoEvaluado)})</div>
        <div class="acc-metric-val mono ${diffSueldo >= 0 ? 'text-green' : 'text-red'}">
          ${diffSueldo >= 0 ? 'Sobra ' + formatMoney(diffSueldo) : 'Falta ' + formatMoney(Math.abs(diffSueldo))}
        </div>
        <div class="due-date-meta">Cubre el <strong>${pctSueldoCubre.toFixed(0)}%</strong> de este pago</div>
      </div>
      <div>
        <div class="acc-metric-label">Disponible Real en Tarjeta ${manualDispInput !== null && Number.isFinite(manualDispInput) ? '<span class="manual-badge">Manual</span>' : ''}</div>
        <div class="acc-metric-val mono text-green">${formatMoney(disponibleSimulado)}</div>
        <div class="due-date-meta">Límite: ${formatMoney(cc.limite)} ${m.limiteUSD > 0 ? `/ ${formatMoney(m.limiteUSD, 'USD')}` : ''}</div>
      </div>
    </div>

    <div class="sim-cycle-bar">
      <span>📅 Corte pasado: <strong>${formatHumanDate(m.corteAnterior)} → ${formatHumanDate(m.ultimoCorte)}</strong></span>
      <span>⏳ Próximo corte: <strong>${formatHumanDate(m.proximoCorte)}</strong> (en ${m.diasParaCorte}d)</span>
      <span class="status-tag ${m.diasFinanciamientoHoy >= 40 ? 'status-good' : 'status-blue'}">
        Regla 50 días: si compras hoy tienes <strong>${m.diasFinanciamientoHoy} días</strong> para pagar (${formatHumanDate(m.fechaPagoSiguiente)})
      </span>
    </div>

    <div class="sim-actions">
      <div class="due-date-meta">
        ${creditCards.length === 0
          ? 'Crea tu tarjeta en "Tarjetas y Cuentas" para poder guardar este cuadre en tu cuenta real.'
          : (hayDiferencia
              ? `Diferencia vs. app: Corte ${deltaCorte >= 0 ? '+' : ''}${formatMoney(deltaCorte)} · Post-corte ${deltaPost >= 0 ? '+' : ''}${formatMoney(deltaPost)} · Pagos ${deltaPago >= 0 ? '+' : ''}${formatMoney(deltaPago)}${changedManualDisp ? ' · Disponible manual actualizado' : ''}`
              : '✓ Los montos simulados ya coinciden exactamente con tu tarjeta real.')}
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="resetSimulatorToReal()">Restaurar valores</button>
        ${creditCards.length > 0
          ? `<button type="button" class="btn btn-primary btn-sm" onclick="applySimulationToRealAccount()">Aplicar este Cuadre a ${cc.nombre}</button>`
          : `<button type="button" class="btn btn-primary btn-sm" onclick="openAccountModal()">+ Crear Tarjeta Real</button>`}
      </div>
    </div>
  `;
}

window.resetSimulatorToReal = function () {
  initSimulatorDefaults(simState.cardId);
  renderSimulator();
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
    alert('No hay diferencias que aplicar; tu tarjeta ya tiene exactamente esos montos.');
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
        id: txId,
        tipo: 'gasto',
        monto: deltaCorte,
        moneda: 'GTQ',
        tasaCambio: settings.tipoCambio,
        cuentaId: cc.id,
        tarjetaDestinoId: null,
        categoria: 'Compras / Otros',
        fecha: fechaCorteISO,
        nota: `[Cuadre Real] Ajuste corte ${formatHumanDate(m.ultimoCorte)}`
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
        id: txId,
        tipo: 'pago_tarjeta',
        monto: abonoMonto,
        moneda: 'GTQ',
        tasaCambio: settings.tipoCambio,
        cuentaId: origenId,
        tarjetaDestinoId: cc.id,
        categoria: null,
        fecha: fechaCorteISO,
        nota: `[Cuadre Real] Ajuste saldo cortado ${cc.nombre}`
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
        id: txId,
        tipo: 'gasto',
        monto: deltaPost,
        moneda: 'GTQ',
        tasaCambio: settings.tipoCambio,
        cuentaId: cc.id,
        tarjetaDestinoId: null,
        categoria: 'Compras / Otros',
        fecha: fechaHoyISO,
        nota: `[Cuadre Real] Ajuste post-corte ${cc.nombre}`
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
        id: txId,
        tipo: 'pago_tarjeta',
        monto: abonoMonto,
        moneda: 'GTQ',
        tasaCambio: settings.tipoCambio,
        cuentaId: origenId,
        tarjetaDestinoId: cc.id,
        categoria: null,
        fecha: fechaHoyISO,
        nota: `[Cuadre Real] Ajuste excedente post-corte ${cc.nombre}`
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
      id: txId,
      tipo: 'pago_tarjeta',
      monto: deltaPago,
      moneda: 'GTQ',
      tasaCambio: settings.tipoCambio,
      cuentaId: origenId,
      tarjetaDestinoId: cc.id,
      categoria: null,
      fecha: fechaHoyISO,
      nota: `[Cuadre Real] Pago registrado ${cc.nombre}`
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
  alert(`¡Listo! Se aplicó el cuadre real a ${cc.nombre} y se sincronizó.`);
};

function renderSimulator() {
  const mount = document.getElementById('simulatorMountPoint');
  if (!mount) return;

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  if (!simState.cardId || (creditCards.length > 0 && !creditCards.some(c => c.id === simState.cardId))) {
    initSimulatorDefaults(creditCards[0]?.id || null);
  }
  if (!simState.sueldoSim) {
    simState.sueldoSim = Number(settings.baseQuincena || 2000).toFixed(2);
  }

  const optionsHTML = creditCards.length > 0
    ? creditCards.map(c => `<option value="${c.id}" ${c.id === simState.cardId ? 'selected' : ''}>${c.nombre}</option>`).join('')
    : `<option value="sim-temp">Simulación General (Corte 8 / Pago 2)</option>`;

  mount.innerHTML = `
    <div class="sim-card">
      <div class="sim-header">
        <div>
          <strong style="font-size:1rem;">Simulador y Cuadre Real (Banca Virtual · Q y $)</strong>
          <div class="due-date-meta">Ingresa lo que ves en tu banco (corte en Q, deuda en $ y disponible manual) para cuadrar tu tarjeta real</div>
        </div>
        <span class="status-tag status-good">Modo Simulación en Vivo</span>
      </div>

      <div class="sim-grid-inputs">
        <div class="sim-field">
          <label>Tarjeta a Simular / Cuadrar</label>
          <select id="simCardSelect" onchange="onSimCardChange(this.value)">${optionsHTML}</select>
        </div>
        <div class="sim-field">
          <label>Corte Pasado / Por Pagar (Q)</label>
          <input type="number" step="0.01" id="simCortePasado" value="${simState.cortePasado}" oninput="recalcSimulator()" placeholder="Ej. 1899.02">
        </div>
        <div class="sim-field">
          <label>Cargado Post-Corte Actual (Q)</label>
          <input type="number" step="0.01" id="simPostCorte" value="${simState.postCorte}" oninput="recalcSimulator()" placeholder="Ej. 450.00">
        </div>
        <div class="sim-field">
          <label>Ya Pagado / Abonado (Q)</label>
          <input type="number" step="0.01" id="simPagado" value="${simState.pagado}" oninput="recalcSimulator()" placeholder="Ej. 0.00">
        </div>
        <div class="sim-field">
          <label>Deuda Actual en Dólares ($)</label>
          <input type="number" step="0.01" id="simDeudaUSD" value="${simState.deudaUSD}" oninput="recalcSimulator()" placeholder="Ej. 45.00">
        </div>
        <div class="sim-field">
          <label>Disponible Manual Banco (Q)</label>
          <input type="number" step="0.01" id="simDispManualQ" value="${simState.dispManualQ}" oninput="recalcSimulator()" placeholder="Vacío = automático">
        </div>
        <div class="sim-field">
          <label>Sueldo Disponible Simulado (Q)</label>
          <input type="number" step="0.01" id="simSueldo" value="${simState.sueldoSim}" oninput="recalcSimulator()" placeholder="Ej. 2000.00">
        </div>
      </div>

      <div id="simOutputArea"></div>
    </div>
  `;

  updateSimulatorOutput();
}

// =========================================================
// 8. AGENDA DE TARJETAS A PAGAR Y COBERTURA CON SUELDO
// =========================================================
function buildDueSchedule() {
  const activeItems = [];
  const futureItems = [];
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));

  state.accounts.filter(a => a.tipo === 'credito').forEach(cc => {
    const m = getCardCycleMetrics(cc);

    if (m.saldoAlCorte > 0) {
      const usdPart = m.saldoAlCorteUSD > 0 ? ` (incluye ${formatMoney(m.saldoAlCorteUSD, 'USD')})` : '';
      activeItems.push({
        kind: 'tarjeta',
        id: cc.id,
        title: cc.nombre,
        subtitle: `Cortó el ${formatHumanDate(m.ultimoCorte)} · Pagar antes del ${formatHumanDate(m.fechaPago)} (en ${m.diasParaPago} días)${usdPart}`,
        extraNote: m.paraDespues > 0
          ? `+ ${formatMoney(m.paraDespues)} post-corte (para ${formatHumanDate(m.fechaPagoSiguiente)})`
          : `Disponible tarjeta: ${formatMoney(m.disponible)}`,
        dateObj: m.fechaPago,
        daysLeft: m.diasParaPago,
        amountQ: m.saldoAlCorte,
        displayAmount: formatMoney(m.saldoAlCorte, 'GTQ')
      });
    }

    if (m.paraDespues > 0) {
      const daysToNextPay = Math.ceil((m.fechaPagoSiguiente - today) / (1000 * 60 * 60 * 24));
      const usdPost = m.paraDespuesUSD > 0 ? ` · Incluye ${formatMoney(m.paraDespuesUSD, 'USD')}` : '';
      futureItems.push({
        kind: 'tarjeta_futura',
        id: cc.id,
        title: `${cc.nombre} (Ciclo actual post-corte)`,
        subtitle: `Corta el ${formatHumanDate(m.proximoCorte)} · Se paga el ${formatHumanDate(m.fechaPagoSiguiente)} (en ${daysToNextPay} días)${usdPost}`,
        extraNote: `Plazo hoy: ${m.diasFinanciamientoHoy} días sin intereses`,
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
        subtitle: `Gasto fijo · Abonado ${formatMoney(f.montoAbonado, f.moneda)} de ${formatMoney(f.montoObjetivo, f.moneda)}`,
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
        subtitle: `Cargo automático en ${accMap[auto.cuentaId] || 'Cuenta'}`,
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
  const totalCardsDueQ = activeItems
    .filter(i => i.kind === 'tarjeta')
    .reduce((acc, item) => acc + item.amountQ, 0);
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
  switchView('viewPagos');
  renderSimulator();
};

// =========================================================
// 9. CÁLCULO QUINCENAL (15 Y 30 · SUELDO)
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
  let gastadoQuincena = 0;

  state.transactions.forEach(tx => {
    const txDate = new Date(tx.fecha + 'T00:00:00');
    if (tx.tipo === 'gasto' && txDate >= startQuincena && txDate <= endQuincena) {
      gastadoQuincena += toGTQ(tx.monto, tx.moneda, tx.tasaCambio);
    }
  });

  const base = Number(settings.baseQuincena || 2000);
  const restante = base - gastadoQuincena;
  const pct = base > 0 ? (gastadoQuincena / base) * 100 : 0;
  const diarioSugerido = Math.max(0, restante / diasRestantes);

  return { startQuincena, endQuincena, diasRestantes, base, gastadoQuincena, restante, pct, diarioSugerido };
}

// =========================================================
// 10. MOTOR DE CONSEJOS Y ALERTAS DE TOPE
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
    const msg = `Te pasaste por ${formatMoney(Math.abs(qm.restante))} de tu sueldo quincenal de ${formatMoney(qm.base)}.`;
    insights.push({ level: 'danger', title: 'Exceso sobre sueldo quincenal', desc: msg });
    notifications.push(msg);
  } else if (qm.pct >= 80) {
    insights.push({
      level: 'warn',
      title: `Quincena al ${qm.pct.toFixed(0)}% de consumo`,
      desc: `Te quedan ${formatMoney(qm.restante)} para los próximos ${qm.diasRestantes} días (máximo ${formatMoney(qm.diarioSugerido)}/día).`
    });
  } else {
    insights.push({
      level: 'good',
      title: `Ritmo quincenal saludable (${qm.pct.toFixed(0)}% usado)`,
      desc: `Dispones de ${formatMoney(qm.restante)} hasta el próximo pago (${formatISO(qm.endQuincena)}). Puedes gastar hasta ${formatMoney(qm.diarioSugerido)} diarios.`
    });
  }

  state.accounts.forEach(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';
      totalLiquidez += toGTQ(bal, mon);
      if (mon === 'USD') totalLiquidezUSD += bal;

      if (acc.limiteAlerta > 0 && bal <= acc.limiteAlerta) {
        const msg = `${acc.nombre}: Tu saldo (${formatMoney(bal, mon)}) bajó del mínimo estipulado de ${formatMoney(acc.limiteAlerta, mon)}.`;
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
          const msg = `${acc.nombre}: Alcanzaste tu tope estipulado (${formatMoney(gastoCiclo)} / ${formatMoney(acc.limiteAlerta)}).`;
          insights.push({ level: 'danger', title: `Tope de gasto alcanzado · ${acc.nombre}`, desc: msg });
          notifications.push(msg);
        } else if (gastoCiclo >= acc.limiteAlerta * 0.8) {
          insights.push({
            level: 'warn',
            title: `Cerca de tu tope en ${acc.nombre}`,
            desc: `Llevas ${formatMoney(gastoCiclo)} de tu límite personal de ${formatMoney(acc.limiteAlerta)}.`
          });
        }
      }

      if (m.saldoAlCorte > 0 && m.diasParaPago >= 0 && m.diasParaPago <= 7) {
        const msg = `${acc.nombre}: Pagar ${formatMoney(m.saldoAlCorte)} en ${m.diasParaPago === 0 ? 'HOY' : m.diasParaPago + ' días'} (${formatHumanDate(m.fechaPago)}).`;
        insights.push({ level: 'danger', title: `Pago próximo · ${acc.nombre}`, desc: msg });
        notifications.push(msg);
      }

      if (m.biAdvice.status === 'optimal') {
        insights.push({
          level: 'good',
          title: `Buen momento para usar ${acc.nombre}`,
          desc: `${m.biAdvice.detail} Tienes ${formatMoney(m.disponible)} (${formatMoney(m.disponibleUSD, 'USD')}) disponibles.`
        });
      } else if (m.biAdvice.status === 'wait') {
        insights.push({
          level: 'warn',
          title: `Evita tarjetear hoy en ${acc.nombre}`,
          desc: m.biAdvice.detail
        });
      }
    }
  });

  if (totalPorPagar > totalLiquidez && totalPorPagar > 0) {
    insights.push({
      level: 'danger',
      title: 'Liquidez insuficiente para los cortes actuales',
      desc: `Debes pagar ${formatMoney(totalPorPagar)} en tarjetas, pero tienes ${formatMoney(totalLiquidez)} en débito/efectivo.`
    });
  }

  return { insights, notifications, totalLiquidez, totalLiquidezUSD, totalPorPagar, totalParaDespues };
}

// =========================================================
// 11. PAGOS AUTOMÁTICOS RECURRENTES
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
        id: txId,
        tipo: 'gasto',
        monto: plan.montoCuota,
        moneda: plan.moneda,
        tasa_cambio: settings.tipoCambio,
        cuenta_id: plan.cuentaId,
        categoria: 'Suscripciones / Tech',
        fecha: fechaCobro,
        nota: `[Auto] ${plan.nombre}`
      });

      enqueueOperation(T_CUOTAS, 'upsert', {
        id: plan.id,
        tipo_plan: plan.tipoPlan,
        nombre: plan.nombre,
        cuenta_id: plan.cuentaId,
        moneda: plan.moneda,
        monto_total: plan.montoTotal,
        monto_cuota: plan.montoCuota,
        cuotas_totales: plan.cuotasTotales,
        cuotas_pagadas: plan.cuotasPagadas,
        dia_cobro: plan.diaCobro,
        ultimo_mes_aplicado: currentMonthKey
      });
    }
  });

  if (appliedCount > 0) {
    saveCache();
    renderAll();
  }
  if (manualTrigger) {
    alert(appliedCount > 0
      ? `Se aplicaron ${appliedCount} cobro(s) automático(s) del mes.`
      : 'Todos los pagos automáticos hasta el día de hoy ya están al día.');
  }
}

// =========================================================
// 12. RENDERIZADO DE VISTAS, SUELDO, DÓLARES Y GRÁFICAS
// =========================================================
let categoryChartInstance = null;
let dailyChartInstance = null;

function renderSalaryCoverageHTML(totalDueQ, totalFutureQ) {
  const sueldo = Number(settings.baseQuincena || 2000);
  const diff = sueldo - totalDueQ;
  const pctSalaryUsed = sueldo > 0 ? (totalDueQ / sueldo) * 100 : 0;
  const pctCovered = totalDueQ > 0 ? Math.min(100, (sueldo / totalDueQ) * 100) : 100;

  let statusTag = '';
  let barClass = 'good';

  if (totalDueQ === 0) {
    statusTag = `<span class="status-tag status-good">Sin cortes venciendo ahorita · Sueldo 100% libre</span>`;
  } else if (diff >= 0) {
    statusTag = `<span class="status-tag status-good">Tu sueldo cubre el 100% · Te sobran ${formatMoney(diff)}</span>`;
    barClass = pctSalaryUsed >= 80 ? 'warn' : 'good';
  } else {
    statusTag = `<span class="status-tag status-danger">Tu sueldo cubre el ${pctCovered.toFixed(0)}% · Te faltan ${formatMoney(Math.abs(diff))}</span>`;
    barClass = 'danger';
  }

  return `
    <div class="salary-cov-box">
      <div class="acc-footer" style="margin-bottom:8px;">
        <strong>Cobertura Real con tu Sueldo (${formatMoney(sueldo)})</strong>
        ${statusTag}
      </div>
      <div class="salary-cov-grid">
        <div>
          <div class="acc-metric-label">Tu Sueldo Configurado</div>
          <div class="acc-metric-val mono text-green">${formatMoney(sueldo)}</div>
        </div>
        <div>
          <div class="acc-metric-label">A Pagar en este Corte</div>
          <div class="acc-metric-val mono text-amber">${formatMoney(totalDueQ)}</div>
        </div>
        <div>
          <div class="acc-metric-label">Post-Corte (Próx. Ciclo)</div>
          <div class="acc-metric-val mono">${formatMoney(totalFutureQ)}</div>
        </div>
        <div>
          <div class="acc-metric-label">${diff >= 0 ? 'Te Sobra del Sueldo' : 'Te Falta Cubrir'}</div>
          <div class="acc-metric-val mono ${diff >= 0 ? 'text-green' : 'text-red'}">${formatMoney(Math.abs(diff))}</div>
        </div>
      </div>
      <div class="progress-track" style="height:7px; margin-top:10px;">
        <div class="progress-fill ${barClass}" style="width:${Math.min(100, pctSalaryUsed)}%"></div>
      </div>
      <div class="acc-footer" style="margin-top:6px;">
        <span>Porcentaje de tu sueldo comprometido en este pago</span>
        <span class="mono">${pctSalaryUsed.toFixed(0)}% del sueldo</span>
      </div>
    </div>
  `;
}

function renderDueItemRow(item, includeActionBtn = true) {
  const urgencyClass = item.daysLeft <= 3 ? 'urgent' : (item.daysLeft <= 7 ? 'soon' : 'normal');
  const tagClass = item.daysLeft <= 3 ? 'status-danger' : (item.daysLeft <= 7 ? 'status-warn' : 'status-blue');
  const daysText = item.daysLeft < 0
    ? `Venció hace ${Math.abs(item.daysLeft)}d`
    : (item.daysLeft === 0 ? 'Vence HOY' : `En ${item.daysLeft}d`);

  const typeLabel = item.kind === 'tarjeta' ? 'TARJETA CORTADA'
    : (item.kind === 'fijo' ? 'GASTO FIJO'
    : (item.kind === 'automatico' ? 'AUTOMÁTICO' : 'POST-CORTE'));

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
          ${item.extraNote ? `<span class="due-sub-amt mono">${item.extraNote}</span>` : ''}
        </div>
        <div style="display:flex; gap:6px;">${actionBtn}</div>
      </div>
    </div>
  `;
}

function renderDueSections() {
  ensureExtraStylesAndContainers();
  renderBuyWindowChartSection();
  renderSimulator();

  const { activeItems, futureItems, totalActiveQ, totalFutureQ } = buildDueSchedule();

  setTextSafe('navPagosBadge', activeItems.length + futureItems.length);
  setTextSafe('pagosTotalActivoBadge', `Total: ${formatMoney(totalActiveQ)}`);

  const covHTML = renderSalaryCoverageHTML(totalActiveQ, totalFutureQ);
  const homeCovEl = document.getElementById('homeSalaryCoverage');
  const pagosCovEl = document.getElementById('pagosSalaryCoverage');
  if (homeCovEl) homeCovEl.innerHTML = covHTML;
  if (pagosCovEl) pagosCovEl.innerHTML = covHTML;

  const homeEl = document.getElementById('homeDueContainer');
  if (homeEl) {
    const combinedHome = [...activeItems, ...futureItems];
    if (combinedHome.length === 0) {
      homeEl.innerHTML = `<div class="empty-state" style="padding:14px;">No tienes montos cargados pendientes en tus tarjetas.</div>`;
    } else {
      homeEl.innerHTML = combinedHome.map(item => renderDueItemRow(item, true)).join('');
    }
  }

  const fullEl = document.getElementById('fullDueContainer');
  if (fullEl) {
    if (activeItems.length === 0) {
      fullEl.innerHTML = `<div class="empty-state" style="padding:14px;">No hay tarjetas con saldo ya cortado para este vencimiento. Usa el <strong>Simulador y Cuadre Real</strong> arriba para ingresar el monto exacto de tu estado de cuenta.</div>`;
    } else {
      fullEl.innerHTML = activeItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }

  const futureEl = document.getElementById('futureDueContainer');
  if (futureEl) {
    if (futureItems.length === 0) {
      futureEl.innerHTML = `<div class="empty-state" style="padding:14px;">Sin consumos post-corte acumulados todavía.</div>`;
    } else {
      futureEl.innerHTML = futureItems.map(item => renderDueItemRow(item, true)).join('');
    }
  }
}

function renderAll() {
  ensureExtraStylesAndContainers();
  setTextSafe('headerRateLabel', Number(settings.tipoCambio).toFixed(2));
  setTextSafe('headerQuincenaLabel', formatMoney(settings.baseQuincena));

  const analysis = generateInsightsAndAlerts();
  setTextSafe('navAlertBadge', analysis.notifications.length);

  let totalDeuda = 0;
  let totalDeudaUSD = 0;
  let totalLimite = 0;
  let nextDueText = 'Sin pagos urgentes';

  const creditCards = state.accounts.filter(a => a.tipo === 'credito');
  creditCards.forEach(cc => {
    const m = getCardCycleMetrics(cc);
    totalDeuda += m.deudaTotalLimite;
    totalDeudaUSD += m.deudaTotalUSD;
    totalLimite += cc.limite;
  });

  const cardsWithDue = creditCards
    .map(cc => ({ cc, m: getCardCycleMetrics(cc) }))
    .filter(x => x.m.saldoAlCorte > 0)
    .sort((a, b) => a.m.diasParaPago - b.m.diasParaPago);

  if (cardsWithDue.length > 0) {
    const first = cardsWithDue[0];
    nextDueText = `${first.cc.nombre}: ${formatMoney(first.m.saldoAlCorte)} en ${first.m.diasParaPago}d`;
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

  const globalUtil = totalLimite > 0 ? ((totalDeuda / totalLimite) * 100).toFixed(1) : '0.0';

  setTextSafe('kpiLiquidez', formatMoney(analysis.totalLiquidez));
  const kpiLiqEl = document.getElementById('kpiLiquidez');
  if (kpiLiqEl && kpiLiqEl.parentElement) {
    let subLiq = kpiLiqEl.parentElement.querySelector('.kpi-usd-sub');
    if (!subLiq) {
      subLiq = document.createElement('div');
      subLiq.className = 'kpi-sub mono kpi-usd-sub';
      kpiLiqEl.parentElement.appendChild(subLiq);
    }
    subLiq.textContent = analysis.totalLiquidezUSD > 0
      ? `Incluye ${formatMoney(analysis.totalLiquidezUSD, 'USD')} en dólares`
      : 'Efectivo y cuentas débito';
  }

  setTextSafe('kpiPorPagar', formatMoney(analysis.totalPorPagar));
  setTextSafe('kpiProximoVencimiento', nextDueText);
  setTextSafe('kpiParaDespues', formatMoney(analysis.totalParaDespues));
  setTextSafe('kpiDeudaTotal', formatMoney(totalDeuda));
  setTextSafe(
    'kpiUtilizacion',
    totalDeudaUSD > 0
      ? `Utilización: ${globalUtil}% · Deuda $: ${formatMoney(totalDeudaUSD, 'USD')}`
      : `Utilización global: ${globalUtil}%`
  );

  const qm = getQuincenaMetrics();
  setTextSafe('quincenaPeriodoLabel', `${formatISO(qm.startQuincena)} al ${formatISO(qm.endQuincena)}`);
  setTextSafe('quincenaDiasBadge', `Faltan ${qm.diasRestantes}d para pago`);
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

  setTextSafe('qRitmoText', `Sugerido: ${formatMoney(qm.diarioSugerido)} / día`);
  setTextSafe('qPctText', `${qm.pct.toFixed(0)}% usado`);

  renderDueSections();
  renderAccounts();
  renderCuotas();
  renderFijos();
  populateSelects();
  renderTransactionsTable();
  renderInsights(analysis.insights);
  renderCharts();
}

function renderAccounts() {
  const container = document.getElementById('accountsContainer');
  if (!container) return;

  if (state.accounts.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>No hay cuentas ni tarjetas creadas todavía.</p><button class="btn btn-secondary" onclick="openAccountModal()">+ Agregar mi primera cuenta</button></div>`;
    return;
  }

  container.innerHTML = state.accounts.map(acc => {
    if (acc.tipo !== 'credito') {
      const bal = getLiquidBalance(acc);
      const mon = acc.moneda || 'GTQ';
      const eqInfo = mon === 'USD'
        ? `<div class="acc-metric-label">Equivalente: <strong class="mono">${formatMoney(toGTQ(bal, 'USD'))}</strong></div>`
        : `<div class="acc-metric-label">Equivalente: <strong class="mono">${formatMoney(bal / (settings.tipoCambio || 7.75), 'USD')}</strong></div>`;

      return `
        <div class="acc-card">
          <div class="acc-top">
            <div>
              <div class="acc-name">${acc.nombre}</div>
              <div class="acc-metric-label">${acc.limiteAlerta > 0 ? 'Alerta mínimo: ' + formatMoney(acc.limiteAlerta, mon) : 'Sin mínimo estipulado'}</div>
            </div>
            <div class="acc-top-right">
              <span class="acc-type-pill">${acc.tipo.toUpperCase()} · ${mon}</span>
              <button class="icon-btn" onclick="openAccountModal('${acc.id}')" title="Editar">✎</button>
              <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
            </div>
          </div>
          <div class="acc-amounts">
            <div>
              <div class="acc-metric-label">Disponible Actual (${mon})</div>
              <div class="acc-metric-val mono text-green">${formatMoney(bal, mon)}</div>
              ${eqInfo}
            </div>
            <div>
              <div class="acc-metric-label">Saldo Base</div>
              <div class="acc-metric-val mono">${formatMoney(acc.saldoInicial, mon)}</div>
            </div>
          </div>
          <div class="acc-footer">
            <span>Liquidez inmediata (${mon})</span>
            <span class="status-tag status-good">Activa</span>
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

    const showUsdSection = m.limiteUSD > 0 || m.deudaTotalUSD > 0 || m.hasManualUSD;
    const usdSectionHTML = showUsdSection ? `
      <div class="usd-sub-box">
        <div>
          <div class="acc-metric-label">Deuda Dólares</div>
          <div class="acc-metric-val mono text-blue" style="font-size:0.9rem;">${formatMoney(m.deudaTotalUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Disp. Dólares ${m.hasManualUSD ? '<span class="manual-badge">M</span>' : ''}</div>
          <div class="acc-metric-val mono text-green" style="font-size:0.9rem;">${formatMoney(m.disponibleUSD, 'USD')}</div>
        </div>
        <div>
          <div class="acc-metric-label">Límite Dólares</div>
          <div class="acc-metric-val mono" style="font-size:0.9rem;">${m.limiteUSD > 0 ? formatMoney(m.limiteUSD, 'USD') : 'Compartido'}</div>
        </div>
      </div>
    ` : '';

    return `
      <div class="acc-card ${cardStateClass}">
        <div class="acc-top">
          <div>
            <div class="acc-name">${acc.nombre}</div>
            <div class="acc-metric-label">Corte día ${acc.diaCorte} · Pago día ${acc.diaPago} · Límite: <strong class="mono">${formatMoney(acc.limite)}</strong></div>
          </div>
          <div class="acc-top-right">
            <span class="acc-type-pill">CRÉDITO</span>
            <button class="btn btn-ghost btn-sm" onclick="openAccountModal('${acc.id}')" title="Editar límite o disponible manual">Límite / Disp.</button>
            <button class="icon-btn" onclick="loadCardIntoSimulator('${acc.id}')" title="Simular / Cuadrar">⇄</button>
            <button class="icon-btn del" onclick="deleteAccount('${acc.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts-3">
          <div>
            <div class="acc-metric-label">Pagar Ahorita</div>
            <div class="acc-metric-val mono ${m.saldoAlCorte > 0 ? 'text-amber' : ''}">${formatMoney(m.saldoAlCorte)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Para Después</div>
            <div class="acc-metric-val mono">${formatMoney(m.paraDespues)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Visacuotas/Mes</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(m.vc.cuotaMensualQ)}</div>
          </div>
        </div>

        ${usdSectionHTML}

        <div>
          <div class="acc-footer" style="margin-bottom:4px;">
            <span>Disponible real: <strong class="mono text-green">${formatMoney(m.disponible)}</strong>${m.hasManualQ ? '<span class="manual-badge">Manual banco</span>' : ''}</span>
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
    summaryEl.innerHTML = `<span class="panel-meta">Agrega una tarjeta de crédito para ver su resumen de Visacuotas.</span>`;
  } else {
    summaryEl.innerHTML = creditCards.map(cc => {
      const vc = getCardVisacuotasMetrics(cc.id);
      return `
        <div class="vc-pill">
          <strong>${cc.nombre}:</strong>
          <span class="mono text-blue">${formatMoney(vc.cuotaMensualQ)}/mes</span>
          <span class="panel-meta">(Pendiente total: <span class="mono">${formatMoney(vc.saldoPendienteTotalQ)}</span>)</span>
        </div>
      `;
    }).join('');
  }

  if (state.cuotas.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>No tienes Visacuotas ni cobros automáticos registrados.</p><button class="btn btn-secondary" onclick="openCuotaModal()">+ Agregar Visacuota o Automático</button></div>`;
    return;
  }

  container.innerHTML = state.cuotas.map(c => {
    const isVC = c.tipoPlan === 'visacuota';
    const restantes = Math.max(0, c.cuotasTotales - c.cuotasPagadas);
    const saldoPendiente = c.montoCuota * restantes;
    const pct = c.cuotasTotales > 0 ? (c.cuotasPagadas / c.cuotasTotales) * 100 : 0;

    return `
      <div class="acc-card">
        <div class="acc-top">
          <div>
            <div class="acc-name">${c.nombre}</div>
            <div class="acc-metric-label">${accMap[c.cuentaId] || 'Cuenta'} · Cobro día ${c.diaCobro}</div>
          </div>
          <div class="acc-top-right">
            <span class="acc-type-pill">${isVC ? 'VISACUOTA' : 'AUTO'}</span>
            <button class="icon-btn" onclick="openCuotaModal('${c.id}')" title="Editar">✎</button>
            <button class="icon-btn del" onclick="deleteCuota('${c.id}')" title="Eliminar">✕</button>
          </div>
        </div>

        <div class="acc-amounts">
          <div>
            <div class="acc-metric-label">Cuota Mensual</div>
            <div class="acc-metric-val mono text-blue">${formatMoney(c.montoCuota, c.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">${isVC ? 'Saldo Restante' : 'Estado Mes'}</div>
            <div class="acc-metric-val mono">${isVC ? formatMoney(saldoPendiente, c.moneda) : 'Automático'}</div>
          </div>
        </div>

        ${isVC ? `
          <div>
            <div class="acc-footer" style="margin-bottom:4px;">
              <span>Progreso: <strong>${c.cuotasPagadas}/${c.cuotasTotales} cuotas</strong></span>
              <button class="btn btn-ghost btn-sm" onclick="advanceVisacuota('${c.id}')">+1 Cuota Pagada</button>
            </div>
            <div class="progress-track">
              <div class="progress-fill good" style="width:${Math.min(100, pct)}%"></div>
            </div>
          </div>
        ` : `
          <div class="acc-footer">
            <span>Se carga cada día ${c.diaCobro} del mes</span>
            <span class="status-tag status-good">Activo</span>
          </div>
        `}
      </div>
    `;
  }).join('');
}

function renderFijos() {
  const container = document.getElementById('fijosContainer');
  if (!container) return;

  if (state.fijos.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>No has registrado gastos fijos (renta, luz, internet, universidad, etc.).</p><button class="btn btn-secondary" onclick="openFijoModal()">+ Agregar Gasto Fijo</button></div>`;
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
            <div class="acc-metric-label">Total Fijo</div>
            <div class="acc-metric-val mono">${formatMoney(f.montoObjetivo, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Abonado</div>
            <div class="acc-metric-val mono text-green">${formatMoney(f.montoAbonado, f.moneda)}</div>
          </div>
          <div>
            <div class="acc-metric-label">Hace Falta</div>
            <div class="acc-metric-val mono ${completado ? 'text-green' : 'text-amber'}">${formatMoney(falta, f.moneda)}</div>
          </div>
        </div>

        <div>
          <div class="progress-track">
            <div class="progress-fill ${completado ? 'good' : 'warn'}" style="width:${Math.min(100, pct)}%"></div>
          </div>
        </div>

        <div class="acc-footer">
          <span class="status-tag ${completado ? 'status-good' : 'status-warn'}">${completado ? 'Pagado al 100%' : pct.toFixed(0) + '% cubierto'}</span>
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
  const accMap = Object.fromEntries(state.accounts.map(a => [a.id, a.nombre]));

  const filtered = [...state.transactions]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .filter(tx => {
      if (fAcc !== 'ALL' && tx.cuentaId !== fAcc && tx.tarjetaDestinoId !== fAcc) return false;
      if (fType !== 'ALL' && tx.tipo !== fType) return false;
      return true;
    });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--text-muted);">Sin movimientos registrados.</td></tr>`;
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

    const eqQ = tx.moneda === 'USD' ? `<span class="tx-cat">≈ ${formatMoney(toGTQ(tx.monto, 'USD', tx.tasaCambio))}</span>` : '';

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
          ${eqQ}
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
// 13. MODALES DE CREACIÓN Y EDICIÓN + CRUD
// =========================================================
window.openTxModal = function (editId = null) {
  if (state.accounts.length === 0) {
    alert('Primero crea una cuenta o tarjeta.');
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
    alert('Primero crea una tarjeta o cuenta.');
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
    alert('Primero crea una cuenta o tarjeta para pagar desde ahí.');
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
};

window.deleteAccount = function (id) {
  if (!confirm('¿Eliminar esta cuenta y todos sus movimientos/cuotas asociados?')) return;
  state.accounts = state.accounts.filter(a => a.id !== id);
  state.transactions = state.transactions.filter(t => t.cuentaId !== id && t.tarjetaDestinoId !== id);
  state.cuotas = state.cuotas.filter(c => c.cuentaId !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_CUENTAS, 'delete', { id });
};

window.deleteCuota = function (id) {
  state.cuotas = state.cuotas.filter(c => c.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_CUOTAS, 'delete', { id });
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
};

window.deleteFijo = function (id) {
  state.fijos = state.fijos.filter(f => f.id !== id);
  saveCache();
  renderAll();
  enqueueOperation(T_FIJOS, 'delete', { id });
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
  setTextSafe('labelCuentaOrigen', isPay ? 'Pagar desde (Débito/Efectivo)' : 'Cuenta / Tarjeta');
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
    id,
    tipo,
    moneda,
    tasaCambio: settings.tipoCambio,
    monto,
    cuentaId,
    tarjetaDestinoId,
    categoria: categoria || 'Compras / Otros',
    fecha,
    nota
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

  enqueueOperation(T_MOVS, 'upsert', {
    id,
    tipo,
    monto,
    moneda,
    tasa_cambio: settings.tipoCambio,
    cuenta_id: cuentaId,
    tarjeta_destino_id: tarjetaDestinoId,
    categoria,
    fecha,
    nota
  });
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
    id,
    tipoPlan,
    nombre,
    cuentaId,
    moneda,
    montoTotal,
    montoCuota,
    cuotasTotales,
    cuotasPagadas,
    diaCobro,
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

  enqueueOperation(T_CUOTAS, 'upsert', {
    id,
    tipo_plan: tipoPlan,
    nombre,
    cuenta_id: cuentaId,
    moneda,
    monto_total: montoTotal,
    monto_cuota: montoCuota,
    cuotas_totales: cuotasTotales,
    cuotas_pagadas: cuotasPagadas,
    dia_cobro: diaCobro,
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

  enqueueOperation(T_FIJOS, 'upsert', {
    id,
    nombre,
    moneda,
    monto_objetivo: montoObjetivo,
    monto_abonado: montoAbonado,
    dia_vencimiento: diaVencimiento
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
    id: txId,
    tipo: 'gasto',
    moneda: f.moneda,
    tasaCambio: settings.tipoCambio,
    monto,
    cuentaId,
    tarjetaDestinoId: null,
    categoria: 'Gastos Fijos',
    fecha,
    nota: `Abono fijo: ${f.nombre}`
  });

  saveCache();
  document.getElementById('modalAbonoFijo').close();
  renderAll();

  enqueueOperation(T_FIJOS, 'upsert', {
    id: f.id,
    nombre: f.nombre,
    moneda: f.moneda,
    monto_objetivo: f.montoObjetivo,
    monto_abonado: f.montoAbonado,
    dia_vencimiento: f.diaVencimiento
  });

  enqueueOperation(T_MOVS, 'upsert', {
    id: txId,
    tipo: 'gasto',
    monto,
    moneda: f.moneda,
    tasa_cambio: settings.tipoCambio,
    cuenta_id: cuentaId,
    categoria: 'Gastos Fijos',
    fecha,
    nota: `Abono fijo: ${f.nombre}`
  });
});

bindEvent('formSettings', 'submit', e => {
  e.preventDefault();
  settings.baseQuincena = parseFloat(document.getElementById('cfgQuincena').value) || 2000;
  settings.tipoCambio = parseFloat(document.getElementById('cfgTipoCambio').value) || 7.75;
  saveSettings();
  simState.sueldoSim = settings.baseQuincena.toFixed(2);
  document.getElementById('modalSettings').close();
  renderAll();
});

// =========================================================
// 14. NAVEGACIÓN POR PESTAÑAS (DESKTOP Y MÓVIL)
// =========================================================
window.switchView = function (viewId) {
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  const target = document.getElementById(viewId);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-tab, .mob-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });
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
  if (!confirm('¿Reiniciar todos los abonos de gastos fijos a Q0.00 para iniciar un nuevo mes?')) return;
  state.fijos.forEach(f => {
    f.montoAbonado = 0;
    enqueueOperation(T_FIJOS, 'upsert', {
      id: f.id,
      nombre: f.nombre,
      moneda: f.moneda,
      monto_objetivo: f.montoObjetivo,
      monto_abonado: 0,
      dia_vencimiento: f.diaVencimiento
    });
  });
  saveCache();
  renderAll();
});

bindEvent('btnSettings', 'click', () => {
  const cfgQ = document.getElementById('cfgQuincena');
  const cfgTC = document.getElementById('cfgTipoCambio');
  if (cfgQ) cfgQ.value = settings.baseQuincena;
  if (cfgTC) cfgTC.value = settings.tipoCambio;
  const modal = document.getElementById('modalSettings');
  if (modal) modal.showModal();
});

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
    alert('Tu navegador no soporta notificaciones.');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    if (notifications.length === 0) {
      new Notification('LEDGER · Todo bajo control', { body: 'No tienes pagos urgentes ni topes excedidos.' });
    } else {
      notifications.forEach(msg => new Notification('LEDGER · Alerta', { body: msg }));
    }
  }
});

// =========================================================
// 15. SERVICE WORKER (SIN CACHÉ EN LOCALHOST) & INICIALIZACIÓN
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
      id: acc.id,
      nombre: acc.nombre,
      tipo: acc.tipo,
      saldo_inicial: acc.saldoInicial || 0,
      limite: acc.limite || 0,
      limite_usd: acc.limiteUSD || 0,
      disponible_manual_q: acc.disponibleManualQ ?? null,
      disponible_manual_usd: acc.disponibleManualUSD ?? null,
      dia_corte: acc.diaCorte || 8,
      dia_pago: acc.diaPago || 2,
      moneda: acc.moneda || 'GTQ',
      limite_alerta: acc.limiteAlerta || 0
    });
  });

  state.transactions.forEach(tx => {
    enqueueOperation(T_MOVS, 'upsert', {
      id: tx.id,
      tipo: tx.tipo,
      monto: tx.monto,
      moneda: tx.moneda || 'GTQ',
      tasa_cambio: tx.tasaCambio || settings.tipoCambio,
      cuenta_id: tx.cuentaId,
      tarjeta_destino_id: tx.tarjetaDestinoId || null,
      categoria: tx.categoria || 'Compras / Otros',
      fecha: tx.fecha,
      nota: tx.nota
    });
  });

  localStorage.removeItem('ledger_needs_v1_upload');
}