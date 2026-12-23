// Pure cleaning logic. No DOM, no storage: every function here is a global
// function so the browser and the Node tests can use it.

// Remove spaces, tabs and NBSP from both edges of a cell (RF-1, RF-2).
// String.prototype.trim() is not used: it also removes line breaks, and
// RF-1 only covers spaces, tabs and NBSP.
function trimCell(cell) {
  return cell.replace(/^[ \t\u00A0]+|[ \t\u00A0]+$/g, "");
}

// Text that identifies a row: the exact JSON of its cells, not a hash, so two
// different rows never share a fingerprint.
function huella(row) {
  return JSON.stringify(row);
}

// Clean headers and rows: trim every cell, drop repeated rows keeping the
// first one, and count what changed (RF-3, RF-4, RF-5, RF-12, RF-16).
// The received arrays are never modified.
function limpiar(headers, rows) {
  const headersLimpios = [];
  let recortadas = 0;

  headers.forEach(function (header) {
    const celda = trimCell(header);

    if (celda !== header) {
      recortadas = recortadas + 1;
    }

    headersLimpios.push(celda);
  });

  const filasLimpias = [];
  const vistas = new Set();
  let duplicados = 0;

  rows.forEach(function (row) {
    const fila = row.map(trimCell);

    // A row that only exists to be discarded still counts its trimmed cells.
    for (let i = 0; i < fila.length; i = i + 1) {
      if (fila[i] !== row[i]) {
        recortadas = recortadas + 1;
      }
    }

    const h = huella(fila);

    if (vistas.has(h)) {
      duplicados = duplicados + 1;
      return;
    }

    vistas.add(h);
    filasLimpias.push(fila);
  });

  const antes = rows.length;

  return {
    headers: headersLimpios,
    filas: filasLimpias,
    recortadas: recortadas,
    duplicados: duplicados,
    antes: antes,
    despues: antes - duplicados,
  };
}


// True when the quote at posicion opens a quoted field: at the start of the
// text, after a line break, or after a separator. Any other quote is content
// (RF-21).
function abreCampoEntreComillas(texto, posicion) {
  if (texto[posicion] !== '"') {
    return false;
  }

  if (posicion === 0) {
    return true;
  }

  const anterior = texto[posicion - 1];

  return anterior === "\n" || anterior === "," || anterior === ";" ||
    anterior === "\t" || anterior === "|";
}

// List the line breaks that are OUTSIDE quotes: {posicion, tipo} with the
// position of the \r for CRLF and "CRLF" or "LF" as type (RF-8, RF-17).
// A quote opens a field only at the start of a cell (RF-21); inside a quoted
// field, "" is an escaped quote and a single " closes it. A lone \r is content,
// not a line break, so it is ignored.
function escanearSaltos(texto) {
  const saltos = [];
  let dentroDeComillas = false;
  let i = 0;

  while (i < texto.length) {
    const caracter = texto[i];

    if (caracter === '"') {
      if (dentroDeComillas && texto[i + 1] === '"') {
        i = i + 2;
        continue;
      }

      if (dentroDeComillas || abreCampoEntreComillas(texto, i)) {
        dentroDeComillas = !dentroDeComillas;
      }

      i = i + 1;
      continue;
    }

    if (!dentroDeComillas && caracter === "\r" && texto[i + 1] === "\n") {
      saltos.push({ posicion: i, tipo: "CRLF" });
      i = i + 2;
      continue;
    }

    if (!dentroDeComillas && caracter === "\n") {
      saltos.push({ posicion: i, tipo: "LF" });
    }

    i = i + 1;
  }

  return saltos;
}

// One single value for the whole text: "none", "CRLF", "LF" or "mixed".
function detectarSalto(texto) {
  const saltos = escanearSaltos(texto);
  let hayCrlf = false;
  let hayLf = false;

  saltos.forEach(function (salto) {
    if (salto.tipo === "CRLF") {
      hayCrlf = true;
    } else {
      hayLf = true;
    }
  });

  if (hayCrlf && hayLf) {
    return "mixed";
  }

  if (hayCrlf) {
    return "CRLF";
  }

  if (hayLf) {
    return "LF";
  }

  return "none";
}

// Turn the CRLF outside quotes into LF. Breaks inside quotes never change.
function normalizarSaltos(texto) {
  const saltos = escanearSaltos(texto);

  if (saltos.length === 0) {
    return texto;
  }

  let resultado = "";
  let anterior = 0;

  saltos.forEach(function (salto) {
    resultado = resultado + texto.slice(anterior, salto.posicion);

    if (salto.tipo === "CRLF") {
      resultado = resultado + "\n";
      anterior = salto.posicion + 2;
    } else {
      anterior = salto.posicion;
    }
  });

  return resultado + texto.slice(anterior);
}


// Drop lines with no characters. A line with only quotes or spaces is kept.
// The text must already use LF for the breaks outside quotes. A quote opens a
// field only at the start of a cell (RF-21); inside a quoted field, "" is an
// escaped quote and a single " closes it. An LF inside quotes is content, so it
// never closes a line (RF-6).
function quitarLineasVacias(texto) {
  const lineas = [];
  let inicioLinea = 0;
  let dentroDeComillas = false;
  let i = 0;

  while (i < texto.length) {
    const caracter = texto[i];

    if (caracter === '"') {
      if (dentroDeComillas && texto[i + 1] === '"') {
        i = i + 2;
        continue;
      }

      if (dentroDeComillas || abreCampoEntreComillas(texto, i)) {
        dentroDeComillas = !dentroDeComillas;
      }

      i = i + 1;
      continue;
    }

    if (!dentroDeComillas && caracter === "\n") {
      const linea = texto.slice(inicioLinea, i);

      if (linea.length > 0) {
        lineas.push(linea);
      }

      inicioLinea = i + 1;
    }

    i = i + 1;
  }

  const ultimaLinea = texto.slice(inicioLinea);

  if (ultimaLinea.length > 0) {
    lineas.push(ultimaLinea);
  }

  return lineas.join("\n");
}

