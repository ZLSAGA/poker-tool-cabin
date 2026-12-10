import { useState, useEffect } from "react";
import { calculateEquity } from "./utilities/simulator";
import { JOKER_CARD_KEY, JOKER_CARD_KEY_2, JOKER_MODES, SHORT_DECK_RANKS, getHandSize, isJokerCard, solvePokerHand, createDeck } from "./utilities/card";
import pokersolver from "pokersolver";
const { Hand } = pokersolver;

import CommunityBoard from "./components/CommunityBoard";
import ExposedSection from "./components/ExposedSection";
import PlayerSection from "./components/PlayerSection";
import PotOddsCalculator from "./components/PotOddsCalculator";
import CardMatrix from "./components/CardMatrix";
import RangeModal from "./components/RangeModal";
import EquityChart from "./components/EquityChart";
import HelpModal from "./components/HelpModal";

const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const SUITS = [
  { key: 's', symbol: '♠', color: 'black' },
  { key: 'h', symbol: '♥', color: 'red' },
  { key: 'd', symbol: '♦', color: 'blue' },
  { key: 'c', symbol: '♣', color: 'green' }
];
const RANGE_STRONG = ["AA", "KK", "QQ", "JJ", "TT", "99", "88", "AKs", "AQs", "AJs", "ATs", "KQs", "AKo", "AQo"];
const RANGE_MEDIUM = [...RANGE_STRONG, "77", "66", "55", "KJs", "QJs", "JTs", "T9s", "98s", "AJo", "ATo", "KQo"];
const RANGE_WEAK = [...RANGE_MEDIUM, "44", "33", "22", "A9s", "A8s", "A7s", "A5s", "KTs", "QTs", "J9s", "87s", "76s", "A9o", "KTo", "QTo", "JTo"];

function evaluateHandCategory(cards, jokerMode = JOKER_MODES.NORMAL) {
  if (cards.length < 5) return "highCard";
  const solved = solvePokerHand(cards, jokerMode);

  switch (solved.name) {
    case "Pair":
      return "onePair";
    case "Two Pair":
      return "twoPair";
    case "Three of a Kind":
      return "threeCard";
    case "Straight":
      return "straight";
    case "Flush":
      return "flush";
    case "Full House":
    case "Four of a Kind":
    case "Five of a Kind":
    case "Straight Flush":
    case "Royal Flush":
    case "Wild Royal Flush":
      return "fullHousePlus";
    case "High Card":
    default:
      return "highCard";
  }
}

function calculateHandDistribution(p1Data, p2Data, currentBoard, samples = 500, jokerMode = JOKER_MODES.NORMAL) {
  const allCards = createDeck(jokerMode).map(c => c.key);
  const handSize = getHandSize(jokerMode);

  const p1Counts = { highCard: 0, onePair: 0, twoPair: 0, threeCard: 0, straight: 0, flush: 0, fullHousePlus: 0 };
  const p2Counts = { highCard: 0, onePair: 0, twoPair: 0, threeCard: 0, straight: 0, flush: 0, fullHousePlus: 0 };

  const getValidCombos = (pData) => {
    if (pData.isAny) return null;
    if (pData.isRange) {
      return (pData.range || []).filter(c => !c.some(card => currentBoard.includes(card)));
    }
    if (pData.hand && pData.hand.length === handSize && !pData.hand.some(c => currentBoard.includes(c))) {
      return [pData.hand];
    }
    return [];
  };

  const validP1 = getValidCombos(p1Data);
  const validP2 = getValidCombos(p2Data);

  if ((!p1Data.isAny && validP1.length === 0) || (!p2Data.isAny && validP2.length === 0)) {
    const emptyDist = { highCard: 0, onePair: 0, twoPair: 0, threeCard: 0, straight: 0, flush: 0, fullHousePlus: 0 };
    return { p1: emptyDist, p2: emptyDist };
  }

  let validCount = 0;
  let consecutiveFailures = 0;

  for (let i = 0; i < samples; i++) {
    let h1 = p1Data.isAny ? [] : validP1[Math.floor(Math.random() * validP1.length)];
    let h2 = p2Data.isAny ? [] : validP2[Math.floor(Math.random() * validP2.length)];

    if (h1.length > 0 && h2.length > 0 && h1.some(c => h2.includes(c))) {
      consecutiveFailures++;
      if (consecutiveFailures > 100) break;
      continue;
    }
    consecutiveFailures = 0;

    const used = new Set([...h1, ...h2, ...currentBoard]);
    const deck = allCards.filter(c => !used.has(c));

    const drawRandom = (count) => {
      const drawn = [];
      for (let k = 0; k < count && deck.length > 0; k++) {
        const idx = Math.floor(Math.random() * deck.length);
        drawn.push(deck.splice(idx, 1)[0]);
      }
      return drawn;
    };

    if (h1.length < handSize) h1 = [...h1, ...drawRandom(handSize - h1.length)];
    if (h2.length < handSize) h2 = [...h2, ...drawRandom(handSize - h2.length)];

    const needed = 5 - currentBoard.length;
    const sampleBoard = [...currentBoard, ...drawRandom(needed)];

    const cat1 = evaluateHandCategory([...h1, ...sampleBoard], jokerMode);
    const cat2 = evaluateHandCategory([...h2, ...sampleBoard], jokerMode);

    p1Counts[cat1]++;
    p2Counts[cat2]++;
    validCount++;
  }

  const formatDist = (counts) => {
    const total = validCount || 1;
    return {
      highCard: (counts.highCard / total) * 100,
      onePair: (counts.onePair / total) * 100,
      twoPair: (counts.twoPair / total) * 100,
      threeCard: (counts.threeCard / total) * 100,
      straight: (counts.straight / total) * 100,
      flush: (counts.flush / total) * 100,
      fullHousePlus: (counts.fullHousePlus / total) * 100,
    };
  };

  return {
    p1: formatDist(p1Counts),
    p2: formatDist(p2Counts)
  };
}

