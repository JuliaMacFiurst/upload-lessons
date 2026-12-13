import type { MeasurementAdapter } from '../../spikes/creative-studio-typography/src/contracts';

export const domMeasurement: MeasurementAdapter = {
  measure(text, {fontPx, intent, direction}) {
    const span = document.createElement('span');
    span.textContent = text;
    Object.assign(span.style, {
      position: 'fixed', visibility: 'hidden', whiteSpace: 'pre',
      fontFamily: intent.fontFamily, fontWeight: String(intent.fontWeight),
      fontStyle: intent.italic ? 'italic' : 'normal',
      fontSize: `${fontPx}px`, letterSpacing: `${intent.letterSpacingPx}px`, direction,
    });
    document.body.append(span);
    try {
      return span.getBoundingClientRect().width;
    } finally {
      span.remove();
    }
  },
};
