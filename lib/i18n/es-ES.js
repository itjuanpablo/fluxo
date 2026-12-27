// Dicionário es-ES — español de España.
//
// Só o que MUDA em relação ao es-AR: o resto é espanhol comum aos dois e vem de
// lá. Ao criar uma frase nova em es-AR.js, ela aparece aqui automaticamente; se
// tiver voseo ou vocabulário argentino, scripts/testes/verificar-i18n.mjs falha
// até existir a versão da Espanha.
//
// Convenções:
//  · TUTEO: "arrastra", "elige", "revisa".
//  · resumen (tarjeta) → extracto · egreso → gasto · cuota → plazo ·
//    computadora → ordenador · respaldo → copia de seguridad · plata → dinero ·
//    cargar → añadir · promedio → media · acá → aquí · período → periodo

import esAR from './es-AR.js';

export default {
  ...esAR,

  'app.shortcut.expense': 'Añadir gasto',
  'app.shortcut.income': 'Añadir ingreso',

  'cat.food': 'Alimentación',
  'cat.housing': 'Vivienda',
  'cat.leisure': 'Ocio',
  'cat.financial': 'Finanzas',

  // ── importación ────────────────────────────────────────────────────────
  'import.dropzone': 'Arrastra aquí tus extractos bancarios y de tarjeta',
  'import.hintClick': 'haz clic para elegir',
  'import.undoConfirm': '¿Deshacer la importación de "{file}"? Se borrarán {n} movimientos.',
  'import.undoManual.one': '⚠️ {n} movimiento de este lote se editó a mano — al deshacer se pierde esa corrección, y no vuelve al reimportar el archivo.',
  'import.undoManual.other': '⚠️ {n} movimientos de este lote se editaron a mano — al deshacer se pierden esas correcciones, y no vuelven al reimportar el archivo.',
  'import.backupFailed': 'Falló la copia de seguridad automática ({msg}) — los movimientos se han guardado, pero SIN copia.',
  'import.batchSub': '{kind} · {inserted} nuevos, {skipped} omitidos · {at}',
  'import.err.empty': 'No he encontrado ningún movimiento en el archivo.',
  'import.err.unsupported': 'Formato no compatible: .{ext} (usa PDF, OFX o CSV)',
  'import.err.corrupt':
    'El texto de este PDF está dañado (la fuente tiene los caracteres mezclados — pasa en ' +
    'algunas exportaciones de bancos). Genera el PDF de nuevo desde la app o la web del banco; ' +
    'si sigue igual, conviértelo a CSV (columnas: fecha;descripcion;importe) e importa el CSV.',
  'import.err.unknownPdf':
    'No reconozco el formato de este PDF. Hoy Fluxo lee PDF de: Mercado Pago (cuenta y ' +
    'tarjeta), cuentas argentinas, Nubank (extracto) e Inter (Cuenta Global). Para los demás ' +
    'bancos, usa OFX o CSV — funcionan con cualquier banco y suelen traer escrito el signo ' +
    'del movimiento, algo que el PDF casi nunca trae.',
  'import.err.noColumns':
    'No he podido identificar las columnas de fecha e importe en este CSV. Cambia el encabezado a ' +
    'fecha;descripcion;importe o exporta en OFX.',
  'import.err.interGlobalNoBalance':
    'No he encontrado el saldo inicial ni los bloques de día en este extracto. Sin ellos no hay ' +
    'forma de comprobar el signo, e importar sería adivinar. Es mejor el CSV del mismo ' +
    'periodo, que trae Débito/Crédito escrito.',
  'import.err.nubankTotals':
    'Los ingresos y gastos leídos no coinciden con lo que declara el extracto ({problems}). ' +
    'No se ha importado nada. En este extracto el signo de cada movimiento viene del grupo en ' +
    'el que está, así que una diferencia suele significar que la mitad quedó con el signo ' +
    'invertido — importar sería registrar un ingreso donde hay un gasto.',
  'import.warn.nubankNoTotals':
    'Este extracto no declara los totales del periodo, así que la lectura no se ha podido ' +
    'comprobar con el propio documento.',
  'import.warn.csvOpeningClosing':
    'El archivo declara saldo inicial {opening} y final {closing} — diferencia de {expected} — ' +
    'pero los movimientos suman {sum}. Si exportaste solo una parte del periodo, es normal. ' +
    'Si exportaste todo, algún movimiento no se ha leído.',
  'import.warn.csvChain':
    'El saldo que declara el archivo no cuadra en {broken} de {total} líneas. La primera ' +
    'diferencia es {date} "{desc}": el saldo anterior más el importe darían {expected}, pero ' +
    'el archivo dice {declared}. Si exportaste una vista filtrada, es normal — faltan ' +
    'líneas en el archivo, no en la lectura. Si exportaste todo, revisa esos movimientos.',
  'import.err.resumenTotals':
    'Los totales de este extracto de tarjeta no coinciden con lo que declara el propio documento ' +
    '({problems}). No se ha importado nada — un extracto con una línea mal leída parece ' +
    'correcto en pantalla. Suele significar que ha cambiado el formato.',
  'import.err.resumenNoCycle':
    'No he encontrado la fecha de cierre de este extracto de tarjeta, y sin ella no se puede saber a qué ' +
    'mes pertenecen los movimientos. No se ha importado nada.',
  'import.warn.inferredYear':
    'Este extracto de tarjeta no trae el año en ninguna fecha. He supuesto {year}, a partir del cierre del ' +
    '{closing}. Si es de otro año, revisa las fechas antes de usarlo.',
  'import.warn.foreignSkipped':
    'Se han quedado fuera {n} compra(s) en dólares (US$ {total}): el extracto cobra el dólar en ' +
    'una columna aparte y no trae el tipo de cambio. Añádelas a mano si quieres verlas.',
  'import.warn.noTotals':
    'Este extracto de tarjeta no declara totales, así que no se ha podido comprobar la lectura con el ' +
    'propio documento.',
  'import.confidence.baixa': 'reconocido con baja confianza — revisa los importes',
  'bank.invoice': 'extracto de tarjeta',

  // ── comunes ────────────────────────────────────────────────────────────
  'common.empty': 'Todavía no hay nada aquí.',
  'common.error': 'Algo ha salido mal.',
  'common.noTx': 'No he encontrado ningún movimiento.',
  'common.amountPlaceholder': '0,00 {symbol}',

  'nav.cards': 'Tarjetas',
  'filter.allPeriod': 'Todo el periodo',
  'filter.onlyOut': 'Solo gastos',

  // ── panel ──────────────────────────────────────────────────────────────
  'dash.morning': 'Buenos días',
  'dash.namePrompt': '¿Cómo quieres que te llame?',
  'dash.editNameTitle': 'Haz clic para editar tu nombre',
  'dash.setName': 'pon tu nombre',
  'dash.expense': 'Gasto',
  'dash.expenses': 'Gastos',
  'dash.balanceSub': 'ingresos − gastos (sin transferencias)',
  'dash.projection': 'Previsión de gastos',
  'dash.projInstallments': '+ plazos ya comprometidos',
  'dash.noSpending': 'Sin gastos en el periodo.',
  'dash.allowancePrefix': 'Puedes gastar',
  'dash.overrunPrefix': 'Te has pasado del presupuesto en',
  'dash.goalsHelp': 'Define límites de gasto por categoría y sigue el avance del mes.',
  'dash.rolloverOn': 'Ajuste activo: lo que sobra o falta del mes anterior cambia el presupuesto',
  'dash.rolloverOff': 'Activar ajuste: lo que sobra o falta del mes anterior cambia el presupuesto',
  'dash.goalPlaceholder': '500,00 {symbol}',
  'dash.evoOut': '{m}: gastos {v}',
  'dash.future': 'Plazos ya comprometidos',
  'dash.futureNote': 'Estimado a partir de los plazos que aparecen en los extractos de tarjeta importados.',
  'dash.futureApprox.one': '{n} compra sin periodo de extracto guardado: el mes se ha estimado por la fecha de la compra.',
  'dash.futureApprox.other': '{n} compras sin periodo de extracto guardado: el mes se ha estimado por la fecha de la compra.',
  'dash.nextStepsHelp': 'Revisa lo que necesita atención este mes.',
  'dash.monthlyReviewHelp': 'Resuelve lo pendiente que todavía puede cambiar tu lectura del mes.',
  'dash.recChanged': 'ha cambiado el importe: {prev} → {last}',
  'dash.emptyFirst': 'Todavía no hay nada aquí. Arrastra un extracto arriba para empezar.',

  // ── administrar ────────────────────────────────────────────────────────
  'manage.txHint': 'haz clic en una celda para editar · mayús+clic selecciona un rango',
  'manage.clickToEdit': 'Haz clic para editar',
  'manage.editedTitle': 'Editado a mano — haz clic para restaurar el original',
  'manage.editedMark': 'editado',
  'manage.selected.one': '{n} seleccionado',
  'manage.selected.other': '{n} seleccionados',
  'manage.archiveTitle': 'Desaparece de los selectores; el historial no se toca',
  'manage.moveTxTo': 'Elementos en uso (movimientos, papelera y facturas): {n}. Mover a:',
  'manage.choose': 'Elige…',
  'manage.catDeletedMoved': 'Eliminada. Elementos movidos a {dest}: {n}',
  'manage.rulesHelp': 'Se crean cuando corriges un movimiento. Eliminarlas no cambia lo que ya está categorizado.',
  'manage.rulesEmpty': 'Todavía no hay reglas. Corrige un movimiento "{cat}" para crear la primera.',
  'manage.accNamePh': 'Nombre (ej.: Cuenta nómina)',
  'manage.institution': 'Entidad',
  'manage.kind.poupanca': 'Cuenta de ahorro',
  'manage.noSourcesYet': 'importa un archivo primero',
  'manage.cardsHint': 'extracto abierto = gastos de los orígenes desde el último cierre',
  'manage.cardNamePh': 'Nombre (ej.: Visa)',
  'manage.parentNotFound': 'La categoría principal elegida no existe.',
  'manage.parentHasKids': 'Esa categoría ya tiene subcategorías — no puede convertirse en subcategoría.',
  'manage.catOrphaned.one': '{n} subcategoría ha pasado a ser categoría principal',
  'manage.catOrphaned.other': '{n} subcategorías han pasado a ser categorías principales',
  'manage.catNotFound': 'No he encontrado la categoría',
  'manage.catNeedsTarget': 'Categoría en uso (elementos: {n}) — indica adónde moverlos',

  // ── tarjetas ───────────────────────────────────────────────────────────
  'cards.status.open': 'EXTRACTO ABIERTO',
  'cards.status.closed': 'EXTRACTO CERRADO',
  'cards.status.future': 'PLAZOS FUTUROS',
  'cards.noCards': 'No hay ninguna tarjeta. Crea una en',
  'cards.noCardsTail': ' y vincula el origen',
  'cards.noSource': 'Esta tarjeta no tiene un origen vinculado — sin eso no se puede saber qué movimientos son suyos.',
  'cards.noSourceGo': 'Ve a',
  'cards.noSourceMark': ' y marca',
  'cards.noInvoices': 'No he encontrado ningún extracto — importa los de la tarjeta en el panel.',
  'cards.invoice': 'Extracto',
  'cards.invoiceAmount': 'Total del extracto',
  'cards.closingSub': 'las compras posteriores a esa fecha pasan al siguiente',
  'cards.dueSub': 'págalo desde tu cuenta',
  'cards.settleFound': 'He encontrado un pago que parece ser de este extracto',
  'cards.settledOk': 'Extracto marcado como pagado',
  'cards.settleTxTaken': 'Ese movimiento ya paga otro extracto.',
  'cards.byCategory': 'Categorías del extracto',
  'cards.noSpending': 'Sin gastos en este extracto.',
  'cards.invoiceTxs': 'Movimientos del extracto',
  'cards.noTxs': 'Ningún movimiento en este extracto.',
  'cards.openInvoice': 'extracto abierto',

  // ── facturas y recibos ─────────────────────────────────────────────────
  'bills.subscriptionHelp': 'Consulta el coste y los próximos cobros de tus suscripciones.',
  'bills.essentialHelp': 'Calcula cuánto reservar para tus gastos esenciales recurrentes. En la estimación mensual, las facturas anuales se dividen entre 12.',
  'bills.subscriptionEmpty': 'Añade una suscripción o marca un cobro existente en Facturas y recibos.',
  'bills.essentialEmpty': 'Añade un gasto esencial o marca un cobro existente en Facturas y recibos.',
  'bills.title': 'Facturas y recibos',
  'bills.presets': 'Sugerencias:',
  'bills.preset.condo.desc': 'Comunidad',
  'bills.preset.condo.pattern': 'comunidad',
  'bills.preset.tax.desc': 'Cuota de autónomos',
  'bills.preset.tax.pattern': 'autonomos',
  'bills.f.desc': 'Descripción (ej.: Comunidad)',
  'bills.f.pattern': 'Patrón para conciliar (ej.: comunidad)',
  'bills.everyMonth': 'cada mes, el día {day}',
  'bills.empty': 'Añade tus gastos fijos (alquiler, comunidad, autónomos…) y Fluxo te avisa en el panel cuando vencen — y los marca como pagados solo cuando aparece el movimiento.',
  'bills.reconcileFailed': 'La conciliación automática no ha podido guardar ({msg}) — las facturas pagadas volverán a aparecer como pendientes.',

  // ── informe ────────────────────────────────────────────────────────────
  'report.period': 'Periodo',
  'report.periodBalance': 'Saldo del periodo',
  'report.monthlyAverage': 'Media mensual: {value}',
  'report.periodTop10': '10 mayores gastos del periodo',
  'report.generated': 'Fluxo · generado el {date} · {n} movimientos en el periodo (transferencias internas excluidas)',
  'report.pctOut': '% de los gastos',
  'report.rollover': 'meta {goal} {sign} {carry} de ajuste',
  'report.left': 'sobran {v}',
  'report.over': 'superado en {v}',
  'report.top10': 'Los 10 mayores gastos del mes',
  'report.tip': 'Consejo: en el diálogo de impresión, elige "Guardar como PDF". Para otro mes, cambia el selector en el panel y pulsa 📄 Informe.',

  // ── crecer ─────────────────────────────────────────────────────────────
  'evolve.monthly': 'Aportación mensual',
  'evolve.ratePlaceholder': 'ej.: TAE de un depósito hoy',
  'evolve.rateHelp': 'La tasa cambia con el tiempo — busca "TAE depósito a plazo fijo hoy" o la rentabilidad de la inversión que estás valorando y ponla aquí. Compara escenarios cambiando el valor.',
  'evolve.earnings': 'rentabilidad',
  'evolve.fillToSimulate': 'Rellena aportación y tasa para simular 1, 5 y 10 años.',
  'evolve.disclaimer': 'Simulación educativa con interés compuesto constante — la rentabilidad real varía y hay impuestos e inflación. Esto no es una recomendación de inversión.',

  // ── insights ───────────────────────────────────────────────────────────
  'insight.dismiss': 'No volver a mostrar este mes',
  'insight.overAvg.title': '{cat}, un {pct} % por encima de la media',
  'insight.overAvg.detail': 'Previsión de {proj} este mes frente a una media de {avg} ({n} meses)',
  'insight.priceUp.title': '{name} ha subido de precio',
  'insight.goalOver.title': '{cat} ha superado el límite',
  'insight.goalReached.title': '{cat} ha alcanzado el límite',
  'insight.invoiceClosing.detail': 'Extracto abierto: {v}{above}',
  'insight.invoiceClosing.above': ', un {pct} % por encima de lo normal',
  'insight.cut.action': 'Simula invertir ese dinero',

  // ── conversor ──────────────────────────────────────────────────────────
  'fx.title': 'Conversor de divisas',
  'fx.asOf': 'Tipo de cambio del Banco Central Europeo del {d}.',
  'fx.stale': 'Sin internet — con el tipo de cambio guardado del {d}.',
  'fx.disclaimer': 'Es un tipo de referencia, publicado una vez por día hábil. Tu banco aplica otro, con margen y comisiones.',
  'fx.extraSource': 'El BCE no publica esta moneda — el valor sale de una media de mercado.',
  'fx.arsWarn': '⚠️ En Argentina conviven varios tipos de cambio (oficial, blue, MEP). Este es un valor de mercado y puede no ser el que te aplique el banco.',
  'fx.offline': 'No he podido consultar el tipo de cambio y no hay ninguno guardado. Conéctate a internet y prueba de nuevo.',

  'review.more': '+{n} grupos además de estos — categoriza los de arriba y suben',
  'review.sample': 'ej.: {s}',

  // ── Pregunta a Fluxo ───────────────────────────────────────────────────
  'askFluxo.title': 'Pregunta a Fluxo',
  'askFluxo.review': 'Revisa el importe, la fecha y la categoría antes de guardar.',
  'askFluxo.help': 'Pregunta sobre tus gastos o describe un gasto en {currency}. La cuenta se hace aquí, sin enviar nada fuera.',
  'askFluxo.example': '¿Cuánto he gastado en el supermercado en junio?',
  'askFluxo.error': 'No lo he entendido. Pregunta como “¿Cuánto he gastado en el supermercado en junio?” o registra como “He gastado 35,50 en el supermercado hoy”.',
  'askFluxo.errPeriod': 'Esa fecha no existe. Revisa el día y el mes.',
  'askFluxo.errPeriods': 'Pregunta por un periodo cada vez, o usa “de junio a agosto”.',
  'askFluxo.errMany': 'Pregunta por una categoría, un comercio o una persona cada vez.',
  'askFluxo.errTransfers': 'Las transferencias son dinero que cambia de cuenta y no cuentan como gasto ni como ingreso.',
  'askFluxo.ex1': '¿Cuánto he gastado este mes?',
  'askFluxo.ex2': '¿Dónde he gastado más en los últimos 3 meses?',
  'askFluxo.ex3': '¿Cuánto gasto al mes en alimentación?',
  'askFluxo.allTime': 'Todo el periodo',
  'askFluxo.kind.avgOut': 'Media mensual de gastos',
  'askFluxo.kind.avgIn': 'Media mensual de ingresos',
  'askFluxo.kind.categories': 'Dónde has gastado más',
  'askFluxo.none': 'No se ha encontrado ningún movimiento.',
  'askFluxo.resultDetail': 'Ha entrado {in} · Ha salido {out}',
  'askFluxo.avgDetail.one': 'Media de {n} mes con movimientos',
  'askFluxo.avgDetail.other': 'Media de {n} meses con movimientos',
  'askFluxo.avgItems': 'Los importes de la lista son el total de esos meses, no la media.',
  'askFluxo.transfersOut.one': '{n} transferencia con ese nombre se ha quedado fuera de la cuenta.',
  'askFluxo.transfersOut.other': '{n} transferencias con ese nombre se han quedado fuera de la cuenta.',
  'askFluxo.coverage': 'Tus movimientos van del {from} al {to}. Fuera de esas fechas, puede faltar un extracto.',

  'quick.title.expense': '− Nuevo gasto',
  'quick.descExpense': '¿En qué has gastado? (ej.: Panadería)',
  'quick.descIncome': '¿De dónde viene? (ej.: Trabajo extra)',
  'quick.submit': 'Añadir',
  'quick.err.cat': 'Elige la categoría',
  'quick.done.expense': 'Gasto añadido',
  'quick.done.income': 'Ingreso añadido',

  'pin.lengthRule': 'Usa de 4 a 8 dígitos',
  'pin.set': 'PIN definido — se pedirá al abrir Fluxo',
  'pin.hint': 'introduce el PIN para entrar',

  // ── API y ajustes ──────────────────────────────────────────────────────
  'api.invalidDateFormat': 'Fecha inválida (usa AAAA-MM-DD)',
  'api.txNotFound': 'No he encontrado el movimiento',
  'api.accountNotFound': 'No he encontrado la cuenta',
  'api.cardNotFound': 'No he encontrado la tarjeta',
  'api.billNotFound': 'No he encontrado la factura',
  'api.nothingToChange': 'No hay nada que cambiar',
  'api.noFile': 'No se ha enviado ningún archivo',
  'api.backupFailed': 'Falló la copia de seguridad ({msg}) — operación cancelada para no borrar nada sin tener una copia',
  'settings.help': 'Se aplica a esta instalación. La elección se guarda en tu base de datos.',
  'settings.currencyWarning': 'Cambiar el idioma no convierte importes. Los movimientos se guardan en céntimos, sin moneda: cambiar la moneda solo cambia el símbolo que se muestra.',
  'health.commitments': 'Próximos plazos',
  'health.commitmentsHelp': '{n} plazo(s) previsto(s) en {month}',
  'health.overdue': '{n} factura(s) vencida(s)',
  'health.noOverdue': 'Sin facturas vencidas',
  'health.toReview': '{n} movimiento(s) todavía sin categoría.',
  'health.reviewClear': 'No hay movimientos pendientes de revisar.',

  // ── errores y estados vacíos ───────────────────────────────────────────
  'error.title': 'Algo ha fallado en esta pantalla',
  'error.dataSafeText': 'Es un error de la pantalla. Ningún movimiento se ha modificado ni perdido — la base de datos solo cambia cuando importas o editas algo.',
  'error.whatToDo': 'Prueba de nuevo. Si sigue igual, vuelve al inicio y cuéntame qué estabas haciendo.',
  'error.details': 'Detalles técnicos (para informar del problema)',
  'error.globalTitle': 'La aplicación no se ha podido cargar',
  'error.globalText': 'El error ha ocurrido antes de mostrar la pantalla. Tus datos siguen en tu ordenador, intactos.',
  'error.notFoundText': 'Puede que la dirección haya cambiado o que el enlace esté mal.',
  'empty.dashTitle': 'Todavía no hay nada aquí',
  'empty.dashText': 'Fluxo lee el extracto de tu banco y ordena tus gastos solo. Arrastra el archivo al área de arriba — PDF, OFX o CSV.',
  'empty.dashPrivacy': 'Todo se queda en tu ordenador. No se envía nada a ningún sitio.',
  'empty.monthText': 'Tienes datos en otros meses. Cambia el periodo en el selector de arriba.',
  'empty.monthAction': 'Ver todo el periodo',
  'empty.searchTitle': 'No he encontrado nada',
  'empty.searchText': 'Ningún movimiento coincide con ese filtro. Prueba una búsqueda más corta o limpia los filtros.',
  'empty.rulesText': 'Cuando corriges la categoría de un movimiento, Fluxo aprende y la aplica a los parecidos. Las reglas aprendidas aparecen aquí.',
  'empty.batchesText': 'Cada archivo importado es un lote que se puede deshacer entero, por si te equivocas de archivo.',
  'empty.accountsTitle': 'Ninguna cuenta añadida',
  'empty.accountsText': 'Añade la cuenta y vincula el origen de los movimientos importados. El saldo se calcula con el saldo inicial más los movimientos — nunca se escribe a mano.',
  'empty.cardsTitle': 'Ninguna tarjeta añadida',
  'empty.cardsText': 'Con la tarjeta añadida (límite, cierre y vencimiento), Fluxo estima el extracto abierto y el límite disponible.',
  'empty.billsText': 'Añade lo que se repite todos los meses — alquiler, internet, suscripciones. Fluxo te avisa cuando vence y lo marca como pagado solo cuando el movimiento aparece en el extracto.',
  'empty.goalsText': 'Define un límite de gasto por categoría y mira cómo se llena la barra a lo largo del mes.',
  'empty.trashText': 'Los movimientos eliminados se quedan aquí y se pueden restaurar cuando quieras.',
  'trash.tab': 'Eliminados',
  'trash.deletedAt': 'eliminado el {date}',

  'split.help': 'Reparte este movimiento entre categorías. La suma de las partes tiene que dar exactamente el importe original.',
  'split.addPart': 'Añadir parte',
  'split.balanced': 'Las partes cuadran con el original',
  'split.undone': 'División deshecha — el movimiento vuelve a estar entero',
  'split.errSum': 'Las partes suman {parts} y el movimiento es {total}. Dividir no puede crear ni hacer desaparecer dinero.',

  'offline.noData': 'Sin conexión con el servidor y sin datos guardados. Enciende el ordenador donde está Fluxo.',
  'offline.readOnly': 'Modo lectura: no se puede añadir ni importar sin conexión.',
  'app.footerLocal': 'tus datos se quedan en este ordenador',

  // ── evolución ──────────────────────────────────────────────────────────
  'evolution.balanceHelp': 'Saldo de las cuentas añadidas. La compra con tarjeta entra cuando se paga el extracto, no el día de la compra.',
  'evolution.variationHelp': 'Cuánto has acumulado desde el inicio — no es el saldo real. Añade una cuenta con saldo inicial en Administrar › Cuentas para ver el saldo de verdad.',
  'evolution.sincePeriod': 'en el periodo',
  'evolution.chartAlt': 'Curva de saldo del {from} al {to}, que termina en {value}.',
  'evolution.yearHelp': 'Resultado es todo lo que ha entrado menos todo lo que ha salido, incluidas las compras con tarjeta en el mes de la compra. Saldo es lo que había en la cuenta a final de mes — por eso los dos no coinciden.',
  'evolution.yearHelpNoBalance': 'Resultado es todo lo que ha entrado menos todo lo que ha salido en el mes.',

  // ── centro de importación ──────────────────────────────────────────────
  'import.hub.aria': 'Centro de importación',
  'import.hub.title': 'Importa sin sorpresas',
  'import.hub.help': 'Mira cómo exportar desde cada banco y revisa el archivo antes de guardarlo.',
  'import.hub.nubank': 'CSV de la cuenta o de la tarjeta; el PDF de la cuenta también funciona.',
  'import.hub.infinitePay': 'En la app: saldo → filtros → descargar extracto en OFX o CSV.',
  'import.hub.mercadoPago': 'Usa el PDF de la cuenta o de la tarjeta descargado desde la app.',
  'import.hub.otherBankHelp': 'Mejor OFX; el CSV se acepta cuando tiene encabezados de fecha e importe.',
  'import.hub.privacy': 'Tus archivos se procesan solo en este ordenador.',
  'import.hub.previewFailed': 'No he podido generar la vista previa.',
  'import.hub.noFile': 'Envía un archivo para verlo.',
  'import.hub.readFailed': 'No he podido leer este archivo.',

  // ── copias de seguridad ────────────────────────────────────────────────
  'manage.tab.backups': 'Copias de seguridad',
  'backups.title': 'Copias en este ordenador',
  'backups.help': 'Copias locales creadas antes de importaciones y cambios delicados. Restaurar sustituye los datos actuales, pero antes crea una copia de ellos.',
  'backups.empty': 'Todavía no hay copias disponibles.',
  'backups.restoreConfirm': '¿Restaurar {name}?\n\nLos datos actuales se sustituirán. Fluxo creará una copia de seguridad antes de continuar.',
  'backups.restored': 'Copia restaurada. Los datos anteriores se han guardado como {name}.',
  'backups.invalid': 'Copia no válida.',
  'backups.notFound': 'No he encontrado la copia.',
  'backups.safetyFailed': 'No se ha podido crear la copia de seguridad: {msg}',
  'backups.restoreFailed': 'No se ha podido restaurar la copia.',

  'externo.title': 'Copia fuera del ordenador',
  'externo.help': 'Una copia protegida con contraseña en tu nube o en una memoria USB, para no perder nada si este ordenador se estropea o te lo roban. Fluxo copia solo, hasta una hora después de cada cambio, y guarda los últimos 30 días.',
  'externo.whereIs': 'Dónde está la copia',
  'externo.choose': 'Elige…',
  'externo.password': 'Crea una contraseña para la copia (al menos {n} caracteres)',
  'externo.repeat': 'Repite la contraseña',
  'externo.wroteDown': 'He apuntado la contraseña en un lugar seguro, fuera de este ordenador. Sin ella nadie puede abrir la copia, ni siquiera el soporte de Fluxo.',
  'externo.working': 'Espera…',
  'externo.activated': 'Copia activada. La primera ya está guardada.',
  'externo.on': 'Copia activada',
  'externo.localConfirm': 'Parece que esa carpeta está solo en este ordenador.\n\nSi se estropea o te lo roban, la copia se pierde con él. Es mejor elegir la carpeta de tu nube o una memoria USB.\n\n¿Usar esa carpeta de todos modos?',
  'externo.localOn': 'Copia activada, pero solo en este ordenador',
  'externo.localHint': 'Si se estropea o te lo roban, esta copia se pierde con él. En “Cambiar carpeta o contraseña”, elige tu nube o una memoria USB.',
  'externo.failing': 'La copia fuera del ordenador no funciona desde el {date}',
  'externo.see': 'Ver',
  'externo.offConfirm': '¿Dejar de copiar fuera del ordenador?\n\nLas copias que ya están en la carpeta seguirán ahí.',
  'externo.off': 'Copia desactivada.',
  'externo.restore': 'Restaurar',
  'externo.search': 'Buscar copias',
  'externo.none': 'No hay copias de Fluxo en esa carpeta.',
  'externo.which': 'Qué copia',
  'externo.thisMac': 'este ordenador',
  'externo.otherMac': 'otro ordenador ({id})',
  'externo.backupPassword': 'Contraseña de la copia',
  'externo.restoreConfirm': '¿Restaurar la copia del {date}?\n\nLos datos actuales se sustituirán. Fluxo guarda antes una copia de ellos.',
  'externo.err.folder': 'No he encontrado esa carpeta. Si es una memoria USB, comprueba que esté conectada.',
  'externo.err.sameFolder': 'Esa es la carpeta de datos del propio Fluxo. Elige otra.',
  'externo.err.permission': 'El ordenador no ha dejado que Fluxo use esa carpeta. En Mac, permítelo en Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas.',
  'externo.err.shortPassword': 'Usa una contraseña de al menos {n} caracteres.',
  'externo.err.password': 'Contraseña incorrecta o archivo dañado. No se ha cambiado nada.',
  'externo.err.damaged': 'Ese archivo no es una copia válida de Fluxo. No se ha cambiado nada.',
  'externo.err.newer': 'Esa copia es de una versión más nueva de Fluxo. Actualiza y prueba de nuevo.',
  'externo.err.off': 'La copia fuera del ordenador está desactivada.',
  'externo.err.generic': 'Algo ha salido mal. Prueba de nuevo.',

  // ── conciliación y transferencias ──────────────────────────────────────
  'reconcile.help': 'Introduce el saldo que aparece en el extracto. Fluxo lo compara con los movimientos hasta la fecha elegida, sin modificar ninguno.',
  'reconcile.saved': 'Saldo del extracto guardado para la conciliación.',
  'reconcile.beforeInitial': 'La fecha es anterior al saldo inicial de esta cuenta. Elige una fecha más reciente o edita la cuenta.',
  'transfers.help': 'Importes opuestos de cuentas distintas, con hasta dos días de diferencia. Confirma solo si reconoces la transferencia.',
  'transfers.confirmed': 'Transferencia confirmada; ya no cuenta como ingreso ni como gasto.',
};