function expandRange(rangeArray, jokerMode = JOKER_MODES.NORMAL) {
  const suits = ['h', 'd', 'c', 's']; const combos = [];
  const isShortDeck = jokerMode === JOKER_MODES.SHORT_DECK;
  const isAllowedRank = (r) => !isShortDeck || SHORT_DECK_RANKS.includes(r);
  rangeArray.forEach(pair => {
    if (pair === 'JKJK') {
      if (jokerMode === JOKER_MODES.DECK_2) combos.push([JOKER_CARD_KEY, JOKER_CARD_KEY_2]);
    } else if (pair.startsWith('JK') && pair.length === 3) {
      const r = pair[2];
      if (!isAllowedRank(r)) return;
      const jokers = jokerMode === JOKER_MODES.DECK_2 ? [JOKER_CARD_KEY, JOKER_CARD_KEY_2] : jokerMode === JOKER_MODES.DECK_1 ? [JOKER_CARD_KEY] : [];
      jokers.forEach(jk => suits.forEach(s => combos.push([jk, `${r}${s}`])));
    } else if (pair.length === 2) {
      const r = pair[0];
      if (!isAllowedRank(r)) return;
      for (let i = 0; i < suits.length; i++) {
        for (let j = i + 1; j < suits.length; j++) combos.push([`${r}${suits[i]}`, `${r}${suits[j]}`]);
      }
    } else if (pair.endsWith('s')) {
      const r1 = pair[0]; const r2 = pair[1];
      if (!isAllowedRank(r1) || !isAllowedRank(r2)) return;
      suits.forEach(s => combos.push([`${r1}${s}`, `${r2}${s}`]));
    } else if (pair.endsWith('o')) {
      const r1 = pair[0]; const r2 = pair[1];
      if (!isAllowedRank(r1) || !isAllowedRank(r2)) return;
      suits.forEach(s1 => suits.forEach(s2 => { if (s1 !== s2) combos.push([`${r1}${s1}`, `${r2}${s2}`]); }));
    }
  });
  return combos;
}

function getAnyRange(jokerMode = JOKER_MODES.NORMAL) {
  const deck = createDeck(jokerMode).map(c => c.key);
  const combos = [];
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) combos.push([deck[i], deck[j]]);
  }
  return combos;
}

