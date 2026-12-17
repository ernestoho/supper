import { useEffect, useState } from 'react';
import { View, Pressable, Text, TextInput, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { Toggle } from '../../ui/toggle';
import { Checkout } from './checkout';
import { splitShares } from '../../domain/shares';
import { UsersRound, Check, MapPin, Copy } from 'lucide-react-native';
import { router } from 'expo-router';
import { Sheet } from '../../ui/sheet';
import { colors as c, fonts as f, Button, feedback } from '../../ui/theme';
import { photos } from '../../ui/photos';
import { combinedLines, dish, money, price, type Group, type Member } from '../../domain/model';
import { useSession } from '../../data/session';
import { useBag } from '../../data/bag';
import { s, Stepper, Receipt } from './common';

export function Invite() {
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [split, setSplit] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { send, busy } = useSession();
  const [message, setMessage] = useState('');
  const { address, lines } = useBag();
  const valid = name.trim().length > 0 && (!joining || code.length === 6);
  async function submit() {
    setMessage('');
    const ok = await send(
      joining
        ? { type: 'joinGroup', code, name: name.trim() }
        : { type: 'startGroup', name: name.trim(), address, split },
      setMessage,
    );
    if (ok) setOpen(false);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setMessage('');
          setJoining(false);
          setOpen(true);
        }}
        style={({ pressed }) => [g.invite, pressed && s.pressed]}
      >
        <UsersRound color={c.ink} size={17} />
        <Text style={[s.strong, { color: c.ink, fontSize: 14 }]}>Group order</Text>
      </Pressable>
      {open ? (
        <Sheet title="Order together" close={() => setOpen(false)}>
          <View style={g.segment}>
            {[false, true].map((join) => (
              <Pressable
                key={String(join)}
                accessibilityRole="button"
                accessibilityState={{ selected: joining === join }}
                onPress={() => {
                  feedback();
                  setMessage('');
                  setJoining(join);
                }}
                disabled={busy}
                style={[g.tab, joining === join && g.active]}
              >
                <Text style={[s.strong, { fontSize: 14 }]}>
                  {join ? 'Join a group' : 'New group'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>
            {joining
              ? 'Enter the invite code from your host.'
              : 'Invite up to five friends for one delivery to ' + address + '.'}
          </Text>
          {lines.length ? <Text style={s.hint}>Your personal bag will stay separate.</Text> : null}
          <TextInput
            accessibilityLabel="Your name"
            placeholder="Your name"
            placeholderTextColor={c.muted}
            maxLength={24}
            style={g.field}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />
          {joining ? (
            <TextInput
              accessibilityLabel="Group code"
              placeholder="Group code"
              placeholderTextColor={c.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              style={g.field}
              value={code}
              onChangeText={(v) =>
                setCode(
                  v
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6),
                )
              }
            />
          ) : null}
          {!joining ? (
            <View style={[s.row, { gap: 14, paddingVertical: 6 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.strong}>Split by item</Text>
                <Text style={s.hint}>
                  {split
                    ? 'Guests pay for their food and tax. You cover delivery.'
                    : 'You cover the whole order.'}
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Split by item"
                value={split}
                onValueChange={setSplit}
                disabled={busy}
              />
            </View>
          ) : null}
          {message ? (
            <Text accessibilityRole="alert" style={[s.hint, { color: c.red }]}>
              {message}
            </Text>
          ) : null}
          <Button
            label={joining ? 'Join group' : 'Start group'}
            onPress={submit}
            disabled={!valid || busy}
            tone="red"
          />
        </Sheet>
      ) : null}
    </>
  );
}

export function GroupBanner({ group }: { group: Group }) {
  const [copied, setCopied] = useState(false);
  const count = group.members.length;
  const compact = useWindowDimensions().width < 365;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    const done = await Clipboard.setStringAsync(group.code).catch(() => false);
    if (done) {
      feedback();
      setCopied(true);
    }
  }
  return (
    <View style={[s.between, g.banner]}>
      <View style={s.row}>
        {!compact && (
          <View style={[s.row, { gap: 0, paddingRight: 2 }]}>
            {group.members.slice(0, 3).map((member, i) => (
              <View
                key={member.name}
                style={[
                  g.avatar,
                  {
                    marginLeft: i ? -9 : 0,
                    backgroundColor: c.avatars[i],
                    borderWidth: 2,
                    borderColor: c.soft,
                  },
                ]}
              >
                <Text style={[s.strong, { fontSize: 13 }]}>
                  {Array.from(member.name)[0].toUpperCase()}
                </Text>
              </View>
            ))}
          </View>
        )}
        <Text style={[s.strong, { fontSize: 14 }]}>
          {count === 1 ? 'Invite friends' : count + ' people'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy group code"
        onPress={copy}
        style={({ pressed }) => [s.row, g.code, pressed && s.pressed]}
      >
        <Text selectable accessibilityLiveRegion="polite" style={g.codeText}>
          {copied ? 'Copied' : 'Code ' + group.code}
        </Text>
        {copied ? <Check color={c.green} size={16} /> : <Copy color={c.ink} size={15} />}
      </Pressable>
    </View>
  );
}

function Person({ member, index }: { member: Member; index: number }) {
  const { state } = useSession();
  const { me, name, host, ready, lines } = member;
  const sold = lines.some((l) => state.soldOut.includes(l.itemId));
  return (
    <View style={[{ gap: 10 }, index > 0 && s.rule]}>
      <View style={[s.row, { gap: 9 }]}>
        <View style={[g.avatar, { backgroundColor: c.avatars[index] }]}>
          <Text style={s.strong}>{Array.from(name)[0].toUpperCase()}</Text>
        </View>
        <Text style={[s.strong, { flex: 1, fontSize: 16 }]}>
          {name}
          {me ? ' (you)' : ''}
        </Text>
        <View style={[s.row, { gap: 3 }]}>
          {ready && !sold ? <Check color={c.green} strokeWidth={2.4} size={15} /> : null}
          <Text
            style={{
              fontFamily: f.bold,
              fontSize: 13,
              color: sold ? c.red : ready ? c.green : c.muted,
            }}
          >
            {sold ? 'Sold out' : host ? 'Host' : ready ? 'Ready' : 'Choosing'}
          </Text>
        </View>
      </View>
      {lines.map(({ itemId, quantity }) => (
        <View key={itemId} style={[s.row, { gap: 10 }]}>
          <Image source={photos[itemId]} style={g.image} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={[s.row, { alignItems: 'flex-start' }]}>
              <Text
                style={[
                  s.hint,
                  { fontSize: 14, flex: 1, color: state.soldOut.includes(itemId) ? c.red : c.ink },
                ]}
              >
                {quantity} × {dish(itemId).name}
              </Text>
              <Text style={s.strong}>{money(quantity * dish(itemId).price)}</Text>
            </View>
            {me && !ready ? <Stepper item={dish(itemId)} /> : null}
          </View>
        </View>
      ))}
      {!lines.length ? (
        <Text style={s.hint}>
          {me ? 'Add your picks from the menu.' : 'Still browsing the menu.'}
        </Text>
      ) : null}
    </View>
  );
}
export function SharedBag({ group, page = false }: { group: Group; page?: boolean }) {
  const { state, send, busy } = useSession();
  const [confirm, setConfirm] = useState(false);
  const me = group.members.find((m) => m.me)!;
  const share = group.split ? splitShares(group.members)[group.members.indexOf(me)] : undefined;
  const guests = group.members.filter((m) => !m.host);
  const choosing = guests.filter((m) => !m.ready);
  const lines = combinedLines(group.members);
  const unavailable = group.members.filter((m) =>
    m.lines.some((l) => state.soldOut.includes(l.itemId)),
  );
  const stop = me.host ? 'End group' : 'Leave group';
  const mineSold = unavailable.includes(me);
  async function place() {
    await send({ type: 'placeGroup', code: group.code, version: group.version });
  }
  const names = (members: Member[]) =>
    members.map((member) => (member.me ? 'you' : member.name)).join(' and ');
  const explanation = unavailable.length
    ? mineSold
      ? 'Remove your sold-out items to continue.'
      : 'Waiting for ' + names(unavailable) + ' to replace sold-out items.'
    : !me.host && !me.ready
      ? me.lines.length
        ? share
          ? 'Includes tax. The host covers delivery.'
          : 'Ready to send your picks to the host?'
        : 'Choose a dish from the menu first.'
      : !guests.length
        ? 'Share the code with a friend to get started.'
        : choosing.length
          ? 'Waiting for ' + names(choosing) + '.'
          : me.host
            ? 'Everyone is ready. You can place the order.'
            : 'Waiting for the host to place the order.';
  return (
    <Checkout
      page={page}
      actions={
        <>
          <Text
            accessibilityLiveRegion="polite"
            style={[
              s.strong,
              { textAlign: 'center', fontSize: 14, color: unavailable.length ? c.red : c.muted },
            ]}
          >
            {explanation}
          </Text>
          {me.host ? (
            <Button
              label="Place group order"
              detail={lines.length ? money(price(lines).total) : undefined}
              tone="red"
              disabled={busy || !guests.length || !!choosing.length || !!unavailable.length}
              onPress={place}
            />
          ) : (
            <Button
              label={
                me.ready
                  ? 'Edit my items'
                  : share && me.lines.length
                    ? 'Approve ' + money(share.total)
                    : 'I’m ready'
              }
              icon={!me.ready ? <Check size={20} color={c.white} /> : undefined}
              disabled={busy || (!me.ready && (!me.lines.length || mineSold))}
              tone={me.ready ? 'soft' : 'red'}
              onPress={() =>
                send({
                  type: 'setReady',
                  code: group.code,
                  version: me.version,
                  ready: !me.ready,
                  amount: !me.ready ? share?.total : undefined,
                })
              }
            />
          )}
        </>
      }
    >
      <View style={s.paper}>
        <View style={s.between}>
          <View style={[s.row, { flex: 1 }]}>
            <MapPin size={18} color={c.red} />
            <Text style={[s.strong, { flexShrink: 1 }]}>{group.address}</Text>
          </View>
          <Text style={[s.hint, { fontSize: 14 }]}>25–35 min</Text>
        </View>
        <GroupBanner group={group} />
        {group.members.map((member, i) => (
          <Person key={member.name} member={member} index={i} />
        ))}
      </View>
      {lines.length ? (
        <View style={s.paper}>
          {share ? (
            <View style={[s.between, g.share]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[s.strong, { color: c.green }]}>
                  {me.ready ? 'Your approval' : 'Your share'}
                </Text>
                <Text style={[s.hint, { fontSize: 13 }]}>
                  {me.host ? 'Includes tax and delivery.' : 'Includes tax.'}
                </Text>
              </View>
              <Text style={[s.name, { color: c.green }]}>{money(share.total)}</Text>
            </View>
          ) : null}
          <Receipt totals={price(lines)} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={g.link}
        onPress={() => setConfirm(true)}
      >
        <Text style={[s.strong, { color: c.red }]}>{stop}</Text>
      </Pressable>
      {confirm ? (
        <Sheet title={stop + '?'} close={() => setConfirm(false)}>
          <Text style={s.hint}>
            {me.host
              ? 'This clears the shared bag for everyone.'
              : 'Your items will be removed from this order.'}
          </Text>
          <Button label="Stay in group" onPress={() => setConfirm(false)} />
          <Button
            label={stop}
            tone="red"
            disabled={busy}
            onPress={async () => {
              if (await send({ type: 'leaveGroup', code: group.code })) router.replace('/');
            }}
          />
        </Sheet>
      ) : null}
    </Checkout>
  );
}

const g = StyleSheet.create({
  invite: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.soft,
    borderRadius: 24,
    paddingHorizontal: 13,
    minHeight: 40,
  },
  field: {
    fontFamily: f.medium,
    fontSize: 17,
    color: c.ink,
    backgroundColor: c.soft,
    borderRadius: 15,
    padding: 16,
    minHeight: 54,
  },
  segment: { backgroundColor: c.soft, flexDirection: 'row', padding: 3, borderRadius: 24 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 39, borderRadius: 22 },
  active: { backgroundColor: c.white, boxShadow: '0 1px 5px #1919171C' },
  link: { alignSelf: 'center', justifyContent: 'center', minHeight: 44 },
  banner: {
    flexWrap: 'wrap',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: c.soft,
    borderRadius: 17,
  },
  code: { minHeight: 42, gap: 5 },
  codeText: { fontSize: 14, fontFamily: f.bold, color: c.ink, letterSpacing: 0.1 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: 42,
    height: 42,
    borderCurve: 'continuous',
    borderRadius: 11,
    backgroundColor: c.soft,
  },
  share: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.line,
    paddingBottom: 13,
  },
});
