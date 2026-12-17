import { useState } from 'react';
import { View, Pressable, Text, TextInput, StyleSheet, Image, Switch } from 'react-native';
import { splitShares } from '../../domain/shares';
import { UsersRound, Check, MapPin } from 'lucide-react-native';
import { router } from 'expo-router';
import { Sheet } from '../../ui/sheet';
import { colors as c, fonts as f, Button } from '../../ui/theme';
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
  const { send, busy, message } = useSession();
  const { address, lines } = useBag();
  const valid = name.trim().length > 0 && (!joining || code.length === 6);
  async function submit() {
    const ok = await send(
      joining
        ? { type: 'joinGroup', code, name: name.trim() }
        : { type: 'startGroup', name: name.trim(), address, split },
    );
    if (ok) setOpen(false);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setJoining(false);
          setOpen(true);
        }}
        style={g.invite}
      >
        <UsersRound color={c.green} size={17} />
        <Text style={[s.strong, { color: c.green, fontSize: 14 }]}>Group order</Text>
      </Pressable>
      {open ? (
        <Sheet title={joining ? 'Join a group' : 'Order together'} close={() => setOpen(false)}>
          <Text style={s.hint}>
            {joining
              ? 'Enter the invite code from your host.'
              : 'Invite up to five friends. You’ll place one order for everyone at ' +
                address +
                '.'}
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
                    ? 'Guests approve their items and tax. You cover delivery.'
                    : 'You cover the whole order.'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Split by item"
                value={split}
                onValueChange={setSplit}
                trackColor={{ false: c.line, true: c.green }}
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
            tone="green"
          />
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => setJoining(!joining)}
            style={g.link}
          >
            <Text style={s.strong}>{joining ? 'Start a new group' : 'Join a group'}</Text>
          </Pressable>
        </Sheet>
      ) : null}
    </>
  );
}

export function GroupBanner({ group }: { group: Group }) {
  const count = group.members.length;
  return (
    <View style={[s.between, g.banner]}>
      <View style={s.row}>
        <UsersRound size={19} color={c.green} />
        <Text style={[s.strong, { color: c.green }]}>
          {count === 1 ? 'Invite friends' : count + ' people'}
        </Text>
      </View>
      <Text selectable style={g.code}>
        Code {group.code}
      </Text>
    </View>
  );
}

function Person({ member, index }: { member: Member; index: number }) {
  const { state } = useSession();
  const { me, name, host, ready, lines } = member;
  const sold = lines.some((l) => state.soldOut.includes(l.itemId));
  return (
    <View style={{ gap: 12 }}>
      <View style={s.row}>
        <View
          style={[
            g.avatar,
            {
              backgroundColor: ['#FBD5BD', '#DAEACD', '#F9E5A5', '#D5E2FF', '#E6DBF4', '#F2DBD6'][
                index
              ],
            },
          ]}
        >
          <Text style={s.strong}>{Array.from(name)[0].toUpperCase()}</Text>
        </View>
        <Text style={[s.strong, { flex: 1 }]}>
          {name}
          {me ? ' (you)' : ''}
        </Text>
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
      {lines.map(({ itemId, quantity }) => (
        <View key={itemId} style={{ gap: 10 }}>
          <View style={s.row}>
            <Image source={photos[itemId]} style={g.image} />
            <Text
              style={[s.hint, { flex: 1, color: state.soldOut.includes(itemId) ? c.red : c.ink }]}
            >
              {quantity} × {dish(itemId).name}
            </Text>
            <Text style={s.strong}>{money(quantity * dish(itemId).price)}</Text>
          </View>
          {me && !ready ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Stepper item={dish(itemId)} />
            </View>
          ) : null}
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

export function SharedBag({ group }: { group: Group }) {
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
    : !guests.length
      ? 'Share the code with a friend to get started.'
      : choosing.length
        ? 'Waiting for ' + names(choosing) + '.'
        : me.host
          ? 'Everyone is ready. You can place the order.'
          : 'Waiting for the host to place the order.';
  return (
    <>
      <GroupBanner group={group} />
      <View style={s.row}>
        <MapPin color={c.red} size={17} />
        <Text style={s.strong}>{group.address}</Text>
      </View>
      {group.members.map((member, i) => (
        <View key={member.name} style={s.rule}>
          <Person member={member} index={i} />
        </View>
      ))}
      {lines.length ? (
        <View style={s.rule}>
          <Receipt totals={price(lines)} />
        </View>
      ) : null}
      {share ? (
        <View style={{ backgroundColor: c.sage, padding: 14, borderRadius: 14, gap: 5 }}>
          <View style={[s.between, { flexWrap: 'wrap', gap: 5 }]}>
            <Text style={[s.strong, { color: c.green }]}>
              {me.ready ? 'Your approval' : 'Your share'}
            </Text>
            <Text style={[s.name, { color: c.green }]}>{money(share.total)}</Text>
          </View>
          <Text style={[s.hint, { color: c.green }]}>
            {me.host
              ? 'Includes tax and group delivery.'
              : 'Includes tax. The host covers delivery.'}
          </Text>
        </View>
      ) : null}
      <Text
        accessibilityLiveRegion="polite"
        style={[s.hint, { color: unavailable.length ? c.red : c.green }]}
      >
        {explanation}
      </Text>
      {me.host ? (
        <Button
          label="Place group order"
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
          tone={me.ready ? 'soft' : 'green'}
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
      <Text style={[s.hint, { fontSize: 13, textAlign: 'center' }]}>
        Test order · No payment collected
      </Text>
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
    </>
  );
}

const g = StyleSheet.create({
  invite: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    backgroundColor: c.sage,
    borderRadius: 24,
    paddingHorizontal: 13,
    minHeight: 40,
  },
  field: {
    fontFamily: f.medium,
    fontSize: 17,
    color: c.ink,
    backgroundColor: c.white,
    borderColor: c.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  link: { alignSelf: 'center', justifyContent: 'center', minHeight: 44 },
  banner: {
    flexWrap: 'wrap',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: c.sage,
    borderRadius: 15,
    rowGap: 6,
  },
  code: { fontFamily: f.black, fontSize: 14, letterSpacing: 0.5, color: c.green },
  avatar: {
    width: 31,
    height: 31,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  image: { height: 35, width: 35, borderRadius: 9, marginRight: 5 },
});
