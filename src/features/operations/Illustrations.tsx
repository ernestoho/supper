import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

const ink = '#282720';

export function Tickets() {
  return (
    <Svg width={154} height={112} viewBox="0 0 154 112" accessible={false}>
      <Ellipse cx="78" cy="99" rx="59" ry="4" fill="#E7DFCE" />
      <G stroke={ink} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
        <G rotation={12} origin="82,60">
          <Rect x="58" y="17" width="55" height="74" rx="4" fill="#F8C75C" />
          <Path d="M66 30h37m-37 8h29m-29 8h37" />
        </G>
        <G rotation={-9} origin="69,54">
          <Path
            d="M39 14l5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4v80l-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4z"
            fill="#FFFEFA"
          />
          <Path d="M51 32h36m-36 13h18m12 0h6M51 55h17m13 0h6M51 65h15" />
          <Path strokeWidth="4" d="M60 25h17" />
        </G>
        <Circle cx="97" cy="75" r="20" fill="#BED5AD" />
        <Path strokeWidth="3.5" d="M88 75l6 6 12-13" fill="none" />
        <Path d="M121 25l5-8m1 13 10-3M24 55l-8-4m7 11-9 1" />
      </G>
    </Svg>
  );
}

export function Scooter() {
  return (
    <Svg width={192} height={120} viewBox="0 0 192 120" accessible={false}>
      <Ellipse cx="98" cy="106" rx="81" ry="4" fill="#E7DFCE" />
      <G stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <Path d="M14 65h10m-7 7h19m-11 7h5" />
        {[58, 144].map((x) => (
          <G key={x}>
            <Circle cx={x} cy="88" r="17" fill={ink} />
            <Circle cx={x} cy="88" r="11" fill="#FFF9E8" />
            <Circle cx={x} cy="88" r="4" fill="#EDB84A" />
          </G>
        ))}
        <Path
          d="M44 57H80Q95 61 94 78H114Q122 54 113 42L122 38L144 87L140 89L127 67L120 87H86L79 75Q55 59 39 81Q30 68 44 57Z"
          fill="#E94422"
        />
        <Path d="M123 82Q126 64 143 66Q160 66 165 80Q149 74 123 82Z" fill="#E94422" />
        <Path d="M118 42L112 28L99 30M113 32L108 20" fill="none" />
        <Circle cx="106" cy="17" r="5" fill="#BED5AD" />
        <Path d="M115 36L129 29V43L115 42Z" fill="#F8C75C" />
        <Rect x="66" y="50" width="32" height="9" rx="4" fill={ink} />
        <Rect x="35" y="22" width="39" height="35" rx="4" fill="#F8C75C" />
        <Path d="M35 30h39M144 37l9 1m-11-8 9-4m-8 18 6 4" />
        <Path d="M50 39q5-5 10 0q5 11-5 11q-10 0-5-11Z" fill="#E94422" />
        <Path d="M52 35l3 3 3-3" fill="none" />
        <Path d="M54 68h13m-10-4h8" stroke="#FFF9E8" />
      </G>
    </Svg>
  );
}
