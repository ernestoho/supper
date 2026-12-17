import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Status } from '../../domain/model';
import { colors } from '../../ui/theme';

const crust = '#EF983A';
const cheese = '#FFDA70';
const cream = '#FFF6DF';
const red = '#F34527';
const ink = colors.ink;
const basil = '#42A06F';

function Pie() {
  return (
    <>
      <Ellipse cx="127" cy="69" rx="58" ry="22" fill={crust} />
      <Ellipse cx="127" cy="66" rx="58" ry="21" fill="#FFB44E" />
      <Ellipse cx="127" cy="66" rx="50" ry="16" fill={cheese} stroke={red} strokeWidth="2.6" />
      <G stroke="none" fill={red}>
        {[
          [92, 62],
          [119, 55],
          [153, 60],
          [114, 70],
          [139, 75],
          [162, 71],
          [94, 72],
        ].map(([x, y]) => (
          <Ellipse key={x} cx={x} cy={y} rx="7" ry="3.6" />
        ))}
        <Path
          d="M130 64q3-11 15-8q-3 10-15 8m-23 0q-12-1-10-10q11 1 10 10m19 8q7 2 4 11q-9-2-4-11"
          fill={basil}
        />
      </G>
    </>
  );
}

function Ticket() {
  return (
    <G rotation={-9} origin="117,60">
      <Path d="M89 76V14l6 4 6-4 6 4 6-4 6 4 6-4 6 4 6-4 6 4 6-4v62Z" fill={colors.white} />
      <Path d="M101 33h35m-35 9h20m-20 9h10m15 0h10" />
      <Circle cx="148" cy="45" r="15" fill={basil} />
      <Path d="m141 45 5 5 9-10" stroke={colors.white} strokeWidth="3" />
    </G>
  );
}

function Lid({ empty }: { empty: boolean }) {
  return (
    <>
      <Path d="M81 63 64 23q-3-8 5-8h103q8 0 11 8l16 40Z" fill="#FFC685" />
      <Path
        d="m85 57-13-32q-1-3 3-3h96q5 0 7 5l12 30Z"
        fill="#FFDAA7"
        strokeWidth="1.3"
        stroke="#E89950"
      />
      {empty ? null : <Pie />}
      {!empty && (
        <>
          <Path d="M112 59q17-6 10-17m24 17q-7-14-2-22" stroke={cheese} strokeWidth="3" />
          <Path d="m110 47 26-38q22 6 24 25l-24 5q1 12-4 12t-4-10Z" fill={cheese} />
          <Path d="M135 13q16 6 20 21q4 6 9 0q-1-20-25-29q-7 0-4 8Z" fill={crust} />
          <Circle cx="140" cy="26" r="6" fill={red} stroke="none" />
          <Circle cx="127" cy="36" r="4" fill={red} stroke="none" />
        </>
      )}
    </>
  );
}

function Parcel({ sad }: { sad: boolean }) {
  return (
    <>
      <Path d="M48 85h119l32-25v27l-32 26H48Z" fill={red} />
      <G transform="matrix(1 0 0 1 48 85)" stroke="none" fill={cream}>
        {[0, 1, 2, 3].map((n) => (
          <Rect key={n} x={n * 28} y={0} width="14" height="14" />
        ))}
        {[0, 1, 2, 3].map((n) => (
          <Rect key={n} x={n * 28 + 14} y={14} width="14" height="14" />
        ))}
      </G>
      <Path d="M48 85h119v28H48Zm119 0 32-25" />
      <Path d="M71 85h73v28H71Z" fill={cream} />
      <G fill={ink} stroke="none">
        <Ellipse cx="94" cy="97" rx="2.8" ry="4.6" />
        <Ellipse cx="121" cy="97" rx="2.8" ry="4.6" />
        <Ellipse cx="88" cy="102" rx="4.5" ry="2.2" fill="#FF9676" />
        <Ellipse cx="127" cy="102" rx="4.5" ry="2.2" fill="#FF9676" />
      </G>
      <Path d={sad ? 'M102 105q6-7 11 0' : 'M101 100q7 11 13 0'} />
      <Path d="m178 92 10-8" stroke={cream} strokeWidth="4" />
    </>
  );
}

function Wheels({ moving }: { moving: boolean }) {
  return (
    <>
      {moving ? <Path d="M14 66h39M8 77h28m-14 21h13" /> : <Path d="M44 118H23m2-7h9" />}
      {[70, 146].map((x) => (
        <G key={x}>
          <Circle cx={x} cy="112" r="13" fill={ink} />
          <Circle cx={x} cy="112" r="7" fill={cream} />
          <Circle cx={x} cy="112" r="2" fill={red} stroke="none" />
        </G>
      ))}
    </>
  );
}

export function PizzaBox({
  status,
  paused = false,
  replied = false,
  height = 126,
}: {
  status?: Status;
  paused?: boolean;
  replied?: boolean;
  height?: number;
}) {
  const wheeled = status === 'pickedUp' || status === 'claimed';
  const sad = (paused && !replied) || status === 'cancelled';
  const open = !status || status === 'delivered';
  return (
    <Svg accessible={false} width={height * 1.82} height={height} viewBox="0 0 248 136">
      <Ellipse cx="123" cy={wheeled ? 125 : 116} rx="91" ry="5" fill="#1F130A12" />
      <G fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <G transform={status === 'ready' || status === 'cancelled' ? 'translate(0 -4)' : undefined}>
          <Path d="M48 85 81 60h118l-32 25Z" fill={open ? '#FFDAA7' : cream} />
          {open ? (
            <Lid empty={!status} />
          ) : status === 'placed' ? (
            <>
              <Path d="M78 75h84" />
              <Ticket />
            </>
          ) : status === 'preparing' ? (
            <>
              <Pie />
              <Path
                d="M107 36c-12-10 10-14 0-23m18 21c-11-10 10-15 1-26m19 28c-10-9 10-13 0-22"
                strokeWidth="3"
                stroke={red}
              />
            </>
          ) : (
            <>
              <Path d="M98 86l32-26h28l-31 26Z" stroke="none" fill={red} />
              <Path d="M119 66V15" />
              <Path
                d="M119 15q8-5 19-1t20 0l-5 12 5 10q-7 4-19 0t-20 1Z"
                fill={sad ? cheese : red}
              />
              <Path d="M127 18q5-1 10 1" stroke={cream} />
            </>
          )}
          <Parcel sad={sad} />
        </G>
        {wheeled ? (
          <Wheels moving={status === 'pickedUp' && !paused} />
        ) : (
          <>
            <Path d="m52 53-10-6m15-3-3-9M33 96l-11 4m10-13-8-2" />
            <Path d="M197 95q2 10 11 11q-10 2-11 11q-1-9-11-11q9-1 11-11Z" fill={cheese} />
          </>
        )}
        {sad || paused ? (
          <G>
            <Path d="M176 56q-12-8-10-21a23 22 0 1 1 20 26l-13 6Z" fill={sad ? cheese : basil} />
            {sad ? (
              <Path d="M189 26v13m0 9v.2" strokeWidth="4" />
            ) : (
              <Path d="m178 37 9 8 13-16" stroke={colors.white} strokeWidth="4" />
            )}
          </G>
        ) : (
          <>
            <Path d="M211 26q2 12 12 13q-10 2-12 13q-2-11-12-13q11-1 12-13Z" fill={cheese} />
            <Path d="M217 79h7m-3-4v8M36 23h8m-4-4v8" stroke={red} strokeWidth="3" />
          </>
        )}
      </G>
    </Svg>
  );
}
