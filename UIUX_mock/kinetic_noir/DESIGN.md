---
name: Kinetic Noir
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c5c9ac'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#8f9378'
  outline-variant: '#444932'
  surface-tint: '#b0d500'
  primary: '#ffffff'
  on-primary: '#2a3400'
  primary-container: '#caf300'
  on-primary-container: '#596c00'
  inverse-primary: '#536600'
  secondary: '#c8c6c5'
  on-secondary: '#303030'
  secondary-container: '#474746'
  on-secondary-container: '#b7b5b4'
  tertiary: '#ffffff'
  on-tertiary: '#303030'
  tertiary-container: '#e2e2e2'
  on-tertiary-container: '#646464'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#caf300'
  primary-fixed-dim: '#b0d500'
  on-primary-fixed: '#171e00'
  on-primary-fixed-variant: '#3e4c00'
  secondary-fixed: '#e5e2e1'
  secondary-fixed-dim: '#c8c6c5'
  on-secondary-fixed: '#1b1b1c'
  on-secondary-fixed-variant: '#474746'
  tertiary-fixed: '#e2e2e2'
  tertiary-fixed-dim: '#c6c6c6'
  on-tertiary-fixed: '#1b1b1b'
  on-tertiary-fixed-variant: '#474747'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.04em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 8px
  sm: 16px
  md: 24px
  lg: 32px
  xl: 48px
  touch-target: 56px
  gutter: 16px
  margin-mobile: 20px
---

## Brand & Style

The design system is engineered for **FitConnect**, targeting a Gen-Z demographic that values high-performance aesthetics and frictionless utility. The brand personality is "Technological Vitality"—fusing the raw energy of fitness with the precision of high-end software. 

The visual style is **Futuristic Minimalism** with a **Glassmorphic** layer. It utilizes a high-contrast dark mode to reduce eye strain during early morning or late-night workouts, while employing a vibrant accent color to drive dopamine-rich micro-conversions. The interface should feel like a premium piece of gym equipment: sturdy, responsive, and purposefully engineered.

**Key Visual Principles:**
- **Kinetic Energy:** Use the neon accent sparingly but strategically to guide the eye to the most important "next step."
- **Optical Depth:** Backgrounds remain deep and matte, while interactive elements float on glass-like surfaces with subtle glows.
- **Precision:** Alignment is strict and grid-based, evoking a sense of data-driven progress.

## Colors

The palette is anchored in a "True Dark" hierarchy. 

- **Primary (#D4FF00):** A high-visibility Neon Lime. This is reserved strictly for active states, primary call-to-actions, and progress completion.
- **Backgrounds:** The base layer is **#000000** for OLED optimization. Secondary sections and "deep" backgrounds use **#121212**.
- **Surfaces:** Floating cards and interactive containers use **#1E1E1E**.
- **Status Colors:** Use functional variations of the primary lime for success. Warning and Error states should use high-saturation oranges and reds, but at a lower frequency to maintain the "Neon Noir" aesthetic.

## Typography

This design system uses **Inter** exclusively to achieve a systematic, technical look. 

- **Headlines:** Use heavy weights (700-800) with tight letter-spacing to create a sense of strength and impact.
- **Body:** Use the standard weight for readability, maintaining a generous line height for legibility during movement.
- **Labels:** Use Medium or Semi-Bold weights in all-caps for utility labels (e.g., "SET 1", "REST") to distinguish them from narrative content.
- **Numerics:** Use tabular lining figures for workout stats (reps, weight, time) to ensure clear vertical alignment in data tables.

## Layout & Spacing

The layout is built on a **4px baseline grid** to ensure mathematical precision across all screen sizes.

- **Mobile First:** A 4-column fluid grid is the standard for mobile, with 20px side margins and 16px gutters.
- **Touch Ergonomics:** Interactive elements (buttons, list items, inputs) must maintain a minimum height of **56px** to accommodate users with sweaty hands or limited precision during high-intensity training.
- **Negative Space:** Use generous vertical padding (32px+) between major sections to allow the glassmorphic cards to "breathe" against the black background.

## Elevation & Depth

Visual hierarchy is established through a **Z-axis stack** rather than traditional drop shadows:

1.  **Level 0 (Base):** Pure Black (#000000). Use for the main app background.
2.  **Level 1 (Sub-surface):** #121212. Used for inset areas or grouped content backgrounds.
3.  **Level 2 (Cards):** #1E1E1E with a 1px solid border (#FFFFFF at 10% opacity). This creates the "Glass" effect.
4.  **Level 3 (Overlay/Modals):** Same as Level 2 but with a background blur (20px) to indicate context shifting.

**The Glow:** Active components (like a running timer or a selected gym session) should emit a soft, localized outer glow using the primary accent color at 15% opacity to simulate a "live" state.

## Shapes

The shape language is consistently **Rounded**. 

- **Standard Radius:** 16px (1rem) for all primary cards, buttons, and input fields.
- **Small Radius:** 8px (0.5rem) for secondary elements like chips or small thumbnails.
- **Progress Bars:** Use fully pill-shaped (rounded-full) containers for a smooth, continuous feel.

Avoid sharp corners to maintain the friendly yet futuristic "Apple Fitness" inspired aesthetic.

## Components

### Buttons
- **Primary:** Neon Lime background, Black text. No shadow, but use a subtle inner-glow on press.
- **Secondary:** Ghost style. Transparent background with a 1.5px border of #1E1E1E and White text.
- **Height:** Always 56px for primary actions.

### Cards
- **Workout Card:** #1E1E1E background. 16px corner radius. 1px stroke (#FFFFFF @ 10%). Content should be padded by 20px. Use the primary accent color for any iconography within the card.

### Input Fields
- **Search/Forms:** Dark grey (#121212) fill with a 1px border. On focus, the border transitions to the Neon Lime accent.

### Progress Indicators
- **Linear/Circular:** Use the primary accent color for the "filled" portion. The "unfilled" portion should be #1E1E1E to maintain a "recessed" look.

### Micro-interactions
- **Active States:** When a user taps a workout, the card should scale down slightly (98%) and the border should glow neon.
- **Haptics:** Pair every primary action with a "light" haptic tap to reinforce the tactile nature of the UI.