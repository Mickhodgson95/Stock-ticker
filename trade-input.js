'use strict';

const groupedTradeAmount = new Intl.NumberFormat('en-US', {maximumFractionDigits: 20});

function formatTradeAmount(amount) {
  return Math.abs(amount) < 10000 ? String(amount) : groupedTradeAmount.format(amount);
}

function tradeTargetHeading(label, projection) {
  return `<div class="trade-target-heading"><label>${label}</label><output class="caption trade-projection">${projection}</output></div>`;
}

function updateTradeControls(panel, html, update) {
  if (!update) {
    panel.innerHTML = html;
    return;
  }

  const next = document.createElement('template');
  next.innerHTML = html;
  for (const button of panel.querySelectorAll('.step button[data-act]')) {
    button.disabled = next.content.querySelector(`[data-act="${button.dataset.act}"]`).disabled;
  }

  const cash = panel.querySelector('.step .trade-field-value');
  if (cash) cash.textContent = next.content.querySelector('.step .trade-field-value').textContent;

  const projection = panel.querySelector('.trade-projection');
  if (projection) {
    const text = next.content.querySelector('.trade-projection').textContent;
    if (projection.textContent !== text) projection.textContent = text;
  }

  if (update === 'step') {
    panel.querySelector('#qty').value = next.content.querySelector('#qty').value;
  }
}

function enableTradeAmountEntry(root, selector) {
  root.addEventListener('focusin', event => {
    const input = event.target;
    if (!input.matches(selector)) return;
    if (input.value === '0') input.value = '';
  });
  root.addEventListener('focusout', event => {
    const input = event.target;
    if (!input.matches(selector)) return;
    const amount = Number(input.value.replaceAll(',', ''));
    input.value = formatTradeAmount(Number.isFinite(amount) ? Math.max(0, amount) : 0);
  });
  root.addEventListener('input', event => {
    const input = event.target;
    if (!input.matches(selector)) return;
    const clean = value => value.replaceAll(',', '').replace(/^0+(?=[0-9])/, '');
    const value = clean(input.value);
    if (input.value !== value) {
      const caret = clean(input.value.slice(0, input.selectionStart)).length;
      input.value = value;
      input.setSelectionRange(caret, caret);
    }
  });
}

function enableTradeRepeat(panel) {
  const stepButton = '.step button:is([data-act$="+"], [data-act$="-"])';
  let hold;
  let repeatedButton;

  function stop(event) {
    if (!hold || (event && 'pointerId' in event && event.pointerId !== hold.pointerId)) return;
    clearTimeout(hold.timer);
    hold = undefined;
  }

  panel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    stop();
    repeatedButton = undefined;
    const button = event.target.closest(stepButton);
    if (!button || button.disabled) return;

    const start = performance.now();
    function repeat() {
      if (!button.isConnected || button.disabled) {
        stop();
        return;
      }
      repeatedButton = button;
      button.click();
      if (hold) hold.timer = setTimeout(repeat, performance.now() - start > 1200 ? 45 : 80);
    }
    hold = {button, pointerId: event.pointerId, timer: setTimeout(repeat, 350)};
  });

  panel.addEventListener('pointerout', event => {
    if (hold?.button === event.target.closest(stepButton) && !hold.button.contains(event.relatedTarget)) stop(event);
  });
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  window.addEventListener('blur', stop);

  panel.addEventListener('click', event => {
    if (event.detail > 0 && event.target.closest(stepButton) === repeatedButton) {
      repeatedButton = undefined;
      event.stopPropagation();
    }
  }, true);

  panel.addEventListener('contextmenu', event => {
    if (event.target.closest(stepButton)) event.preventDefault();
  });
}
