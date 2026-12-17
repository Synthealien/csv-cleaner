// Export layer. Builds the output text and the new filename.
// Pure functions, no DOM access.

/**
 * Return the export filename: original name without its .csv extension
 * (case-insensitive) plus _cleaned.csv. If there is no .csv extension,
 * just append _cleaned.csv. Always adds the suffix, even if the name
 * already ends with _cleaned (RF-10, RF-11, RF-14).
 * @param {string} nombreOriginal - The original filename.
 * @returns {string} The new filename for the cleaned file.
 */
function nombreExportado(nombreOriginal) {
  let base = nombreOriginal;
  if (nombreOriginal.toLowerCase().endsWith(".csv")) {
    base = nombreOriginal.slice(0, -4);
  }
  return base + "_cleaned.csv";
}

// Write one row, keeping RF-19's empty single-cell row as an explicit "".
function filaExportada(fila, separador) {
  // RF-19: an empty single-cell row would be an empty line, which is dropped
  // when read again, so write it as an explicit quoted empty value.
  if (fila.length === 1 && fila[0] === "") {
    return '""';
  }

  return Papa.unparse([fila], {
    delimiter: separador,
    newline: "\n",
    escapeFormulae: false,
  });
}

/**
 * Build the final CSV text from headers and rows.
 * Uses Papa.unparse with the given delimiter and newline.
 * Adds BOM and trailing newline as specified (RF-7, RF-8, RF-9, RF-12, RF-18).
 * @param {string[]} headers - Header row.
 * @param {string[][]} filas - Data rows.
 * @param {string} separador - Field delimiter (comma, semicolon, tab).
 * @param {string} newline - "CRLF", "LF", "mixed" (mixed line breaks) or
 *   "none" (no line breaks); "mixed" and "none" are exported with LF.
 * @param {boolean} hasBom - Whether to prepend BOM.
 * @param {boolean} endsWithNewline - Whether to append a final newline.
 * @returns {string} The complete CSV text.
 */
function textoExportado(headers, filas, separador, newline, hasBom, endsWithNewline) {
  const data = [headers].concat(filas);

  const nl = newline === "CRLF" ? "\r\n" : "\n";

  let csv = data.map(function (fila) {
    return filaExportada(fila, separador);
  }).join(nl);

  if (hasBom) {
    csv = "\uFEFF" + csv;
  }

  if (endsWithNewline) {
    csv += nl;
  }

  return csv;
}