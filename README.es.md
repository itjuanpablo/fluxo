<!-- Esta es la traducción de README.md: al cambiar uno, cambia el otro. -->

[![Português](https://img.shields.io/badge/Portugu%C3%AAs-6e7681?style=for-the-badge)](README.md) [![Español](https://img.shields.io/badge/Espa%C3%B1ol-6d4aff?style=for-the-badge)](README.es.md)

# Fluxo — Finanzas Personales

Descubre adónde va tu dinero sin entregar tus datos a nadie. Fluxo es una aplicación
para Mac que lee los extractos de tu banco y de tus tarjetas, lo organiza todo por
categorías y te muestra cómo va el mes. Sin registro y sin la contraseña del banco: todo
se queda en tu ordenador.

[![Descargar para Mac](https://img.shields.io/badge/Descargar_para_Mac-6d4aff?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/itjuanpablo/fluxo/releases/latest)

![Panel de Fluxo con datos ficticios](.github/imagens/painel-es.png)

## Instalar

Necesitas un Mac con chip Apple (M1 o posterior) y macOS 13.5 o superior.

1. Abre la [versión más reciente](https://github.com/itjuanpablo/fluxo/releases/latest) y
   descarga el archivo que termina en `.dmg`, al final de la página.
2. Abre el archivo y arrastra **Fluxo** a la carpeta **Aplicaciones**.
3. Abre Fluxo con doble clic.

**La primera vez, macOS bloquea la apertura**, porque la aplicación todavía no tiene la
firma de Apple. Para permitirla, intenta abrirla una vez y después ve a **Ajustes del
Sistema › Privacidad y seguridad › Abrir igualmente**. Descarga Fluxo solo desde esta
página.

Fluxo se abre en tu navegador, y su símbolo, una **F** hecha de tres barras, se queda en la
barra de menús, en la parte superior de la pantalla. Desde ahí puedes volver a abrirlo,
buscar actualizaciones o salir.

## Primeros pasos

1. **Descarga el extracto en la web o la aplicación de tu banco.** Mejor en OFX o CSV, que
   funcionan con cualquier banco.
2. **Arrastra el archivo a Fluxo.** Reconoce el banco, lo separa por categorías e ignora lo
   que ya habías importado.
3. **Corrige lo que haya quedado en "Por revisar".** Fluxo aprende y acierta solo las
   próximas veces.

¿Has pagado en efectivo? También puedes apuntar gastos e ingresos a mano.

## Qué hace

- **Muestra tu mes:** ingresos, gastos, saldo, previsión de gastos y gastos por categoría.
- **Responde preguntas:** escribe "¿Cuánto he gastado en el supermercado en junio?". La
  cuenta se hace en tu ordenador.
- **Avisa de lo importante:** un gasto por encima de lo normal, una suscripción que ha
  subido de precio, una meta en riesgo o una tarjeta a punto de cerrar el mes.
- **Controla tarjetas y cuentas:** extracto abierto, límite disponible, compras a plazos y
  facturas por pagar.
- **Ayuda a planificar:** metas por categoría, evolución mes a mes e informe para guardar en
  PDF.
- **No cuenta dos veces:** el pago de la tarjeta y las transferencias entre tus cuentas
  quedan fuera de los totales.
- **Permite dar marcha atrás:** puedes deshacer una importación entera y recuperar lo que
  hayas eliminado.

### Bancos

**OFX y CSV funcionan con cualquier banco.** Fluxo ya conoce el formato de varios, como
Nubank, Itaú, Bradesco, Banco do Brasil, Inter y C6, en Brasil, y Mercado Pago, Galicia,
Santander, BBVA, Brubank, Ualá y Naranja X, en Argentina.

**El PDF solo funciona con los modelos ya reconocidos:** extracto de Nubank, Conta Global de
Inter, extractos de cuenta y de tarjeta de Mercado Pago y algunos extractos de Argentina.

## Tus datos y la copia de seguridad

Tus datos se quedan solo en tu Mac, y Fluxo no tiene servidor. Usa internet únicamente para
consultar el cambio de divisas y ver si hay una versión nueva, sin enviar nada tuyo.

Por eso, **activa la copia de seguridad**: si el Mac se estropea o te lo roban, es lo que
salva tus finanzas.

1. Ve a **Administrar › Copias de seguridad** y haz clic en **Activar**.
2. Elige la carpeta de tu nube (iCloud Drive, OneDrive, Google Drive) o una memoria USB.
3. Crea una contraseña y guárdala fuera del ordenador. **Sin ella, nadie puede abrir la
   copia, ni siquiera nosotros.**

Mientras está abierto, Fluxo copia solo hasta una hora después de cada cambio y guarda un
archivo al día, de los últimos 30. El archivo ya sale del Mac cifrado.

¿Has cambiado de Mac? Instala Fluxo en el nuevo, ve a **Administrar › Copias de
seguridad › Restaurar**, elige la misma carpeta y escribe la contraseña.

## Actualizar

Una vez al día, Fluxo comprueba si hay una versión nueva y ofrece el cambio con un clic.
Para verlo al momento, haz clic en el símbolo de Fluxo, en la parte superior de la pantalla,
y en **Buscar actualización…**. Tus datos siguen en su sitio, y antes guarda una copia.

Las novedades de cada versión están en la
[página de versiones](https://github.com/itjuanpablo/fluxo/releases) (en portugués).

## Preguntas frecuentes

**¿Fluxo entra en mi cuenta del banco?** No. Solo lee los archivos que importas y nunca pide
la contraseña del banco.

**¿Puedo cambiar el idioma y la moneda?** Sí, en **Ajustes**, al pie del menú: portugués o
español, y la moneda aparte del idioma, también en euros. Cambiar la moneda solo cambia el símbolo, sin
convertir los importes.

**¿Se puede proteger con contraseña?** Sí, con un PIN, en **Ajustes**.
Bloquea la pantalla de Fluxo, pero no cifra los datos en el Mac.

**¿Cómo hago para que se abra al encender el Mac?** En **Ajustes del Sistema › General ›
Ítems de inicio**, añade Fluxo.

**¿Funciona en un Mac con Intel, en Windows o en Linux?** La aplicación lista para usar,
todavía no.

**¿Cómo lo desinstalo?** Sal de Fluxo y arrástralo a la Papelera. Tus datos siguen en el
Mac: para verlos o borrarlos, usa antes **Fluxo › Mostrar mis datos en Finder**.

## Para programadores

Fluxo es de código abierto. Cómo ejecutarlo desde el código, probarlo, montar la aplicación
y publicar una versión: [guía de desarrollo](DESENVOLVIMENTO.md) (en portugués).

## Licencia

[MIT](./LICENSE)
