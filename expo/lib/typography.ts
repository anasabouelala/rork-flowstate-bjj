import { Text, TextInput, StyleSheet } from 'react-native';

// Tatami type system: Archivo for all UI/body (weight-aware base, applied
// globally below), Anton for fight-poster display numbers/titles, JetBrains Mono
// for tabular data readouts. Anton/Mono are opt-in per style via `Fonts.*`.
export const Fonts = {
  display: 'Anton_400Regular', // hero numbers, belt names, screen titles (UPPERCASE)
  mono: 'JetBrainsMono_500Medium', // ratios, timers, counts
  monoBold: 'JetBrainsMono_700Bold',
};

// Map an RN fontWeight to the matching static Archivo family. Custom fonts don't
// auto-resolve numeric weights, so we pick the file ourselves.
function archivoForWeight(w?: string | number): string {
  switch (String(w ?? '400')) {
    case '900':
      return 'Archivo_900Black';
    case '800':
      return 'Archivo_800ExtraBold';
    case '700':
    case 'bold':
      return 'Archivo_700Bold';
    case '600':
      return 'Archivo_600SemiBold';
    case '500':
      return 'Archivo_500Medium';
    default:
      return 'Archivo_400Regular';
  }
}

// Patch a component's render so every instance gets the weight-correct Archivo
// family app-wide. A style that sets its OWN fontFamily (e.g. Fonts.display)
// wins, because the caller style is layered after our default. Defensive: on an
// unexpected render shape we leave it alone and fall back to the system font.
function patch(Comp: unknown) {
  const C = Comp as { render?: (props: any, ref: any) => unknown; __appFontPatched?: boolean };
  if (!C || C.__appFontPatched || typeof C.render !== 'function') return;
  const orig = C.render;
  C.render = function (props: any, ref: any) {
    try {
      const flat = (StyleSheet.flatten(props?.style) as { fontWeight?: string | number } | undefined) || {};
      const family = archivoForWeight(flat.fontWeight);
      const style = [{ fontFamily: family }, props?.style, { fontWeight: undefined as undefined }];
      return orig.call(this, { ...props, style }, ref);
    } catch {
      return orig.call(this, props, ref);
    }
  };
  C.__appFontPatched = true;
}

let applied = false;
export function applyAppFont() {
  if (applied) return;
  applied = true;
  patch(Text);
  patch(TextInput);
}
