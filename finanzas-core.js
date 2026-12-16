// ============================================================================
// UTILIDADES DE FORMATO Y FECHAS (HORARIO LOCAL GUATEMALA UTC-6)
// ============================================================================

function parseMonto(valor) {
  if (typeof valor === 'number') return Number.isNaN(valor) ? 0 : valor;
  if (valor === null || valor === undefined || valor === '') return 0;
  const limpio = String(valor).replace(/[^0-9.-]+/g, '');
  const numero = parseFloat(limpio);
  return Number.isNaN(numero) ? 0 : numero;
}

function formatearMoneda(monto, simbolo = 'Q') {
  const num = parseMonto(monto);
  return `${simbolo} ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function obtenerHoyLocal() {
  const ahora = new Date();
  const offsetMs = ahora.getTimezoneOffset() * 60000;
  return new Date(ahora.getTime() - offsetMs).toISOString().split('T')[0];
}

function construirFechaSegura(anio, mesZeroBased, diaObjetivo) {
  const ultimoDiaDelMes = new Date(anio, mesZeroBased + 1, 0).getDate();
  const diaFinal = Math.min(diaObjetivo, ultimoDiaDelMes);
  return new Date(anio, mesZeroBased, diaFinal);
}

function calcularFechasCiclo(diaCorte, fechaReferencia = obtenerHoyLocal()) {
  const [anio, mes, dia] = fechaReferencia.split('-').map(Number);
  const corteNum = Number(diaCorte) || 1;

  let ultimoCorte;
  let proximoCorte;

  if (dia >= corteNum) {
    ultimoCorte = construirFechaSegura(anio, mes - 1, corteNum);
    proximoCorte = construirFechaSegura(anio, mes, corteNum);
  } else {
    ultimoCorte = construirFechaSegura(anio, mes - 2, corteNum);
    proximoCorte = construirFechaSegura(anio, mes - 1, corteNum);
  }

  return {
    ultimoCorteStr: ultimoCorte.toISOString().split('T')[0],
    proximoCorteStr: proximoCorte.toISOString().split('T')[0]
  };
}

// ============================================================================
// GUARDAR / EDITAR CUENTAS (CRÉDITO Y DÉBITO)
// ============================================================================

async function guardarCuenta(supabaseClient, datosForm) {
  const esDebito = datosForm.tipo === 'debito';

  const payload = {
    nombre: String(datosForm.nombre || '').trim(),
    tipo: esDebito ? 'debito' : 'credito',
    limite: esDebito ? 0 : parseMonto(datosForm.limite),
    saldo_debito: esDebito ? parseMonto(datosForm.saldo_debito) : 0,
    dia_corte: esDebito ? null : Number(datosForm.dia_corte),
    dia_pago: esDebito ? null : Number(datosForm.dia_pago),
    deuda_usd: esDebito ? 0 : parseMonto(datosForm.deuda_usd),
    saldo_ajustado:
      datosForm.saldo_ajustado !== undefined && datosForm.saldo_ajustado !== null && datosForm.saldo_ajustado !== ''
        ? parseMonto(datosForm.saldo_ajustado)
        : null,
    tipo_cambio: parseMonto(datosForm.tipo_cambio) || 7.75
  };

  let respuesta;
  if (datosForm.id) {
    respuesta = await supabaseClient
      .from('cuentas')
      .update(payload)
      .eq('id', datosForm.id)
      .select();
  } else {
    respuesta = await supabaseClient
      .from('cuentas')
      .insert([payload])
      .select();
  }

  if (respuesta.error) {
    console.error('Error de Supabase al guardar cuenta:', respuesta.error);
    alert(`Error al guardar cuenta: ${respuesta.error.message}`);
    return null;
  }

  return respuesta.data?.[0] || null;
}

// ============================================================================
// CÁLCULO DE RESUMEN POR TARJETA (PAGAR AHORITA, PARA DESPUÉS, DISPONIBLE)
// ============================================================================

function procesarResumenCuenta(cuenta, movimientosCuenta = []) {
  if (cuenta.tipo === 'debito') {
    const disponibleGTQ = parseMonto(cuenta.saldo_debito);
    return {
      esDebito: true,
      disponibleGTQ,
      disponibleFormateado: formatearMoneda(disponibleGTQ, 'Q')
    };
  }

  const { ultimoCorteStr, proximoCorteStr } = calcularFechasCiclo(cuenta.dia_corte);
  const tc = parseMonto(cuenta.tipo_cambio) || 7.75;

  const activos = movimientosCuenta.filter((m) => m.estado !== 'pagado');

  let pagarAhorita = 0;
  let paraDespues = 0;
  let visacuotas = 0;

  for (const mov of activos) {
    const montoBase = parseMonto(mov.monto);
    const montoGTQ = mov.moneda === 'USD' ? montoBase * tc : montoBase;

    if (mov.es_visacuota) {
      visacuotas += montoGTQ;
    } else if (mov.fecha <= ultimoCorteStr) {
      pagarAhorita += montoGTQ;
    } else {
      paraDespues += montoGTQ;
    }
  }

  const gastadoCalculado = pagarAhorita + paraDespues + visacuotas;
  const tieneAjuste =
    cuenta.saldo_ajustado !== null &&
    cuenta.saldo_ajustado !== undefined &&
    cuenta.saldo_ajustado !== '';

  const gastadoFinal = tieneAjuste ? parseMonto(cuenta.saldo_ajustado) : gastadoCalculado;
  const limiteGTQ = parseMonto(cuenta.limite);
  const disponibleGTQ = Math.max(0, limiteGTQ - gastadoFinal);
  const porcentajeUso = limiteGTQ > 0 ? Math.round((gastadoFinal / limiteGTQ) * 100) : 0;

  return {
    esDebito: false,
    pagarAhorita,
    paraDespues,
    visacuotas,
    gastadoFinal,
    disponibleGTQ,
    porcentajeUso,
    limiteUSD: limiteGTQ / tc,
    disponibleUSD: disponibleGTQ / tc,
    deudaUSD: parseMonto(cuenta.deuda_usd),
    ultimoCorteStr,
    proximoCorteStr,
    tieneAjuste
  };
}

// ============================================================================
// CARGAR SECCIÓN "PENDIENTES" Y LIQUIDAR CICLO
// ============================================================================

async function cargarPendientes(supabaseClient) {
  const { data, error } = await supabaseClient
    .from('movimientos')
    .select('*, cuentas(id, nombre, tipo, dia_corte)')
    .neq('estado', 'pagado')
    .order('fecha', { ascending: false });

  if (error) {
    console.error('Error cargando movimientos pendientes:', error);
    return [];
  }

  return data || [];
}

async function marcarCicloPagado(supabaseClient, cuentaId, ultimoCorteStr) {
  const { error } = await supabaseClient
    .from('movimientos')
    .update({ estado: 'pagado' })
    .eq('cuenta_id', cuentaId)
    .lte('fecha', ultimoCorteStr)
    .neq('estado', 'pagado');

  if (error) {
    console.error('Error al liquidar ciclo:', error);
    alert(`No se pudo liquidar el ciclo: ${error.message}`);
    return false;
  }

  return true;
}