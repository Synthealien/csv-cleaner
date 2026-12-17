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
