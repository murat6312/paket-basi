import type { AlertButton } from 'react-native';

// React Native's `Alert` does nothing in a browser. This one is the page's own dialog, outside of React, so the error
// screen can use it too. Its look is in public/index.html.
function alert(title: string, message = '', buttons: AlertButton[] = [{ text: 'Tamam' }]): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'alert';
  // Otherwise the first button is drawn with a frame, as if it were chosen.
  dialog.autofocus = true;
  const heading = document.createElement('h2');
  heading.textContent = title;
  const text = document.createElement('p');
  text.textContent = message;
  const row = document.createElement('div');
  if (buttons.length > 2 || buttons.some((b) => (b.text ?? '').length > 14)) row.className = 'stacked';
  dialog.append(heading, text, row);

  const close = (chosen?: AlertButton) => {
    dialog.close();
    dialog.remove();
    chosen?.onPress?.();
  };
  for (const b of buttons) {
    const button = document.createElement('button');
    button.textContent = b.text ?? 'Tamam';
    button.className = b.style ?? 'default';
    button.onclick = () => close(b);
    row.append(button);
  }
  // Escape and the browser's back gesture.
  dialog.oncancel = (e) => {
    e.preventDefault();
    close(buttons.find((b) => b.style === 'cancel') ?? (buttons.length === 1 ? buttons[0] : undefined));
  };
  document.body.append(dialog);
  dialog.showModal();
}

export const Alert = { alert };
