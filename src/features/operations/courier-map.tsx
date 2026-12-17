import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as Label } from 'react-native-svg';
import { colors, fonts } from '../../ui/theme';
import { Scooter } from './Illustrations';

// schematic streets and landmarks for the three preset destinations.
const paper = '#ECEAE6';
const park = '#B7DABB';
const trees = '#96CBA0';
const road = '#FFFFFD';
const ink = '#272724';
const south = {
  viewBox: '0 0 400 200',
  first: 'M76 67H146Q151 67 151 72V117Q151 122 156 122H215',
  via: '215 122',
  arrows: 'M109 65l3 2-3 2M149 97l2 3 2-3M254 120l3 2-3 2',
};
const stewart = { ...south, last: 'H276Q281 122 281 127V169Q281 174 286 174H322', end: '322 174' };
const king = { ...south, last: 'H317Q322 122 322 127V169Q322 174 327 174H350', end: '350 174' };
const yorkville = {
  viewBox: '0 -95 400 305',
  first: 'M76 67H146Q151 67 151 62V-8Q151 -13 156 -13H195',
  via: '195 -13',
  last: 'H281',
  end: '281 -13',
  arrows: 'M109 65l3 2-3 2M149 30l2 -3 2 3M240 -15l3 2-3 2',
};

const arteries =
  'M-80 -69H500 M-80 -13H500 M-80 67H500 M-80 122H500 M-80 174H500 M-80 233H500 M-80 295H500 M-4 -240V280 M76 -240V280 M151 -240V260 M216 -240V280 M281 -240V255 M367 -240V300 M455 -240V260';
const lanes =
  'M-80 -183H500 M-80 -146H500 M-80 -109H500 M-80 -85H151 M-80 -36H500 M-80 14H500 M-80 39H76 M151 39H500 M-80 98H281 M281 85H434 M-80 147H151 M216 149H500 M-80 201H500 M-80 265H291 M34 -240V53 M18 53H76 M19 53V172 M52 68V202 M97 -222V-10 M126 -222V8 M108 68V289 M130 67V121 M190 -240V210 M169 63V123 M246 -240V64 M236 66V146 M257 122V284 M308 -240V43 M322 44V250 M342 -240V61 M345 91V280 M395 -240V124 M423 -240V176 M33 149V269 M139 176V258 M173 135V262 M206 179V260 M-22 -240V240';
const crossTown = 'M-80 -65 L190 82 Q215 96 239 96 H296 Q316 96 329 78 L493 -120';
const rail = 'M-74 129 Q-7 191 83 213 T232 243 T398 238 L460 246';

function City({ north }: { north: boolean }) {
  return (
    <>
      <Path
        fill="#E2E0DA"
        d="M84 -41H111V-19H103V-28H84Z M132 -61H145V-47H132Z M155 -29H172V-21H155Z M224 -30H237V-19H224Z M5 10H14V27H5Z M40 -97H67V-81H61V-88H40Z M156 21H183V32H156Z M226 22H238V30H226Z M290 48H313V59H307V53H290Z M87 105H102V115H87Z M179 73H187V92H179Z M244 103H273V114H264V109H244Z M132 128H144V142H132Z M260 130H275V143H260Z M300 153H318V165H300Z M222 129H231V144H222Z M346 74H360V84H346Z M195 158H210V168H195Z M161 100H181V114H175V107H161Z M82 159H101V168H82Z M107 181H132V195H107Z M288 203H315V224H310V213H288Z M306 180H317V196H306Z M192 205H202V226H192Z M347 184H358V196H347Z M63 -57H70V-23H63Z M224 53H236V58H224Z M340 213H360V227H345V222H340Z"
      />
      <G fill="none" stroke={road}>
        <Path d={lanes} strokeWidth={2.8} />
        <Path d={arteries} strokeWidth={7} />
        <Path d={crossTown} strokeWidth={4.5} />
        <Path
          d="M42 -125V41H-40 M204 68V122 M310 15V67 M283 44H393 M64 149V171 M275 109H366 M-80 189H57 M368 159H500 M176 -240 V15 M258 38 V-100 M87 205V233 M151 137 H191 M374 102H431 M237 202V255"
          strokeWidth={2.25}
        />
      </G>
      <Path
        fill={park}
        d="M81 18Q81 16 83 16H144Q147 16 147 19V60Q147 63 144 63H84Q81 63 81 60Z M194 -64H212V-18H194Z M258 17H277V36H258Z M370 44H460V63H370Z M326 153H342V170H326Z M370 178H430V231H370Z M23 102H48V117H23Z M-70 179H30V201H-70Z M155 178H187V199H155Z M219 178H253V229H219Z M286 -147H338V-74H286Z"
      />
      <G fill="none" stroke="#EAF4E4" strokeWidth={1.8}>
        <Path d="M81 38Q116 41 119 16 M96 16Q94 36 125 43T146 63 M292 -147L318 -74 M286 -91L338 -123 M300 -127Q334 -127 338 -92 M128 63Q132 39 147 32 M106 63Q104 51 120 42 M219 217L253 190 M225 178Q244 192 238 229M370 218L418 178 M370 196H430 M392 178V206L407 232" />
        <Circle cx={133} cy={29} r={8} />
        <Circle cx={96} cy={51} r={7} />
      </G>
      <Path
        stroke={trees}
        strokeWidth={4}
        strokeLinecap="round"
        strokeDasharray="0.1 7"
        fill="none"
        d="M85 22H94 M110 58H120 M145 20V29 M249 213V226 M382 185H396 M412 220H424 M90 33H106 M225 206V186 M332 -134V-120 M299 -82H308"
      />
      <G stroke="#D1CFCB" fill="none">
        <Path strokeWidth={4} d={rail} />
        <Path strokeWidth={9} strokeDasharray="1 3" d={rail} />
        <Path strokeWidth={2} stroke={paper} d={rail} />
      </G>
      <Path
        d="M-55 230Q75 310 191 289L338 270L349 320L385 306L367 270L513 277V545H-55Z"
        fill="#B4DDEA"
      />
      <Path
        d="M-65 207L36 258Q86 283 163 278L352 261H510"
        stroke={road}
        strokeWidth={9}
        fill="none"
      />
      <Path fill="#ACCFB0" d="M-55 222L61 277Q130 306 181 284L191 300Q76 326 -55 243Z" />
      <G fontFamily={fonts.bold} fontSize={10} textAnchor="middle">
        {!north && (
          <Label x={163} y={-31} fill="#9C9990" letterSpacing={1.2}>
            TRINITY BELLWOODS
          </Label>
        )}
        <Label x={178} y={344} fill="#5199AE" letterSpacing={1.4}>
          LAKE ONTARIO
        </Label>
      </G>
      <G fill="#777972" fontFamily={fonts.medium} fontSize={10} textAnchor="middle">
        <Label x={217} y={70}>
          Queen St W
        </Label>
        <Label x={118} y={177}>
          King St W
        </Label>
        <Label x={330} y={-10}>
          {north ? 'Yorkville Ave' : 'Dundas St W'}
        </Label>
        <Label transform="translate(369 86) rotate(-90)">Spadina Ave</Label>
        <Label transform="translate(78 140) rotate(-90)">Ossington Ave</Label>
        {!north && <Label transform="translate(283 28) rotate(-90)">Bathurst St</Label>}
      </G>
    </>
  );
}

