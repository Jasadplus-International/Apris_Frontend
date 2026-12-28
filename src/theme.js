import { createTheme } from '@mantine/core';

/* Mantine colour ramps. The ramps mirror the JasadPlus tokens so Mantine
   components and hand-authored CSS Modules resolve to the same palette.

   `seal` is the product's electric action ramp (the name is kept because a few
   components select it explicitly); `brass` is the brand red attention ramp.
   The neutral ramps are warm stone rather than navy. */
const seal = [
  '#eff1ff', '#dfe3ff', '#c1c9ff', '#9aa8ff', '#7488ff',
  '#0000ff', '#0000e6', '#0000c4', '#0000a2', '#000080',
];

const ink = [
  '#f7f6f6', '#ecebeb', '#dedddd', '#c5c4c4', '#a3a2a2',
  '#7a7979', '#606060', '#494949', '#2f2e2f', '#201f20',
];

const brass = [
  '#fff1f2', '#ffe0e2', '#ffc2c6', '#ff969d', '#ff6b75',
  '#dd2733', '#b81d29', '#92151f', '#6b0f17', '#45090e',
];

/* Neutral dark ramp — keeps Mantine's dark surfaces in the same warm-neutral
   family as the page canvas instead of a blue-tinted night. */
const night = [
  '#f5f5f5', '#e5e5e5', '#c9c9c9', '#a8a8a8', '#7d7d7d',
  '#5a5a5a', '#3a3a3a', '#242424', '#161616', '#0b0b0b',
];

/* Stone gray ramp for borders, muted copy and quiet surfaces. */
const slate = [
  '#faf9f9', '#f2f1f1', '#e7e6e6', '#d6d5d5', '#b5b4b4',
  '#8a8a8a', '#606060', '#494949', '#2f2e2f', '#201f20',
];

export const theme = createTheme({
  primaryColor: 'seal',
  primaryShade: { light: 5, dark: 3 },
  autoContrast: true,
  luminanceThreshold: 0.35,
  colors: { seal, ink, brass, dark: night, gray: slate },
  defaultRadius: 'md',
  cursorType: 'pointer',
  focusRing: 'auto',
  fontFamily: 'var(--jp-font-sans)',
  fontFamilyMonospace: 'var(--jp-font-mono)',
  headings: {
    fontFamily: 'var(--jp-font-display)',
    fontWeight: '500',
    sizes: {
      h1: { fontSize: 'clamp(1.6rem, 1.3rem + 1vw, 2rem)', lineHeight: '1.15' },
      h2: { fontSize: '1.4rem', lineHeight: '1.2' },
      h3: { fontSize: '1.15rem', lineHeight: '1.25' },
      h4: { fontSize: '1rem', lineHeight: '1.3' },
      h5: { fontSize: '0.9rem', lineHeight: '1.35' },
    },
  },
  components: {
    Button: {
      defaultProps: { radius: 0, autoContrast: true },
    },
    ActionIcon: {
      defaultProps: { radius: 0, variant: 'subtle', color: 'gray' },
    },
    Paper: {
      defaultProps: { radius: 'lg' },
    },
    Modal: {
      defaultProps: {
        radius: 'lg',
        centered: true,
        overlayProps: { backgroundOpacity: 0.45, blur: 3 },
        transitionProps: { transition: 'pop', duration: 180 },
      },
    },
    Drawer: {
      defaultProps: {
        radius: 0,
        overlayProps: { backgroundOpacity: 0.45, blur: 2 },
      },
    },
    TextInput: { defaultProps: { radius: 0, size: 'sm' } },
    Textarea: { defaultProps: { radius: 0, size: 'sm' } },
    NumberInput: { defaultProps: { radius: 0, size: 'sm' } },
    Select: { defaultProps: { radius: 0, size: 'sm' } },
    MultiSelect: { defaultProps: { radius: 0, size: 'sm' } },
    DateInput: { defaultProps: { radius: 0, size: 'sm' } },
    PasswordInput: { defaultProps: { radius: 0, size: 'sm' } },
    Checkbox: { defaultProps: { radius: 0 } },
    Radio: { defaultProps: { radius: 0 } },
    Switch: { defaultProps: { size: 'sm' } },
    Badge: { defaultProps: { radius: 'sm', autoContrast: true } },
    Table: {
      defaultProps: {
        highlightOnHover: true,
        verticalSpacing: 'sm',
        horizontalSpacing: 'md',
        withRowBorders: true,
      },
    },
    Tabs: { defaultProps: { radius: 0, keepMounted: false } },
    Tooltip: { defaultProps: { radius: 'sm', withArrow: true } },
    Notification: { defaultProps: { radius: 'md' } },
  },
});
