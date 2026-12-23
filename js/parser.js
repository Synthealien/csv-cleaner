// CSV parsing layer. Turns text or a File into headers + rows, using Papa Parse.
// This file has no DOM access: it only reads the file and returns data.

const MAX_FILE_SIZE_MB = 10;

// Warning shown when a file is converted from Windows-1252 (RF-3).
const ENCODING_WARNING_MESSAGE = "Detected non-UTF-8 encoding; read as Windows-1252.";

/**
 * Parse CSV text and return its headers, rows, delimiter and warnings.
 * Pure: the same text always gives the same result (RF-6, RF-7, RF-9, RF-13,
 * RF-15, RF-17).
 * @param {string} texto - The CSV text, BOM included if the original had one.
 * @returns {{headers: string[], rows: string[][], delimiter: string, errors: Array, newline: string, hasBom: boolean, endsWithNewline: boolean}}
 */
function parsearTexto(texto) {
  const hasBom = tieneBom(texto);

  // The BOM is removed before reading so it never reaches the first header.
  if (hasBom) {
    texto = texto.slice(1);
  }

  // Empty file, only a BOM or only line breaks: same message (RF-15).
  if (texto.replace(/[\r\n]/g, "").length === 0) {
    throw new Error("This file is empty.");
  }

  const newline = detectarSalto(texto);
  const endsWithNewline = terminaEnSalto(texto);

  // Papa Parse only recognises one kind of line break (RF-17).
  texto = normalizarSaltos(texto);

  // Drop truly empty lines but keep lines with quotes or spaces (RF-6).
  texto = quitarLineasVacias(texto);

  if (texto.length === 0) {
    throw new Error("This file is empty.");
  }

  const results = Papa.parse(texto, {
    delimiter: "", // Let Papa Parse detect the delimiter.
    skipEmptyLines: false,
    newline: "\n",
  });

  // An unterminated quoted value has priority over anything else (RF-13).
  const missingQuote = results.errors.find(function (error) {
    return error.code === "MissingQuotes";
  });

  if (missingQuote) {
    throw new Error("This file has an unclosed quote. Nothing was changed. Please fix the file and try again.");
  }

  if (results.data.length === 0) {
    throw new Error("This file is empty.");
  }

  const headers = results.data[0].slice();
  const rows = results.data.slice(1);

  return {
    headers: headers,
    rows: rows,
    delimiter: results.meta.delimiter || ",",
    errors: results.errors,
    newline: newline,
    hasBom: hasBom,
    endsWithNewline: endsWithNewline,
  };
}

/**
 * Read a CSV file and resolve with the same data as parsearTexto plus
 * encodingWarning.
 * @param {File} file - The file chosen by the user.
 * @returns {Promise<{headers: string[], rows: string[][], delimiter: string, errors: Array, newline: string, hasBom: boolean, endsWithNewline: boolean, encodingWarning: string|null}>}
 */
function parseCsvFile(file) {
  return new Promise(function (resolve, reject) {
    // Fail early, before asking Papa Parse to read anything.
    if (typeof Papa === "undefined") {
      reject(new Error("The CSV library failed to load."));
      return;
    }

    if (file.size === 0) {
      reject(new Error("This file is empty."));
      return;
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      reject(new Error("This file is too large. The maximum size is " + MAX_FILE_SIZE_MB + " MB."));
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      reject(new Error("Please choose a .csv file."));
      return;
    }

    file.arrayBuffer().then(function (buffer) {
      let decodificado;
      let resultado;

      try {
        decodificado = decodificarArchivo(new Uint8Array(buffer));
        resultado = parsearTexto(decodificado.text);
      } catch (error) {
        // The message comes from the parsing layer (RF-13, RF-15).
        reject(error);
        return;
      }

      if (decodificado.converted) {
        resultado.hasBom = true;
        resultado.encodingWarning = ENCODING_WARNING_MESSAGE;
      } else {
        resultado.encodingWarning = null;
      }

      resolve(resultado);
    }, function () {
      reject(new Error("The file could not be read."));
    });
  });
}