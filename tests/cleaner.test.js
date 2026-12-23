// Tests for js/cleaner.js. The browser files have no import/export: they
// define global functions, so this file loads the source with eval at the
// top level (not inside a test) to make those functions visible here.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const cleanerPath = path.join(__dirname, "..", "js", "cleaner.js");
const cleanerSource = fs.readFileSync(cleanerPath, "utf8");

eval(cleanerSource);

test("cleaner.js defines trimCell", function () {
  assert.strictEqual(typeof trimCell, "function");
});

test("trimCell removes spaces at both edges", function () {
  assert.strictEqual(trimCell("  a  "), "a");
});

test("trimCell removes tabs at the edges", function () {
  assert.strictEqual(trimCell("\ta\t"), "a");
});

test("trimCell removes NBSP at the edges", function () {
  assert.strictEqual(trimCell("\u00A0a\u00A0"), "a");
});

test("trimCell removes a mix of spaces, tabs and NBSP at the edges", function () {
  assert.strictEqual(trimCell(" \t\u00A0a\u00A0\t "), "a");
});

test("trimCell keeps inner spaces", function () {
  assert.strictEqual(trimCell("a  b"), "a  b");
  assert.strictEqual(trimCell(" a  b "), "a  b");
});

test("trimCell turns a cell of only spaces into an empty string", function () {
  assert.strictEqual(trimCell("   "), "");
});

test("trimCell leaves a cell without extra spaces unchanged", function () {
  assert.strictEqual(trimCell("a"), "a");
});

test("trimCell does not remove line breaks at the edges", function () {
  assert.strictEqual(trimCell("\na\n"), "\na\n");
});
test("limpiar keeps headers and rows unchanged when there is nothing to clean", function () {
  const result = limpiar(["id", "name"], [["1", "Ana"], ["2", "Luis"]]);

  assert.deepStrictEqual(result, {
    headers: ["id", "name"],
    filas: [["1", "Ana"], ["2", "Luis"]],
    recortadas: 0,
    duplicados: 0,
    antes: 2,
    despues: 2,
  });
});

test("limpiar trims the header cells and counts them", function () {
  const result = limpiar([" id ", "name\t"], []);

  assert.deepStrictEqual(result.headers, ["id", "name"]);
  assert.strictEqual(result.recortadas, 2);
  assert.strictEqual(result.antes, 0);
  assert.strictEqual(result.despues, 0);
});

test("limpiar keeps repeated and empty headers as they are", function () {
  const result = limpiar(["a", "a", ""], [["1", "2", "3"]]);

  assert.deepStrictEqual(result.headers, ["a", "a", ""]);
  assert.deepStrictEqual(result.filas, [["1", "2", "3"]]);
});

test("limpiar keeps the first appearance of each duplicate", function () {
  const result = limpiar(["h"], [
    ["1", "Ana"],
    ["2", "Luis"],
    ["1", "Ana"],
    ["3", "Eva"],
    ["2", "Luis"],
  ]);

  assert.deepStrictEqual(result.filas, [["1", "Ana"], ["2", "Luis"], ["3", "Eva"]]);
  assert.strictEqual(result.duplicados, 2);
  assert.strictEqual(result.antes, 5);
  assert.strictEqual(result.despues, 3);
});

test("limpiar removes duplicates created by trimming", function () {
  const result = limpiar(["h"], [[" a "], ["a"]]);

  assert.deepStrictEqual(result.filas, [["a"]]);
  assert.strictEqual(result.duplicados, 1);
  assert.strictEqual(result.recortadas, 1);
  assert.strictEqual(result.antes, 2);
  assert.strictEqual(result.despues, 1);
});

test("limpiar treats upper and lower case as different", function () {
  const result = limpiar(["h"], [["A"], ["a"]]);

  assert.deepStrictEqual(result.filas, [["A"], ["a"]]);
  assert.strictEqual(result.duplicados, 0);
});

test("limpiar treats inner spaces as different", function () {
  const result = limpiar(["h"], [["a  b"], ["a b"]]);

  assert.deepStrictEqual(result.filas, [["a  b"], ["a b"]]);
  assert.strictEqual(result.duplicados, 0);
});

