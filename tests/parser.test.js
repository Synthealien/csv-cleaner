// Tests for js/parser.js. Papa Parse is loaded with require and left as a
// global; then js/cleaner.js, js/parser.js and js/exporter.js are loaded with
// eval, in that order, like in tests/cleaner.test.js.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

global.Papa = require("../js/vendor/papaparse.min.js");

const cleanerSource = fs.readFileSync(path.join(__dirname, "..", "js", "cleaner.js"), "utf8");
const parserSource = fs.readFileSync(path.join(__dirname, "..", "js", "parser.js"), "utf8");
const exporterSource = fs.readFileSync(path.join(__dirname, "..", "js", "exporter.js"), "utf8");

eval(cleanerSource);
eval(parserSource);
eval(exporterSource);

test("parsearTexto ignores the empty lines", function () {
  const result = parsearTexto("a,b\n\n1,2\n\n3,4\n");

  assert.deepStrictEqual(result.headers, ["a", "b"]);
  assert.deepStrictEqual(result.rows, [["1", "2"], ["3", "4"]]);
});

test("parsearTexto detects the semicolon separator", function () {
  const result = parsearTexto("a;b\n1;2");

  assert.strictEqual(result.delimiter, ";");
  assert.deepStrictEqual(result.rows, [["1", "2"]]);
});

test("parsearTexto detects the tab separator", function () {
  const result = parsearTexto("a\tb\n1\t2");

  assert.strictEqual(result.delimiter, "\t");
  assert.deepStrictEqual(result.rows, [["1", "2"]]);
});

test("parsearTexto falls back to the comma with a single column", function () {
  const result = parsearTexto("a\n1\n2");

  assert.strictEqual(result.delimiter, ",");
  assert.deepStrictEqual(result.rows, [["1"], ["2"]]);
});

test("parsearTexto removes the BOM from the first header and reports it", function () {
  const result = parsearTexto("\uFEFFa,b\n1,2");

  assert.deepStrictEqual(result.headers, ["a", "b"]);
  assert.strictEqual(result.hasBom, true);
});

test("parsearTexto reports no BOM when the text has none", function () {
  const result = parsearTexto("a,b\n1,2");

  assert.strictEqual(result.hasBom, false);
});

test("parsearTexto throws the unclosed quote message", function () {
  assert.throws(
    function () {
      parsearTexto("a,b\n\"1,2");
    },
    function (error) {
      return error.message === "This file has an unclosed quote. Nothing was changed. Please fix the file and try again.";
    }
  );
});

test("parsearTexto throws the empty message with only line breaks", function () {
  assert.throws(
    function () {
      parsearTexto("\r\n\r\n");
    },
    function (error) {
      return error.message === "This file is empty.";
    }
  );
});

test("parsearTexto throws the empty message with empty bytes", function () {
  const texto = decodificarBytes(new Uint8Array([]));

  assert.throws(
    function () {
      parsearTexto(texto);
    },
    function (error) {
      return error.message === "This file is empty.";
    }
  );
});

test("parsearTexto throws the empty message with only a BOM", function () {
  const texto = decodificarBytes(new Uint8Array([0xEF, 0xBB, 0xBF]));

  assert.strictEqual(tieneBom(texto), true);
  assert.throws(
    function () {
      parsearTexto(texto);
    },
    function (error) {
      return error.message === "This file is empty.";
    }
  );
});

test("parsearTexto reads mixed line breaks without joining rows", function () {
  const result = parsearTexto("a,b\r\n1,2\n3,4");

  assert.strictEqual(result.newline, "mixed");
  assert.deepStrictEqual(result.rows, [["1", "2"], ["3", "4"]]);
});

test("parsearTexto keeps the CRLF inside quotes", function () {
  const result = parsearTexto("a,b\r\n\"x\r\ny\",2");

  assert.deepStrictEqual(result.rows, [["x\r\ny", "2"]]);
});

test("parsearTexto reports whether the text ends with a line break", function () {
  assert.strictEqual(parsearTexto("a,b\n1,2\n").endsWithNewline, true);
  assert.strictEqual(parsearTexto("a,b\n1,2").endsWithNewline, false);
});

