import pokersolver from 'pokersolver';

const { Hand, Game, FiveOfAKind, StraightFlush, FourOfAKind, FullHouse, Flush, Straight, ThreeOfAKind, TwoPair, OnePair, HighCard, Card } = pokersolver;

const SUITS = ['h', 'd', 'c', 's'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
export const SHORT_DECK_RANKS = ['6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];

export const JOKER_CARD_KEY = 'Or';
export const JOKER_CARD_KEY_2 = 'Ob';
export const JOKER_KEYS = [JOKER_CARD_KEY, JOKER_CARD_KEY_2];

export const JOKER_MODES = {
  NORMAL: 'normal',
  FLOP_JOKER: 'flop_joker',
  DECK_1: 'deck_1',
  DECK_2: 'deck_2',
  SHORT_DECK: 'short_deck',
  SUPER_HOLDEM: 'super_holdem',
};
export const GAME_MODES = JOKER_MODES;

export function getHandSize(gameMode = JOKER_MODES.NORMAL) {
  return gameMode === JOKER_MODES.SUPER_HOLDEM ? 3 : 2;
}

export function isJokerCard(card) {
  if (!card) return false;
  const key = typeof card === 'object' ? card.key : String(card).trim();
  return key === JOKER_CARD_KEY || key === JOKER_CARD_KEY_2 || key.toUpperCase() === 'JK' || key.toUpperCase() === 'JOKER';
}

const jokerHoldemGame = new Game('standard');
jokerHoldemGame.descr = 'joker_holdem';
jokerHoldemGame.handValues = [
  FiveOfAKind,
  StraightFlush,
  FourOfAKind,
  FullHouse,
  Flush,
  Straight,
  ThreeOfAKind,
  TwoPair,
  OnePair,
  HighCard
];
jokerHoldemGame.wildValue = 'O';

class ShortDeckStraight extends Straight {
  solve() {
    if (super.solve()) return true;
    if (!this.cardPool.some(c => c.value === 'A')) return false;
    const origPool = this.cardPool;
    this.cardPool = origPool.map(c => (c.value === 'A' ? new Card('5' + c.suit) : c));
    const res = super.solve();
    this.cardPool = origPool;
    return res;
  }
}

class ShortDeckStraightFlush extends StraightFlush {
  solve() {
    if (super.solve()) return true;
    for (const suit in this.suits) {
      const cards = this.getCardsForFlush(suit, false);
      if (cards && cards.length >= this.game.sfQualify && cards.some(c => c.value === 'A')) {
        const mapped = cards.map(c => (c.value === 'A' ? new Card('5' + c.suit) : c));
        const straight = new Straight(mapped, this.game);
        if (straight.isPossible) {
          this.cards = straight.cards.concat(straight.wilds || []);
          return true;
        }
      }
    }
    return false;
  }
}

const shortDeckGame = new Game('standard');
shortDeckGame.descr = 'short_deck';
shortDeckGame.handValues = [
  ShortDeckStraightFlush,
  FourOfAKind,
  Flush,
  FullHouse,
  ShortDeckStraight,
  ThreeOfAKind,
  TwoPair,
  OnePair,
  HighCard
];

/**
 * ジョーカー（ワイルドカード）の有無およびゲームルールに応じて適切なルールで役判定を行う
 */
export function solvePokerHand(cards, gameMode = JOKER_MODES.NORMAL) {
  if (gameMode === JOKER_MODES.SHORT_DECK) {
    return Hand.solve(cards, shortDeckGame);
  }
  const hasJoker = cards.some(isJokerCard);
  return hasJoker ? Hand.solve(cards, jokerHoldemGame) : Hand.solve(cards);
}

// デックの作成 (モードに応じて 36 / 52 / 53 / 54 枚)
export function createDeck(jokerMode = JOKER_MODES.NORMAL) {
  const ranksToUse = jokerMode === JOKER_MODES.SHORT_DECK ? SHORT_DECK_RANKS : RANKS;
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of ranksToUse) {
      deck.push({ rank, suit, key: `${rank}${suit}` });
    }
  }
  if (jokerMode === JOKER_MODES.DECK_1 || jokerMode === JOKER_MODES.DECK_2) {
    deck.push({ rank: 'O', suit: 'r', key: JOKER_CARD_KEY });
  }
  if (jokerMode === JOKER_MODES.DECK_2) {
    deck.push({ rank: 'O', suit: 'b', key: JOKER_CARD_KEY_2 });
  }
  return deck;
}


export function filterDeck(baseDeck, usedCards) {
  // usedCardsがただの配列として渡される前提
  return baseDeck.filter(card => {
    // cardがオブジェクト（{key: 'As'}）の場合
    const cardKey = card.key ? card.key : card;
    return !usedCards.includes(cardKey);
  });
}

// デックから選択されたカードを抜く
// export function filterDeck(deck, excludeCardKeys) {
  // return deck.filter(card => !excludeCardKeys.includes(card.key));
// }