function Stop({ home, done }: { home?: string; done: boolean }) {
  const color = done ? colors.green : home ? ink : colors.red;
  return (
    <G transform={`translate(${home ?? '76 67'}) rotate(10)`}>
      <Ellipse cy={1} rx={7} ry={2.5} fill={ink} opacity={0.15} />
      <Path
        d="M-5 -7A18 18 0 1 1 5 -7L0 0Z"
        stroke={road}
        strokeWidth={2.5}
        fill={color}
        strokeLinejoin="round"
      />
      <G stroke={road} strokeWidth={1.85} strokeLinejoin="round" strokeLinecap="round" fill="none">
        <Path
          d={
            done
              ? 'M-7 -24L-2 -19L7 -29'
              : home
                ? 'M-8 -25L0 -32L8 -25V-16H2V-22H-2V-16H-8Z'
                : 'M-7 -23V-16H7V-23M-8 -26L-6 -31H6L8 -26Q8 -21 3 -24Q0 -21 -3 -24Q-8 -21 -8 -26ZM-2 -16V-20H2V-16'
          }
        />
      </G>
    </G>
  );
}

export type RouteStage = 'idle' | 'offer' | 'pickup' | 'transit' | 'door' | 'complete';

function Marker({ location, idle }: { location: string; idle: boolean }) {
  return (
    <G transform={`translate(${location}) rotate(10) scale(${idle ? 1.35 : 1})`}>
      {idle ? (
        <G fill={colors.red} fillOpacity={0.05} stroke={colors.red} strokeOpacity={0.18}>
          <Circle r={80} />
          <Circle r={54} />
        </G>
      ) : null}
      <Circle cy={2.5} r={25} fill={ink} opacity={0.12} />
      <Circle r={24} fill={road} stroke={road} strokeWidth={2} />
      <G transform="translate(-24 -15) scale(0.25)">
        <Scooter />
      </G>
    </G>
  );
}

export const CourierMap = memo(function CourierMap({
  stage,
  address,
}: {
  stage: RouteStage;
  address?: string;
}) {
  const path =
    address === '18 Yorkville Ave' ? yorkville : address === '22 King St W' ? king : stewart;
  const route = path.first + path.last;
  const marker = {
    idle: '192 116',
    pickup: '42 98',
    transit: path.via,
    door: path.end,
    complete: null,
    offer: null,
  }[stage];
  const done = stage === 'complete';
  const picked = stage === 'transit' || stage === 'door' || done;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
      <Svg width="100%" height="100%" viewBox={path.viewBox} preserveAspectRatio="xMidYMid meet">
        <Rect x={-200} y={-320} width={800} height={900} fill={paper} />
        <G transform="rotate(-10 200 100)">
          <City north={path === yorkville} />
          {stage !== 'idle' && (
            <>
              <G strokeLinejoin="round" strokeLinecap="round" fill="none">
                {stage === 'pickup' && (
                  <Path
                    d="M42 98H68Q76 98 76 90V67"
                    strokeWidth={3}
                    stroke={colors.red}
                    strokeDasharray="2 6"
                  />
                )}
                <Path d={route} stroke={road} strokeWidth={10} />
                <Path d={route} stroke={done ? colors.green : ink} strokeWidth={5.6} />
                {picked && !done ? (
                  <Path
                    d={stage === 'transit' ? path.first : route}
                    stroke={colors.red}
                    strokeWidth={5.6}
                  />
                ) : null}
                <Path d={path.arrows} stroke={road} strokeWidth={1.5} />
              </G>
              {stage !== 'door' && <Stop home={path.end} done={done} />}
            </>
          )}
          <Stop done={picked} />
          {marker && <Marker location={marker} idle={stage === 'idle'} />}
        </G>
      </Svg>
      <Text style={styles.legend}>Illustrated map</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  legend: {
    position: 'absolute',
    right: 14,
    top: 12,
    color: '#636660',
    backgroundColor: '#FFFFFFDA',
    fontFamily: fonts.medium,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 11,
    borderRadius: 6,
    overflow: 'hidden',
  },
});
