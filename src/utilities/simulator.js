// src/utilities/simulator.js
import { createDeck, filterDeck, getHandSize, solvePokerHand } from './card';
import pokersolver from 'pokersolver';
const { Hand } = pokersolver;

// ★ 第5引数に exposedCards、第6引数に jokerMode を追加
export function calculateEquity(p1, p2, board, iterations = 30000, exposedCards = [], jokerMode = 'normal') {
  const needCards = 5 - board.length;

  if (p1.isRange || p2.isRange || needCards >= 4) {
    const result = runMonteCarlo(p1, p2, board, iterations, exposedCards, jokerMode); 

    let reason = "";
    if (p1.isRange || p2.isRange) {
      reason = "レンジ指定のため";
    } else {
      reason = "プリフロップのため";
    }

    return {
      p1Equity: result.p1Equity,
      p2Equity: result.p2Equity,
      p1Win: result.p1Win,
      p2Win: result.p2Win,
      tie: result.tie,
      calcMethod: `モンテカルロ法 (${iterations.toLocaleString()}回試行) - ${reason}`
    };
  }

  const result = runExactEnumeration(p1.hand, p2.hand, board, exposedCards, jokerMode);
  return {
    p1Equity: result.p1Equity,
    p2Equity: result.p2Equity,
    p1Win: result.p1Win,
    p2Win: result.p2Win,
    tie: result.tie,
    calcMethod: `全探索 (${result.totalPatterns.toLocaleString()}通りの組み合わせ)`
  };
}

// 全探索の実行
function runExactEnumeration(hand1, hand2, board, exposedCards = [], jokerMode = 'normal') {
  const baseDeck = createDeck(jokerMode);
  const allUsedCards = [];
  hand1.forEach(c => allUsedCards.push(c));
  hand2.forEach(c => allUsedCards.push(c));
  board.forEach(c => allUsedCards.push(c));
  exposedCards.forEach(c => allUsedCards.push(c)); // ★ デッドカード追加

  const remainingDeck = filterDeck(baseDeck, allUsedCards);
  const needCards = 5 - board.length;

  let p1Wins = 0;
  let p2Wins = 0;
  let ties = 0;

  if (needCards === 0) {
    const result = evaluateWinner(hand1, hand2, board, jokerMode);
    if (result === 1) p1Wins++;
    else if (result === 2) p2Wins++;
    else ties++;
  }
  else if (needCards === 1) {
    for (let i = 0; i < remainingDeck.length; i++) {
      const card1 = remainingDeck[i].key;
      const finalBoard = [...board, card1];
      const result = evaluateWinner(hand1, hand2, finalBoard, jokerMode);
      if (result === 1) p1Wins++;
      else if (result === 2) p2Wins++;
      else ties++;
    }
  }
  else if (needCards === 2) {
    for (let i = 0; i < remainingDeck.length; i++) {
      for (let j = i + 1; j < remainingDeck.length; j++) {
        const card1 = remainingDeck[i].key;
        const card2 = remainingDeck[j].key;
        const finalBoard = [...board, card1, card2];
        const result = evaluateWinner(hand1, hand2, finalBoard, jokerMode);
        if (result === 1) p1Wins++;
        else if (result === 2) p2Wins++;
        else ties++;
      }
    }
  }
  else if (needCards === 5) {
    for (let i = 0; i < remainingDeck.length; i++) {
      for (let j = i + 1; j < remainingDeck.length; j++) {
        for (let k = j + 1; k < remainingDeck.length; k++) {
          for (let l = k + 1; l < remainingDeck.length; l++) {
            for (let m = l + 1; m < remainingDeck.length; m++) {
              const finalBoard = [
                remainingDeck[i].key,
                remainingDeck[j].key,
                remainingDeck[k].key,
                remainingDeck[l].key,
                remainingDeck[m].key
              ];
              const result = evaluateWinner(hand1, hand2, finalBoard, jokerMode);
              if (result === 1) p1Wins++;
              else if (result === 2) p2Wins++;
              else ties++;
            }
          }
        }
      }
    }
  }

  const total = p1Wins + p2Wins + ties;
  return {
    p1Equity: total > 0 ? ((p1Wins + ties * 0.5) / total) * 100 : 0,
    p2Equity: total > 0 ? ((p2Wins + ties * 0.5) / total) * 100 : 0,
    p1Win: total > 0 ? (p1Wins / total) * 100 : 0,
    p2Win: total > 0 ? (p2Wins / total) * 100 : 0,
    tie: total > 0 ? (ties / total) * 100 : 0,
    totalPatterns: total
  };
}