test("limpiar does not fill or cut columns", function () {
  const result = limpiar(["h"], [["a", "b"], ["a", "b", ""]]);

  assert.deepStrictEqual(result.filas, [["a", "b"], ["a", "b", ""]]);

  const shortHeader = limpiar(["h1"], [["1", "2", "3"]]);

  assert.deepStrictEqual(shortHeader.headers, ["h1"]);
  assert.deepStrictEqual(shortHeader.filas, [["1", "2", "3"]]);
});

test("limpiar keeps one of the rows made only of empty cells", function () {
  const emptyCells = limpiar(["h"], [["", ""], ["", ""]]);

  assert.deepStrictEqual(emptyCells.filas, [["", ""]]);
  assert.strictEqual(emptyCells.duplicados, 1);

  const afterTrim = limpiar(["h"], [["  ", ""], ["", ""]]);

  assert.deepStrictEqual(afterTrim.filas, [["", ""]]);
  assert.strictEqual(afterTrim.duplicados, 1);
  assert.strictEqual(afterTrim.recortadas, 1);
});

test("limpiar keeps a single row when all rows are duplicates", function () {
  const result = limpiar(["h"], [["x"], ["x"], ["x"]]);

  assert.deepStrictEqual(result.filas, [["x"]]);
  assert.strictEqual(result.duplicados, 2);
  assert.strictEqual(result.antes, 3);
  assert.strictEqual(result.despues, 1);
});

test("limpiar works with no rows", function () {
  const result = limpiar(["a"], []);

  assert.deepStrictEqual(result.filas, []);
  assert.strictEqual(result.antes, 0);
  assert.strictEqual(result.despues, 0);
});

test("limpiar keeps despues equal to antes minus duplicados", function () {
  const result = limpiar(["h"], [
    ["1", "Ana"],
    ["2", "Luis"],
    ["1", "Ana"],
    ["3", "Eva"],
    ["2", "Luis"],
  ]);

  assert.strictEqual(result.despues, result.antes - result.duplicados);
  assert.strictEqual(result.despues, result.filas.length);
});

test("limpiar does not modify the received headers and rows", function () {
  const headers = [" id ", "name"];
  const rows = [[" 1 ", "Ana"], ["1", "Ana"]];
  const headersCopy = JSON.parse(JSON.stringify(headers));
  const rowsCopy = JSON.parse(JSON.stringify(rows));

  limpiar(headers, rows);

  assert.deepStrictEqual(headers, headersCopy);
  assert.deepStrictEqual(rows, rowsCopy);
});

test("huella tells apart rows with a different number of cells", function () {
  assert.notStrictEqual(huella(["a", "b,c"]), huella(["a,b", "c"]));
  assert.strictEqual(huella(["a", "b"]), huella(["a", "b"]));
  assert.notStrictEqual(huella(["a", "b"]), huella(["a", "b", ""]));
});

test("limpiar counts trimmed cells of rows discarded as duplicates", function () {
  const result = limpiar(["h"], [["a"], [" a "]]);

  assert.deepStrictEqual(result.filas, [["a"]]);
  assert.strictEqual(result.duplicados, 1);
  assert.strictEqual(result.recortadas, 1);
  assert.strictEqual(result.antes, 2);
  assert.strictEqual(result.despues, 1);
});

test("detectarSalto returns none when there are no line breaks", function () {
  assert.strictEqual(detectarSalto("a,b"), "none");
});

test("detectarSalto returns CRLF when every break is CRLF", function () {
  assert.strictEqual(detectarSalto("a\r\nb\r\n"), "CRLF");
});

test("detectarSalto returns LF when every break is LF", function () {
  assert.strictEqual(detectarSalto("a\nb\n"), "LF");
});

test("detectarSalto returns mixed when both kinds appear", function () {
  assert.strictEqual(detectarSalto("a\r\nb\nc"), "mixed");
});

test("detectarSalto ignores line breaks inside quotes", function () {
  assert.strictEqual(detectarSalto("a,\"x\r\ny\"\r\nb"), "CRLF");
  assert.strictEqual(detectarSalto("a,\"x\ny\"\r\nb"), "CRLF");
});

test("detectarSalto is not confused by escaped quotes", function () {
  assert.strictEqual(detectarSalto("a,\"x\"\"y\"\r\nb"), "CRLF");
  assert.strictEqual(detectarSalto("a,\"x\"\"y\"\nb"), "LF");
});

