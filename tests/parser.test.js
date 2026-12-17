// Tests for js/parser.js. Papa Parse is loaded with require and left as a
// global; then js/cleaner.js and js/parser.js are loaded with eval, in that
// order, like in tests/cleaner.test.js.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

global.Papa = require("../js/vendor/papaparse.min.js");

const cleanerSource = fs.readFileSync(path.join(__dirname, "..", "js", "cleaner.js"), "utf8");
const parserSource = fs.readFileSync(path.join(__dirname, "..", "js", "parser.js"), "utf8");

eval(cleanerSource);
eval(parserSource);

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