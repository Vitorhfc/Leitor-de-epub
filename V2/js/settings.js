import { state } from './state.js';
import { save } from './storage.js';
import { applySettings } from './reader.js';
import { $ } from './utils.js';

const FIELDS = {
  '#set-theme': 'theme', '#set-font': 'font', '#set-size': 'size',
  '#set-line': 'line', '#set-margin': 'margin', '#set-flow': 'flow',
};

export function initSettings() {
  for (const [selector, key] of Object.entries(FIELDS)) {
    const input = $(selector);
    input.value = state.settings[key];
    input.oninput = () => {
      state.settings[key] = input.type === 'range' ? Number(input.value) : input.value;
      save('settings', state.settings);
      applySettings();
    };
  }
}
