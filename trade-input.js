'use strict';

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

  if (update === 'step') {
    panel.querySelector('#qty').value = next.content.querySelector('#qty').value;
  }
}

function enableZeroEntry(root, selector) {
  root.addEventListener('focusin', event => {
    if (event.target.matches(selector) && event.target.value === '0') event.target.value = '';
  });
  root.addEventListener('focusout', event => {
    if (event.target.matches(selector) && event.target.value === '') event.target.value = '0';
  });
  root.addEventListener('input', event => {
    const input = event.target;
    if (!input.matches(selector)) return;
    const value = input.value.replace(/^0+(?=[0-9])/, '');
    if (input.value !== value) input.value = value;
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
