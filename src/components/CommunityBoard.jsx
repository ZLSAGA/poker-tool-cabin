import React from "react";
import PlayingCard from "./PlayingCard";
import { JOKER_MODES, isJokerCard, JOKER_CARD_KEY_2 } from "../utilities/card";

const miniLabelStyle = {
  display: "block", fontSize: "9px", color: "#cbd5e1", textAlign: "center", marginTop: "4px", textTransform: "uppercase", letterSpacing: "0.5px"
};
const dividerStyle = {
  width: "1px", height: "55px", backgroundColor: "rgba(255, 255, 255, 0.25)", margin: "0 2px", alignSelf: "flex-start", marginTop: "16px"
};
const closeBtnStyle = {
  position: "absolute", top: "-6px", right: "-6px", width: "18px", height: "18px", borderRadius: "50%", backgroundColor: "#000000", color: "white", border: "1px solid white", fontSize: "11px", fontWeight: "bold", display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer", zIndex: 10, boxShadow: "0 2px 4px rgba(0,0,0,0.2)", padding: 0, lineHeight: 1
};

export default function CommunityBoard({ 
  board, 
  isLoading, 
  activeSlot, 
  setActiveSlot, 
  getSlotStyle, 
  outs, 
  SUITS, 
  handleClearSpecificSlot,
  invalidBoardSlots = [],
  jokerMode = JOKER_MODES.NORMAL,
  onChangeJokerMode
}) {
  const isFlopComplete = Boolean(board[0] && board[1] && board[2]);
  const isTurnComplete = isFlopComplete && Boolean(board[3]);

  const lockedSlotStyle = {
    opacity: 0.35,
    cursor: "not-allowed",
    filter: "grayscale(100%)",
    pointerEvents: "auto",
  };

  const errorSlotStyle = {
    border: "2px solid #ff4d4f",
    boxShadow: "0 0 8px rgba(255, 77, 79, 0.8)",
  };

  const renderOutCard = (cardKey) => {
    if (!cardKey || cardKey.length < 2) return null;

    if (isJokerCard(cardKey)) {
      const isSecond = cardKey === JOKER_CARD_KEY_2;
      return (
        <span key={cardKey} style={{
          display: "inline-block",
          backgroundColor: isSecond ? "#eff6ff" : "#fef3c7",
          color: isSecond ? "#1d4ed8" : "#b45309",
          padding: "2px 6px",
          borderRadius: "4px",
          border: isSecond ? "1px solid #93c5fd" : "1px solid #f59e0b",
          fontWeight: "bold",
          fontSize: "11px",
          boxShadow: "0 1px 2px rgba(0,0,0,0.05)"
        }}>
          ★JK{isSecond ? "2" : ""}
        </span>
      );
    }

    const rank = cardKey[0] === "T" ? "10" : cardKey[0];
    const suitChar = cardKey[cardKey.length - 1];

    const suit = SUITS.find(
      (s) => s.key.toLowerCase() === suitChar.toLowerCase() || s.symbol === suitChar
    );

    return (
      <span key={cardKey} style={{
        display: "inline-block",
        backgroundColor: "white",
        color: suit ? suit.color : "#333",
        padding: "2px 6px",
        borderRadius: "4px",
        border: "1px solid #cbd5e1",
        fontWeight: "bold",
        fontSize: "11px",
        boxShadow: "0 1px 2px rgba(0,0,0,0.05)"
      }}>
        {suit ? suit.symbol : ""}{rank}
      </span>
    );
  };

  return (
    <div style={{ marginBottom: "2px", textAlign: "center", width: "100%" }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "6px",
        borderBottom: "2px solid rgba(255,255,255,0.15)",
        paddingBottom: "3px",
        marginBottom: "4px",
        minHeight: "22px"
      }}>
        <div style={{ flex: "1 1 0", minWidth: 0 }} />
        <h3 style={{ color: "#ffc107", margin: 0, fontSize: "12px", letterSpacing: "1px", whiteSpace: "nowrap", flexShrink: 0 }}>
          COMMUNITY BOARD
        </h3>
        <div style={{ flex: "1 1 0", minWidth: "fit-content", display: "flex", justifyContent: "flex-end" }}>
          {onChangeJokerMode && (
            <select
              value={jokerMode}
              disabled={isLoading}
              onChange={(e) => onChangeJokerMode(e.target.value)}
              aria-label="ゲームルール切り替え"
              style={{
                maxWidth: "100%",
                backgroundColor: jokerMode !== JOKER_MODES.NORMAL ? "#ffc107" : "rgba(15, 23, 42, 0.75)",
              color: jokerMode !== JOKER_MODES.NORMAL ? "#1e293b" : "#f8fafc",
              border: jokerMode !== JOKER_MODES.NORMAL ? "1px solid #f59e0b" : "1px solid rgba(255,255,255,0.3)",
              borderRadius: "8px",
              padding: "2px 6px",
              fontSize: "10px",
              fontWeight: "bold",
              cursor: isLoading ? "not-allowed" : "pointer",
              outline: "none",
              boxShadow: jokerMode !== JOKER_MODES.NORMAL ? "0 0 8px rgba(255,193,7,0.4)" : "none"
            }}
          >
            <option value={JOKER_MODES.NORMAL} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              No Limit Hold'em (52枚)
            </option>
            <option value={JOKER_MODES.SHORT_DECK} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              6+ Hold'em (36枚)
            </option>
            <option value={JOKER_MODES.SUPER_HOLDEM} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              Super Hold'em (52枚)
            </option>
            <option value={JOKER_MODES.FLOP_JOKER} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              Joker Hold'em: Flop固定 (52枚)
            </option>
            <option value={JOKER_MODES.DECK_1} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              Joker Hold'em: 1枚入り (53枚)
            </option>
            <option value={JOKER_MODES.DECK_2} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
              Joker Hold'em: 2枚入り (54枚)
            </option>
            </select>
          )}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: "8px", alignItems: "flex-start", marginTop: "4px", width: "100%", maxWidth: "450px", margin: "4px auto 0" }}>
        {/* Flop 1 ~ 3 */}
        {[0, 1, 2].map((idx) => {
          const isInvalid = invalidBoardSlots.includes(idx);
          const isFixedJoker = jokerMode === JOKER_MODES.FLOP_JOKER && idx === 0;
          return (
            <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: "1 1 0", minWidth: 0 }}>
              <div 
                className="card-slot" 
                onClick={() => !isLoading && !isFixedJoker && setActiveSlot({ target: "board", index: idx })} 
                style={{
                  ...getSlotStyle("board", idx),
                  ...(isInvalid ? errorSlotStyle : {}),
                  ...(isFixedJoker ? { cursor: "default" } : {})
                }}
                title={isFixedJoker ? "Joker Holdem ON のため Joker 固定" : ""}
              >
                <PlayingCard cardKey={board[idx]} />
                {board[idx] && !isFixedJoker && (
                  <button onClick={(e) => { e.stopPropagation(); handleClearSpecificSlot("board", idx); }} style={closeBtnStyle}>×</button>
                )}
              </div>
              <span style={{ ...miniLabelStyle, color: isInvalid ? "#ff4d4f" : (isFixedJoker ? "#ffc107" : "#cbd5e1"), fontWeight: (isInvalid || isFixedJoker) ? "bold" : "normal" }}>
                {isFixedJoker ? "Flop 1 (Joker)" : `Flop ${idx + 1}`}
              </span>
            </div>
          );
        })}
        
        <div style={dividerStyle} />
        
        {/* Turn */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: "1 1 0", minWidth: 0 }}>
          <div 
            className="card-slot" 
            onClick={() => {
              if (!isLoading && isFlopComplete) {
                setActiveSlot({ target: "board", index: 3 });
              }
            }} 
            style={{
              ...getSlotStyle("board", 3),
              ...(!isFlopComplete ? lockedSlotStyle : {})
            }}
            title={!isFlopComplete ? "Flop 3枚を入力してください" : ""}
          >
            <PlayingCard cardKey={board[3]} />
            {board[3] && (
              <button onClick={(e) => { e.stopPropagation(); handleClearSpecificSlot("board", 3); }} style={closeBtnStyle}>×</button>
            )}
          </div>
          <span style={{ ...miniLabelStyle, color: !isFlopComplete ? "#64748b" : "#cbd5e1" }}>
            Turn {!isFlopComplete && ""}
          </span>
        </div>
        
        <div style={dividerStyle} />
        
        {/* River */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: "1 1 0", minWidth: 0 }}>
          <div 
            className="card-slot" 
            onClick={() => {
              if (!isLoading && isTurnComplete) {
                setActiveSlot({ target: "board", index: 4 });
              }
            }} 
            style={{
              ...getSlotStyle("board", 4),
              ...(!isTurnComplete ? lockedSlotStyle : {})
            }}
            title={!isTurnComplete ? "FlopとTurnを入力してください" : ""}
          >
            <PlayingCard cardKey={board[4]} />
            {board[4] && (
              <button onClick={(e) => { e.stopPropagation(); handleClearSpecificSlot("board", 4); }} style={closeBtnStyle}>×</button>
            )}
          </div>
          <span style={{ ...miniLabelStyle, color: !isTurnComplete ? "#64748b" : "#cbd5e1" }}>
            River {!isTurnComplete && ""}
          </span>
        </div>
      </div>

      {/* アウツ表示領域 (outs が存在するときだけ安全に描画) */}
      {outs && (outs.p1?.length > 0 || outs.p2?.length > 0 || outs.chop?.length > 0) && (
        <div style={{ 
          marginTop: "6px", 
          display: "flex", 
          flexDirection: "column", 
          gap: "4px", 
          backgroundColor: "rgba(0,0,0,0.3)", 
          padding: "6px 8px", 
          borderRadius: "8px", 
          textAlign: "left" 
        }}>
          {/* P1 アウツ */}
          {outs.p1 && outs.p1.length > 0 && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "#66b0ff", fontWeight: "bold", whiteSpace: "nowrap", marginTop: "2px" }}>
                P1アウツ ({outs.p1.length}):
              </span>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {outs.p1.map(renderOutCard)}
              </div>
            </div>
          )}

          {/* P2 アウツ */}
          {outs.p2 && outs.p2.length > 0 && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "#ff6b6b", fontWeight: "bold", whiteSpace: "nowrap", marginTop: "2px" }}>
                P2アウツ ({outs.p2.length}):
              </span>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {outs.p2.map(renderOutCard)}
              </div>
            </div>
          )}

          {/* チョップアウツ */}
          {outs.chop && outs.chop.length > 0 && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "#a0a09f", fontWeight: "bold", whiteSpace: "nowrap", marginTop: "2px" }}>
                チョップアウツ ({outs.chop.length}):
              </span>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {outs.chop.map(renderOutCard)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}