// True when the text starts with the BOM character (RF-9).
function tieneBom(texto) {
  return texto.charCodeAt(0) === 0xFEFF;
}

// True when the text ends with a line break, CRLF included (RF-18).
// A lone \r is not a line break, so it returns false.
function terminaEnSalto(texto) {
  return texto.endsWith("\n");
}

// Decode UTF-8 bytes keeping a possible BOM as the first character (RF-9).
function decodificarBytes(bytes) {
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
}

const ENCODING_UNSUPPORTED_MESSAGE = "This file's encoding is not supported. Nothing was changed.";

// True when a byte is a valid UTF-8 continuation byte.
function esContinuacion(byte) {
  return byte >= 0x80 && byte <= 0xBF;
}

// True when any position of the bytes starts a valid UTF-8 sequence of two or
// more bytes (RFC 3629). A sequence cut off by the end does not count.
function tieneSecuenciaUtf8Valida(bytes) {
  let i = 0;

  while (i < bytes.length) {
    const b1 = bytes[i];
    const b2 = bytes[i + 1];
    const b3 = bytes[i + 2];
    const b4 = bytes[i + 3];

    if (b1 >= 0xC2 && b1 <= 0xDF && esContinuacion(b2)) {
      return true;
    }

    if (b1 === 0xE0 && b2 >= 0xA0 && b2 <= 0xBF && esContinuacion(b3)) {
      return true;
    }

    if (b1 >= 0xE1 && b1 <= 0xEC && esContinuacion(b2) && esContinuacion(b3)) {
      return true;
    }

    if (b1 === 0xED && b2 >= 0x80 && b2 <= 0x9F && esContinuacion(b3)) {
      return true;
    }

    if (b1 >= 0xEE && b1 <= 0xEF && esContinuacion(b2) && esContinuacion(b3)) {
      return true;
    }

    if (b1 === 0xF0 && b2 >= 0x90 && b2 <= 0xBF && esContinuacion(b3) && esContinuacion(b4)) {
      return true;
    }

    if (b1 >= 0xF1 && b1 <= 0xF3 && esContinuacion(b2) && esContinuacion(b3) && esContinuacion(b4)) {
      return true;
    }

    if (b1 === 0xF4 && b2 >= 0x80 && b2 <= 0x8F && esContinuacion(b3) && esContinuacion(b4)) {
      return true;
    }

    i = i + 1;
  }

  return false;
}

// Characters for bytes 80-9F in Windows-1252 (RF-2). The five undefined
// positions keep null and fall back to their own byte code.
const TABLA_WINDOWS_1252 = [
  0x20AC, null, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021,
  0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, null, 0x017D, null,
  null, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
  0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, null, 0x017E, 0x0178,
];

// Decode Windows-1252 bytes in blocks of 8192 (RF-2).
function decodificarWindows1252(bytes) {
  const bloques = [];
  let inicio = 0;

  while (inicio < bytes.length) {
    const fin = Math.min(inicio + 8192, bytes.length);
    const codigos = [];

    for (let i = inicio; i < fin; i = i + 1) {
      const byte = bytes[i];

      if (byte >= 0x80 && byte <= 0x9F) {
        const caracter = TABLA_WINDOWS_1252[byte - 0x80];

        codigos.push(caracter !== null ? caracter : byte);
      } else {
        codigos.push(byte);
      }
    }

    bloques.push(String.fromCharCode.apply(null, codigos));
    inicio = fin;
  }

  return bloques.join("");
}

// Decide the encoding of the file and decode it (RF-1, RF-9, RF-10).
// Returns { text, converted }; throws when the bytes cannot be read safely.
function decodificarArchivo(bytes) {
  if (bytes.indexOf(0) !== -1) {
    throw new Error(ENCODING_UNSUPPORTED_MESSAGE);
  }

  const primerByte = bytes[0];
  const segundoByte = bytes[1];

  if ((primerByte === 0xFF && segundoByte === 0xFE) ||
      (primerByte === 0xFE && segundoByte === 0xFF)) {
    throw new Error(ENCODING_UNSUPPORTED_MESSAGE);
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);

    return { text: text, converted: false };
  } catch (error) {
    if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      throw new Error(ENCODING_UNSUPPORTED_MESSAGE);
    }

    if (bytes.indexOf(0x81) !== -1 || bytes.indexOf(0x8D) !== -1 ||
        bytes.indexOf(0x8F) !== -1 || bytes.indexOf(0x90) !== -1 ||
        bytes.indexOf(0x9D) !== -1) {
      throw new Error(ENCODING_UNSUPPORTED_MESSAGE);
    }

    if (tieneSecuenciaUtf8Valida(bytes)) {
      throw new Error(ENCODING_UNSUPPORTED_MESSAGE);
    }

    // Not valid UTF-8: decode as Windows-1252 (RF-2).
    return { text: decodificarWindows1252(bytes), converted: true };
  }
}
