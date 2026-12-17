import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors as c } from '../../ui/theme';

// a die-cut pizzeria seal. keep the scallops round at any size.
const scallops = Array.from({ length: 18 }, (_, i) => {
  const theta = (i * Math.PI) / 9;
  return { cx: 50 + 39 * Math.cos(theta), cy: 50 + 39 * Math.sin(theta) };
});

export function Frankie({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      {[c.white, c.red].map((fill, i) => (
        <G key={fill} fill={fill}>
          <Circle cx="50" cy="50" r={43 - i * 4} />
          {scallops.map((p, j) => (
            <Circle key={j} {...p} r={10 - i * 3} />
          ))}
        </G>
      ))}
      <G transform="rotate(-14 50 50)">
        <G
          stroke={c.cream}
          fill="none"
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M26 36 Q22 32 29 27 Q49 16 70 26 Q79 30 74 36 Q72 40 66 37 Q49 30 34 37 Q29 40 26 36Z" />
          <Path d="M30 39 L38 62 Q40 66 41 70 Q42 80 48 80 Q52 80 54 75 L70 39" />
          <Path d="M42 61 Q50 69 58 60 M40 62 L43 59 M57 58 L60 61" strokeWidth={2.5} />
          <Path d="M53 50 Q57 45 61 50" strokeWidth={3} />
        </G>
        <Ellipse cx="43" cy="50" rx="2.4" ry="4.6" fill={c.cream} />
        <Path
          d="M22 43 Q23 51 29 52 Q23 53 22 60 Q21 53 15 52 Q21 51 22 43 M78 47 Q79 56 86 57 Q79 58 78 65 Q77 58 71 57 Q77 56 78 47"
          fill={c.cream}
        />
        <Circle cx="67" cy="69" r="2" fill={c.cream} />
        <Circle cx="30" cy="65" r="2" fill={c.cream} />
      </G>
    </Svg>
  );
}