export default function App() {
  const [p1Select, setP1Select] = useState("custom");
  const [p2Select, setP2Select] = useState("custom");
  const [p1Hand, setP1Hand] = useState(["", ""]);
  const [p2Hand, setP2Hand] = useState(["", ""]);
  const [board, setBoard] = useState(["", "", "", "", ""]);
  const [exposedCards, setExposedCards] = useState(["", "", "", "", "", ""]);
  const [activeSlot, setActiveSlot] = useState(null); 
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [time, setTime] = useState(null);
  const [calcMethod, setCalcMethod] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [myRange, setMyRange] = useState([]);
  const [isRangeModalOpen, setIsRangeModalOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [outs, setOuts] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [potSize, setPotSize] = useState("7");
  const [callAmount, setCallAmount] = useState("5");
  const [equityHistory, setEquityHistory] = useState(null);
  const [invalidBoardSlots, setInvalidBoardSlots] = useState([]);
  const [jokerMode, setJokerMode] = useState(JOKER_MODES.NORMAL);
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 1024,
    height: typeof window !== "undefined" ? window.innerHeight : 768
  });

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isPc = windowSize.width >= 900;

  const usedCards = [
    ...(p1Select === "custom" ? p1Hand.filter(Boolean) : []),
    ...(p2Select === "custom" ? p2Hand.filter(Boolean) : []),
    ...board.filter(Boolean),
    ...exposedCards.filter(Boolean)
  ];

  const isSuperHoldem = jokerMode === JOKER_MODES.SUPER_HOLDEM;
  const handSize = getHandSize(jokerMode);
  const activeRanks = jokerMode === JOKER_MODES.SHORT_DECK
    ? RANKS.filter(r => SHORT_DECK_RANKS.includes(r))
    : RANKS;

  const saveToHistory = () => {
    setHistory(prev => [...prev, { board: [...board], p1Hand: [...p1Hand], p2Hand: [...p2Hand], exposedCards: [...exposedCards], jokerMode, p1Select, p2Select }]);
  };

  const handleUndo = () => {
    if (history.length === 0 || isLoading) return;
    const previousState = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setBoard(previousState.board); setP1Hand(previousState.p1Hand); setP2Hand(previousState.p2Hand);
    setExposedCards(previousState.exposedCards || ["", "", "", "", "", ""]);
    if (previousState.jokerMode) {
      setJokerMode(previousState.jokerMode);
      if (previousState.jokerMode === JOKER_MODES.SUPER_HOLDEM && activeTab === "heatmap") {
        setActiveTab("equity");
      }
    }
    if (previousState.p1Select) setP1Select(previousState.p1Select);
    if (previousState.p2Select) setP2Select(previousState.p2Select);
    setActiveSlot(null);
    setErrorMessage("");
    setEquityHistory(null);
  };

  const handleChangeJokerMode = (nextMode) => {
    if (isLoading || nextMode === jokerMode) return;
    saveToHistory();
    const prevMode = jokerMode;
    setJokerMode(nextMode);

    const nextHandSize = getHandSize(nextMode);
    const sanitizeCards = (cards) => cards.map(c => {
      if (!c) return "";
      if (isJokerCard(c)) {
        if (nextMode === JOKER_MODES.NORMAL || nextMode === JOKER_MODES.FLOP_JOKER || nextMode === JOKER_MODES.SHORT_DECK || nextMode === JOKER_MODES.SUPER_HOLDEM) return "";
        if (nextMode === JOKER_MODES.DECK_1 && c === JOKER_CARD_KEY_2) return "";
        return c;
      }
      if (nextMode === JOKER_MODES.SHORT_DECK && !SHORT_DECK_RANKS.includes(c[0])) {
        return "";
      }
      return c;
    });

    const resizeHand = (cards) => {
      const cleaned = sanitizeCards(cards);
      if (cleaned.length < nextHandSize) {
        return [...cleaned, ...Array(nextHandSize - cleaned.length).fill("")];
      }
      return cleaned.slice(0, nextHandSize);
    };

    setP1Hand(prev => resizeHand(prev));
    setP2Hand(prev => resizeHand(prev));
    setExposedCards(prev => sanitizeCards(prev));
    setBoard(prev => {
      const cleaned = sanitizeCards(prev);
      if (prevMode === JOKER_MODES.FLOP_JOKER && nextMode !== JOKER_MODES.FLOP_JOKER && isJokerCard(prev[0])) {
        cleaned[0] = "";
      }
      if (nextMode === JOKER_MODES.FLOP_JOKER) {
        cleaned[0] = JOKER_CARD_KEY;
      }
      return cleaned;
    });

    if (nextMode === JOKER_MODES.SUPER_HOLDEM) {
      if (p1Select === "myRange") setP1Select("custom");
      if (p2Select === "myRange") setP2Select("custom");
      if (activeTab === "heatmap") setActiveTab("equity");
      setIsRangeModalOpen(false);
    }

    setActiveSlot(null);
    setOuts(null);
    setEquityHistory(null);
    setResult(null);
    setErrorMessage("");
    setInvalidBoardSlots([]);
  };

  const handleSelectCard = (cardKey) => {
    if (!activeSlot || isLoading) return;
    const { target, index } = activeSlot;
    if (jokerMode === JOKER_MODES.FLOP_JOKER && target === "board" && index === 0) return;
    if (usedCards.includes(cardKey)) {
      let currentSlotCard = target === "p1" ? p1Hand[index] : target === "p2" ? p2Hand[index] : target === "exposed" ? exposedCards[index] : board[index];
      if (currentSlotCard !== cardKey) return;
    }

    saveToHistory(); setOuts(null);

    if (target === "p1") {
      const nextHand = [...p1Hand]; nextHand[index] = cardKey; setP1Hand(nextHand);
    } else if (target === "p2") {
      const nextHand = [...p2Hand]; nextHand[index] = cardKey; setP2Hand(nextHand);
    } else if (target === "board") {
      const nextBoard = [...board]; nextBoard[index] = cardKey; setBoard(nextBoard);
    } else if (target === "exposed") {
      const nextExposed = [...exposedCards]; nextExposed[index] = cardKey; setExposedCards(nextExposed);
    }

    setActiveSlot(null);
  };

  const handleClearSpecificSlot = (target, index) => {
    if (isLoading) return;
    if (jokerMode === JOKER_MODES.FLOP_JOKER && target === "board" && index === 0) return;
    let currentCard = target === "p1" ? p1Hand[index] : target === "p2" ? p2Hand[index] : target === "exposed" ? exposedCards[index] : board[index];
    if (currentCard === "") return;

    saveToHistory(); setOuts(null);

    if (target === "p1") {
      const nextHand = [...p1Hand]; nextHand[index] = ""; setP1Hand(nextHand);
    } else if (target === "p2") {
      const nextHand = [...p2Hand]; nextHand[index] = ""; setP2Hand(nextHand);
    } else if (target === "board") {
      const nextBoard = [...board]; nextBoard[index] = ""; setBoard(nextBoard);
    } else if (target === "exposed") {
      const nextExposed = [...exposedCards]; nextExposed[index] = ""; setExposedCards(nextExposed);
    }
  };

  const handleClearHands = () => {
    if (isLoading) return;
    if (p1Hand.every(c => c === "") && p2Hand.every(c => c === "")) return;
    saveToHistory();
    setP1Hand(Array(handSize).fill(""));
    setP2Hand(Array(handSize).fill(""));
    setActiveSlot(prev => (prev?.target === "p1" || prev?.target === "p2") ? null : prev);
    setResult(null); setTime(null); setErrorMessage(""); setOuts(null);
    setEquityHistory(null);
  };

  const handleClearBoard = () => {
    if (isLoading) return;
    const isFlopJoker = jokerMode === JOKER_MODES.FLOP_JOKER;
    const isBoardDefault = isFlopJoker
      ? (board[0] === JOKER_CARD_KEY && board.slice(1).every(c => c === ""))
      : board.every(c => c === "");
    if (isBoardDefault) return;
    saveToHistory();
    setBoard(isFlopJoker ? [JOKER_CARD_KEY, "", "", "", ""] : ["", "", "", "", ""]);
    setActiveSlot(prev => prev?.target === "board" ? null : prev);
    setInvalidBoardSlots([]);
    setResult(null); setTime(null); setErrorMessage(""); setOuts(null);
    setEquityHistory(null);
  };

  const handleClearAll = () => {
    if (isLoading) return;
    const isFlopJoker = jokerMode === JOKER_MODES.FLOP_JOKER;
    const isBoardDefault = isFlopJoker
      ? (board[0] === JOKER_CARD_KEY && board.slice(1).every(c => c === ""))
      : board.every(c => c === "");
    if (isBoardDefault && p1Hand.every(c => c === "") && p2Hand.every(c => c === "") && exposedCards.every(c => c === "")) return;
    saveToHistory();
    setBoard(isFlopJoker ? [JOKER_CARD_KEY, "", "", "", ""] : ["", "", "", "", ""]);
    setP1Hand(Array(handSize).fill(""));
    setP2Hand(Array(handSize).fill(""));
    setExposedCards(["", "", "", "", "", ""]);
    setActiveSlot(null); setInvalidBoardSlots([]); setResult(null); setTime(null); setErrorMessage(""); setOuts(null);
    setEquityHistory(null);
  };

  const getPlayerData = (selectValue, customHand) => {
    if (selectValue === "strong") return { isRange: true, range: expandRange(RANGE_STRONG, jokerMode) };
    if (selectValue === "medium") return { isRange: true, range: expandRange(RANGE_MEDIUM, jokerMode) };
    if (selectValue === "weak") return { isRange: true, range: expandRange(RANGE_WEAK, jokerMode) };
    if (selectValue === "any") return { isRange: true, isAny: true };
    if (selectValue === "myRange" && !isSuperHoldem) return { isRange: true, range: expandRange(myRange, jokerMode) };
    return { isRange: false, hand: customHand };
  };

  const handleCalculate = () => {
    setErrorMessage("");
    setInvalidBoardSlots([]);

    const currentBoard = board.filter((c) => c !== "");
    const deadCards = exposedCards.filter(Boolean);
    const errorMessages = [];

    if (jokerMode === JOKER_MODES.FLOP_JOKER) {
      const extraFlopCards = [board[1], board[2]];
      const filledExtraFlopCount = extraFlopCards.filter((c) => c !== "").length;
      if (filledExtraFlopCount > 0 && filledExtraFlopCount < 2) {
        errorMessages.push("Flopカードは3枚すべて入力してください。");
        const missingIndices = [1, 2].filter((i) => board[i] === "");
        setInvalidBoardSlots(missingIndices);
      }
    } else {
      const flopCards = [board[0], board[1], board[2]];
      const filledFlopCount = flopCards.filter((c) => c !== "").length;

      if (filledFlopCount > 0 && filledFlopCount < 3) {
        errorMessages.push("Flopカードは3枚すべて入力してください。");
        const missingIndices = [0, 1, 2].filter((i) => board[i] === "");
        setInvalidBoardSlots(missingIndices);
      }
    }

    if (p1Select === "custom" && (p1Hand.length < handSize || p1Hand.some(c => c === ""))) {
      errorMessages.push(`Player 1 のカードを${handSize}枚選んでください。`);
    }
    if (p2Select === "custom" && (p2Hand.length < handSize || p2Hand.some(c => c === ""))) {
      errorMessages.push(`Player 2 のカードを${handSize}枚選んでください。`);
    }

    const p1Data = getPlayerData(p1Select, p1Hand);
    const p2Data = getPlayerData(p2Select, p2Hand);

    const boardAndDeadSet = new Set([...currentBoard, ...deadCards]);

    const getValidCombosList = (pData) => {
      if (pData.isAny) return null;
      if (!pData.isRange) {
        if (!pData.hand || pData.hand.length < handSize || pData.hand.some(c => boardAndDeadSet.has(c))) return [];
        return [pData.hand];
      }
      if (!pData.range) return [];
      return pData.range.filter(combo => !combo.some(c => boardAndDeadSet.has(c)));
    };

    const validP1List = getValidCombosList(p1Data);
    const validP2List = getValidCombosList(p2Data);

    if (p1Data.isRange && !p1Data.isAny) {
      if (!p1Data.range || p1Data.range.length === 0) {
        errorMessages.push("Player 1: レンジが選択されていません。");
      } else if (validP1List.length === 0) {
        errorMessages.push("Player 1: カードの重複により、計算可能な組み合わせ（コンボ）がありません。");
      }
    }

    if (p2Data.isRange && !p2Data.isAny) {
      if (!p2Data.range || p2Data.range.length === 0) {
        errorMessages.push("Player 2: レンジが選択されていません。");
      } else if (validP2List.length === 0) {
        errorMessages.push("Player 2: カードの重複により、計算可能な組み合わせ（コンボ）がありません。");
      }
    }

    if (errorMessages.length === 0 && (p1Data.isRange || p2Data.isRange) && !p1Data.isAny && !p2Data.isAny) {
      let hasValidPair = false;
      for (let i = 0; i < validP1List.length; i++) {
        const h1 = validP1List[i];
        for (let j = 0; j < validP2List.length; j++) {
          const h2 = validP2List[j];
          if (!h1.some(c => h2.includes(c))) {
            hasValidPair = true;
            break;
          }
        }
        if (hasValidPair) break;
      }

      if (!hasValidPair) {
        errorMessages.push("カードの重複により、計算可能な組み合わせ（コンボ）がありません。");
      }
    }

    if (errorMessages.length > 0) {
      setErrorMessage(errorMessages.join("\n"));
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      try {
        const startTime = performance.now();
        
        const isRangeFight = p1Data.isRange || p2Data.isRange;
        const mainIterations = isRangeFight ? 10000 : 30000;
        const historyIterations = isRangeFight ? 10000 : 30000;

        const getOutsForStreet = (targetBoard) => {
          if (isRangeFight || (targetBoard.length !== 3 && targetBoard.length !== 4)) return null;

          const toStandardCard = (c) => {
            if (!c) return "";
            if (isJokerCard(c)) return c === JOKER_CARD_KEY_2 ? JOKER_CARD_KEY_2 : JOKER_CARD_KEY;
            let str = String(c).trim().replace(/^10/, "T");
            if (str.length < 2) return "";

            const rank = str[0].toUpperCase();
            const lastChar = str[str.length - 1].toLowerCase();

            let suitKey = "";
            if (lastChar === "s" || lastChar === "♠") suitKey = "s";
            else if (lastChar === "h" || lastChar === "♥") suitKey = "h";
            else if (lastChar === "d" || lastChar === "♦") suitKey = "d";
            else if (lastChar === "c" || lastChar === "♣") suitKey = "c";

            return rank && suitKey ? `${rank}${suitKey}` : "";
          };

          const p1Cards = p1Data.hand.map(toStandardCard).filter(Boolean);
          const p2Cards = p2Data.hand.map(toStandardCard).filter(Boolean);
          const boardCards = targetBoard.map(toStandardCard).filter(Boolean);
          const expCards = deadCards.map(toStandardCard).filter(Boolean);

          const allCards = createDeck(jokerMode).map(c => c.key);

          const currentUsed = new Set([...p1Cards, ...p2Cards, ...boardCards, ...expCards]);
          const remainingCards = allCards.filter((c) => !currentUsed.has(c));

          const currentP1Solve = solvePokerHand([...p1Cards, ...boardCards], jokerMode);
          const currentP2Solve = solvePokerHand([...p2Cards, ...boardCards], jokerMode);
          const currentWinners = Hand.winners([currentP1Solve, currentP2Solve]);

          const p1OutsList = [];
          const p2OutsList = [];
          const chopOutsList = [];

          remainingCards.forEach((card) => {
            const nextBoard = [...boardCards, card];
            const p1Solve = solvePokerHand([...p1Cards, ...nextBoard], jokerMode);
            const p2Solve = solvePokerHand([...p2Cards, ...nextBoard], jokerMode);
            const winners = Hand.winners([p1Solve, p2Solve]);

            if (winners.length === 1) {
              if (winners[0] === p1Solve) p1OutsList.push(card);
              if (winners[0] === p2Solve) p2OutsList.push(card);
            } else if (winners.length === 2) {
              chopOutsList.push(card);
            }
          });

          let finalP1Outs = [];
          let finalP2Outs = [];

          if (currentWinners.length === 1 && currentWinners[0] === currentP2Solve) {
            finalP1Outs = p1OutsList;
          } else if (currentWinners.length === 1 && currentWinners[0] === currentP1Solve) {
            finalP2Outs = p2OutsList;
          } else {
            finalP1Outs = p1OutsList;
            finalP2Outs = p2OutsList;
          }

          return { p1: finalP1Outs, p2: finalP2Outs, chop: chopOutsList };
        };

        const formatHistoryItem = (label, res, targetBoard, outs = null) => {
          const dist = calculateHandDistribution(p1Data, p2Data, targetBoard, 500, jokerMode);

          return {
            label,
            p1: res.p1Win ?? 0,
            p2: res.p2Win ?? 0,
            tie: res.tie ?? 0,
            p1Equity: res.p1Equity ?? 0,
            p2Equity: res.p2Equity ?? 0,
            outs,
            p1_highCard: dist.p1.highCard,
            p1_onePair: dist.p1.onePair,
            p1_twoPair: dist.p1.twoPair,
            p1_threeCard: dist.p1.threeCard,
            p1_straight: dist.p1.straight,
            p1_flush: dist.p1.flush,
            p1_fullHousePlus: dist.p1.fullHousePlus,
            p2_highCard: dist.p2.highCard,
            p2_onePair: dist.p2.onePair,
            p2_twoPair: dist.p2.twoPair,
            p2_threeCard: dist.p2.threeCard,
            p2_straight: dist.p2.straight,
            p2_flush: dist.p2.flush,
            p2_fullHousePlus: dist.p2.fullHousePlus,
          };
        };

        const equityResult = calculateEquity(p1Data, p2Data, currentBoard, mainIterations, deadCards, jokerMode);

        const historyData = [];

        const preflopBoard = jokerMode === JOKER_MODES.FLOP_JOKER ? [JOKER_CARD_KEY] : [];
        const preflopRes = calculateEquity(p1Data, p2Data, preflopBoard, historyIterations, deadCards, jokerMode);
        historyData.push(formatHistoryItem("Preflop", preflopRes, preflopBoard, null));

        if (currentBoard.length >= 3) {
          const flopBoard = currentBoard.slice(0, 3);
          const flopRes = calculateEquity(p1Data, p2Data, flopBoard, historyIterations, deadCards, jokerMode);
          const flopOuts = getOutsForStreet(flopBoard);
          historyData.push(formatHistoryItem("Flop", flopRes, flopBoard, flopOuts));
        }

        if (currentBoard.length >= 4) {
          const turnBoard = currentBoard.slice(0, 4);
          const turnRes = calculateEquity(p1Data, p2Data, turnBoard, historyIterations, deadCards, jokerMode);
          const turnOuts = getOutsForStreet(turnBoard);
          historyData.push(formatHistoryItem("Turn", turnRes, turnBoard, turnOuts));
        }

        if (currentBoard.length === 5) {
          const riverBoard = currentBoard.slice(0, 5);
          const riverRes = calculateEquity(p1Data, p2Data, riverBoard, historyIterations, deadCards, jokerMode);
          historyData.push(formatHistoryItem("River", riverRes, riverBoard, null));
        }

        setEquityHistory(historyData);

        const endTime = performance.now();
        setCalcMethod(equityResult.calcMethod); setResult(equityResult); setTime(endTime - startTime);

        const currentOuts = getOutsForStreet(currentBoard);
        if (currentOuts) setOuts(currentOuts);

      } catch (err) { setErrorMessage("計算エラーが発生しました。"); console.error(err); } finally { setIsLoading(false); }
    }, 50);
  };

  const HAND_SCALE_FACTOR = 1.5;
  const dynamicCardMaxWidthBoard = `${Math.min(85, Math.max(42, Math.round(windowSize.width * 0.052)))}px`;
  const baseCardMaxWidthPlayer = Math.min(65, Math.max(32, Math.round(windowSize.width * 0.040)));
  const dynamicCardMaxWidthPlayer = `${baseCardMaxWidthPlayer * HAND_SCALE_FACTOR}px`;
  const baseCardMinWidthPlayer = 28;
  const dynamicCardMinWidthPlayer = `${baseCardMinWidthPlayer * HAND_SCALE_FACTOR}px`;
  const dynamicGreenPadding = `${Math.max(12, Math.round(windowSize.height * 0.018))}px ${Math.max(8, Math.round(windowSize.width * 0.012))}px`;
  const dynamicGap = `${Math.max(10, Math.round(windowSize.height * 0.015))}px`;
  const dynamicColumnGap = `${Math.max(8, Math.round(windowSize.height * 0.012))}px`;
  const dynamicGreenMinHeight = `${Math.max(460, Math.round(windowSize.height * 0.68))}px`;

  const getSlotStyle = (target, index) => {
    const isActive = activeSlot && activeSlot.target === target && activeSlot.index === index;
    const isBoard = target === "board";
    const maxWidth = isBoard ? dynamicCardMaxWidthBoard : dynamicCardMaxWidthPlayer;
    const minWidth = isBoard ? "38px" : dynamicCardMinWidthPlayer;
    return {
      width: "100%", maxWidth, minWidth, aspectRatio: "3 / 4.2", cursor: isLoading ? "not-allowed" : "pointer", position: "relative", borderRadius: "6px", transition: "all 0.15s ease-in-out", containerType: "inline-size",
      outline: isActive ? "3px solid #ffc107" : "none", outlineOffset: isActive ? "2px" : "0px", boxShadow: isActive ? "0 0 12px rgba(255,193,7,0.6)" : "none", transform: isActive ? "scale(1.04)" : "scale(1)", opacity: isLoading ? 0.7 : 1, backgroundColor: "rgba(255,255,255,0.1)", display: "flex", justifyContent: "center", alignItems: "center", boxSizing: "border-box"
    };
  };

  const getRangeLabel = (val) => {
    if (val === "strong") return "強"; if (val === "medium") return "標準"; if (val === "weak") return "弱"; if (val === "any") return "Any"; if (val === "myRange") return "マイ"; return "";
  };

  const [activeTab, setActiveTab] = useState('equity');

  return (
    <div style={{ position: "relative", top: 0, left: 0, width: "100%", minHeight: "100vh", margin: 0, padding: 0, fontFamily: "sans-serif", backgroundColor: "#f4f6f9", boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5vh", padding: `${Math.max(4, Math.round(windowSize.height * 0.006))}px ${Math.max(8, Math.round(windowSize.width * 0.012))}px` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: `${Math.max(6, Math.round(windowSize.width * 0.008))}px` }}>
          <h1 style={{ color: "#222", margin: 0, fontSize: "clamp(16px, 1.8vw, 24px)", fontWeight: "bold" }}>ポーカー勝率シミュレータ</h1>
          <span style={{ color: "#64748b", fontSize: "clamp(10px, 1.1vw, 14px)" }}>枠選択→下部ポップアップでカード配置</span>
        </div>
        <button
          onClick={() => setIsHelpOpen(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            backgroundColor: "#ffffff",
            color: "#1e293b",
            border: "1px solid #cbd5e1",
            borderRadius: "16px",
            padding: "4px 10px",
            fontSize: "clamp(10px, 1.1vw, 13px)",
            fontWeight: "bold",
            cursor: "pointer",
            boxShadow: "0 1px 2px rgba(0,0,0,0.06)"
          }}
        >
          <span></span> 使い方
        </button>
      </div>

      <div style={{ width: "100%", maxWidth: "100%", margin: 0, padding: 0, boxSizing: "border-box" }}>

        <div style={{
          backgroundColor: "#155724",
          padding: dynamicGreenPadding,
          minHeight: dynamicGreenMinHeight,
          borderRadius: "0px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
          color: "white",
          marginBottom: "0.5vh",
          display: "flex",
          flexDirection: isPc ? "row" : "column",
          gap: dynamicGap,
          alignItems: "stretch",
          boxSizing: "border-box"
        }}>
          {/* 左カラム */}
          <div style={{ flex: isPc ? "1 1 50%" : "none", display: "flex", flexDirection: "column", justifyContent: "flex-start", gap: dynamicColumnGap }}>
            <CommunityBoard board={board} isLoading={isLoading} activeSlot={activeSlot} setActiveSlot={setActiveSlot} getSlotStyle={getSlotStyle} outs={outs} SUITS={SUITS} handleClearSpecificSlot={handleClearSpecificSlot} invalidBoardSlots={invalidBoardSlots} jokerMode={jokerMode} onChangeJokerMode={handleChangeJokerMode}/>
            <ExposedSection exposedCards={exposedCards} isLoading={isLoading} activeSlot={activeSlot} setActiveSlot={setActiveSlot} getSlotStyle={getSlotStyle} handleClearSpecificSlot={handleClearSpecificSlot} />
            <PlayerSection isLoading={isLoading} p1Select={p1Select} setP1Select={setP1Select} p2Select={p2Select} setP2Select={setP2Select} p1Hand={p1Hand} p2Hand={p2Hand} setActiveSlot={setActiveSlot} getSlotStyle={getSlotStyle} getRangeLabel={getRangeLabel} result={result} handleClearSpecificSlot={handleClearSpecificSlot} jokerMode={jokerMode} />
            
            {errorMessage && (
              <div style={{
                fontWeight: "bold",
                color: "#dc2626",
                backgroundColor: "#ffffff",
                border: "1px solid #fca5a5",
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                padding: "6px 10px",
                borderRadius: "6px",
                textAlign: "center",
                marginTop: "0.5vh",
                fontSize: "clamp(10px, 1vw, 13px)",
                whiteSpace: "pre-line"
              }}>
                {errorMessage}
              </div>
            )}

            <button onClick={handleCalculate} disabled={isLoading} style={{ width: "100%", marginTop: "0.6vh", backgroundColor: isLoading ? "#64748b" : "#2563eb", color: "white", border: "none", padding: "8px 12px", borderRadius: "6px", fontSize: "clamp(11px, 1.2vw, 15px)", fontWeight: "bold", cursor: isLoading ? "not-allowed" : "pointer", boxShadow: isLoading ? "none" : "0 2px 4px rgba(37, 99, 235, 0.2)", transition: "all 0.15s ease" }}>
              {isLoading ? "確率を計算中..." : "勝率を計算する"}
            </button>
          </div>

          {/* 右カラム */}
          <div style={{ flex: isPc ? "1 1 50%" : "none", display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
            <EquityChart 
              historyData={equityHistory} 
              boardCards={board} 
              isPc={isPc}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              windowSize={windowSize}
              jokerMode={jokerMode}
              style={{ display: "flex", flexDirection: "column", justifyContent: "center" }} 
            />

            {activeTab !== 'heatmap' && (
              <PotOddsCalculator isLoading={isLoading} potSize={potSize} setPotSize={setPotSize} callAmount={callAmount} setCallAmount={setCallAmount} result={result} equityHistory={equityHistory} windowSize={windowSize} isPc={isPc} />
            )}
          </div>
        </div>

        {/* コントロールパネル */}
        <div style={{ textAlign: "center" }}>
          <div style={{ marginTop: "0.5vh", display: "flex", gap: dynamicGap, justifyContent: "center" }}>
            <button
              disabled={isLoading || isSuperHoldem}
              onClick={() => !isSuperHoldem && setIsRangeModalOpen(true)}
              title={isSuperHoldem ? "スーパーホールデムではマイレンジを使用できません" : ""}
              style={{
                flex: 9, minWidth: 0,
                backgroundColor: isSuperHoldem ? "#e2e8f0" : "#f8fafc",
                color: isSuperHoldem ? "#94a3b8" : "#475569",
                border: "1px solid #cbd5e1",
                padding: "8px 6px", fontSize: "clamp(10px, 1.1vw, 13px)", borderRadius: "6px", fontWeight: "bold",
                cursor: (isLoading || isSuperHoldem) ? "not-allowed" : "pointer",
                opacity: isSuperHoldem ? 0.7 : 1
              }}
            >
              {isSuperHoldem ? "マイレンジ設定 (非対応)" : "マイレンジ設定"}
            </button>
            <button
              onClick={handleUndo}
              disabled={history.length === 0 || isLoading}
              style={{
                flex: 3, minWidth: 0, backgroundColor: (history.length === 0 || isLoading) ? "#f1f5f9" : "#e0f2fe",
                color: (history.length === 0 || isLoading) ? "#94a3b8" : "#0369a1",
                border: (history.length === 0 || isLoading) ? "1px solid #cbd5e1" : "1px solid #bae6fd",
                padding: "8px 4px", fontSize: "clamp(10px, 1.1vw, 13px)", borderRadius: "6px", fontWeight: "bold",
                cursor: (history.length === 0 || isLoading) ? "not-allowed" : "pointer"
              }}
            >
              戻る
            </button>
            <button
              disabled={isLoading}
              onClick={handleClearHands}
              style={{
                flex: 2, minWidth: 0, backgroundColor: "#fff7ed", color: "#ea580c", border: "1px solid #fdba74",
                padding: "8px 4px", fontSize: "clamp(9px, 0.95vw, 12px)", borderRadius: "6px", fontWeight: "bold",
                cursor: isLoading ? "not-allowed" : "pointer"
              }}
            >
              ハンドを削除
            </button>
            <button
              disabled={isLoading}
              onClick={handleClearBoard}
              style={{
                flex: 2, minWidth: 0, backgroundColor: "#fff7ed", color: "#ea580c", border: "1px solid #fdba74",
                padding: "8px 4px", fontSize: "clamp(9px, 0.95vw, 12px)", borderRadius: "6px", fontWeight: "bold",
                cursor: isLoading ? "not-allowed" : "pointer"
              }}
            >
              ボードを削除
            </button>
            <button
              disabled={isLoading}
              onClick={handleClearAll}
              style={{
                flex: 2, minWidth: 0, backgroundColor: "#fee2e2", color: "#ef4444", border: "1px solid #fca5a5",
                padding: "8px 4px", fontSize: "clamp(9px, 0.95vw, 12px)", borderRadius: "6px", fontWeight: "bold",
                cursor: isLoading ? "not-allowed" : "pointer"
              }}
            >
              全削除
            </button>
          </div>

        </div>
      </div>

      <CardMatrix
        isOpen={activeSlot !== null}
        onClose={() => setActiveSlot(null)}
        isLoading={isLoading}
        activeSlot={activeSlot}
        RANKS={activeRanks}
        SUITS={SUITS}
        usedCards={usedCards}
        handleSelectCard={handleSelectCard}
        jokerMode={jokerMode}
      />

      <RangeModal isRangeModalOpen={isRangeModalOpen} setIsRangeModalOpen={setIsRangeModalOpen} myRange={myRange} setMyRange={setMyRange} RANKS={activeRanks} jokerMode={jokerMode} />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
}