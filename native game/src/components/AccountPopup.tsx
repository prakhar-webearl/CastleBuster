import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { hasGoogle } from '../api/googleLogin';
import { accountId, useAccount } from '../store/accountStore';
import { connectGoogle, enterAccount, findAccount, FoundAccount, goWithGoogle, isEmail, learnAccount, loginProblem, logOut, PASSWORD_MIN, readEmail, register } from '../store/login';
import { usePlayer } from '../store/playerStore';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { AppText, GAME_FONT, HudStrokeText as OutlineText } from './GameText';
import { PopupFrame } from './GamePopup';
import { TouchableOpacity } from './SoundTouchable';

const GREEN = { colors: ['#BDF56C', '#76D944'], lip: '#4FAE2A' } as const;
const RED = { colors: ['#FF7A5C', '#D9352B'], lip: '#8E1A14' } as const;
const BLUE = { colors: ['#5B78C9', '#3D569F'], lip: '#2B3E78' } as const;

const savedOn = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};

const GoogleG = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z" />
    <Path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z" />
    <Path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.7-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2.2 20.4 2.2 24S3 31 4.5 34z" />
    <Path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-9 12.2-9z" />
  </Svg>
);

/**
 * Login: a guest makes an account for this game, or goes on with the game of another phone; a
 * player with an account sees it and can leave it.
 */
