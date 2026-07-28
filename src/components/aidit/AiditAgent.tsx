import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import Animated, {
    Easing,
    cancelAnimation,
    interpolate,
    useAnimatedProps,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
    type SharedValue,
} from 'react-native-reanimated';

import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/* ────────────────────────────────────────────────────────────────────────
 * AIDIT · AiditAgent
 *
 * Il robottino originale di AIDIT web (.aidit-avatar-center) portato in
 * React Native, senza modifiche di design.
 *
 * CSS di partenza                            →  qui
 * ─────────────────────────────────────────────────────────────────────
 * radial-gradient(circle at 50% 40%,            RadialGradient
 *   #0b6cff 40%, #fff 70%)                      cx 50% cy 40% r 78%
 * border 2px solid rgba(255,255,255,.7)         stroke interno
 * box-shadow 0 0 12px rgba(11,108,255,.4)       alone sfumato
 * float          4s   translateY -3px           floatStyle
 * breathe        3s   12px/.4 → 24px/.8         glow
 * eyeMove        8s   (0,0)(2,0)(-2,1)(1,-1)    gaze
 * aiditBlinkMask 4.5s 86 / 90 / 92 / 95%        blink
 * .talking       pulse .6s scale 1.1            pulse + sheen
 * .highlight     alone verde 28px + anello 4px  GREEN + ring
 *
 * Tre cose che il CSS otteneva gratis e che qui vanno disegnate a mano —
 * box-shadow, clip-path e filter non esistono in React Native:
 *
 *  1. L'ALONE non è un disco colorato, è una sfocatura. A 12px di blur
 *     l'opacità al bordo della sfera è circa 0.20 e si esaurisce entro
 *     12px. Il gradiente qui sotto riproduce quella caduta, non un
 *     cerchio pieno.
 *
 *  2. GLI OCCHI NON HANNO ALONE. Nel CSS ce l'avrebbero
 *     (box-shadow 0 0 6px bianco) ma aiditBlinkMask applica
 *     clip-path: inset(0 0 0 0), che ritaglia tutto ciò che esce dal
 *     riquadro da 8px — quindi il bagliore viene tagliato via e non si
 *     vede mai. Gli occhi sono due dischi bianchi puliti.
 *
 *  3. IL BLINK RITAGLIA, non schiaccia. inset(28% 0 28% 0) taglia sopra
 *     e sotto lasciando la fascia centrale a larghezza piena. Qui è un
 *     Rect con rx: a 8px il risultato è indistinguibile dal ritaglio, ed
 *     è molto più affidabile di una ClipPath animata su Android.
 *
 * thinking / success / alert non avevano nessuna regola CSS: si
 * comportano come idle, esattamente come sul sito.
 *
 * Fedeltà: come nel CSS, .talking e .highlight sostituivano la proprietà
 * `animation`, quindi in quegli stati float e breathe si fermano. Per
 * farli convivere, togli `pulsing` dalle dipendenze dei due useEffect.
 * ──────────────────────────────────────────────────────────────────────── */

export type AiditAgentMode =
  | 'idle'
  | 'thinking'
  | 'success'
  | 'alert'
  | 'talking'
  | 'highlight';

type Props = {
  size?: number;
  mode?: AiditAgentMode;
};

const ACircle = Animated.createAnimatedComponent(Circle);
const ARect = Animated.createAnimatedComponent(Rect);

/* ═══════════════════════════════════════════════════════════════════════
 * GEOMETRIA
 *
 * box-sizing: border-box → l'elemento è 60px bordo compreso, quindi il
 * disco visibile ha raggio 30px e il bordo da 2px sta all'interno.
 * Il canvas è più largo della sfera per lasciare spazio all'alone;
 * `size` resta la dimensione della SFERA, non del canvas, così il
 * componente occupa esattamente lo stesso spazio di prima.
 * ═══════════════════════════════════════════════════════════════════════ */

const VB = 120;
const C = VB / 2;
const ORB_R = 32;
const OVERSCAN = VB / (ORB_R * 2); // 1.875

/** da px dell'elemento da 60 a unità del canvas */
const K = ORB_R / 30;

/* occhi 8px con left/right 25% e top 35% del padding box da 56,
   più i 2px di bordo: centri a ∓10px e −4.4px dal centro */
const EYE_DX = 10 * K;
const EYE_CY = C - 4.4 * K;
const EYE_R = 4 * K;

/* l'alone si esaurisce entro ~24px dal bordo, al culmine del respiro */
const HALO_R = ORB_R + 20 * K;

const BLUE = '#0B6CFF';
const GREEN = '#24A148';

