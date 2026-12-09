export const messages = {
  welcomeNoSession:
    "Envía la palabra RESPONSIVA para iniciar el trámite de Carta Responsiva de Compraventa Vehicular.",

  start: (folio: string) =>
    [
      "Generador de Carta Responsiva Vehicular",
      `Folio de seguimiento: ${folio} (vigencia de 24 horas).`,
      "",
      "Para comenzar, ten a la mano:",
      "• INE del vendedor (frente)",
      "• INE del comprador (frente)",
      "• Reporte OCRA (PDF o imagen)",
      "• Datos de placas y monto de la operación",
      "",
      "Paso 1 de 7: Envía una fotografía clara y bien iluminada del frente de la credencial INE del VENDEDOR."
    ].join("\n"),

  askBuyer:
    "Paso 2 de 7: Ahora envía una fotografía clara del frente de la credencial INE del COMPRADOR.",

  askOcra:
    "Paso 3 de 7: Adjunta el archivo PDF (o imagen nítida) del reporte OCRA del vehículo.",

  askPrice: (min: number, max: number) =>
    `Paso 4 de 7: Escribe el precio acordado en pesos enteros (sin centavos, comas ni signos; ejemplo: 150000).\nRango permitido: de ${min} a ${max}.`,

  askPayment:
    "Paso 5 de 7: Selecciona la forma de pago respondiendo con el número correspondiente:\n1. Efectivo\n2. Transferencia\n3. Auto a cuenta",

  askBalance:
    "Paso 6 de 7: ¿Existe algún saldo pendiente por pagar?\n• Responde 0 o NO si ya está liquidado.\n• O escribe el monto entero del saldo pendiente (ejemplo: 25000).",

  askInvoice:
    "Paso 7A de 7: Selecciona el tipo de Factura / Documento de origen o escribe el texto manualmente:\n1. FACTURA ORIGINAL\n2. FACTURA DE AGENCIA\n3. RE-FACTURA\n4. CARTA FACTURA\n(O escribe directamente la descripción exacta del documento de origen).",

  askDelivery:
    "Paso 7B de 7: Indica qué elementos se entregan junto con el vehículo respondiendo con los números separados por coma (ejemplo: 1,2,3,4,5 o 0 si ninguno):\n1. Llaves\n2. Factura endosada / documentos\n3. Tarjeta de circulación\n4. Pagos de tenencia / refrendo\n5. Verificación",

  concurrency: (folio: string) =>
    `No se puede iniciar un trámite si tiene un turno iniciado. Concluya el trámite actual (Folio: ${folio}) antes de comenzar uno nuevo.`,

  invalidMedia: (what: string) =>
    `Archivo no válido. Por favor, envía ${what} para continuar.`,

  retryIne: "No fue posible leer con claridad la credencial. Toma otra foto sin reflejos ni cortes y envíala nuevamente.",

  retryOcra:
    "No se pudieron extraer los datos del vehículo desde el reporte OCRA. Verifica que el archivo sea legible y envíalo de nuevo.",

  invalidPrice: (min: number, max: number) =>
    `Monto inválido. Ingresa únicamente números enteros entre ${min} y ${max}, sin centavos ni símbolos (ejemplo: 1000000).`,

  invalidPayment:
    "Opción no válida. Responde únicamente con 1, 2 o 3:\n1. Efectivo\n2. Transferencia\n3. Auto a cuenta",

  invalidBalance:
    "Entrada inválida. Responde 0 si no hay saldo pendiente, o ingresa una cantidad entera válida menor al precio total acordado.",

  invalidInvoice:
    "Por favor, selecciona una opción (1 a 4) o escribe el nombre del documento de origen (mínimo 3 caracteres).",

  invalidDelivery:
    "Selección inválida. Escribe los números de los documentos/accesorios que se entregan separados por coma (ejemplo: 1,3,4) o 0 si no se entrega ninguno.",

  invalidReview:
    "Respuesta no reconocida. Escribe CONFIRMAR para generar el PDF, o envía un número del 1 al 30 para corregir ese campo.",

  editing: (i: number, label: string, current: string) =>
    `Vas a modificar el campo #${i} (${label}).\nValor actual: ${current}\n\nEscribe el nuevo valor que debe aparecer en el documento:`,

  invalidEdit: (label: string) =>
    `El valor ingresado no es válido para el campo ${label}. Por favor, ingrésalo nuevamente con el formato correcto.`,

  edited: (i: number, label: string) =>
    `Campo #${i} (${label}) actualizado correctamente.`,

  completed: (folio: string) =>
    `Carta Responsiva generada con éxito.\nFolio: ${folio}\n\nTu archivo JSON y el documento PDF permanecerán disponibles durante 24 horas; transcurrido ese plazo serán eliminados automáticamente del sistema.`,

  temporaryError:
    "Ocurrió un problema temporal al procesar tu envío. Tu sesión se conserva; por favor intenta nuevamente en unos segundos."
};