// モンテカルロ法の実行
function runMonteCarlo(p1, p2, board, iterations, exposedCards = [], jokerMode = 'normal') {
  let p1Wins = 0;
  let p2Wins = 0;
  let ties = 0;

  const baseDeck = createDeck(jokerMode);
  const needCards = 5 - board.length;
  const handSize = getHandSize(jokerMode);

  const boardAndExposed = new Set([...board, ...exposedCards]);

  const validP1Combos = p1.isAny
    ? null
    : p1.isRange
      ? (p1.range || []).filter(c => !c.some(card => boardAndExposed.has(card)))
      : (p1.hand && p1.hand.length === handSize && !p1.hand.some(c => boardAndExposed.has(c)) ? [p1.hand] : []);

  const validP2Combos = p2.isAny
    ? null
    : p2.isRange
      ? (p2.range || []).filter(c => !c.some(card => boardAndExposed.has(card)))
      : (p2.hand && p2.hand.length === handSize && !p2.hand.some(c => boardAndExposed.has(c)) ? [p2.hand] : []);

  if ((!p1.isAny && validP1Combos.length === 0) || (!p2.isAny && validP2Combos.length === 0)) {
    return { p1Equity: 0, p2Equity: 0, p1Win: 0, p2Win: 0, tie: 0 };
  }

  // 重複のないハンド組み合わせが少なくとも1つ存在するか確認
  if (!p1.isAny && !p2.isAny) {
    let hasPair = false;
    for (let i = 0; i < validP1Combos.length; i++) {
      const h1 = validP1Combos[i];
      for (let j = 0; j < validP2Combos.length; j++) {
        const h2 = validP2Combos[j];
        if (!h1.some(c => h2.includes(c))) {
          hasPair = true;
          break;
        }
      }
      if (hasPair) break;
    }

    if (!hasPair) {
      return { p1Equity: 0, p2Equity: 0, p1Win: 0, p2Win: 0, tie: 0 };
    }
  }

  const pickRandomCards = (deck, count) => {
    const picked = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.floor(Math.random() * deck.length);
      picked.push(deck.splice(idx, 1)[0].key);
    }
    return picked;
  };

  let validSimulations = 0;
  let consecutiveFailures = 0;
  const maxConsecutiveFailures = 1000;

  for (let i = 0; i < iterations; i++) {
    let hand1 = p1.isAny ? null : validP1Combos[Math.floor(Math.random() * validP1Combos.length)];
    let hand2 = p2.isAny ? null : validP2Combos[Math.floor(Math.random() * validP2Combos.length)];

    if ((!p1.isAny && !hand1) || (!p2.isAny && !hand2)) continue;

    // hand1 と hand2 の重複チェック（両方固定レンジ/ハンドの場合）
    if (hand1 && hand2 && hand1.some(c => hand2.includes(c))) {
      consecutiveFailures++;
      if (consecutiveFailures > maxConsecutiveFailures) {
        break;
      }
      i--;
      continue;
    }
    consecutiveFailures = 0;

    const fixedUsed = [...(hand1 || []), ...(hand2 || []), ...board, ...exposedCards];
    let remainingDeck = (p1.isAny || p2.isAny || needCards > 0 || (hand1 && hand1.length < handSize) || (hand2 && hand2.length < handSize))
      ? filterDeck(baseDeck, fixedUsed)
      : null;

    if (p1.isAny) {
      if (remainingDeck.length < handSize) break;
      hand1 = pickRandomCards(remainingDeck, handSize);
    } else if (hand1 && hand1.length < handSize) {
      const missing = handSize - hand1.length;
      if (remainingDeck.length < missing) break;
      hand1 = [...hand1, ...pickRandomCards(remainingDeck, missing)];
    }
    if (p2.isAny) {
      if (remainingDeck.length < handSize) break;
      hand2 = pickRandomCards(remainingDeck, handSize);
    } else if (hand2 && hand2.length < handSize) {
      const missing = handSize - hand2.length;
      if (remainingDeck.length < missing) break;
      hand2 = [...hand2, ...pickRandomCards(remainingDeck, missing)];
    }

    const finalBoard = [...board];
    if (needCards > 0) {
      for (let n = 0; n < needCards; n++) {
        const randomIndex = Math.floor(Math.random() * remainingDeck.length);
        const pickedCard = remainingDeck.splice(randomIndex, 1)[0];
        finalBoard.push(pickedCard.key);
      }
    }

    const result = evaluateWinner(hand1, hand2, finalBoard, jokerMode);
    if (result === 1) p1Wins++;
    else if (result === 2) p2Wins++;
    else ties++;
    validSimulations++;
  }

  const total = validSimulations > 0 ? validSimulations : 1;

  return {
    p1Equity: ((p1Wins + ties * 0.5) / total) * 100,
    p2Equity: ((p2Wins + ties * 0.5) / total) * 100,
    p1Win: (p1Wins / total) * 100,
    p2Win: (p2Wins / total) * 100,
    tie: (ties / total) * 100,
  };
}

function evaluateWinner(hand1, hand2, board, jokerMode = 'normal') {
  const p1Cards = [...hand1, ...board];
  const p2Cards = [...hand2, ...board];

  const p1Hand = solvePokerHand(p1Cards, jokerMode);
  const p2Hand = solvePokerHand(p2Cards, jokerMode);

  const winners = Hand.winners([p1Hand, p2Hand]);

  if (winners.length === 2) {
    return 0;
  } else if (winners[0] === p1Hand) {
    return 1;
  } else {
    return 2;
  }
}