test("escanearSaltos returns position and type of the breaks outside quotes", function () {
  assert.deepStrictEqual(escanearSaltos("a\r\nb\nc"), [
    { posicion: 1, tipo: "CRLF" },
    { posicion: 4, tipo: "LF" },
  ]);
});

test("escanearSaltos ignores a lone carriage return", function () {
  assert.deepStrictEqual(escanearSaltos("a\rb\n"), [{ posicion: 3, tipo: "LF" }]);
});

test("normalizarSaltos changes the CRLF outside quotes to LF", function () {
  assert.strictEqual(normalizarSaltos("a\r\nb"), "a\nb");
  assert.strictEqual(normalizarSaltos("a\r\nb\nc"), "a\nb\nc");
});

test("normalizarSaltos keeps the CRLF inside quotes", function () {
  assert.strictEqual(normalizarSaltos("a,\"x\r\ny\""), "a,\"x\r\ny\"");
});

test("normalizarSaltos keeps the LF breaks as they are", function () {
  assert.strictEqual(normalizarSaltos("a\nb"), "a\nb");
});

test("normalizarSaltos changes the CRLF outside quotes and keeps the inner one", function () {
  assert.strictEqual(normalizarSaltos("a,\"x\r\ny\"\r\nb"), "a,\"x\r\ny\"\nb");
});

test("normalizarSaltos keeps the inner CRLF when there is an escaped quote", function () {
  assert.strictEqual(normalizarSaltos("a,\"x\"\"\r\ny\"\r\nb"), "a,\"x\"\"\r\ny\"\nb");
});

test("escanearSaltos does not count the break inside quotes", function () {
  assert.deepStrictEqual(escanearSaltos("\"a\nb\"\nc"), [{ posicion: 5, tipo: "LF" }]);
});

test("quitarLineasVacias discards empty lines in the middle and at the end", function () {
  assert.strictEqual(quitarLineasVacias("a\n\nb\n\n"), "a\nb");
});

test("quitarLineasVacias keeps a line made only of spaces", function () {
  assert.strictEqual(quitarLineasVacias("a\n   \nb"), "a\n   \nb");
});

test("quitarLineasVacias keeps an LF inside quotes", function () {
  assert.strictEqual(quitarLineasVacias("\"a\nb\"\n\nc"), "\"a\nb\"\nc");
});

test("quitarLineasVacias works after normalizarSaltos with mixed breaks", function () {
  const texto = normalizarSaltos("a\r\n\r\nb\nc\n\n");

  assert.strictEqual(quitarLineasVacias(texto), "a\nb\nc");
});

test("abreCampoEntreComillas only accepts the start of a cell", function () {
  assert.strictEqual(abreCampoEntreComillas("\"a", 0), true);
  assert.strictEqual(abreCampoEntreComillas("a\n\"b", 2), true);
  assert.strictEqual(abreCampoEntreComillas("a,\"b", 2), true);
  assert.strictEqual(abreCampoEntreComillas("a;\"b", 2), true);
  assert.strictEqual(abreCampoEntreComillas("a\t\"b", 2), true);
  assert.strictEqual(abreCampoEntreComillas("a|\"b", 2), true);
  assert.strictEqual(abreCampoEntreComillas("5\" tubo", 1), false);
  assert.strictEqual(abreCampoEntreComillas("a, \"b", 3), false);
});

test("escanearSaltos ignores a lone quote in an unquoted cell (CRLF)", function () {
  assert.deepStrictEqual(escanearSaltos("a,b\r\n1,5\" tubo\r\n2,c"), [
    { posicion: 3, tipo: "CRLF" },
    { posicion: 14, tipo: "CRLF" },
  ]);
});

test("quitarLineasVacias drops an empty line after a lone quote (LF)", function () {
  assert.strictEqual(quitarLineasVacias("a,b\n1,5\" tubo\n\n2,c"), "a,b\n1,5\" tubo\n2,c");
});

test("quitarLineasVacias drops an empty line after a lone quote (CRLF input)", function () {
  const texto = normalizarSaltos("a,b\r\n1,5\" tubo\r\n\r\n2,c");

  assert.strictEqual(quitarLineasVacias(texto), "a,b\n1,5\" tubo\n2,c");
});

