(() => {
  "use strict";

  // ---------- Settings ----------
  const MAX_DIGITS = 12;
  const SYMBOLS = { "+": "+", "-": "−", "*": "×", "/": "÷" };

  // ---------- Page elements ----------
  const screenEl = document.getElementById("screen");
  const historyEl = document.getElementById("history");
  const keysEl = document.querySelector(".keys");

  // ---------- Calculator state ----------
  let current = "0";          // number being typed (or the last result)
  let previous = null;        // first number of the calculation
  let operator = null;        // + - * /
  let overwrite = false;      // true = the next digit replaces what is on screen
  let justEvaluated = false;  // true right after pressing "="
  let hasError = false;

  // ---------- Display ----------
  function render() {
    screenEl.textContent = current;
    screenEl.classList.toggle("is-error", hasError);
    historyEl.classList.toggle("is-error", hasError);

    // Make long numbers a little smaller so they always fit
    const length = current.length;
    screenEl.dataset.size =
      length > 14 ? "xs" : length > 11 ? "sm" : length > 8 ? "md" : "lg";

    // Highlight the operator that is waiting for the second number
    document.querySelectorAll("[data-operator]").forEach((button) => {
      button.classList.toggle(
        "is-active",
        overwrite && button.dataset.operator === operator
      );
    });
  }

  function setHistory(text) {
    historyEl.textContent = text;
  }

  // ---------- Helpers ----------
  function format(number) {
    if (!Number.isFinite(number)) return "Error";
    // toPrecision removes floating point noise: 0.1 + 0.2 -> 0.3
    return String(Number.parseFloat(number.toPrecision(12)));
  }

  function wrap(text) {
    return text.startsWith("-") ? `(${text})` : text;
  }

  function digitCount(text) {
    return text.replace(/\D/g, "").length;
  }

  function startNewNumber() {
    overwrite = false;
    if (justEvaluated) {
      setHistory("");
      justEvaluated = false;
    }
  }

  // Returns the result, or null when the calculation is impossible
  function compute(a, b, op) {
    switch (op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": return b === 0 ? null : a / b;
      default:  return b;
    }
  }

  function showError(message) {
    hasError = true;
    current = "Error";
    previous = null;
    operator = null;
    overwrite = true;
    justEvaluated = true;
    setHistory(message);
    render();
  }

  // ---------- Actions ----------
  function inputDigit(digit) {
    if (hasError) clearAll();

    if (overwrite) {
      current = digit;
      startNewNumber();
    } else if (current === "0") {
      current = digit;
    } else if (current === "-0") {
      current = "-" + digit;
    } else if (digitCount(current) < MAX_DIGITS) {
      current += digit;
    }
    render();
  }

  function inputDecimal() {
    if (hasError) clearAll();

    if (overwrite) {
      current = "0.";
      startNewNumber();
    } else if (!current.includes(".")) {
      current += ".";
    }
    render();
  }

  function chooseOperator(nextOperator) {
    if (hasError) return;

    if (operator && !overwrite) {
      // Chained calculation, e.g. 2 + 3 + ... -> calculate 2 + 3 first
      const result = compute(previous, Number(current), operator);
      if (result === null) return showError("Cannot divide by zero");
      if (!Number.isFinite(result)) return showError("Number too large");
      previous = result;
      current = format(result);
    } else {
      previous = Number(current);
    }

    operator = nextOperator;
    overwrite = true;
    justEvaluated = false;
    setHistory(`${format(previous)} ${SYMBOLS[operator]}`);
    render();
  }

  function calculate() {
    if (hasError || operator === null || overwrite) return;

    const second = Number(current);
    const expression = `${format(previous)} ${SYMBOLS[operator]} ${wrap(current)}`;
    const result = compute(previous, second, operator);

    if (result === null) return showError("Cannot divide by zero");
    if (!Number.isFinite(result)) return showError("Number too large");

    setHistory(`${expression} =`);   // previous calculation shown above
    current = format(result);
    previous = null;
    operator = null;
    overwrite = true;
    justEvaluated = true;
    render();
  }

  function toggleSign() {
    if (hasError) return;

    if (operator !== null && overwrite) {
      current = "-0";            // start typing a negative second number
      overwrite = false;
    } else if (current !== "0") {
      current = current.startsWith("-") ? current.slice(1) : "-" + current;
    }
    render();
  }

  function percent() {
    if (hasError) return;
    if (operator !== null && overwrite) return;   // nothing to convert yet
    current = format(Number(current) / 100);
    render();
  }

  function backspace() {
    if (hasError || justEvaluated) return clearAll();
    if (overwrite) return;

    current = current.length > 1 ? current.slice(0, -1) : "0";
    if (current === "-") current = "0";
    render();
  }

  function clearAll() {
    current = "0";
    previous = null;
    operator = null;
    overwrite = false;
    justEvaluated = false;
    hasError = false;
    setHistory("");
    render();
  }

  // ---------- Mouse / touch ----------
  keysEl.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const { digit, operator: op, action } = button.dataset;

    if (digit !== undefined) return inputDigit(digit);
    if (op !== undefined) return chooseOperator(op);

    switch (action) {
      case "decimal":   return inputDecimal();
      case "equals":    return calculate();
      case "clear":     return clearAll();
      case "backspace": return backspace();
      case "sign":      return toggleSign();
      case "percent":   return percent();
    }
  });

  // ---------- Keyboard ----------
  function selectorForKey(key) {
    if (/^[0-9]$/.test(key)) return `[data-digit="${key}"]`;

    switch (key) {
      case ".":
      case ",":         return '[data-action="decimal"]';
      case "+":         return '[data-operator="+"]';
      case "-":         return '[data-operator="-"]';
      case "*":
      case "x":
      case "X":         return '[data-operator="*"]';
      case "/":         return '[data-operator="/"]';
      case "Enter":
      case "=":         return '[data-action="equals"]';
      case "Backspace": return '[data-action="backspace"]';
      case "Escape":
      case "c":
      case "C":         return '[data-action="clear"]';
      case "%":         return '[data-action="percent"]';
      default:          return null;
    }
  }

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const selector = selectorForKey(event.key);
    if (!selector) return;

    event.preventDefault();
    const button = document.querySelector(selector);

    // Small press animation so the key feels alive
    button.classList.add("is-pressed");
    setTimeout(() => button.classList.remove("is-pressed"), 120);

    button.click();
  });

  render();
})();
