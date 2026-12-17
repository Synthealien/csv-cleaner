// Tests for js/exporter.js. The browser files have no import/export: they
// define global functions, so this file loads the source with eval at the
// top level (not inside a test) to make those functions visible here.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

global.Papa = require("../js/vendor/papaparse.min.js");

const cleanerPath = path.join(__dirname, "..", "js", "cleaner.js");
const parserPath = path.join(__dirname, "..", "js", "parser.js");
const exporterPath = path.join(__dirname, "..", "js", "exporter.js");
const cleanerSource = fs.readFileSync(cleanerPath, "utf8");
const parserSource = fs.readFileSync(parserPath, "utf8");
const exporterSource = fs.readFileSync(exporterPath, "utf8");

eval(cleanerSource);
eval(parserSource);
eval(exporterSource);

test("nombreExportado drops .csv suffix and adds _cleaned.csv", function () {
  assert.strictEqual(nombreExportado("datos.csv"), "datos_cleaned.csv");
});

test("nombreExportado drops .CSV suffix and adds _cleaned.csv", function () {
  assert.strictEqual(nombreExportado("datos.CSV"), "datos_cleaned.csv");
});

test("nombreExportado drops .Csv suffix and adds _cleaned.csv", function () {
  assert.strictEqual(nombreExportado("datos.Csv"), "datos_cleaned.csv");
});

test("nombreExportado adds _cleaned.csv when there is no extension", function () {
  assert.strictEqual(nombreExportado("datos"), "datos_cleaned.csv");
});

test("nombreExportado adds _cleaned.csv even when name already ends with _cleaned.csv", function () {
  assert.strictEqual(nombreExportado("datos_cleaned.csv"), "datos_cleaned_cleaned.csv");
});

test("nombreExportado adds _cleaned.csv when name already ends with _cleaned", function () {
  assert.strictEqual(nombreExportado("datos_cleaned"), "datos_cleaned_cleaned.csv");
});

test("nombreExportado handles .csv as the whole name", function () {
  assert.strictEqual(nombreExportado(".csv"), "_cleaned.csv");
});

test("nombreExportado keeps dots inside the name", function () {
  assert.strictEqual(nombreExportado("mi.dato.csv"), "mi.dato_cleaned.csv");
});

test("nombreExportado never returns the original name (RF-11)", function () {
  const originales = ["datos.csv", "datos", "datos_cleaned.csv", "a.CSV"];
  for (const nombre of originales) {
    assert.notStrictEqual(nombreExportado(nombre), nombre);
  }
});

test("nombreExportado keeps other extensions and adds _cleaned.csv", function () {
  assert.strictEqual(nombreExportado("datos.txt"), "datos.txt_cleaned.csv");
});

test("textoExportado uses comma separator", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b\n1,2");
});

test("textoExportado uses semicolon separator", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ";", "LF", false, false);
  assert.strictEqual(result, "a;b\n1;2");
});

test("textoExportado uses tab separator", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], "\t", "LF", false, false);
  assert.strictEqual(result, "a\tb\n1\t2");
});

test("textoExportado uses CRLF line breaks", function () {
  const result = textoExportado(["a", "b"], [["1", "2"], ["3", "4"]], ",", "CRLF", false, false);
  assert.strictEqual(result, "a,b\r\n1,2\r\n3,4");
});

test("textoExportado uses LF line breaks", function () {
  const result = textoExportado(["a", "b"], [["1", "2"], ["3", "4"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b\n1,2\n3,4");
});

test("textoExportado adds BOM when hasBom is true", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "LF", true, false);
  assert.strictEqual(result, "\uFEFFa,b\n1,2");
});

test("textoExportado omits BOM when hasBom is false", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b\n1,2");
});

test("textoExportado adds trailing newline when endsWithNewline is true", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "LF", false, true);
  assert.strictEqual(result, "a,b\n1,2\n");
});

test("textoExportado omits trailing newline when endsWithNewline is false", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b\n1,2");
});

test("textoExportado preserves inner CRLF in quoted field when exporting with CRLF", function () {
  const result = textoExportado(["a", "b"], [["x\r\ny", "2"]], ",", "CRLF", false, false);
  assert.strictEqual(result, "a,b\r\n\"x\r\ny\",2");
});

test("textoExportado preserves inner LF in quoted field when exporting with LF", function () {
  const result = textoExportado(["a", "b"], [["x\ny", "2"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b\n\"x\ny\",2");
});

test("textoExportado keeps rows with different column counts (RF-12)", function () {
  const result = textoExportado(["h"], [["a", "b"], ["a", "b", ""]], ",", "LF", false, false);
  assert.strictEqual(result, "h\na,b\na,b,");
});

test("textoExportado preserves inner LF in quoted field when exporting with CRLF", function () {
  const result = textoExportado(["a", "b"], [["x\ny", "2"]], ",", "CRLF", false, false);
  assert.strictEqual(result, "a,b\r\n\"x\ny\",2");
});

test("textoExportado adds trailing newline with CRLF when endsWithNewline is true", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "CRLF", false, true);
  assert.strictEqual(result, "a,b\r\n1,2\r\n");
});

