// CSV Cleaner — interface wiring (no cleaning logic yet).

// The six interface states. Each one matches a section id "state-" + name.
const STATE_NAMES = ["initial", "selected", "preview", "processing", "results", "error"];

// Show only the requested state and hide the other five.
function showState(name) {
  STATE_NAMES.forEach(function (stateName) {
    const section = document.getElementById("state-" + stateName);
    section.hidden = stateName !== name;
  });
}

// Start on the initial state.
showState("initial");

// ---------------------------------------------------------------------------
// File selection and preview (no cleaning logic yet)
// ---------------------------------------------------------------------------

// How many data rows we show in the preview table.
const PREVIEW_ROW_COUNT = 5;

// Turn a number of bytes into a readable size: "120 B", "4.2 KB" or "3.1 MB".
function formatFileSize(bytes) {
  if (bytes < 1024) {
    return bytes + " B";
  }

  const kilobytes = bytes / 1024;

  if (kilobytes < 1024) {
    return kilobytes.toFixed(1) + " KB";
  }

  return (kilobytes / 1024).toFixed(1) + " MB";
}

// Fill a table with the headers and the first rows only.
function buildPreviewTable(table, headers, rows) {
  table.replaceChildren();

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headers.forEach(function (header) {
    const th = document.createElement("th");
    th.textContent = header;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);

  const tbody = document.createElement("tbody");

  rows.slice(0, PREVIEW_ROW_COUNT).forEach(function (row) {
    const tableRow = document.createElement("tr");

    // Paint only the cells the row has: no filling, no trimming.
    row.forEach(function (cell) {
      const td = document.createElement("td");
      td.textContent = cell;
      tableRow.appendChild(td);
    });

    tbody.appendChild(tableRow);
  });

  table.appendChild(thead);
  table.appendChild(tbody);
}

// Show the encoding notice before the preview (RF-3).
function showEncodingWarning(text) {
  const warning = document.getElementById("encoding-warning");

  warning.textContent = text;
  warning.hidden = false;
}

function hideEncodingWarning() {
  const warning = document.getElementById("encoding-warning");

  warning.textContent = "";
  warning.hidden = true;
}

const fileInput = document.getElementById("file-input");

fileInput.addEventListener("change", function () {
  if (fileInput.files.length === 0) {
    return;
  }

  const file = fileInput.files[0];

  // Empty the input so choosing the same file again fires "change".
  fileInput.value = "";

  hideEncodingWarning();
  originalFile = file;
  parsedData = null;
  cleanedText = null;

  parseCsvFile(file)
    .then(function (result) {
      parsedData = result;
      cleanedText = null;
      if (parsedData.encodingWarning) {
        showEncodingWarning(parsedData.encodingWarning);
      } else {
        hideEncodingWarning();
      }
      document.getElementById("file-name").textContent = file.name;
      document.getElementById("file-size").textContent = formatFileSize(file.size);
      buildPreviewTable(
        document.querySelector("#state-preview table"),
        result.headers,
        result.rows
      );
      showState("preview");
    })
    .catch(function (error) {
      hideEncodingWarning();
      originalFile = null;
      parsedData = null;
      cleanedText = null;
      document.getElementById("error-message").textContent = error.message;
      showState("error");
    });
});

// "Try again" takes the user back to the start screen.
document.getElementById("try-again-button").addEventListener("click", function () {
  hideEncodingWarning();
  showState("initial");
});

// ---------------------------------------------------------------------------
// Cleaning, results and download
// ---------------------------------------------------------------------------

let originalFile = null;
let parsedData = null;
let cleanedText = null;

document.getElementById("clean-button").addEventListener("click", function () {
  showState("processing");

  // Let the browser paint the processing state before doing the work.
  setTimeout(function () {
    try {
      const cleaned = limpiar(parsedData.headers, parsedData.rows);

      cleanedText = textoExportado(
        cleaned.headers,
        cleaned.filas,
        parsedData.delimiter,
        parsedData.newline,
        parsedData.hasBom,
        parsedData.endsWithNewline
      );

      document.getElementById("result-rows-before").textContent =
        "Rows before: " + cleaned.antes;
      document.getElementById("result-rows-after").textContent =
        "Rows after: " + cleaned.despues;
      document.getElementById("result-duplicates-removed").textContent =
        "Duplicates removed: " + cleaned.duplicados;
      document.getElementById("result-cells-trimmed").textContent =
        "Cells trimmed: " + cleaned.recortadas;

      showState("results");
    } catch (error) {
      console.error(error);
      hideEncodingWarning();
      document.getElementById("error-message").textContent =
        "This is an unexpected error. Nothing was changed.";
      cleanedText = null;
      showState("error");
    }
  }, 0);
});

document.getElementById("download-button").addEventListener("click", function () {
  if (cleanedText === null) {
    return;
  }

  const blob = new Blob([cleanedText], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nombreExportado(originalFile.name);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
});

// Both "go back" buttons clear the stored file and return to the start.
function resetToInitial() {
  hideEncodingWarning();
  originalFile = null;
  parsedData = null;
  cleanedText = null;
  showState("initial");
}

document.getElementById("choose-another-button").addEventListener("click", resetToInitial);
document.getElementById("clean-another-button").addEventListener("click", resetToInitial);