test("escanearSaltos opens a quote after a semicolon, a tab and a pipe", function () {
  assert.deepStrictEqual(escanearSaltos("a;\"x\ny\"\nb"), [{ posicion: 7, tipo: "LF" }]);
  assert.deepStrictEqual(escanearSaltos("a\t\"x\ny\"\nb"), [{ posicion: 7, tipo: "LF" }]);
  assert.deepStrictEqual(escanearSaltos("a|\"x\ny\"\nb"), [{ posicion: 7, tipo: "LF" }]);
});

test("quitarLineasVacias keeps a real quoted field with an inner LF", function () {
  assert.strictEqual(quitarLineasVacias("a,\"x\ny\"\n\nb"), "a,\"x\ny\"\nb");
});

test("normalizarSaltos keeps a real quoted field with an inner LF", function () {
  assert.strictEqual(normalizarSaltos("a,\"x\ny\"\nb"), "a,\"x\ny\"\nb");
});

test("normalizarSaltos keeps a real quoted field with an inner CRLF", function () {
  assert.strictEqual(normalizarSaltos("a,\"x\r\ny\"\r\nb"), "a,\"x\r\ny\"\nb");
});

test("escanearSaltos ignores a CRLF inside a field quoted at the start", function () {
  assert.deepStrictEqual(escanearSaltos("\"a\r\nb\"\r\nc"), [{ posicion: 6, tipo: "CRLF" }]);
});

test("normalizarSaltos treats a quote after a space as content", function () {
  assert.strictEqual(normalizarSaltos("a, \"b\r\nc\"\r\nd"), "a, \"b\nc\"\nd");
});

test("tieneBom detects the BOM at the beginning of the text", function () {
  assert.strictEqual(tieneBom("\uFEFFa,b"), true);
  assert.strictEqual(tieneBom("a,b"), false);
  assert.strictEqual(tieneBom(""), false);
  assert.strictEqual(tieneBom("a\uFEFFb"), false);
});

test("terminaEnSalto detects a final line break", function () {
  assert.strictEqual(terminaEnSalto("a,b\n"), true);
  assert.strictEqual(terminaEnSalto("a,b\r\n"), true);
  assert.strictEqual(terminaEnSalto("a,b"), false);
  assert.strictEqual(terminaEnSalto(""), false);
  assert.strictEqual(terminaEnSalto("a,b\r"), false);
});

test("decodificarBytes keeps the BOM as the first character", function () {
  const texto = decodificarBytes(new Uint8Array([0xEF, 0xBB, 0xBF, 0x61, 0x2C, 0x62]));

  assert.strictEqual(texto, "\uFEFFa,b");
  assert.strictEqual(tieneBom(texto), true);
});

test("decodificarBytes decodes UTF-8 without adding a BOM", function () {
  const texto = decodificarBytes(new Uint8Array([0x61, 0x2C, 0xC3, 0xA9]));

  assert.strictEqual(texto, "a,\u00e9");
  assert.strictEqual(tieneBom(texto), false);
});

const MENSAJE_RECHAZO = "This file's encoding is not supported. Nothing was changed.";

function assertRechazo(bytes) {
  assert.throws(function () {
    decodificarArchivo(bytes);
  }, { message: MENSAJE_RECHAZO });
}

test("decodificarArchivo decodes ASCII without conversion", function () {
  const resultado = decodificarArchivo(new Uint8Array([0x61, 0x2C, 0x62]));

  assert.deepStrictEqual(resultado, { text: "a,b", converted: false });
});

test("decodificarArchivo decodes UTF-8 without conversion", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xC3, 0xA9]));

  assert.deepStrictEqual(resultado, { text: "\u00e9", converted: false });
});

test("decodificarArchivo keeps the BOM as the first character", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xEF, 0xBB, 0xBF, 0x61]));

  assert.strictEqual(resultado.text, "\uFEFFa");
  assert.strictEqual(resultado.converted, false);
});

test("decodificarArchivo decodes an empty file", function () {
  const resultado = decodificarArchivo(new Uint8Array([]));

  assert.deepStrictEqual(resultado, { text: "", converted: false });
});

test("decodificarArchivo rejects a UTF-8 file with a 00 byte", function () {
  assertRechazo(new Uint8Array([0x61, 0x00, 0x62]));
});

test("decodificarArchivo rejects a byte followed by 00", function () {
  assertRechazo(new Uint8Array([0xE9, 0x00]));
});

