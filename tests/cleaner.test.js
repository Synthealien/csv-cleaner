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
