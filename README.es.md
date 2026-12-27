<!-- Esta es la traducción de README.md: al cambiar uno, cambia el otro. -->

[![Português](https://img.shields.io/badge/Portugu%C3%AAs-6e7681?style=for-the-badge)](README.md) [![Español](https://img.shields.io/badge/Espa%C3%B1ol-6d4aff?style=for-the-badge)](README.es.md)

# Fluxo — Finanzas Personales

Panel local de finanzas: importa extractos bancarios y de tarjeta (PDF, OFX, CSV), categoriza automáticamente y aprende de tus correcciones. Tus datos quedan 100% en tu máquina (`data/fluxo.db`), nada sale de tu ordenador.

> Sucesor de Finance Dashboard v1.2.0 (HTML + localStorage), conservado en el historial (tags `v1.0.0` y `v1.2.0`).

## Requisitos

- **Node.js 22.13 o superior** (usa el SQLite incluido en Node, sin compilación nativa).
  Compruébalo con `node -v`. Para actualizar: https://nodejs.org

## Cómo ejecutarlo

```bash
bash scripts/instalar.sh
```

Comprueba Node, instala las dependencias fijadas en el lock, pregunta el idioma
inicial y ejecuta las pruebas antes de permitir el uso: una app de finanzas que
no pasa sus propias pruebas puede mostrar un número equivocado sin avisar.

A mano, si lo prefieres:

```bash
npm ci                       # `ci`, no `install`: usa las versiones del lock
cp .env.example .env.local   # idioma inicial (opcional; por defecto pt-BR)
npm run dev
```

Abre http://localhost:3000 y arrastra tus archivos al área de subida.

> El aviso "SQLite is an experimental feature" en el terminal es normal e inofensivo.

## Idioma y moneda

Fluxo habla **portugués (pt-BR)** y **español de Argentina (es-AR)**. Cámbialo con el
botón 🌐 de la cabecera: la elección se guarda en tu base de datos y se aplica al
instante, sin editar archivos ni reiniciar el servidor.

Cambia todo a la vez: textos de la interfaz, formato de números y fechas, nombres de las
categorías, el diccionario de categorización automática (comercios del país) y los
perfiles de banco preferidos al detectar el archivo importado.

**La moneda es un campo aparte, y es a propósito.** Los movimientos se guardan en
céntimos, sin moneda: si cambiar el idioma cambiara también la moneda, un saldo de
R$ 1.000 pasaría a ser $ 1.000 en pesos: el mismo número, otro significado y ninguna
conversión. Una instalación nueva toma la moneda del idioma inicial; después,
solo cambia si alguien la cambia explícitamente.

Para preparar la primera ejecución (útil al instalarlo para otra persona):

```bash
# .env.local — solo el valor INICIAL; desde el primer cambio en pantalla, manda la base de datos
NEXT_PUBLIC_FLUXO_LOCALE=es-AR
```

Para verificarlo: `node scripts/testes/verificar-i18n.mjs` comprueba que ninguna frase haya
quedado sin traducir; `node scripts/testes/testar-idioma.mjs` garantiza que el cambio
funciona y que la moneda no cambia con él. Arquitectura en [`docs/i18n.md`](docs/i18n.md) (en portugués).

La interfaz usa el español de Argentina, así que algunos nombres de botones y menús
(por ejemplo, **Respaldos** para las copias de seguridad) aparecen aquí tal como se ven
en pantalla.

### Segunda instancia

Fluxo no es multiusuario. Para otra persona (o para separar cuentas), ejecuta una
segunda copia con su propia base de datos:

```bash
git clone <repo> fluxo-2 && cd fluxo-2
npm install
npm run dev -- -p 3001
```

La base de datos empieza vacía; el idioma se elige en pantalla. Las instancias no comparten
nada, y también es a propósito.

## Tenerlo siempre abierto, sin terminal (macOS)

```bash
bash scripts/instalar-autostart.sh
```

Esto registra Fluxo en launchd: se inicia solo al abrir sesión, se reinicia si se cae y está siempre disponible en **http://localhost:3210**. Guárdalo en favoritos y apunta tus gastos cuando quieras, sin `npm run dev`.

Comandos útiles: `bash scripts/atualizar.sh` (después de cambiar el código) y `bash scripts/desinstalar-autostart.sh` (quita el servicio; la app y los datos no se tocan). Registros en `~/Library/Logs/fluxo.log`.

## Aplicación para Mac (sin Terminal)

```bash
bash scripts/mac/montar-app.sh        # Mac con chip Apple
bash scripts/mac/montar-app.sh x64    # Mac con procesador Intel
```

Genera en `dist/` un `.dmg` con Fluxo y Node juntos: quien lo recibe lo arrastra a
Aplicaciones y lo abre con doble clic. Fluxo se queda en la barra de menús, y los datos
en `~/Library/Application Support/Fluxo`, separados de los de una instalación desde el
Terminal. Como no tiene la firma de Apple, macOS bloquea la primera apertura.

**Quien ya usa Fluxo desde el Terminal** puede traer sus datos: la aplicación lo ofrece
la primera vez que se abre, si Fluxo se inicia solo al abrir sesión, o en cualquier momento en
**Traer datos de otra instalación…**, en el menú. Es una copia: la original no cambia, y
las dos no se actualizan juntas. El tema, el PIN y otras preferencias guardadas en el
navegador no se traen. Para desactivar la anterior: `bash scripts/desinstalar-autostart.sh`.

**Actualización:** una vez al día, la aplicación pregunta a GitHub si hay una versión
nueva y ofrece el cambio con un clic (o **Buscar actualización…**, en el menú). Comprueba el
archivo con la suma publicada por GitHub, guarda una copia de los datos y solo entonces
hace el cambio. Solo ofrece releases que tengan adjuntos el `.dmg` y el `atualizacao.json`.

**Publicar una versión:** al publicar la release, GitHub ejecuta las pruebas, monta la
aplicación, comprueba que se abre y adjunta los dos, en unos minutos
([`anexar-app.yml`](.github/workflows/anexar-app.yml)). La etiqueta tiene que ser igual a la
versión de `package.json`, con `v` delante. Si una release se quedó sin el archivo:
**Actions › Anexar o aplicativo › Run workflow**, e indica la etiqueta.

## Funcionalidades

**Importación y datos**

- **OFX y CSV de cualquier banco**, y PDF de los formatos ya mapeados: Nubank (extracto), Inter (Conta Global, en dólares), Mercado Pago (extracto de cuenta y de tarjeta, BR y AR) y cuentas argentinas. Cada parser de PDF se valida al céntimo con los totales que declara el propio documento.
- **Perfiles de banco** (`lib/banks/`): registro declarativo que reconoce el formato del archivo por el encabezado: Nubank, Itaú, Bradesco, Banco do Brasil, Inter y C6 en Brasil; Mercado Pago AR, Galicia, Santander, BBVA, Brubank, Ualá y Naranja X en Argentina. Cada perfil declara su grado de confianza; lo que no se reconoce va al parser genérico en vez de fallar en silencio. Ver [`lib/banks/README.md`](lib/banks/README.md) (en portugués).
- Sin duplicados: reimportar el mismo archivo o periodos que se solapan no duplica nada (ID de operación del banco en el extracto, hash del contenido en el resto).
- Deshacer una importación: cada archivo es un lote que se puede revertir con un clic (menú **Importaciones**).
- Las transferencias internas (pago de la tarjeta, reservas) quedan fuera de los totales, para no contarlas dos veces entre el extracto de la cuenta y el de la tarjeta.

**Categorización**

- Automática, por diccionario de palabras clave; lo que no se reconoce va a "Por revisar".
- Al corregir un movimiento, la app crea una regla, la aplica a los parecidos ya guardados y la usa en las próximas importaciones.
- Menú **Reglas** para ver, editar o eliminar las reglas aprendidas.

**Administración** (página `/gerenciar`)

- Movimientos: edición en el lugar de fecha, descripción e importe (Enter guarda, Esc cancela), con el original conservado y la opción de restaurarlo; selección múltiple (Mayús+clic para un rango) para recategorizar o eliminar; toda acción se puede deshacer.
- Categorías: crear, editar (nombre, color, emoji), archivar o eliminar pasando los movimientos a otra categoría. Cambiar el nombre no mueve ningún dato: cada categoría tiene una clave estable y el nombre es solo lo que se muestra. Renombrar una categoría predeterminada solo desactiva su traducción y pasa a usar tu nombre.
- Cuentas: saldo calculado (inicial + movimientos de los orígenes vinculados), nunca escrito a mano.
- Tarjetas: límite, días de cierre y vencimiento, extracto abierto y límite disponible estimados.
- Lo eliminado se puede recuperar (soft delete) y no afecta a la detección de duplicados al reimportar.

**Análisis e insights**

- Motor de insights con reglas transparentes: gasto por encima de la media histórica, suscripción que ha subido de precio, meta en riesgo, extracto de tarjeta a punto de cerrarse y sugerencia de recorte con impacto anual. Cada tarjeta muestra el número que la generó y se puede descartar.
- Ingresos, gastos, saldo y proyección del mes; gráfico de anillo por categoría.
- **Metas** de gasto por categoría con barra de progreso (verde/ámbar/rojo).
- **Evolución mensual** de los últimos 6 meses (ingresos × gastos).
- **Plazos ya contratados**: compromisos futuros de la tarjeta detectados a partir de los plazos que figuran en sus extractos.
- Detección de **gastos recurrentes** (↻), con aviso cuando cambia el importe (una suscripción que ha subido de precio, por ejemplo).
- Exportación en **CSV** de los movimientos filtrados; búsqueda, filtro por mes, categoría y tipo; tema claro/oscuro.

## Estructura

```
app/                páginas y API (Next.js App Router)
lib/parsers/        mercadopago.js (PDF), ofx.js, csv.js, labels.js
lib/banks/          perfiles de banco por país (detección y mapeo de columnas)
lib/categorizer.js  diccionario de categorías (BR y AR) + reglas aprendidas
lib/categories.js   claves estables de categoría (independientes del idioma)
lib/i18n/           diccionarios pt-BR y es-AR + t()
lib/config.js       resuelve idioma y moneda activos (base de datos → .env → por defecto)
lib/locale-state.js estado del locale en el servidor (sin ciclo de import)
lib/parsers/encoding.js  detecta UTF-8, UTF-16 y Windows-1252 (y mojibake)
lib/format.js       moneda, fecha y número en el formato local
lib/importer.js     pipeline: parse → categoriza → quita duplicados → SQLite
data/fluxo.db       tu base de datos (se crea en el primer uso; está en .gitignore)
```

## Pruebas

Sin framework ni dependencias: cada una es un `.mjs` ejecutable que muestra lo que
ha comprobado y devuelve exit 1 si falla.

```bash
node scripts/testes/testar-parsers.mjs        # parsers, perfiles de banco, categorizador
node scripts/testes/testar-importacao.mjs     # pipeline: parse → categoriza → quita duplicados → guarda
node scripts/testes/testar-api-categorias.mjs # rutas de categoría sobre una copia de la base de datos
node scripts/testes/verificar-i18n.mjs        # paridad de las claves de traducción
node scripts/testes/testar-idioma.mjs         # cambio de idioma; la moneda no cambia con él
```

Ninguna toca `data/fluxo.db`: las que necesitan una base de datos la copian a `/tmp`
con `FLUXO_DATA_DIR` y comprueban al final que la original no ha cambiado.

## Privacidad y seguridad

Todo se procesa localmente. Fluxo solo usa internet para consultar los tipos de cambio y, en la aplicación para Mac, para ver si hay una versión nueva; ninguna de las dos peticiones lleva datos tuyos. El repositorio contiene solo código: la base de datos (`data/`), los registros y los builds están en `.gitignore`.

## Copias de seguridad

**Fuera del ordenador.** En **Administrar › Respaldos › Activar**, elige una carpeta que ya
se sincronice (iCloud Drive, OneDrive, Google Drive) o una memoria USB y crea una contraseña.
Fluxo copia solo, hasta una hora después de cada cambio, mientras esté abierto, y
guarda un archivo al día, de los últimos 30. Si la carpeta parece estar solo en este
ordenador, avisa antes de activar. El archivo sale de aquí ya cifrado
(AES-256-GCM, clave derivada de la contraseña con scrypt); Fluxo no tiene servidor y no
guarda la contraseña. **Sin ella no hay forma de recuperarlo.** Para restaurar, incluso en otro
ordenador, bastan el archivo y la contraseña: **Administrar › Respaldos › Recuperar**.

**En este ordenador, a mano:**

**No copies solo `data/fluxo.db`.** Los movimientos más recientes pueden estar todavía
en `data/fluxo.db-wal`, y la copia saldría sin ellos, sin ningún aviso.

Este comando genera un archivo único y completo, incluso con la app abierta:

```bash
sqlite3 data/fluxo.db "VACUUM INTO 'data/backups/fluxo-manual-$(date +%Y%m%d%H%M%S).db'"
```

`sqlite3` ya viene con macOS. La copia aparece en **Administrar**, en la lista de
copias, y desde ahí se puede restaurar.

Fluxo también crea copias por su cuenta en cada importación con movimientos nuevos (guarda
las últimas 30) y antes de deshacer una importación, eliminar una categoría o
restaurar una copia. Los movimientos manuales **no** generan ninguna copia.

## Historial

Consulta las notas de las versiones (en portugués) en:
[Releases - Fluxo](https://github.com/itjuanpablo/fluxo/releases)

## Licencia

[MIT](./LICENSE)