test("decodificarArchivo rejects a UTF-16 LE BOM", function () {
  assertRechazo(new Uint8Array([0xFF, 0xFE, 0x61]));
});

test("decodificarArchivo rejects a UTF-16 BE BOM", function () {
  assertRechazo(new Uint8Array([0xFE, 0xFF, 0x61]));
});

test("decodificarArchivo rejects UTF-16 without a BOM", function () {
  assertRechazo(new Uint8Array([0x61, 0x00, 0x2C, 0x00]));
});

test("tieneSecuenciaUtf8Valida accepts a 2-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xC3, 0xA9])), true);
});

test("tieneSecuenciaUtf8Valida accepts a 3-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xE2, 0x82, 0xAC])), true);
});

test("tieneSecuenciaUtf8Valida accepts a 4-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xF0, 0x9F, 0x98, 0x80])), true);
});

test("tieneSecuenciaUtf8Valida accepts the upper bound of a 3-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xED, 0x9F, 0xBF])), true);
});

test("tieneSecuenciaUtf8Valida finds a sequence in the middle", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0x61, 0xC3, 0xA9])), true);
});

test("tieneSecuenciaUtf8Valida rejects a lone byte", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xE9])), false);
});

test("tieneSecuenciaUtf8Valida rejects ASCII only", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0x61, 0x62])), false);
});

test("tieneSecuenciaUtf8Valida rejects an overlong 2-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xC0, 0x80])), false);
});

test("tieneSecuenciaUtf8Valida rejects a bad continuation byte", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xC3, 0x28])), false);
});

test("tieneSecuenciaUtf8Valida rejects a surrogate 3-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xED, 0xA0, 0x80])), false);
});

test("tieneSecuenciaUtf8Valida rejects an overlong 3-byte sequence", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xE0, 0x80, 0x80])), false);
});

test("tieneSecuenciaUtf8Valida rejects a 4-byte sequence above U+10FFFF", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xF4, 0x90, 0x80, 0x80])), false);
});

test("tieneSecuenciaUtf8Valida rejects a truncated sequence at the end", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([0xE2, 0x82])), false);
});

test("tieneSecuenciaUtf8Valida rejects an empty file", function () {
  assert.strictEqual(tieneSecuenciaUtf8Valida(new Uint8Array([])), false);
});

test("decodificarArchivo rejects a UTF-8 BOM followed by invalid bytes", function () {
  assertRechazo(new Uint8Array([0xEF, 0xBB, 0xBF, 0x61, 0xE9]));
});

test("decodificarArchivo rejects the undefined byte 81", function () {
  assertRechazo(new Uint8Array([0x61, 0x81]));
});

test("decodificarArchivo rejects the undefined byte 8d", function () {
  assertRechazo(new Uint8Array([0x61, 0x8D]));
});

test("decodificarArchivo rejects the undefined byte 8f", function () {
  assertRechazo(new Uint8Array([0x61, 0x8F]));
});

test("decodificarArchivo rejects the undefined byte 90", function () {
  assertRechazo(new Uint8Array([0x61, 0x90]));
});

test("decodificarArchivo rejects the undefined byte 9d", function () {
  assertRechazo(new Uint8Array([0x61, 0x9D]));
});

test("decodificarArchivo rejects a valid sequence mixed with an invalid byte", function () {
  assertRechazo(new Uint8Array([0xC3, 0xA9, 0xE9]));
});

test("decodificarArchivo rejects mixed text with a valid sequence and an invalid byte", function () {
  assertRechazo(new Uint8Array([0x4A, 0x6F, 0x73, 0xC3, 0xA9, 0x20, 0xE9]));
});

test("decodificarArchivo decodes 81 as a continuation byte without conversion", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xC2, 0x81]));

  assert.deepStrictEqual(resultado, { text: "\u0081", converted: false });
});

test("decodificarArchivo decodes a valid UTF-8 BOM with an accent without conversion", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xEF, 0xBB, 0xBF, 0xC3, 0xA9]));

  assert.strictEqual(resultado.text, "\uFEFF\u00e9");
  assert.strictEqual(resultado.converted, false);
});

test("decodificarWindows1252 decodes e9 as an accent", function () {
  assert.strictEqual(decodificarWindows1252(new Uint8Array([0xE9])), "\u00E9");
});

