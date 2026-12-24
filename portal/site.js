// The game site around the game: its ads, saves, sound switch and pauses, all through the Playgama Bridge.
// Everything here also works when the Bridge is missing or slow, so the game never waits for it.
const sdk = window.bridge;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const safely = async (fn, fallback) => {
  try {
    return (await fn()) ?? fallback;
  } catch {
    return fallback;
  }
};
let ready = false;

/** Runs an ad and answers when it is over. shown(true/false) tells the game to hold still. */
function ad(kind, placement, shown) {
  const ads = sdk.advertisement, event = kind === 'rewarded' ? 'rewarded_state_changed' : 'interstitial_state_changed';
  return new Promise((done) => {
    let opened = false, paid = false, timer;
    const finish = () => {
      clearTimeout(timer);
      ads.off(event, hear);
      if (opened) shown(false);
      done(kind !== 'rewarded' ? opened : paid || (opened ? 'early' : false)); // early = closed before the reward
    };
    const hear = (state) => {
      if (state === 'opened') (opened = true), clearTimeout(timer), shown(true);
      if (state === 'rewarded') paid = true;
      if (state === 'closed' || state === 'failed') finish();
    };
    ads.on(event, hear);
    // Nobody should stare at a still picture because an ad does not come.
    timer = setTimeout(finish, kind === 'rewarded' ? 12000 : 5000);
    try {
      kind === 'rewarded' ? ads.showRewarded(placement) : ads.showInterstitial(placement);
    } catch {
      finish();
    }
  });
}

export const site = {
  /** Resolves once the site answered, or after a few seconds without it. */
  async start() {
    if (!sdk) return;
    ready = await Promise.race([safely(async () => (await sdk.initialize(), true), false), wait(8000).then(() => false)]);
  },
  get device() {
    return ready ? sdk.device.type : matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop';
  },
  progress: (share) => ready && safely(() => sdk.setGameLoadingProgress(Math.round(share * 100))),
  say: (message, options) => void (ready && safely(() => sdk.platform.sendMessage(message, options))),

  async load() {
    const got = await Promise.race([safely(() => (ready ? sdk.storage.get(['save']) : null), null), wait(5000).then(() => null)]), raw = Array.isArray(got) ? got[0] : got;
    return safely(() => (typeof raw === 'string' ? JSON.parse(raw) : raw), null);
  },
  save: (data) => void (ready && safely(() => sdk.storage.set(['save'], [JSON.stringify(data)]))),

  /** A break between two nights. The site decides whether an ad really comes. */
  interstitial: async (placement, shown) => (ready && sdk.advertisement.isInterstitialSupported ? ad('interstitial', placement, shown) : false),
  get canReward() {
    return !!(ready && sdk.advertisement.isRewardedSupported);
  },
  rewarded: async (placement, shown) => (site.canReward ? ad('rewarded', placement, shown) : false),

  /** fn(true) when the site wants silence. */
  onSilence(fn) {
    if (!ready) return;
    fn(!sdk.platform.isAudioEnabled);
    sdk.platform.on('audio_state_changed', (enabled) => fn(!enabled));
  },
  onPause(fn) {
    if (ready) sdk.platform.on('pause_state_changed', (paused) => fn(!!paused));
  },
  score: (value) => void (ready && safely(() => sdk.leaderboards.setScore('larder', value))),
};
