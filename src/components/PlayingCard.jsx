// src/components/PlayingCard.jsx
import React from "react";
import { isJokerCard, JOKER_CARD_KEY_2 } from "../utilities/card";

/**
 * レスポンシブ対応版：ポーカーカードコンポーネント
 */
export default function PlayingCard({ cardKey }) {
  // スタイル共通設定：コンテナの幅に対して相対的にサイズを決める単位 (cqi) を使用
  const cardBaseStyle = {
    width: "100%",
    height: "100%",
    borderRadius: "8cqi", // 幅の8%を角丸に
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    userSelect: "none",
    boxSizing: "border-box",
    position: "relative",
  };

  // ▼ 未選択（空文字列など）の場合
  if (!cardKey || cardKey === "") {
    return (
      <div style={{
        ...cardBaseStyle,
        backgroundColor: "#f8fafc",
        border: "2px dashed #cbd5e1",
        color: "#94a3b8",
        fontWeight: "bold",
        fontSize: "40cqi", // 枠の幅に合わせて「？」も伸縮
      }}>
        ?
      </div>
    );
  }

  // ▼ ジョーカーの場合
  if (isJokerCard(cardKey)) {
    const isSecond = cardKey === JOKER_CARD_KEY_2;
    const label = isSecond ? "JK2" : "JK";
    return (
      <div style={{
        ...cardBaseStyle,
        background: isSecond
          ? "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)"
          : "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
        boxShadow: "0 4cqi 10cqi rgba(0,0,0,0.25)",
        color: isSecond ? "#1d4ed8" : "#b45309",
        border: isSecond ? "2px solid #3b82f6" : "2px solid #f59e0b",
        fontFamily: "sans-serif",
        fontWeight: "bold",
      }}>
        <div style={{
          position: "absolute",
          top: "6cqi",
          left: "8cqi",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          lineHeight: "0.9"
        }}>
          <span style={{ fontSize: "14cqi", letterSpacing: "0.5px" }}>{label}</span>
          <span style={{ fontSize: "14cqi" }}>★</span>
        </div>

        <div style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          lineHeight: "1",
          color: isSecond ? "#0284c7" : "#9333ea"
        }}>
          <span style={{ fontSize: "34cqi" }}>★</span>
          <span style={{ fontSize: "14cqi", fontWeight: "900", letterSpacing: "0.5px", marginTop: "2cqi", color: isSecond ? "#1d4ed8" : "#b45309" }}>JOKER</span>
        </div>

        <div style={{
          position: "absolute",
          bottom: "6cqi",
          right: "8cqi",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          lineHeight: "0.9",
          transform: "rotate(180deg)"
        }}>
          <span style={{ fontSize: "14cqi", letterSpacing: "0.5px" }}>{label}</span>
          <span style={{ fontSize: "14cqi" }}>★</span>
        </div>
      </div>
    );
  }

  const rankInput = cardKey[0];
  const suitInput = cardKey[1];
  const rank = rankInput === "T" ? "10" : rankInput;

  let suitSymbol = "";
  let color = "#212529";

  switch (suitInput) {
    case "h": suitSymbol = "♥"; color = "#e11d1d"; break; // 赤
    case "d": suitSymbol = "♦"; color = "#2563eb"; break; // 青
    case "c": suitSymbol = "♣"; color = "#208244"; break; // 緑
    case "s": suitSymbol = "♠"; color = "#1a1a1a"; break; // 黒
    default: break;
  }

  return (
    <div style={{
      ...cardBaseStyle,
      backgroundColor: "white",
      boxShadow: "0 4cqi 10cqi rgba(0,0,0,0.2)",
      color: color,
      border: "1px solid #cbd5e1",
      fontFamily: "sans-serif",
      fontWeight: "bold",
    }}>
      {/* 左上の数字とマーク */}
      <div style={{ 
        position: "absolute", 
        top: "6cqi", 
        left: "8cqi", 
        display: "flex", 
        flexDirection: "column", 
        alignItems: "center", 
        lineHeight: "0.9" 
      }}>
        <span style={{ fontSize: "22cqi" }}>{rank}</span>
        <span style={{ fontSize: "16cqi" }}>{suitSymbol}</span>
      </div>
      
      {/* 中央の大きなマーク */}
      <div style={{ 
        fontSize: "45cqi", 
        lineHeight: "1",
        opacity: 0.9 
      }}>
        {suitSymbol}
      </div>
      
      {/* 右下の逆向きの数字とマーク */}
      <div style={{ 
        position: "absolute", 
        bottom: "6cqi", 
        right: "8cqi", 
        display: "flex", 
        flexDirection: "column", 
        alignItems: "center", 
        lineHeight: "0.9", 
        transform: "rotate(180deg)" 
      }}>
        <span style={{ fontSize: "22cqi" }}>{rank}</span>
        <span style={{ fontSize: "16cqi" }}>{suitSymbol}</span>
      </div>
    </div>
  );
}