/* eyeMove 8s linear, i quattro keyframe originali */
const GAZE_STOPS = [0, 0.25, 0.5, 0.75, 1];
const GAZE_X = [0, 2 * K, -2 * K, 1 * K, 0];
const GAZE_Y = [0, 0, 1 * K, -1 * K, 0];

/* aiditBlinkMask: inset(0) → inset(50%) → inset(28%) → inset(0),
   cioè altezza visibile 100% → 0% → 44% → 100% */
const OPEN = 1;
const SHUT = 0;
const HALF = 0.44;

type Motion = {
  blink: SharedValue<number>;
  gaze: SharedValue<number>;
  glow: SharedValue<number>;
  sheen: SharedValue<number>;
};

/* ═══════════════════════════════════════════════════════════════════════
 * ANIMAZIONI
 * ═══════════════════════════════════════════════════════════════════════ */

function useOrbMotion(mode: AiditAgentMode, size: number) {
  const pulsing = mode === 'talking' || mode === 'highlight';

  const t = useSharedValue(0);
  const pulse = useSharedValue(1);
  const glow = useSharedValue(0);
  const sheen = useSharedValue(0);
  const gaze = useSharedValue(0);
  const blink = useSharedValue(OPEN);

  /* ── float 4s ease-in-out, translateY -3px ────────────────────────── */
  useEffect(() => {
    if (pulsing) {
      cancelAnimation(t);
      t.value = withTiming(0, { duration: 200 });
      return;
    }

    t.value = 0;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    return () => cancelAnimation(t);
  }, [pulsing, t]);

  /* ── breathe 3s: 12px/.4 → 24px/.8 ────────────────────────────────── */
  useEffect(() => {
    cancelAnimation(glow);

    if (pulsing) {
      glow.value = withTiming(1, { duration: 200 });
      return;
    }

    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    return () => cancelAnimation(glow);
  }, [pulsing, glow]);

  /* ── pulse .6s: scale 1 → 1.1, brightness 1 → 1.3 ─────────────────── */
  useEffect(() => {
    cancelAnimation(pulse);
    cancelAnimation(sheen);

    if (!pulsing) {
      pulse.value = withTiming(1, { duration: 200 });
      sheen.value = withTiming(0, { duration: 200 });
      return;
    }

    const half = (to: number) =>
      withTiming(to, { duration: 300, easing: Easing.inOut(Easing.ease) });

    pulse.value = withRepeat(withSequence(half(1.1), half(1)), -1, false);
    sheen.value = withRepeat(withSequence(half(0.14), half(0)), -1, false);

    return () => {
      cancelAnimation(pulse);
      cancelAnimation(sheen);
    };
  }, [pulsing, pulse, sheen]);

  /* ── eyeMove 8s linear ────────────────────────────────────────────── */
  useEffect(() => {
    gaze.value = 0;
    gaze.value = withRepeat(
      withTiming(1, { duration: 8000, easing: Easing.linear }),
      -1,
      false,
    );

    return () => cancelAnimation(gaze);
  }, [gaze]);

  /* ── aiditBlinkMask 4.5s ease-in-out ──────────────────────────────────
     0→86%  aperto      3870 ms
     90%    chiuso       180 ms
     92%    semiaperto    90 ms
     95%    aperto       135 ms
     100%   aperto       225 ms                                          */
  useEffect(() => {
    const seg = (to: number, duration: number) =>
      withTiming(to, { duration, easing: Easing.inOut(Easing.ease) });

    blink.value = OPEN;
    blink.value = withRepeat(
      withSequence(
        seg(OPEN, 3870),
        seg(SHUT, 180),
        seg(HALF, 90),
        seg(OPEN, 135),
        seg(OPEN, 225),
      ),
      -1,
      false,
    );

    return () => cancelAnimation(blink);
  }, [blink]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(t.value, [0, 1], [0, -3 * (size / 60)]) },
      { scale: pulse.value },
    ],
  }));

  const m: Motion = { blink, gaze, glow, sheen };

  return { floatStyle, m };
}

/* ═══════════════════════════════════════════════════════════════════════
 * PEZZI
 * ═══════════════════════════════════════════════════════════════════════ */

