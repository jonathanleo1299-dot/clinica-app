function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  
  // Parsea el contenido enviado desde nuestra aplicación web
  var data = JSON.parse(e.postData.contents);
  
  // Si la hoja está totalmente vacía, crea los encabezados (títulos)
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["CEDULA", "NOMBRES COMPLETOS", "DOCTOR ASIGNADO", "FECHA Y HORA DE CITA", "ESTADO", "FECHA DE REGISTRO"]);
    
    // Dale un poco de estilo a los títulos
    sheet.getRange("A1:F1").setFontWeight("bold").setBackground("#0D9488").setFontColor("white");
  }
  
  // Escribe la nueva fila con los datos del paciente o cita
  sheet.appendRow([
    "'" + data.cedula,  // La comilla simple evita que Google Sheets borre el cero a la izquierda
    data.name,
    data.doctor,
    data.dateTime,
    data.status,
    new Date().toLocaleString() // Saber cuándo se envió el registro
  ]);
  
  // Responde con éxito
  return ContentService.createTextOutput(JSON.stringify({"status": "success"})).setMimeType(ContentService.MimeType.JSON);
}