test("decodificarWindows1252 decodes 4a 6f 73 e9", function () {
  assert.strictEqual(
    decodificarWindows1252(new Uint8Array([0x4A, 0x6F, 0x73, 0xE9])),
    "Jos\u00E9"
  );
});

test("decodificarWindows1252 keeps ASCII unchanged", function () {
  assert.strictEqual(
    decodificarWindows1252(new Uint8Array([0x41, 0x62, 0x63])),
    "Abc"
  );
});

test("decodificarWindows1252 decodes a0 as NBSP", function () {
  assert.strictEqual(decodificarWindows1252(new Uint8Array([0xA0])), "\u00A0");
});

test("decodificarWindows1252 decodes ff as y with diaeresis", function () {
  assert.strictEqual(decodificarWindows1252(new Uint8Array([0xFF])), "\u00FF");
});

test("decodificarWindows1252 decodes a1 as inverted exclamation", function () {
  assert.strictEqual(decodificarWindows1252(new Uint8Array([0xA1])), "\u00A1");
});

test("decodificarWindows1252 maps the 80-9f table", function () {
  const tabla = [
    [0x80, "\u20AC"],
    [0x82, "\u201A"],
    [0x83, "\u0192"],
    [0x84, "\u201E"],
    [0x85, "\u2026"],
    [0x86, "\u2020"],
    [0x87, "\u2021"],
    [0x88, "\u02C6"],
    [0x89, "\u2030"],
    [0x8A, "\u0160"],
    [0x8B, "\u2039"],
    [0x8C, "\u0152"],
    [0x8E, "\u017D"],
    [0x91, "\u2018"],
    [0x92, "\u2019"],
    [0x93, "\u201C"],
    [0x94, "\u201D"],
    [0x95, "\u2022"],
    [0x96, "\u2013"],
    [0x97, "\u2014"],
    [0x98, "\u02DC"],
    [0x99, "\u2122"],
    [0x9A, "\u0161"],
    [0x9B, "\u203A"],
    [0x9C, "\u0153"],
    [0x9E, "\u017E"],
    [0x9F, "\u0178"],
  ];

  tabla.forEach(function (par) {
    const texto = decodificarWindows1252(new Uint8Array([par[0]]));

    assert.strictEqual(texto, par[1]);
  });
});

test("decodificarWindows1252 decodes 100000 bytes in blocks without a stack error", function () {
  const bytes = new Uint8Array(100000);
  bytes.fill(0xE9);

  const texto = decodificarWindows1252(bytes);

  assert.strictEqual(texto.length, 100000);
  assert.strictEqual(texto, "\u00E9".repeat(100000));
});

test("decodificarArchivo converts Windows-1252 without a valid UTF-8 sequence", function () {
  const resultado = decodificarArchivo(new Uint8Array([0x4A, 0x6F, 0x73, 0xE9]));

  assert.deepStrictEqual(resultado, { text: "Jos\u00E9", converted: true });
});

test("decodificarArchivo converts an overlong UTF-8 sequence as Windows-1252", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xC0, 0x80]));

  assert.deepStrictEqual(resultado, { text: "\u00C0\u20AC", converted: true });
});

test("decodificarArchivo converts a surrogate as Windows-1252", function () {
  const resultado = decodificarArchivo(new Uint8Array([0xED, 0xA0, 0x80]));

  assert.deepStrictEqual(resultado, { text: "\u00ED\u00A0\u20AC", converted: true });
});

test("decodificarArchivo rejects a 4-byte sequence above U+10FFFF", function () {
  assertRechazo(new Uint8Array([0xF4, 0x90, 0x80, 0x80]));
});

test("decodificarArchivo converts a Windows-1252 sample with accents", function () {
  const bytes = new Uint8Array([
    0x4A, 0x6F, 0x73, 0xE9, 0x3B, 0x42, 0x6F, 0x67, 0x6F, 0x74, 0xE1, 0x3B,
    0x4D, 0x61, 0x72, 0xED, 0x61, 0x3B, 0x4D, 0x65, 0x64, 0x65, 0x6C, 0x6C,
    0xED, 0x6E,
  ]);

  const resultado = decodificarArchivo(bytes);

  assert.deepStrictEqual(resultado, {
    text: "Jos\u00E9;Bogot\u00E1;Mar\u00EDa;Medell\u00EDn",
    converted: true,
  });
});
