// Both island decks hold their own record; the shop's broadcast is not a deck.
export function createListeningSession(transport, records, say = () => {}) {
  const deckTracks = [-1, -1];
  let heldTrack = -1, heldSource = null, headphoneDeck = -1, wallHeadphones = false;
  const inside = () => transport.state.inside;
  const valid = (index, n) => Number.isInteger(index) && index >= 0 && index < n;
  function pickup(index, source = 'table:' + index) {
    if (!inside() || !valid(index, records.length)) return false;
    const rack = 'rack:' + index;
    const isRack = source === rack || (typeof source === 'string' &&
      source.startsWith(rack + ':') && /^\d+(?:-\d+)*$/.test(source.slice(rack.length + 1)));
    if (source !== 'table:' + index && !isRack &&
        !(index === 0 && source === 'archive:0')) return false;
    if (heldTrack === index && heldSource === source) {
      heldTrack = -1;
      heldSource = null;
      say('唱片已放回');
      return true;
    }
    heldTrack = index;
    heldSource = source;
    say('拿起《' + records[index].title + '》 · 到任一试听唱机放下');
    return true;
  }
  function mount(deck) {
    if (!inside() || !valid(deck, deckTracks.length)) return false;
    if (heldTrack < 0) {
      const index = deckTracks[deck];
      if (index >= 0 && headphoneDeck === deck && transport.state.privateBlocked) return transport.wear(index);
      say(index < 0 ? '从桌面、墙架或展墙取一张黑胶' : '《' + records[index].title + '》已就位 · 点击耳机试听');
      return false;
    }
    const index = heldTrack;
    heldTrack = -1;
    heldSource = null;
    deckTracks[deck] = index;
    // Updating an unused deck must not change a currently worn headset.
    if (headphoneDeck === deck) transport.loadPrivate(index, true);
    say('已放上《' + records[index].title + '》' + (headphoneDeck === deck ? '' : ' · 点击这一台的耳机'));
    return true;
  }
  function headphones(source) {
    if (!inside()) return false;
    const isWall = source === 'wall';
    if (!isWall && !valid(source, deckTracks.length)) return false;
    if (isWall ? wallHeadphones : headphoneDeck === source) {
      transport.remove();
      headphoneDeck = -1;
      wallHeadphones = false;
      return false;
    }
    const index = isWall ? transport.state.track : deckTracks[source];
    if (index < 0) {
      say('这台还没放唱片');
      return false;
    }
    if (!transport.loadPrivate(index, true)) return false;
    if (!transport.wear(index)) return false;
    headphoneDeck = isWall ? -1 : source;
    wallHeadphones = isWall;
    return true;
  }
  function reset() {
    heldTrack = headphoneDeck = -1;
    heldSource = null;
    wallHeadphones = false;
    deckTracks.fill(-1);
  }
  const selectHouse = index => transport.select(index);
  return {
    pickup, mount, headphones, reset, selectHouse,
    snapshot:() => ({ heldTrack, heldSource, deckTracks:[...deckTracks], headphoneDeck, wallHeadphones }),
  };
}