/** Un occhio: disco bianco da 8px, eyeMove + ritaglio del blink. */
function Eye({ m, side }: { m: Motion; side: -1 | 1 }) {
  const x = C + side * EYE_DX;

  const props = useAnimatedProps(() => {
    const dx = interpolate(m.gaze.value, GAZE_STOPS, GAZE_X);
    const dy = interpolate(m.gaze.value, GAZE_STOPS, GAZE_Y);
    const h = EYE_R * m.blink.value;

    return {
      x: x + dx - EYE_R,
      y: EYE_CY + dy - h,
      width: EYE_R * 2,
      height: h * 2,
      rx: Math.min(EYE_R, h),
      ry: Math.min(EYE_R, h),
      opacity: interpolate(m.blink.value, [SHUT, HALF, OPEN], [0, 0.35, 1]),
    };
  });

  return (
    <ARect
      x={x - EYE_R}
      y={EYE_CY - EYE_R}
      width={EYE_R * 2}
      height={EYE_R * 2}
      rx={EYE_R}
      ry={EYE_R}
      fill="#FFFFFF"
      animatedProps={props}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════════════
 * COMPONENTE
 * ═══════════════════════════════════════════════════════════════════════ */

export function AiditAgent({ size = 50, mode = 'idle' }: Props) {
  const { floatStyle, m } = useOrbMotion(mode, size);

  const green = mode === 'highlight';
  const canvas = size * OVERSCAN;

  const haloProps = useAnimatedProps(() => ({
    opacity: interpolate(m.glow.value, [0, 1], [0.55, 1]),
  }));

  const sheenProps = useAnimatedProps(() => ({ opacity: m.sheen.value }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="AIDIT, agente AI"
      style={[styles.container, { width: size, height: size }]}>
      <Animated.View style={[styles.canvas, { width: canvas, height: canvas }, floatStyle]}>
        <Svg width={canvas} height={canvas} viewBox={`0 0 ${VB} ${VB}`}>
          <Defs>
            {/* radial-gradient(circle at 50% 40%, #0b6cff 40%, #fff 70%) */}
            <RadialGradient id="orb" cx="50%" cy="40%" r="78%">
              <Stop offset="0%" stopColor={BLUE} />
              <Stop offset="40%" stopColor={BLUE} />
              <Stop offset="70%" stopColor="#FFFFFF" />
              <Stop offset="100%" stopColor="#FFFFFF" />
            </RadialGradient>

            {/* caduta di una sfocatura gaussiana, non un disco pieno:
                al bordo della sfera (61%) siamo già a 0.34, e a metà
                strada verso l'esterno siamo sotto 0.10 */}
            <RadialGradient id="haloBlue" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={BLUE} stopOpacity="0.34" />
              <Stop offset="61%" stopColor={BLUE} stopOpacity="0.34" />
              <Stop offset="70%" stopColor={BLUE} stopOpacity="0.19" />
              <Stop offset="80%" stopColor={BLUE} stopOpacity="0.09" />
              <Stop offset="90%" stopColor={BLUE} stopOpacity="0.03" />
              <Stop offset="100%" stopColor={BLUE} stopOpacity="0" />
            </RadialGradient>

            <RadialGradient id="haloGreen" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={GREEN} stopOpacity="0.42" />
              <Stop offset="61%" stopColor={GREEN} stopOpacity="0.42" />
              <Stop offset="70%" stopColor={GREEN} stopOpacity="0.24" />
              <Stop offset="80%" stopColor={GREEN} stopOpacity="0.11" />
              <Stop offset="90%" stopColor={GREEN} stopOpacity="0.04" />
              <Stop offset="100%" stopColor={GREEN} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <ACircle
            cx={C}
            cy={C}
            r={HALO_R}
            fill={green ? 'url(#haloGreen)' : 'url(#haloBlue)'}
            animatedProps={haloProps}
          />

          {/* .highlight: 0 0 0 4px rgba(36,161,72,.15) */}
          {green ? (
            <Circle
              cx={C}
              cy={C}
              r={ORB_R + 2 * K}
              fill="none"
              stroke={GREEN}
              strokeOpacity={0.15}
              strokeWidth={4 * K}
            />
          ) : null}

          <Circle cx={C} cy={C} r={ORB_R} fill="url(#orb)" />

          {/* border: 2px solid rgba(255,255,255,.7), interno */}
          <Circle
            cx={C}
            cy={C}
            r={ORB_R - K}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.7}
            strokeWidth={2 * K}
          />

          {/* filter: brightness(1.3) durante .talking */}
          <ACircle
            cx={C}
            cy={C}
            r={ORB_R}
            fill="#FFFFFF"
            opacity={0}
            animatedProps={sheenProps}
          />

          <Eye m={m} side={-1} />
          <Eye m={m} side={1} />
        </Svg>
      </Animated.View>
    </View>
  );
}

export default AiditAgent;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },

  /* niente shadow nativa: l'alone è dentro l'SVG. Su iOS si sommerebbero
     due bagliori, e su Android elevation non colora la sfocatura. */
  canvas: {
    position: 'absolute',
  },
});