test("parsearTexto keeps rows made only of separators or spaces (RF-6)", function () {
  const result = parsearTexto("a,b\n,\n   \n,,\n1,2");

  assert.deepStrictEqual(result.headers, ["a", "b"]);
  assert.deepStrictEqual(result.rows, [["", ""], ["   "], ["", "", ""], ["1", "2"]]);
});

test("parsearTexto keeps an empty quoted line as a row with one column", function () {
  const result = parsearTexto("a\n\"\"\nb");

  assert.deepStrictEqual(result.headers, ["a"]);
  assert.deepStrictEqual(result.rows, [[""], ["b"]]);
});

test("parsearTexto keeps an empty quoted first line as the header", function () {
  const result = parsearTexto("\"\"\na");

  assert.deepStrictEqual(result.headers, [""]);
  assert.deepStrictEqual(result.rows, [["a"]]);
});

test("parsearTexto treats a file with only empty quotes as one empty header", function () {
  const result = parsearTexto("\"\"");

  assert.deepStrictEqual(result.headers, [""]);
  assert.deepStrictEqual(result.rows, []);
});

test("parsearTexto keeps an LF inside quotes while discarding empty lines", function () {
  const result = parsearTexto("a,b\n\"x\ny\",2\n\n");

  assert.deepStrictEqual(result.rows, [["x\ny", "2"]]);
});

test("parsearTexto keeps a lone quote in an unquoted cell (CRLF)", function () {
  const result = parsearTexto("id,n\r\n1,5\" tubo\r\n2,b\r\n3,c");

  assert.deepStrictEqual(result.headers, ["id", "n"]);
  assert.deepStrictEqual(result.rows, [["1", "5\" tubo"], ["2", "b"], ["3", "c"]]);
});

test("parsearTexto keeps a lone quote and drops the empty line (LF)", function () {
  const result = parsearTexto("id,n\n1,5\" tubo\n\n2,b\n3,c");

  assert.deepStrictEqual(result.rows, [["1", "5\" tubo"], ["2", "b"], ["3", "c"]]);
});

test("parsearTexto keeps a lone quote and drops the empty CRLF line", function () {
  const result = parsearTexto("id,n\r\n1,5\" tubo\r\n\r\n2,b\r\n3,c");

  assert.deepStrictEqual(result.rows, [["1", "5\" tubo"], ["2", "b"], ["3", "c"]]);
});

test("parsearTexto keeps two lone quotes in unquoted cells", function () {
  const result = parsearTexto("id,n\r\n1,5\" tubo\r\n2,6\" tubo\r\n3,c");

  assert.deepStrictEqual(result.rows, [["1", "5\" tubo"], ["2", "6\" tubo"], ["3", "c"]]);
});

test("parseCsvFile reads ANSI as Windows-1252 and warns", async function () {
  const bytes = new Uint8Array([
    0x4E, 0x6F, 0x6D, 0x62, 0x72, 0x65, 0x3B, 0x43, 0x69, 0x75, 0x64, 0x61, 0x64,
    0x0A, 0x4A, 0x6F, 0x73, 0xE9, 0x3B, 0x42, 0x6F, 0x67, 0x6F, 0x74, 0xE1,
  ]);
  const file = new File([bytes], "ansi.csv");

  const resultado = await parseCsvFile(file);

  assert.strictEqual(resultado.hasBom, true);
  assert.strictEqual(
    resultado.encodingWarning,
    "Detected non-UTF-8 encoding; read as Windows-1252."
  );
  assert.deepStrictEqual(resultado.rows, [["Jos\u00E9", "Bogot\u00E1"]]);
});