test("textoExportado treats newline mixed as LF", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "mixed", false, true);
  assert.strictEqual(result, "a,b\n1,2\n");
});

test("textoExportado treats newline none as LF", function () {
  const result = textoExportado(["a", "b"], [["1", "2"]], ",", "none", false, true);
  assert.strictEqual(result, "a,b\n1,2\n");
});

test("textoExportado keeps a row shorter than the header (RF-12)", function () {
  const result = textoExportado(["a", "b", "c"], [["1", "2"]], ",", "LF", false, false);
  assert.strictEqual(result, "a,b,c\n1,2");
});

test("textoExportado writes an empty quoted header with no rows as quotes", function () {
  const result = textoExportado([""], [], ",", "LF", false, false);

  // RF-19: the header keeps its one empty cell instead of becoming 0 bytes.
  assert.strictEqual(result, "\"\"");
});

function assertRoundTrip(headers, filas, separador, newline, hasBom, endsWithNewline) {
  const texto = textoExportado(headers, filas, separador, newline, hasBom, endsWithNewline);
  const result = parsearTexto(texto);

  assert.deepStrictEqual(result.headers, headers);
  assert.deepStrictEqual(result.rows, filas);
  return result;
}

test("textoExportado round trip keeps an empty single-cell row between rows", function () {
  assertRoundTrip(["a"], [[""], ["b"]], ",", "LF", false, false);
});

test("textoExportado round trip keeps an empty single-cell header", function () {
  assertRoundTrip([""], [["a"]], ",", "LF", false, false);
});

test("textoExportado round trip keeps a file with only an empty header", function () {
  assertRoundTrip([""], [], ",", "LF", false, false);
});

test("textoExportado round trip keeps an empty single-cell row at the end", function () {
  assertRoundTrip(["a"], [["b"], [""]], ",", "LF", false, false);
});

test("textoExportado round trip keeps a two-cell row with empty cells (control)", function () {
  assertRoundTrip(["a", "b"], [["", ""]], ",", "LF", false, false);
});

test("textoExportado round trip keeps a lone quote with LF (RF-21)", function () {
  assertRoundTrip(["id", "n"], [["1", "5\" tubo"], ["2", "b"]], ",", "LF", false, false);
});

test("textoExportado round trip keeps a lone quote with CRLF (RF-21)", function () {
  assertRoundTrip(["id", "n"], [["1", "5\" tubo"], ["2", "b"]], ",", "CRLF", false, false);
});

test("textoExportado round trip keeps a trimmed single-cell row (RF-1, RF-19)", function () {
  const cleaned = limpiar(["h"], [["   "]]);

  assert.deepStrictEqual(cleaned.filas, [[""]]);
  assertRoundTrip(cleaned.headers, cleaned.filas, ",", "LF", false, false);
});

test("textoExportado round trip keeps a one-cell empty row in a two-column file (RF-12)", function () {
  assertRoundTrip(["a", "b"], [[""]], ",", "LF", false, false);
});

test("textoExportado round trip keeps BOM and CRLF with a single empty cell", function () {
  const texto = textoExportado(["a"], [[""], ["b"]], ",", "CRLF", true, false);

  assert.strictEqual(texto, "\uFEFFa\r\n\"\"\r\nb");

  const result = parsearTexto(texto);
  assert.strictEqual(result.hasBom, true);
  assert.strictEqual(result.newline, "CRLF");
  assert.deepStrictEqual(result.headers, ["a"]);
  assert.deepStrictEqual(result.rows, [[""], ["b"]]);
});

test("textoExportado round trip keeps a single empty cell with and without final newline (RF-18)", function () {
  const withNewline = textoExportado(["a"], [[""], ["b"]], ",", "LF", false, true);
  const withoutNewline = textoExportado(["a"], [[""], ["b"]], ",", "LF", false, false);

  assert.strictEqual(withNewline, "a\n\"\"\nb\n");
  assert.strictEqual(withoutNewline, "a\n\"\"\nb");

  const resultWith = parsearTexto(withNewline);
  const resultWithout = parsearTexto(withoutNewline);

  assert.strictEqual(resultWith.endsWithNewline, true);
  assert.strictEqual(resultWithout.endsWithNewline, false);
  assert.deepStrictEqual(resultWith.headers, ["a"]);
  assert.deepStrictEqual(resultWith.rows, [[""], ["b"]]);
  assert.deepStrictEqual(resultWithout.headers, ["a"]);
  assert.deepStrictEqual(resultWithout.rows, [[""], ["b"]]);
});