// Web only: turn resolved tokens into CSS custom properties for the profile root.
// Use with theme.css. In Next.js call this on the server and spread the result into the root element's style.
import type { Tokens } from './theme';

const px = (n: number) => `${n}px`;
const clip = (c: number) => `polygon(${c}px 0, calc(100% - ${c}px) 0, 100% ${c}px, 100% calc(100% - ${c}px), calc(100% - ${c}px) 100%, ${c}px 100%, 0 calc(100% - ${c}px), 0 ${c}px)`;
const shadow = (kind: 'none' | 'soft' | 'hard', color: string | null) =>
  kind === 'hard' ? `0 5px 0 ${color}` : kind === 'soft' ? '0 1px 2px rgba(0, 0, 0, 0.06), 0 8px 22px rgba(0, 0, 0, 0.12)' : 'none';

export function toCssVars(t: Tokens): Record<string, string> {
  const g = t.background.gradient;
  const bg = t.background.radial
    ? 'radial-gradient(110% 80% at 50% 36%, #221405 0%, #130A03 58%, #090501 100%)'
    : g ? `linear-gradient(${g.angle}deg, ${g.from} 0%, ${g.to} ${g.toStop * 100}%)` : t.background.color;
  return {
    '--bg': bg,
    '--text': t.text,
    '--font': t.font.css,
    '--label-case': t.labels === 'lower' ? 'lowercase' : t.labels === 'upper' ? 'uppercase' : 'none',
    '--link-fill': t.link.fill ?? 'transparent',
    '--link-text': t.link.text,
    '--link-border': t.fx.wobble ? '0px solid transparent' : `${px(t.link.borderWidth)} solid ${t.link.borderColor ?? 'transparent'}`,
    '--link-wobble-border': t.fx.wobble ? `1.5px solid ${t.text}` : '0px solid transparent',
    '--link-shadow': shadow(t.link.shadow, t.link.shadowColor),
    '--link-radius': px(t.link.radius),
    '--link-clip': t.link.clipped ? clip(t.link.clipSize) : 'none',
    '--link-gap': px(t.link.gap),
    '--pay-fill': t.pay.fill,
    '--pay-text': t.pay.text,
    '--pay-border': `${px(t.pay.borderWidth)} solid ${t.pay.borderColor ?? 'transparent'}`,
    '--pay-shadow': shadow(t.pay.shadow, t.pay.shadowColor),
    '--pay-glow': t.pay.glow ? `drop-shadow(0 0 7px ${t.pay.glow}59)` : 'none',
    '--picture-radius': typeof t.picture.radius === 'number' ? px(t.picture.radius) : t.picture.radius,
    '--picture-border': t.picture.ring ? '4px solid #FFFFFF' : t.picture.outline ? `1.5px solid ${t.picture.outline}` : '0px solid transparent',
    '--seal-fill': t.seal.fill,
    '--seal-tick': t.seal.tick,
    '--seal-outline': t.seal.outline ?? 'none',
    '--sovereign-outline': t.sovereign.outline ?? 'none',
    '--scanlines': t.fx.scanlines === 'onDark'
      ? 'repeating-linear-gradient(180deg, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 2px, rgba(255,255,255,0.05) 2px, rgba(255,255,255,0.05) 3px)'
      : t.fx.scanlines === 'onLight'
        ? 'repeating-linear-gradient(180deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.05) 2px, rgba(0,0,0,0.05) 3px)'
        : 'none',
    '--glow': t.fx.glow ? (t.accent ? `0 0 8px ${t.accent}73` : '0 0 10px rgba(255, 255, 255, 0.45)') : 'none',
    '--wobble': t.fx.wobble ? 'nacho-wobble 0.48s steps(1) infinite' : 'none',
  };
}