test("parseCsvFile reads UTF-8 with accents without a warning", async function () {
  const bytes = new Uint8Array([
    0x4E, 0x6F, 0x6D, 0x62, 0x72, 0x65, 0x3B, 0x43, 0x69, 0x75, 0x64, 0x61, 0x64,
    0x0A, 0x4A, 0x6F, 0x73, 0xC3, 0xA9, 0x3B, 0x42, 0x6F, 0x67, 0x6F, 0x74, 0xC3, 0xA1,
  ]);
  const file = new File([bytes], "utf8.csv");

  const resultado = await parseCsvFile(file);

  assert.strictEqual(resultado.hasBom, false);
  assert.strictEqual(resultado.encodingWarning, null);
  assert.deepStrictEqual(resultado.rows, [["Jos\u00E9", "Bogot\u00E1"]]);
});

test("parseCsvFile keeps the BOM without a warning", async function () {
  const bytes = new Uint8Array([
    0xEF, 0xBB, 0xBF, 0x61, 0x2C, 0x62, 0x0A, 0x31, 0x2C, 0x32,
  ]);
  const file = new File([bytes], "bom.csv");

  const resultado = await parseCsvFile(file);

  assert.strictEqual(resultado.hasBom, true);
  assert.strictEqual(resultado.encodingWarning, null);
});

test("parseCsvFile reads ASCII without a warning", async function () {
  const bytes = new Uint8Array([0x61, 0x2C, 0x62, 0x0A, 0x31, 0x2C, 0x32]);
  const file = new File([bytes], "ascii.csv");

  const resultado = await parseCsvFile(file);

  assert.strictEqual(resultado.hasBom, false);
  assert.strictEqual(resultado.encodingWarning, null);
});

test("parseCsvFile rejects a file with a 00 byte", async function () {
  const file = new File([new Uint8Array([0x61, 0x00, 0x62])], "cero.csv");

  await assert.rejects(parseCsvFile(file), {
    message: "This file's encoding is not supported. Nothing was changed.",
  });
});

test("parseCsvFile rejects a mixed file", async function () {
  const file = new File([new Uint8Array([0xC3, 0xA9, 0xE9])], "mixto.csv");

  await assert.rejects(parseCsvFile(file), {
    message: "This file's encoding is not supported. Nothing was changed.",
  });
});

test("parseCsvFile rejects ANSI with an unclosed quote as an unclosed quote", async function () {
  const file = new File([new Uint8Array([0x22, 0x4A, 0x6F, 0x73, 0xE9])], "comillas.csv");

  await assert.rejects(parseCsvFile(file), {
    message: "This file has an unclosed quote. Nothing was changed. Please fix the file and try again.",
  });
});

test("ANSI file is cleaned and exported as UTF-8 with BOM", async function () {
  const bytes = new Uint8Array([
    0x4E, 0x6F, 0x6D, 0x62, 0x72, 0x65, 0x3B, 0x43, 0x69, 0x75, 0x64, 0x61, 0x64, 0x0A,
    0x4A, 0x6F, 0x73, 0xE9, 0x3B, 0x42, 0x6F, 0x67, 0x6F, 0x74, 0xE1, 0x0A,
    0x20, 0x4A, 0x6F, 0x73, 0xE9, 0x20, 0x3B, 0x42, 0x6F, 0x67, 0x6F, 0x74, 0xE1,
  ]);
  const file = new File([bytes], "ansi.csv");
  const parsedData = await parseCsvFile(file);
  const cleaned = limpiar(parsedData.headers, parsedData.rows);
  const exported = textoExportado(
    cleaned.headers,
    cleaned.filas,
    parsedData.delimiter,
    parsedData.newline,
    parsedData.hasBom,
    parsedData.endsWithNewline
  );

  assert.strictEqual(exported, "\uFEFFNombre;Ciudad\nJos\u00E9;Bogot\u00E1");

  const hex = Array.from(new TextEncoder().encode(exported), function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("");

  assert.strictEqual(hex.startsWith("efbbbf"), true);
  assert.strictEqual(hex.includes("c3a9"), true);
  assert.strictEqual(hex.includes("efbfbd"), false);
});

test("parseCsvFile checks the size before the encoding", async function () {
  const bytes = new Uint8Array(10 * 1024 * 1024 + 1);
  const file = new File([bytes], "grande.csv");

  await assert.rejects(parseCsvFile(file), {
    message: "This file is too large. The maximum size is 10 MB.",
  });
});