export const AccountPopup: React.FC<{ onClose: () => void; onNotice: (title: string, message: string) => void }> = ({ onClose, onNotice }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const email = useAccount((a) => a.email);
  const code = useAccount((a) => a.code);
  const needLogin = useAccount((a) => a.needLogin);
  const googleOn = useAccount((a) => a.google);
  const [canGoogle] = useState(hasGoogle);
  const name = usePlayer((p) => p.profile.name);

  const [tab, setTab] = useState<'login' | 'create'>(needLogin ? 'login' : 'create');
  const [typedEmail, setTypedEmail] = useState(needLogin ? email ?? '' : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [found, setFound] = useState<FoundAccount | null>(null);
  const [leaving, setLeaving] = useState(false);
  const passwordBox = useRef<React.ComponentRef<typeof TextInput>>(null);
  const running = useRef(false); // (`busy` comes a moment later: a fast second tap would get through)
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    // (a guest as far as the phone knows; no answer = the form stays, and the server checks again anyway)
    const { email: known, code: player } = useAccount.getState();
    if (!known && player) learnAccount().catch(() => {});
    return () => { open.current = false; };
  }, []);

  // the keyboard covers half of a phone on its side: the card moves up, so both fields stay in view
  const [keys, setKeys] = useState(0);
  useEffect(() => {
    const up = Keyboard.addListener('keyboardDidShow', (e) => setKeys(e.endCoordinates.height));
    const down = Keyboard.addListener('keyboardDidHide', () => setKeys(0));
    return () => { up.remove(); down.remove(); };
  }, []);

  /** One thing at a time; what goes wrong is told on the card. */
  const run = async (job: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    Keyboard.dismiss();
    setProblem('');
    setBusy(true);
    try {
      await job();
    } catch (err) {
      if (open.current) setProblem(loginProblem(err));
    }
    running.current = false;
    if (open.current) setBusy(false);
  };

  const enter = async (account: FoundAccount) => {
    await enterAccount(account);
    if (!account.same || !open.current) return; // (another player: the whole game starts anew)
    onClose();
    onNotice('Logged In', 'Your account is connected again.');
  };
  const submit = () => {
    const mail = readEmail(typedEmail);
    if (!isEmail(mail)) return setProblem('Type a valid email.');
    if (tab === 'create' ? password.length < PASSWORD_MIN : !password) return setProblem(tab === 'create' ? `Password needs at least ${PASSWORD_MIN} letters or numbers.` : 'Type your password.');
    run(async () => {
      if (tab === 'create') {
        await register(mail, password);
        if (!open.current) return;
        onClose();
        onNotice('Account Created', 'Log in with this email on any phone to go on with your game.');
        return;
      }
      const account = await findAccount(mail, password);
      if (!open.current) return;
      if (account.same) await enter(account);
      else setFound(account);
    });
  };
  const withGoogle = () => run(async () => {
    const account = await goWithGoogle();
    if (!account || !open.current) return;
    if (account === 'linked') {
      onClose();
      onNotice('Account Created', 'Use the same Google account on any phone to go on with your game.');
    } else if (account.same) await enter(account);
    else setFound(account);
  });
  const addGoogle = () => run(async () => {
    if (!(await connectGoogle()) || !open.current) return;
    onClose();
    onNotice('Google Connected', 'Now you can also log in with Google.');
  });
  const googleButton = (text: string, onPress: () => void) => canGoogle && (
    <TouchableOpacity style={styles.google} onPress={onPress} disabled={busy} activeOpacity={0.88} accessibilityRole="button" accessibilityLabel={text}>
      <GoogleG size={s(18)} />
      <AppText style={styles.googleText}>{text}</AppText>
    </TouchableOpacity>
  );
  const pick = (next: 'login' | 'create') => {
    setTab(next);
    setProblem('');
  };

  const button = (text: string, look: typeof GREEN | typeof RED | typeof BLUE, onPress: () => void) => (
    <TouchableOpacity key={text} style={[styles.btn, { borderColor: look.lip }]} onPress={onPress} disabled={busy} activeOpacity={0.88} accessibilityRole="button" accessibilityLabel={text}>
      <LinearGradient colors={look.colors} style={[styles.btnFill, { borderBottomColor: look.lip }]}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <OutlineText style={styles.btnText} numberOfLines={1}>{text}</OutlineText>}
      </LinearGradient>
    </TouchableOpacity>
  );

  let title = 'Account';
  let body: React.ReactNode;
  let buttons: React.ReactNode;
  if (found) {
    const { answer } = found;
    title = 'Load This Game?';
    body = (
      <>
        <OutlineText style={styles.big}>{answer.accountId}</OutlineText>
        <OutlineText style={styles.text}>
          {`${answer.trophies} trophies${answer.savedAt ? `, saved on ${savedOn(answer.savedAt)}` : ', no saved castle'}`}
        </OutlineText>
        <OutlineText style={styles.warn}>
          {email ? 'It takes the place of the game on this phone.' : 'The game on this phone will be lost. To keep it, go back and create an account for it.'}
        </OutlineText>
      </>
    );
    buttons = <>{!busy && button('Back', BLUE, () => { setFound(null); setProblem(''); })}{button('Load Game', GREEN, () => run(() => enter(found)))}</>;
  } else if (leaving) {
    title = 'Log Out?';
    body = <OutlineText style={styles.text}>Your game is saved to your account first. This phone then starts a new game. Log in again to get yours back.</OutlineText>;
    buttons = <>{!busy && button('Stay', GREEN, () => { setLeaving(false); setProblem(''); })}{button('Log Out', RED, () => run(logOut))}</>;
  } else if (email && !needLogin) {
    body = (
      <>
        <OutlineText style={styles.text}>Logged in as</OutlineText>
        <OutlineText style={styles.big} numberOfLines={1}>{email}</OutlineText>
        {code && <OutlineText style={styles.text}>{accountId(name, code)}</OutlineText>}
        {!googleOn && googleButton('Connect Google', addGoogle)}
      </>
    );
    buttons = button('Log Out', RED, () => setLeaving(true));
  } else {
    title = needLogin ? 'Log In Again' : 'Save Your Game';
    body = (
      <>
        {googleButton('Continue with Google', withGoogle)}
        {!needLogin && (
          <View style={styles.tabs}>
            {([['create', 'New Account'], ['login', 'Log In']] as const).map(([id, text]) => (
              <TouchableOpacity key={id} style={[styles.tab, tab === id && styles.tabOn]} onPress={() => pick(id)} disabled={busy} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
                <OutlineText style={[styles.tabText, tab !== id && styles.tabTextOff]}>{text}</OutlineText>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <TextInput
          value={typedEmail}
          onChangeText={setTypedEmail}
          editable={!busy}
          placeholder="Email"
          placeholderTextColor="#8D9AC4"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          maxLength={254}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordBox.current?.focus()}
          disableFullscreenUI
          accessibilityLabel="Email"
        />
        <View style={styles.passwordRow}>
          <TextInput
            ref={passwordBox}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            placeholder={tab === 'create' ? `Password (${PASSWORD_MIN} or more)` : 'Password'}
            placeholderTextColor="#8D9AC4"
            style={[styles.input, styles.passwordInput]}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={tab === 'create' ? 'new-password' : 'current-password'}
            maxLength={72}
            returnKeyType="done"
            onSubmitEditing={submit}
            disableFullscreenUI
            accessibilityLabel="Password"
          />
          <TouchableOpacity style={styles.show} onPress={() => setShowPassword((v) => !v)} accessibilityRole="button">
            <OutlineText style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</OutlineText>
          </TouchableOpacity>
        </View>
        {!problem && !canGoogle && (
          <OutlineText style={styles.hint}>
            {tab === 'create' ? 'Keeps your castle, heroes and coins safe for a new phone.' : 'Go on with the game of your account.'}
          </OutlineText>
        )}
      </>
    );
    buttons = button(tab === 'create' ? 'Create' : 'Log In', GREEN, submit);
  }

  return (
    <View style={RAW_STYLES.backdrop}>
      <View style={{ transform: [{ translateY: -Math.min(keys * 0.45, s(92)) }] }}>
        <PopupFrame title={title} width={410} onClose={onClose} footer={<View style={styles.buttons}>{buttons}</View>}>
          <View style={styles.body}>
            {body}
            {!!problem && <OutlineText style={styles.problem}>{problem}</OutlineText>}
          </View>
        </PopupFrame>
      </View>
    </View>
  );
};

const RAW_STYLES = StyleSheet.create({
  // (over the home page and its settings, like NoticePopup)
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9990, elevation: 9990, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  body: { minHeight: 130, paddingTop: 14, paddingHorizontal: 30, paddingBottom: 38, gap: 8, justifyContent: 'center' },
  google: { flexDirection: 'row', height: 36, borderRadius: 7, borderWidth: 1.5, borderColor: '#C9D3F2', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 9 },
  googleText: { fontSize: 16, color: '#1F2A4D' },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, height: 32, borderRadius: 7, borderWidth: 1.5, borderColor: '#3E4A72', backgroundColor: '#1C2347', alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: '#3D569F', borderColor: '#7C9BEB' },
  tabText: { fontSize: 14, color: '#FFFFFF' },
  tabTextOff: { color: '#A9B5DC' },
  input: { height: 38, borderRadius: 7, borderWidth: 1.5, borderColor: '#4C5C94', backgroundColor: '#161C3A', color: '#FFFFFF', fontFamily: GAME_FONT, fontSize: 15, paddingHorizontal: 12, paddingVertical: 0 },
  passwordRow: { justifyContent: 'center' },
  passwordInput: { paddingRight: 62 },
  show: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 58, alignItems: 'center', justifyContent: 'center' },
  showText: { fontSize: 13, color: '#9DB8FF' },
  hint: { fontSize: 12, color: '#B9C5EA', textAlign: 'center' },
  problem: { fontSize: 13, color: '#FF9C86', textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, color: '#FFFFFF', textAlign: 'center' },
  big: { fontSize: 19, color: '#FFE04A', textAlign: 'center' },
  warn: { fontSize: 13, lineHeight: 18, color: '#FFC27A', textAlign: 'center' },
  buttons: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'center', gap: 14 },
  btn: { width: 160, height: 48, borderRadius: 8, overflow: 'hidden', borderWidth: 1.5, transform: [{ skewX: '-6deg' }] },
  btnFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  btnText: { fontSize: 17, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
});
